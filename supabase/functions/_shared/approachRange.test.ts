import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { CONTRACT_REGISTRY } from "./schemas.ts";

const base = {
  action: "order",
  quotationId: "quote-1",
  sender: { stopId: "s1", name: "Remetente", phone: "+5511999999999" },
  recipients: [{ stopId: "s2", name: "Destino", phone: "+5511988888888" }],
};

const schema = CONTRACT_REGISTRY["lalamove-api"].v1;
const parse = (metadata: Record<string, unknown>) =>
  schema.safeParse({ ...base, metadata });

Deno.test("aceita raio e ETA dentro da faixa", () => {
  const result = parse({ approachRadiusM: 500, approachEtaMin: 5 });
  if (!result.success) throw new Error(JSON.stringify(result.error.issues));
});

Deno.test("recusa raio fora da faixa", () => {
  for (const approachRadiusM of [-100, 0, 49, 5001, 100.5]) {
    const result = parse({ approachRadiusM });
    assertEquals(result.success, false, `raio ${approachRadiusM} deveria ser recusado`);
  }
});

Deno.test("recusa ETA fora da faixa", () => {
  for (const approachEtaMin of [-5, 0, 61]) {
    const result = parse({ approachEtaMin });
    assertEquals(result.success, false, `ETA ${approachEtaMin} deveria ser recusado`);
  }
});

Deno.test("metadata sem os campos continua valido", () => {
  const result = parse({ requiresPod: false });
  assert(result.success);
});
