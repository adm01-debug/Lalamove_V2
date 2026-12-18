import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyLalamoveHealth,
  isLalamoveConfigured,
  resetLalamoveConfigured,
  setLalamoveCredentialMissing,
  subscribeLalamoveConfigured,
} from '@/lib/lalamove-config';

/**
 * Item 554: a decisão de "Lalamove configurada?" deixou de vir do localStorage e
 * passou a vir da resposta do servidor.
 */
describe('lalamove-config — estado vindo do servidor (item 554)', () => {
  afterEach(() => resetLalamoveConfigured());

  it('começa tentando: sem resposta do servidor não esconde telas', () => {
    expect(isLalamoveConfigured()).toBe(true);
  });

  it('não usa mais o localStorage', () => {
    localStorage.setItem('lalamove_configured', 'false');
    expect(isLalamoveConfigured()).toBe(true);
    localStorage.removeItem('lalamove_configured');
  });

  it('desliga só quando o servidor diz que falta credencial', () => {
    applyLalamoveHealth('down', 'LALAMOVE_API_KEY não configurada');
    expect(isLalamoveConfigured()).toBe(false);
  });

  it.each(['ok', 'degraded', 'unknown'])(
    'continua tentando quando o status é %s',
    (status) => {
      applyLalamoveHealth(status, 'instabilidade');
      expect(isLalamoveConfigured()).toBe(true);
    },
  );

  it('não desliga por queda de rede sem menção a credencial', () => {
    applyLalamoveHealth('down', 'Connection failed');
    expect(isLalamoveConfigured()).toBe(true);
  });

  it('avisa quem assinou, uma vez por mudança real', () => {
    const espião = vi.fn();
    const cancelar = subscribeLalamoveConfigured(espião);

    setLalamoveCredentialMissing(false); // já era false: não avisa
    expect(espião).not.toHaveBeenCalled();

    setLalamoveCredentialMissing(true);
    expect(espião).toHaveBeenCalledTimes(1);

    cancelar();
    setLalamoveCredentialMissing(false);
    expect(espião).toHaveBeenCalledTimes(1);
  });
});