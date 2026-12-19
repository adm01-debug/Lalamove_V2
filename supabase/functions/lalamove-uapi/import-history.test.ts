import { assertEquals } from 'https://deno.land/std@0.224.0/testing/asserts.ts';
import {
  iniciarCiclo,
  lerCursor,
  MAX_PAGES_PADRAO,
  MAX_PAGES_MINIMO,
  montarCursor,
  proximoCursor,
  serviceTypeDoVeiculo,
} from './import-history.ts';

Deno.test('[historico] ids de veiculo confirmados viram service_type', () => {
  assertEquals(serviceTypeDoVeiculo(120767), 'carro');
  assertEquals(serviceTypeDoVeiculo('120767'), 'carro');
  assertEquals(serviceTypeDoVeiculo('121120'), 'carro_hatch');
  assertEquals(serviceTypeDoVeiculo(666), 'utilitario');
});

Deno.test('[historico] veiculo sem id confirmado nao inventa service_type', () => {
  assertEquals(serviceTypeDoVeiculo(null), null);
  assertEquals(serviceTypeDoVeiculo(undefined), null);
  assertEquals(serviceTypeDoVeiculo(''), null);
  assertEquals(serviceTypeDoVeiculo(999999), null);
});

Deno.test('[historico] teto de paginas cobre os 7.740 pedidos do plano', () => {
  assertEquals(MAX_PAGES_PADRAO >= MAX_PAGES_MINIMO, true);
  assertEquals(MAX_PAGES_MINIMO * 20 >= 7740, true);
});

Deno.test('[historico] cursor ausente comeca do inicio sem reimportacao', () => {
  assertEquals(iniciarCiclo(null), { lastId: '', reimportacaoCompleta: false });
});

Deno.test('[historico] cursor pela metade continua de onde parou', () => {
  const c = lerCursor({ last_id: 'abc', total_imported: 400, total_pages: 20, concluido: false });
  assertEquals(iniciarCiclo(c), { lastId: 'abc', reimportacaoCompleta: false });
});

Deno.test('[historico] ciclo concluido recomeca do inicio (upsert nao duplica)', () => {
  const c = lerCursor({ last_id: 'fim', total_imported: 7740, total_pages: 387, concluido: true });
  assertEquals(iniciarCiclo(c), { lastId: '', reimportacaoCompleta: true });
});

Deno.test('[historico] cursor corrompido e ignorado em vez de quebrar o ciclo', () => {
  assertEquals(lerCursor(null), null);
  assertEquals(lerCursor('texto'), null);
  assertEquals(lerCursor({ total_imported: 10 }), null);
});

Deno.test('[historico] montarCursor grava em snake_case o que lerCursor le', () => {
  const agora = new Date('2026-12-17T16:40:00.000Z');
  const bruto = montarCursor({
    lastId: 'l1',
    totalImported: 7,
    totalUpdated: 3,
    totalPages: 1,
    concluido: false,
    agora,
  });
  assertEquals(lerCursor(bruto), {
    lastId: 'l1',
    totalImported: 7,
    totalUpdated: 3,
    totalPages: 1,
    concluido: false,
    atualizadoEm: agora.toISOString(),
  });
});

Deno.test('[historico] is_end encerra o ciclo', () => {
  assertEquals(proximoCursor('a', { is_end: 1, last_id: 'b' }).continuar, false);
  assertEquals(proximoCursor('a', { is_end: '1', last_id: 'b' }).continuar, false);
});

Deno.test('[historico] last_id repetido encerra em vez de girar em falso', () => {
  assertEquals(proximoCursor('a', { is_end: 0, last_id: 'a' }).continuar, false);
  assertEquals(proximoCursor('a', { is_end: 0, last_id: '' }).continuar, false);
  assertEquals(proximoCursor('a', { is_end: 0, last_id: null }).continuar, false);
});

Deno.test('[historico] last_id novo segue para a proxima pagina', () => {
  assertEquals(proximoCursor('a', { is_end: 0, last_id: 'b' }), {
    continuar: true,
    proximoLastId: 'b',
  });
});
