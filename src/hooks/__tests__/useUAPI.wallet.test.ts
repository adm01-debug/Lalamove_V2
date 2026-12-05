import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('saldo da UAPI (etapa 208)', () => {
  it('existe uma única implementação de useWalletBalance', () => {
    const useLalamove = ler('src/hooks/useLalamove.ts');
    const useUAPI = ler('src/hooks/useUAPI.ts');

    // A implementação mora em useLalamove (chave ['llm','wallet'], respeita
    // isLalamoveConfigured) e é reexportada. Duas implementações = dois caches
    // para a mesma conta, mostrando valores diferentes em duas telas.
    expect(useLalamove).toContain('export function useWallet');
    expect(useUAPI).not.toMatch(/export function useWalletBalance/);
    expect(useUAPI).toContain("export { useWalletBalance } from './useLalamove'");
    expect(useUAPI).not.toContain("'uapi', 'wallet'");
  });

  it('a tela lê o campo que o hook único devolve', () => {
    const page = ler('src/pages/UAPISettingsPage.tsx');
    const useLalamove = ler('src/hooks/useLalamove.ts');

    // useWallet => parseWallet(d) => { cents, formatted } (lalamoveUapiPayload.ts)
    expect(useLalamove).toContain('parseWallet(d)');
    expect(page).toContain('wallet?.formatted');
    expect(page).not.toContain('wallet?.balanceFormatted');
  });
});
