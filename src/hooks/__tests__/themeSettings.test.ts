// Etapa 243 (M-119): o tema "agendado" sumia ao sair da tela de preferencias
// porque dois hooks escreviam a classe `dark` com chaves diferentes.
import { describe, it, expect } from 'vitest';
import {
  LEGACY_THEME_KEY,
  THEME_KEY,
  defaultSchedule,
  isInDarkModeSchedule,
  lerThemeState,
  resolverTema,
  salvarThemeState,
} from '../themeSettings';

function storage(inicial: Record<string, string>) {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => mapa.set(k, v),
    mapa,
  };
}

describe('etapa 243 — migracao da chave legada', () => {
  it('le o objeto de theme-settings (mode + schedule), nao a string', () => {
    const s = storage({
      [LEGACY_THEME_KEY]: JSON.stringify({
        mode: 'scheduled',
        schedule: { enabled: true, darkModeStart: '20:00', darkModeEnd: '05:00', useSystemTheme: true },
      }),
    });
    const estado = lerThemeState(s);
    expect(estado.mode).toBe('scheduled');
    expect(estado.schedule.enabled).toBe(true);
    expect(estado.schedule.darkModeStart).toBe('20:00');
    expect(estado.schedule.darkModeEnd).toBe('05:00');
  });

  it('JSON corrompido na chave legada cai para a chave global', () => {
    const s = storage({ [LEGACY_THEME_KEY]: '{nao-e-json', [THEME_KEY]: 'dark' });
    expect(lerThemeState(s).mode).toBe('dark');
  });

  it('sem nada salvo comeca em auto', () => {
    expect(lerThemeState(storage({})).mode).toBe('auto');
  });

  it('modo invalido no legado nao apaga o agendamento ja lido', () => {
    const s = storage({ [LEGACY_THEME_KEY]: JSON.stringify({ mode: 'rovo', schedule: { enabled: true } }) });
    const estado = lerThemeState(s);
    expect(estado.mode).toBe('auto');
    expect(estado.schedule.darkModeStart).toBe(defaultSchedule.darkModeStart);
  });

  it('salva nas duas chaves para manter os consumidores antigos', () => {
    const s = storage({});
    salvarThemeState({ mode: 'scheduled', schedule: { ...defaultSchedule, enabled: true } }, s);
    expect(s.mapa.get(THEME_KEY)).toBe('scheduled');
    expect(JSON.parse(s.mapa.get(LEGACY_THEME_KEY)!).mode).toBe('scheduled');
  });
});

describe('etapa 243 — janela agendada', () => {
  const as = (h: number, m = 0) => new Date(2026, 11, 3, h, m);

  it('janela que atravessa a meia-noite', () => {
    expect(isInDarkModeSchedule('18:00', '06:00', as(19))).toBe(true);
    expect(isInDarkModeSchedule('18:00', '06:00', as(5, 59))).toBe(true);
    expect(isInDarkModeSchedule('18:00', '06:00', as(6))).toBe(false);
    expect(isInDarkModeSchedule('18:00', '06:00', as(12))).toBe(false);
  });

  it('janela dentro do mesmo dia', () => {
    expect(isInDarkModeSchedule('09:00', '17:00', as(10))).toBe(true);
    expect(isInDarkModeSchedule('09:00', '17:00', as(18))).toBe(false);
  });

  it('modo agendado usa a janela, nao o sistema', () => {
    const estado = { mode: 'scheduled' as const, schedule: { ...defaultSchedule, enabled: true } };
    expect(resolverTema(estado, 'light', as(20))).toBe('dark');
    expect(resolverTema(estado, 'dark', as(12))).toBe('light');
  });

  it('agendado sem habilitar cai no sistema em vez de travar', () => {
    const estado = { mode: 'scheduled' as const, schedule: { ...defaultSchedule, enabled: false } };
    expect(resolverTema(estado, 'dark', as(12))).toBe('dark');
  });
});
