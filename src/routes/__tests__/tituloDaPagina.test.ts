import { describe, it, expect } from 'vitest';
import { routeConfig, tituloDaPagina } from '../route-config';

// Item 604: titulo/subtitulo do cabecalho vem do mesmo registro das rotas,
// nao mais de uma tabela paralela no AppLayout.
describe('tituloDaPagina — fonte unica em route-config (item 604)', () => {
  it('nenhuma rota cai no titulo padrao Dashboard', () => {
    const semTitulo = routeConfig.filter((r) => tituloDaPagina(r.path).title === 'Dashboard').map((r) => r.path);
    expect(semTitulo).toEqual(['/']);
  });

  it('alias /dashboard devolve o mesmo titulo e subtitulo da raiz', () => {
    expect(tituloDaPagina('/dashboard')).toEqual(tituloDaPagina('/'));
  });

  it('preserva os titulos proprios que o menu abrevia', () => {
    expect(tituloDaPagina('/alert-configurations').title).toBe('Configurações de Alertas');
    expect(tituloDaPagina('/profile').title).toBe('Meu Perfil');
    expect(tituloDaPagina('/notification-history').title).toBe('Histórico de Notificações');
  });

  it('rota fora do menu usa o rotulo do proprio registro', () => {
    expect(tituloDaPagina('/cache-status').title).toBe('Cache');
    expect(tituloDaPagina('/system-health-expanded').title).toBe('Saúde Detalhada');
  });

  it('rota desconhecida ainda tem fallback seguro', () => {
    expect(tituloDaPagina('/nao-existe')).toEqual({ title: 'Dashboard' });
  });
});
