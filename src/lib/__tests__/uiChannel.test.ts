import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAVE_STORAGE_UI, assinarUi, publicarUi } from '../uiChannel';

class FakeBroadcastChannel {
  static instancias: FakeBroadcastChannel[] = [];
  name: string;
  private ouvintes = new Set<(evento: MessageEvent) => void>();

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instancias.push(this);
  }

  addEventListener(tipo: string, ouvinte: (evento: MessageEvent) => void) {
    if (tipo === 'message') this.ouvintes.add(ouvinte);
  }

  removeEventListener(tipo: string, ouvinte: (evento: MessageEvent) => void) {
    if (tipo === 'message') this.ouvintes.delete(ouvinte);
  }

  postMessage(dados: unknown) {
    for (const canal of FakeBroadcastChannel.instancias) {
      if (canal === this || canal.name !== this.name) continue;
      for (const ouvinte of canal.ouvintes) ouvinte({ data: dados } as MessageEvent);
    }
  }

  close() {
    this.ouvintes.clear();
  }
}

beforeEach(() => {
  FakeBroadcastChannel.instancias = [];
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('uiChannel (item 509)', () => {
  it('entrega o evento publicado a quem assina', () => {
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);

    publicarUi({ tipo: 'pedido-criado', lalamoveId: 'ABC123' });

    expect(ouvinte).toHaveBeenCalledWith({ tipo: 'pedido-criado', lalamoveId: 'ABC123' });
    parar();
  });

  it('para de entregar depois de cancelar a assinatura', () => {
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);
    parar();

    publicarUi({ tipo: 'menu-lateral', collapsed: true });

    expect(ouvinte).not.toHaveBeenCalled();
  });

  it('ignora mensagem com formato desconhecido', () => {
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);
    const canal = new BroadcastChannel('lalamove-ui') as unknown as FakeBroadcastChannel;
    canal.postMessage({ tipo: 'evento-que-nao-existe' });

    expect(ouvinte).not.toHaveBeenCalled();
    parar();
  });

  it('usa o evento storage quando BroadcastChannel nao existe', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);

    window.dispatchEvent(new StorageEvent('storage', {
      key: CHAVE_STORAGE_UI,
      newValue: JSON.stringify({ tipo: 'tema-alterado', state: { mode: 'dark', schedule: {} } }),
    }));
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'outra-chave',
      newValue: JSON.stringify({ tipo: 'menu-lateral', collapsed: true }),
    }));
    window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_STORAGE_UI, newValue: 'nao-e-json' }));

    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(ouvinte).toHaveBeenCalledWith({ tipo: 'tema-alterado', state: { mode: 'dark', schedule: {} } });
    parar();
  });

  it('publica via localStorage quando BroadcastChannel nao existe', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    publicarUi({ tipo: 'menu-lateral', collapsed: true });

    const salvo = JSON.parse(window.localStorage.getItem(CHAVE_STORAGE_UI) ?? '{}');
    expect(salvo).toMatchObject({ tipo: 'menu-lateral', collapsed: true });
  });

  it('entrega o evento de categorias abertas do menu (item 658)', () => {
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);

    publicarUi({ tipo: 'menu-categorias', ids: ['main', 'operations'] });

    expect(ouvinte).toHaveBeenCalledWith({ tipo: 'menu-categorias', ids: ['main', 'operations'] });
    parar();
  });

  it('ignora menu-categorias com ids invalidos (item 658)', () => {
    const ouvinte = vi.fn();
    const parar = assinarUi(ouvinte);
    const canal = new BroadcastChannel('lalamove-ui') as unknown as FakeBroadcastChannel;
    canal.postMessage({ tipo: 'menu-categorias', ids: 'main' });
    canal.postMessage({ tipo: 'menu-categorias', ids: [1, 2] });

    expect(ouvinte).not.toHaveBeenCalled();
    parar();
  });
});
