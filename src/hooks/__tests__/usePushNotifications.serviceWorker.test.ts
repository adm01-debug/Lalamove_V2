import { beforeAll } from 'vitest';
beforeAll(() => { vi.setConfig({ testTimeout: 15000 }); });
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// DT-28: o alerta critico tem que sair pelo service worker
// (`registration.showNotification`), que e o unico caminho que o Android/Chrome
// honram com o app em segundo plano. `new Notification(...)` so funciona com a
// aba aberta e em primeiro plano — e o app ficava mudo justamente quando o
// celular esta bloqueado.

const showNotificationMock = vi.fn().mockResolvedValue(undefined);
const getRegistrationMock = vi.fn();

// O horario de silencio e decidido por `new Date().getHours()`: sem relogio fixo
// o teste depende da hora da maquina. A janela usada abaixo vai de 0 a 23 e o
// fim e exclusivo (`now < endHour`), entao as 23h o teste caia — 1 hora por dia
// de CI vermelho sem nenhum codigo errado. Fixar a hora *local* (e nao um
// instante em UTC) mantem o teste valido em qualquer fuso.
const HORA_LOCAL_DO_TESTE = 10;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const agora = new Date();
  agora.setHours(HORA_LOCAL_DO_TESTE, 0, 0, 0);
  vi.setSystemTime(agora);
  localStorage.clear();
  showNotificationMock.mockClear();
  getRegistrationMock.mockReset();
  vi.stubGlobal('Notification', class {
    static permission = 'granted';
    static requestPermission = vi.fn().mockResolvedValue('granted');
    onclick: (() => void) | null = null;
    close = vi.fn();
    constructor() {
      throw new Error('new Notification() nao deveria ser usado com service worker ativo');
    }
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: getRegistrationMock, ready: Promise.resolve({}) },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mensagemPadrao = {
  title: 'Alerta critico',
  body: 'Motorista em risco',
  data: { type: 'alert', priority: 'CRITICAL', alertId: 'abc' },
};

describe('showNotification usa o service worker', () => {
  it('entrega pelo registration e manda rota + prioridade no payload', async () => {
    getRegistrationMock.mockResolvedValue({ showNotification: showNotificationMock });
    const { showNotification } = await import('../usePushNotifications');

    await showNotification(mensagemPadrao);

    expect(showNotificationMock).toHaveBeenCalledTimes(1);
    const [titulo, opcoes] = showNotificationMock.mock.calls[0];
    expect(titulo).toBe('Alerta critico');
    expect(opcoes.body).toBe('Motorista em risco');
    expect(opcoes.data.url).toBe('/alerts');
    expect(opcoes.data.priority).toBe('CRITICAL');
    expect(opcoes.requireInteraction).toBe(true);
  });

  it('cai na janela quando nao ha service worker registrado', async () => {
    getRegistrationMock.mockResolvedValue(undefined);
    vi.stubGlobal('Notification', class {
      static permission = 'granted';
      static requestPermission = vi.fn().mockResolvedValue('granted');
      onclick: (() => void) | null = null;
      close = vi.fn();
    });
    const { showNotification } = await import('../usePushNotifications');

    const resultado = await showNotification(mensagemPadrao);

    expect(showNotificationMock).not.toHaveBeenCalled();
    expect(resultado).toBeInstanceOf(Notification);
  });

  it('nao mostra nada durante o horario de silencio, exceto critico', async () => {
    getRegistrationMock.mockResolvedValue({ showNotification: showNotificationMock });
    localStorage.setItem('notification_quiet_hours', JSON.stringify({
      enabled: true,
      startHour: 0,
      endHour: 23,
    }));
    const { showNotification } = await import('../usePushNotifications');

    await showNotification({ title: 'Comum', body: 'x', data: { type: 'alert', priority: 'MEDIUM' } });
    expect(showNotificationMock).not.toHaveBeenCalled();

    await showNotification(mensagemPadrao);
    expect(showNotificationMock).toHaveBeenCalledTimes(1);
  });
});
