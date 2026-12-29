import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { classificarEspelhos } from "./espelhos.ts";

const ok = (nome: string, count: number) => ({ nome, count, erro: null });
const falha = (nome: string) => ({ nome, count: 0, erro: "relation does not exist" });

Deno.test("todos os espelhos populados fica ok com os totais", () => {
  const r = classificarEspelhos([ok("empresas", 120), ok("contatos", 340), ok("colaboradores", 56)]);
  assertEquals(r.status, "ok");
  assertEquals(r.message, "Espelho Singu: 120 empresas · 340 contatos · 56 colaboradores");
});

Deno.test("um espelho fora do ar deixa degradado e nomeia o que falta", () => {
  const r = classificarEspelhos([ok("empresas", 120), falha("contatos"), ok("colaboradores", 56)]);
  assertEquals(r.status, "degraded");
  assertEquals(r.message, "1 de 3 espelhos indisponíveis: contatos");
});

Deno.test("todos os espelhos fora do ar fica down", () => {
  const r = classificarEspelhos([falha("empresas"), falha("contatos"), falha("colaboradores")]);
  assertEquals(r.status, "down");
  assertEquals(r.message, "Espelhos indisponíveis: empresas, contatos, colaboradores");
});

Deno.test("espelhos vazios nao passam por saudaveis", () => {
  const r = classificarEspelhos([ok("empresas", 0), ok("contatos", 0), ok("colaboradores", 0)]);
  assertEquals(r.status, "degraded");
  assertEquals(r.message, "Espelhos vazios — sincronização do Singu não populou");
});
