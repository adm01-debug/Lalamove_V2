import { assert, assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { chaveDaCorrida, recusaDefinitiva, travaDoTeto } from "./tetoDaCorrida.ts";

const cotacao = (total: string) => ({
  serviceType: 'MOTORCYCLE',
  priceBreakdown: { total },
  stops: [
    { stopId: 'a', coordinates: { lat: '-23.5613', lng: '-46.6558' } },
    { stopId: 'b', coordinates: { lat: '-23.5505', lng: '-46.6333' } },
  ],
});
const pedida = (total: string) => ({
  cotacao: cotacao(total), quotationId: 'q1', solicitanteId: 'u1', scheduleAt: null, metadata: undefined,
});

/** Mesmo corte do banco, so para dirigir a borda; o corte real e provado em supabase/tests. */
async function corridas(total: string, linha?: Record<string, unknown>, consumo = 'ok') {
  let chamadas = 0;
  const trava = await travaDoTeto({ rpc: (nome, args) => Promise.resolve({
    error: null,
    data: nome === 'corrida_avaliar_teto'
      ? [linha ?? { status: Number(args.p_valor) > 150 ? 'pendente' : 'direto', aprovacao_id: 'ap1' }]
      : [{ resultado: consumo }],
  }) }, pedida(total));
  if (trava.liberada) chamadas++; // o createOrder da borda so roda aqui
  return { trava, chamadas };
}

Deno.test('E407: 150,00 chama; 150,01 fica pendente com zero chamadas', async () => {
  assertEquals((await corridas('150.00')).chamadas, 1);
  const acima = await corridas('150.01');
  assertEquals(acima.chamadas, 0);
  assert(!acima.trava.liberada);
  assertEquals([acima.trava.http, acima.trava.corpo.code], [202, 'CORRIDA_AGUARDANDO_APROVACAO']);
});

Deno.test('E407: recusada, resposta desconhecida e aprovacao ja usada nao chamam', async () => {
  assertEquals((await corridas('200', { status: 'recusada' })).chamadas, 0);
  assertEquals((await corridas('200', { status: 'consumida', aprovacao_id: 'ap1' })).chamadas, 0);
  assertEquals((await corridas('200', { status: 'aprovada', aprovacao_id: 'ap1' }, 'consumida')).chamadas, 0);
  assertEquals((await corridas('200', { status: 'aprovada', aprovacao_id: 'ap1' })).chamadas, 1);
});

Deno.test('E407: sem valor ou com banco fora, nao chama', async () => {
  const semValor = await travaDoTeto({ rpc: () => { throw new Error('nao deveria consultar'); } }, pedida(''));
  assertEquals(!semValor.liberada && semValor.http, 409);
  const bancoFora = await travaDoTeto({ rpc: () => Promise.resolve({ data: null, error: { message: 'x' } }) }, pedida('80'));
  assertEquals(!bancoFora.liberada && bancoFora.http, 503);
});

Deno.test('E407: a chave sobrevive a recotacao e muda com outra rota ou solicitante', async () => {
  const recotada = { ...cotacao('200'), quotationId: 'outra', stops: cotacao('200').stops.map((s) => ({ ...s, stopId: 'z' })) };
  const base = await chaveDaCorrida(cotacao('200'), 'u1', null);
  assertEquals(await chaveDaCorrida(recotada, 'u1', null), base);
  assertNotEquals(await chaveDaCorrida(cotacao('200'), 'u2', null), base);
  assertNotEquals(await chaveDaCorrida({ ...cotacao('200'), stops: [] }, 'u1', null), base);
});

Deno.test('E407: so recusa definitiva da Lalamove devolve a aprovacao', () => {
  assert(recusaDefinitiva({ error: 'x', status: 422 }));
  for (const status of [200, 408, 500, 0]) assert(!recusaDefinitiva({ error: status === 200 ? undefined : 'x', status }));
});
