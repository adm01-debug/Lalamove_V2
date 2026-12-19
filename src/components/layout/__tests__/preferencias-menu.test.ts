import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAVE_CATEGORIAS_ABERTAS,
  CHAVE_MENU_RECOLHIDO,
  lerCategoriasAbertas,
  lerMenuRecolhido,
  lerPreferenciaTablet,
  salvarCategoriasAbertas,
  salvarMenuRecolhido,
  salvarPreferenciaTablet,
} from '@/components/layout/preferencias-menu';

describe('preferencias-menu (itens 621 e 622)', () => {
  beforeEach(() => localStorage.clear());

  it('sem nada gravado, usa o padrao aberto e Principal expandida', () => {
    expect(lerMenuRecolhido()).toBe(false);
    expect(lerCategoriasAbertas()).toEqual(['main']);
  });

  it('guarda e devolve o menu recolhido', () => {
    salvarMenuRecolhido(true);
    expect(localStorage.getItem(CHAVE_MENU_RECOLHIDO)).toBe('1');
    expect(lerMenuRecolhido()).toBe(true);
    salvarMenuRecolhido(false);
    expect(lerMenuRecolhido()).toBe(false);
  });

  it('preferencia do tablet e tri-estado: sem escolha devolve null (padrao recolhido)', () => {
    expect(lerPreferenciaTablet()).toBeNull();
    salvarPreferenciaTablet(false);
    expect(lerPreferenciaTablet()).toBe(false);
    salvarPreferenciaTablet(true);
    expect(lerPreferenciaTablet()).toBe(true);
    expect(lerMenuRecolhido()).toBe(false);
  });

  it('guarda categorias abertas sem duplicar e descarta id desconhecido', () => {
    salvarCategoriasAbertas(['main', 'operations']);
    expect(JSON.parse(localStorage.getItem(CHAVE_CATEGORIAS_ABERTAS) || '[]')).toEqual(['main', 'operations']);
    expect(lerCategoriasAbertas()).toEqual(['main', 'operations']);

    localStorage.setItem(CHAVE_CATEGORIAS_ABERTAS, JSON.stringify(['main', 'operations', 'main', 'nao-existe', 7]));
    expect(lerCategoriasAbertas()).toEqual(['main', 'operations']);
  });

  it('aceita lista vazia (usuario fechou todas as categorias)', () => {
    salvarCategoriasAbertas([]);
    expect(lerCategoriasAbertas()).toEqual([]);
  });

  it('JSON corrompido ou localStorage indisponivel cai no padrao sem lancar', () => {
    localStorage.setItem(CHAVE_CATEGORIAS_ABERTAS, '{corrompido');
    expect(lerCategoriasAbertas()).toEqual(['main']);

    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    expect(lerMenuRecolhido()).toBe(false);
    expect(lerCategoriasAbertas()).toEqual(['main']);
    expect(() => salvarMenuRecolhido(true)).not.toThrow();
    expect(() => salvarCategoriasAbertas(['main', 'operations'])).not.toThrow();
    getItem.mockRestore();
    setItem.mockRestore();
  });
});
