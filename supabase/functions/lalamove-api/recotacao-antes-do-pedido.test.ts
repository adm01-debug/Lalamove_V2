// Item 99 (AI-2.3): a cotacao vence em 5 min e o operador pode levar mais que
// isso preenchendo remetente/destinatario. A tela revalida, mas a edge era o
// unico caminho sem guarda Ã¢â‚¬â€ e a aba pode estar aberta desde ontem.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("case order relÃƒÂª a cotaÃƒÂ§ÃƒÂ£o e recotiza quando ela passou de 4 minutos", () => {
  const inicio = fonte.indexOf("case 'order': {");
  assert(inicio > -1, "o case 'order' sumiu de lalamove-api/index.ts");
  const bloco = fonte.slice(inicio, inicio + 6000);
  assert(
    /getQuotation\(\s*effectiveQuotationId\s*\)/.test(bloco),
    "o case 'order' precisa reler a cotacao antes de criar o pedido",
  );
  assert(
    bloco.includes("QUOTATION_REVALIDATE_AFTER_MS") || bloco.includes("limiteDeIdadeDaCotacao("),
    "sem a idade da cotacao a guarda nao tem quando agir",
  );
  assert(bloco.includes("requeriedQuotation("), "sem recotacao o operador teria que refazer tudo");
  assertEquals(
    /quotationExpired\(cotacaoDados\.expiresAt\)/.test(bloco),
    true,
    "cotacao ja vencida tambem precisa recotizar, nao so a que passou de 4 min",
  );
});

Deno.test("o pedido usa o quotationId recotado, nao o vencido", () => {
  const inicio = fonte.indexOf("case 'order': {");
  const bloco = fonte.slice(inicio, inicio + 12000);
  assert(
    /createOrder\(\{[^}]*quotationId:\s*effectiveQuotationId/.test(bloco),
    "createOrder precisa receber a cotacao valida",
  );
  assert(
    bloco.includes("quotation_id: effectiveQuotationId"),
    "o insert local precisa gravar a cotacao que a Lalamove aceitou",
  );
  assert(
    !bloco.includes("quotation_id: body.quotationId"),
    "gravar a cotacao vencida quebra a reconciliacao com a Lalamove",
  );
});

Deno.test("preÃƒÂ§o novo vira 409 QUOTATION_PRICE_CHANGED em vez de cobrar sem aviso", () => {
  const inicio = fonte.indexOf("case 'order': {");
  const bloco = fonte.slice(inicio, inicio + 3000);
  assert(bloco.includes("QUOTATION_PRICE_CHANGED"), "mudanca de preco precisa parar o pedido");
  assert(bloco.includes("totalFee"), "a tela precisa do valor novo para exibir");
  assert(/status:\s*409/.test(bloco), "409 sinaliza que nada foi criado e pode repetir");
});

Deno.test("sem recotacao possivel responde QUOTATION_EXPIRED sem chamar a Lalamove", () => {
  const inicio = fonte.indexOf("case 'order': {");
  const bloco = fonte.slice(inicio, inicio + 12000);
  const posExpired = bloco.indexOf("QUOTATION_EXPIRED");
  assert(posExpired > -1, "se a recotacao falhar o pedido nao pode seguir");
  assert(
    posExpired < bloco.indexOf("createOrder("),
    "o 409 de cotacao vencida precisa responder antes de tentar criar o pedido",
  );
});

Deno.test("recotacao nao envia coordenada 0,0 (422 ERR_OUT_OF_SERVICE_AREA)", () => {
  const inicio = fonte.indexOf("async function requeriedQuotation");
  assert(inicio > -1, "requeriedQuotation sumiu");
  const bloco = fonte.slice(inicio, inicio + 1600);
  assert(bloco.includes("lat !== 0"), "coordenada 0,0 e recusada pela Lalamove em producao");
  assert(bloco.includes("ERR_OUT_OF_SERVICE_AREA"), "o porque fica registrado no codigo");
});

Deno.test("recotacao repete TODAS as paradas e o limite de idade nao vem do cliente", () => {
  const inicio = fonte.indexOf("async function requeriedQuotation");
  const bloco = fonte.slice(inicio, inicio + 1600);
  assert(
    !bloco.includes("stops.slice(0, 2)"),
    "recotar so as duas primeiras paradas muda a rota e o preco de pedido multi-parada",
  );
  assert(bloco.includes("stops.map("), "a recotacao precisa repetir os stops como vieram");
  const guarda = fonte.slice(fonte.indexOf("case 'order': {"), fonte.indexOf("case 'order': {") + 3000);
  assert(
    !/idade\s*>\s*QUOTATION_REVALIDATE_AFTER_MS/.test(guarda),
    "o limite de idade nao pode ficar cravado no codigo",
  );
  assert(guarda.includes("limiteDeIdadeDaCotacao()"), "o limite vem do servidor");
  assert(
    !guarda.includes("quotationMaxAgeMs"),
    "limite vindo do corpo da requisicao deixa o cliente inflar a idade da cotacao",
  );
});

Deno.test("pedido recotado com o mesmo preco usa os stopId da cotacao nova", () => {
  const inicio = fonte.indexOf("case 'order': {");
  const bloco = fonte.slice(inicio, inicio + 12000);
  const posNovoId = bloco.indexOf("effectiveQuotationId = recotacao.quotationId");
  assert(posNovoId > -1, "a recotacao silenciosa precisa trocar a cotacao usada no pedido");
  const aposTroca = bloco.slice(posNovoId);
  assert(
    /pedidoMutavel\.sender\.stopId = remetente/.test(aposTroca),
    "remetente com stopId da cotacao velha e recusado pela Lalamove",
  );
  assert(
    /destinatario\.stopId = novo/.test(aposTroca),
    "destinatario com stopId da cotacao velha e recusado pela Lalamove",
  );
  assert(
    aposTroca.indexOf("createOrder(") > aposTroca.indexOf("destinatario.stopId = novo"),
    "os stopId precisam ser trocados antes de criar o pedido",
  );
});
