import { beforeEach, describe, expect, it } from 'vitest';
import { isExternalDataEnabled, setExternalDataEnabled } from './external-data-config';

describe('external-data-config', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('libera o cadastro externo por padrão', () => {
    expect(isExternalDataEnabled()).toBe(true);
  });

  it('respeita o desligamento explícito na chave nova', () => {
    setExternalDataEnabled(false);
    expect(isExternalDataEnabled()).toBe(false);
  });

  it('volta a liberar quando religado', () => {
    setExternalDataEnabled(false);
    setExternalDataEnabled(true);
    expect(isExternalDataEnabled()).toBe(true);
  });

  it('mantém o desligamento gravado pela chave herdada do Bitrix', () => {
    localStorage.setItem('bitrix24_configured', 'false');
    expect(isExternalDataEnabled()).toBe(false);
  });

  it('gravar a chave nova aposenta a herdada', () => {
    localStorage.setItem('bitrix24_configured', 'false');
    setExternalDataEnabled(true);
    expect(isExternalDataEnabled()).toBe(true);
    expect(localStorage.getItem('bitrix24_configured')).toBeNull();
  });
});
