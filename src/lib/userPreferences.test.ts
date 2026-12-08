import { describe, it, expect } from 'vitest';
import {
  normalizarPreferencias,
  mesclarPreferencias,
  preferenciasLocais,
  aplicarPreferenciasNoNavegador,
  CHAVE_IDIOMA,
} from './userPreferences';

function memoria(inicial: Record<string, string> = {}) {
  const dados: Record<string, string> = { ...inicial };
  return {
    getItem: (k: string) => dados[k] ?? null,
    setItem: (k: string, v: string) => {
      dados[k] = v;
    },
    dados,
  };
}

describe('preferencias do usuario no servidor (etapa 154)', () => {
  it('descarta modo de tema invalido vindo do banco', () => {
    const r = normalizarPreferencias({ theme: { mode: 'neon', schedule: {} } });
    expect(r.theme).toBeUndefined();
  });

  it('mantem idioma suportado e ignora idioma desconhecido', () => {
    expect(normalizarPreferencias({ language: 'es' }).language).toBe('es');
    expect(normalizarPreferencias({ language: 'xx' }).language).toBeUndefined();
  });

  it('preserva chave desconhecida, para outra tela nao perder o ajuste', () => {
    const r = normalizarPreferencias({ modoCompacto: true });
    expect(r).toMatchObject({ modoCompacto: true });
  });

  it('servidor vence o navegador na mesclagem', () => {
    const r = mesclarPreferencias(
      { theme: { mode: 'dark', schedule: { enabled: false, darkModeStart: '18:00', darkModeEnd: '06:00', useSystemTheme: true } } },
      { language: 'en' },
    );
    expect(r.theme?.mode).toBe('dark');
    expect(r.language).toBe('en');
  });

  it('le o idioma do navegador e aplica de volta', () => {
    const storage = memoria({ [CHAVE_IDIOMA]: 'es' });
    expect(preferenciasLocais(storage as unknown as Storage).language).toBe('es');

    const destino = memoria();
    aplicarPreferenciasNoNavegador({ language: 'en' }, destino as unknown as Storage);
    expect(destino.dados[CHAVE_IDIOMA]).toBe('en');
  });
});
