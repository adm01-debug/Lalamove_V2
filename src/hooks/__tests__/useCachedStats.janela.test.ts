// Etapa 249 (M-125): "Pedidos (7d)" tem de ser a janela de 7 dias, nao as 7 linhas mais recentes.
import { describe, it, expect } from 'vitest';
import { janelaDeDias } from '../useCachedStats';

function linha(delivery_date: string, total_orders: number) {
  return { delivery_date, total_orders };
}

describe('etapa 249 — recorte por data em vez de por quantidade', () => {
  it('descarta linha antiga mesmo quando cabe nas 7 mais recentes', () => {
    // Operacao com folga: 3 dias com movimento, o 3o e de 40 dias atras.
    const dados = [
      linha('2026-12-10', 5),
      linha('2026-11-02', 8),
      linha('2026-10-31', 2),
    ];
    const janela = janelaDeDias(dados, 7, new Date('2026-12-10T12:00:00-03:00'));
    expect(janela.map((m) => m.delivery_date)).toEqual(['2026-12-10']);
    expect(janela.reduce((a, m) => a + m.total_orders, 0)).toBe(5);
  });

  it('inclui o dia de hoje e os seis anteriores', () => {
    const hoje = new Date('2026-12-10T12:00:00-03:00');
    const dados = [
      linha('2026-12-10', 1),
      linha('2026-12-04', 1), // 6 dias antes: entra
      linha('2026-12-03', 10), // 7 dias antes: fica fora
    ];
    const janela = janelaDeDias(dados, 7, hoje);
    expect(janela.map((m) => m.delivery_date)).toEqual(['2026-12-10', '2026-12-04']);
  });

  it('lista vazia devolve vazio', () => {
    expect(janelaDeDias([], 7, new Date('2026-12-10T12:00:00-03:00'))).toEqual([]);
  });
});
