import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buscarEspelhoColaboradores,
  buscarUsuariosBitrix,
  parseUsuariosBitrix,
  resolverColaboradoresParaZapp,
  resolverDestinos,
  telefoneDoContato,
} from "./bitrix-colaboradores.ts";

Deno.test("parseUsuariosBitrix: junta nome, normaliza e-mail e descarta linha sem ID", () => {
  const contatos = parseUsuariosBitrix({
    result: [
      { ID: "7", NAME: "Ana", LAST_NAME: "Souza", EMAIL: " Ana@Promo.COM ", WORK_PHONE: "(41) 99999-8888" },
      { ID: "0", NAME: "sem id" },
      { ID: "9", NAME: "", EMAIL: "bruno@promo.com" },
    ],
  });

  assertEquals(contatos.length, 2);
  assertEquals(contatos[0].bitrixUserId, 7);
  assertEquals(contatos[0].nome, "Ana Souza");
  assertEquals(contatos[0].email, "ana@promo.com");
  // Nome vazio do portal cai para o e-mail, que e o que o log mostra.
  assertEquals(contatos[1].nome, "bruno@promo.com");
  assertEquals(contatos[1].telefones.length, 0);
});

Deno.test("parseUsuariosBitrix: corpo com error (token vencido) nao vira contato", () => {
  assertEquals(parseUsuariosBitrix({ error: "expired_token" }), []);
  assertEquals(parseUsuariosBitrix(null), []);
});

Deno.test("telefoneDoContato: WORK_PHONE invalido cai para PERSONAL_MOBILE", () => {
  const e164 = telefoneDoContato({
    bitrixUserId: 1,
    nome: null,
    email: null,
    telefones: ["1234", "+55 41 98888-7777"],
  });
  assertEquals(e164, "+5541988887777");
});

Deno.test("resolverDestinos: portal vence o espelho e celular vence telefone", () => {
  const resolucao = resolverDestinos(
    [
      { bitrixUserId: 1, nome: "Ana", email: "ana@promo.com", telefones: ["41999998888"] },
      { bitrixUserId: 2, nome: "Bruno", email: "bruno@promo.com", telefones: [] },
      { bitrixUserId: 3, nome: "Carla", email: "carla@promo.com", telefones: [] },
    ],
    [
      { nome: "Ana Souza", email: "ana@promo.com", telefone: "4133334444", celular: "41911112222" },
      { nome: "Bruno Lima", email: "bruno@promo.com", telefone: "4133335555", celular: "41922223333" },
      { nome: "Carla Dias", email: "carla@promo.com", telefone: null, celular: null },
    ],
    [1, 2, 3, 4],
  );

  // O e-mail e o endereco que a porta do Zapp aceita: vai junto com o telefone.
  assertEquals(resolucao.destinos, [
    { bitrixUserId: 1, nome: "Ana", phone: "+5541999998888", origem: "bitrix_user", email: "ana@promo.com" },
    { bitrixUserId: 2, nome: "Bruno Lima", phone: "+5541922223333", origem: "espelho_dp", email: "bruno@promo.com" },
  ]);
  assertEquals(resolucao.semTelefone.map((c) => c.bitrixUserId), [3]);
  // ID removido do portal nao aparece no user.get: fica explicito em `faltando`.
  assertEquals(resolucao.faltando, [4]);
});

Deno.test("resolverDestinos: dois cargos com o mesmo telefone nao geram mensagem duplicada", () => {
  const resolucao = resolverDestinos(
    [
      { bitrixUserId: 1, nome: "Ana", email: "ana@promo.com", telefones: ["41999998888"] },
      { bitrixUserId: 2, nome: "Ana 2", email: "ana2@promo.com", telefones: ["+55 41 99999-8888"] },
    ],
    [],
    [1, 2],
  );

  assertEquals(resolucao.destinos.length, 1);
  assertEquals(resolucao.destinos[0].bitrixUserId, 1);
});

Deno.test("buscarUsuariosBitrix: auth vai no corpo e FILTER[ID][] em lote", async () => {
  let corpo = "";
  const fetchImpl = ((_url: string | URL | Request, init?: RequestInit) => {
    corpo = String(init?.body ?? "");
    return Promise.resolve(
      new Response(JSON.stringify({ result: [{ ID: "5", WORK_PHONE: "41999998888" }] }), { status: 200 }),
    );
  }) as typeof fetch;

  const busca = await buscarUsuariosBitrix({
    ids: [5],
    token: { access_token: "tok", domain: "empresa.bitrix24.com.br" },
    env: () => undefined,
    fetchImpl,
  });

  assert(!busca.erro);
  assertEquals(busca.contatos.length, 1);
  assert(corpo.includes("auth=tok"));
  assert(corpo.includes("FILTER%5BID%5D%5B%5D=5"));
  // O token nunca pode aparecer na URL: o erro do fetch imprime a URL.
  assert(!corpo.includes("tok="));
});

Deno.test("buscarUsuariosBitrix: 200 com error_description vira erro legivel", async () => {
  const fetchImpl = (() =>
    Promise.resolve(
      new Response(JSON.stringify({ error: "expired_token", error_description: "Token expired" }), { status: 200 }),
    )) as typeof fetch;

  const busca = await buscarUsuariosBitrix({
    ids: [5],
    token: { access_token: "tok", domain: "empresa.bitrix24.com.br" },
    env: () => undefined,
    fetchImpl,
  });

  assertEquals(busca.contatos, []);
  assert(busca.erro?.includes("Token expired"));
});

Deno.test("resolverColaboradoresParaZapp: sem token ainda responde, marcando todos como faltando", async () => {
  const supabase = {
    from: () => ({ select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }),
  };

  const resolucao = await resolverColaboradoresParaZapp({ supabase, ids: [11], token: null });
  assertEquals(resolucao.destinos, []);
  assertEquals(resolucao.faltando, [11]);
  assertEquals(resolucao.erro, "Bitrix24 not connected");
});

Deno.test("buscarEspelhoColaboradores: dedup e-mail e tolera erro do banco", async () => {
  let consultados: string[] = [];
  const supabaseOk = {
    from: () => ({
      select: () => ({
        in: (_col: string, valores: string[]) => {
          consultados = valores;
          return Promise.resolve({ data: [{ nome: "Ana", email: "ana@promo.com", telefone: null, celular: "41999998888" }], error: null });
        },
      }),
    }),
  };
  const linhas = await buscarEspelhoColaboradores(supabaseOk as never, ["Ana@Promo.com", "ana@promo.com"]);
  assertEquals(consultados, ["ana@promo.com"]);
  assertEquals(linhas.length, 1);
  assertEquals(linhas[0].celular, "41999998888");

  const supabaseErro = {
    from: () => ({ select: () => ({ in: () => Promise.resolve({ data: null, error: { message: "boom" } }) }) }),
  };
  assertEquals(await buscarEspelhoColaboradores(supabaseErro as never, ["ana@promo.com"]), []);
});