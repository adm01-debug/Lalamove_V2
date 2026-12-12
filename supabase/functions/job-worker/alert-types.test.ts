import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ALERT_TYPES } from "./index.ts";

/**
 * Guarda de contrato entre banco e worker.
 *
 * `processChannelNotification` recusa qualquer `payload.type` fora de
 * `ALERT_TYPES`. Como o valor do payload e o `alert_type` gravado pelo
 * `claim_alert_notification`, todo valor que uma migration adiciona ao enum
 * precisa existir tambem no worker — senao o canal marcado em
 * `alert_configurations` nunca entrega (o job falha com "payload.type ausente
 * ou invalido" e o alerta fica so no painel).
 *
 * Este teste le as migrations: uma PR que crie tipo novo sem atualizar o worker
 * quebra aqui, e nao em producao.
 */
const MIGRATIONS = new URL("../../migrations/", import.meta.url);
const ADD_VALUE = /ALTER TYPE\s+(?:public\.)?alert_type\s+ADD\s+VALUE(?:\s+IF\s+NOT\s+EXISTS)?\s+'([A-Z0-9_]+)'/g;

async function valoresDoEnumNasMigrations(): Promise<Set<string>> {
  const valores = new Set<string>();
  for await (const entrada of Deno.readDir(MIGRATIONS)) {
    if (!entrada.isFile || !entrada.name.endsWith(".sql")) continue;
    const sql = await Deno.readTextFile(new URL(entrada.name, MIGRATIONS));
    for (const achado of sql.matchAll(ADD_VALUE)) valores.add(achado[1]);
  }
  return valores;
}

Deno.test("job-worker: todo valor de alert_type das migrations passa pelo filtro do canal", async () => {
  const valores = await valoresDoEnumNasMigrations();
  assert(valores.size > 0, "nenhum ADD VALUE de alert_type encontrado nas migrations");
  const faltando = [...valores].filter((valor) => !ALERT_TYPES.has(valor)).sort();
  assert(
    faltando.length === 0,
    `alert_type sem entrada em ALERT_TYPES (alert_configurations entrega em silencio): ${faltando.join(", ")}`,
  );
});