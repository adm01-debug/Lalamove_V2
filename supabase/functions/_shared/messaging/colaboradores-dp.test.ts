import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buscarColaboradoresDp,
  chaveEmail,
  planejarDestinosColaborador,
  resolverDestinosColaborador,
  type ColaboradorDp,
} from "./colaboradores-dp.ts";

function espelhoDe(...linhas: ColaboradorDp[]): Map<string, ColaboradorDp> {
  return new Map(linhas.map((l) => [String(l.email).toLowerCase(), l]));
}

Deno.test("chaveEmail nao confunde grupo @g.us com e-mail", () => {
  assertEquals(chaveEmail("Maria@Promo.com.br "), "maria@promo.com.br");
  assertEquals(chaveEmail("120363123456789012@g.us"), null);
  assertEquals(chaveEmail("5541999998888"), null);
});

Deno.test("e-mail do colaborador vira telefone do espelho do DP (celular antes do fixo)", () => {
  const espelho = espelhoDe(
    { nome: "Maria", email: "maria@promo.com.br", celular: "(41) 99999-8888", telefone: null },
    { nome: "Joao", email: "joao@promo.com.br", celular: null, telefone: "4133334444" },
  );
  const plano = planejarDestinosColaborador(
    ["MARIA@promo.com.br", "Joao@Promo.com.br"],
    espelho,
  );
  assertEquals(plano.semDestino, []);
  assertEquals(plano.destinos, [
    { tipo: "telefone", telefone: "+5541999998888", email: "maria@promo.com.br", nome: "Maria" },
    { tipo: "telefone", telefone: "+554133334444", email: "joao@promo.com.br", nome: "Joao" },
  ]);
});

Deno.test("e-mail fora do espelho ou sem telefone vira semDestino", () => {
  const espelho = espelhoDe(
    { nome: "Sem Fone", email: "semfone@promo.com.br", celular: null, telefone: null },
  );
  const plano = planejarDestinosColaborador(
    ["semfone@promo.com.br", "desconhecido@promo.com.br"],
    espelho,
  );
  assertEquals(plano.destinos, []);
  assertEquals(plano.semDestino, ["semfone@promo.com.br", "desconhecido@promo.com.br"]);
});

Deno.test("telefone direto e grupo @g.us sao aceitos; repetido e invalido sao tratados", () => {
  const plano = planejarDestinosColaborador(
    [
      "5541999998888",
      "+55 (41) 99999-8888",
      "120363123456789012@g.us",
      "123",
      "   ",
      null,
    ],
    new Map(),
  );
  assertEquals(plano.destinos, [
    { tipo: "telefone", telefone: "+5541999998888", email: null, nome: null },
    { tipo: "grupo", grupo: "120363123456789012@g.us" },
  ]);
  assertEquals(plano.semDestino, ["123"]);
});

Deno.test("e-mail e telefone da mesma pessoa nao geram dois envios", () => {
  const espelho = espelhoDe(
    { nome: "Maria", email: "maria@promo.com.br", celular: "41999998888", telefone: null },
  );
  const plano = planejarDestinosColaborador(["maria@promo.com.br", "5541999998888"], espelho);
  assertEquals(plano.destinos.length, 1);
  assertEquals(plano.destinos[0].tipo, "telefone");
  assertEquals(plano.semDestino, []);
});

Deno.test("buscarColaboradoresDp consulta ext_colaboradores so com os e-mails validos", async () => {
  const consultas: Array<{ tabela: string; colunas: string; alvos: string[] }> = [];
  const supabase = {
    from(tabela: string) {
      const registro = { tabela, colunas: "", alvos: [] as string[] };
      consultas.push(registro);
      const q = {
        select(colunas: string) {
          registro.colunas = colunas;
          return q;
        },
        in(_coluna: string, alvos: string[]) {
          registro.alvos = alvos;
          return Promise.resolve({
            data: [{ nome: "Maria", email: "maria@promo.com.br", telefone: null, celular: "41999998888" }],
            error: null,
          });
        },
      };
      return q;
    },
  };
  const espelho = await buscarColaboradoresDp(supabase, ["Maria@Promo.com.br", "xx", ""]);
  assertEquals(consultas.length, 1);
  assertEquals(consultas[0].tabela, "ext_colaboradores");
  assertEquals(consultas[0].alvos, ["maria@promo.com.br"]);
  assertEquals(espelho.get("maria@promo.com.br")?.nome, "Maria");
});

Deno.test("erro do espelho nao estoura o despacho: vira semDestino", async () => {
  const supabase = {
    from() {
      return {
        select() {
          return {
            in: () => Promise.resolve({ data: null, error: { message: "DB fora" } }),
          };
        },
      };
    },
  };
  const plano = await resolverDestinosColaborador(supabase, ["maria@promo.com.br"]);
  assertEquals(plano.destinos, []);
  assertEquals(plano.semDestino, ["maria@promo.com.br"]);
});
