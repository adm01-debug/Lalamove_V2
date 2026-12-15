/**
 * Etapa 43 — os payloads que o front monta passam no schema da propria edge.
 *
 * Nada aqui roda em producao: `schemas.generated.ts` e o registro inteiro
 * (~16 KB gzip) e por isso NAO entra no bundle do app — este teste e o unico
 * consumidor, junto de `fixtures.test.ts`. O ganho e o mesmo de validar em
 * runtime (o contrato virou campo obrigatorio -> teste vermelho no CI) sem
 * custo de bundle.
 */
import { describe, expect, it } from 'vitest';
import { payloadTestNotification } from '@/hooks/useTestNotification';
import { payloadTestWhatsApp } from '@/hooks/useMessaging';
import { getSchema } from './schemas.generated';

const aceita = (payload: unknown) =>
  getSchema('test-notification', 'v2').safeParse(payload).success;

describe('payloads do formulario de notificacao (etapa 43)', () => {
  it('teste de WhatsApp pelo painel passa no contrato', () => {
    expect(aceita(payloadTestWhatsApp('5511999999999'))).toBe(true);
  });

  it('teste de WhatsApp com tipo de alerta escolhido passa no contrato', () => {
    expect(aceita(payloadTestWhatsApp('5511999999999', 'PEDIDO_ATRASADO'))).toBe(true);
  });

  it('todos os canais que o hook de teste usa existem no enum do contrato', () => {
<<<<<<< HEAD
    const canais = ['whatsapp', 'email', 'slack', 'bitrix24', 'zapp_grupo', 'n8n'] as const;
=======
    const canais = ['whatsapp', 'email', 'slack', 'n8n'] as const;
>>>>>>> origin/main
    for (const channel of canais) {
      expect(
        aceita(payloadTestNotification({ channel, alertType: 'TESTE_PAINEL' })),
        `canal ${channel} fora do contrato`,
      ).toBe(true);
    }
  });

  it('teste com webhook passa, e webhook que nao e URL nao passa', () => {
    expect(
      aceita(
        payloadTestNotification({
          channel: 'n8n',
          alertType: 'TESTE_PAINEL',
          webhookUrl: 'https://n8n.exemplo.com/webhook/abc',
        }),
      ),
    ).toBe(true);
    expect(
      aceita(
        payloadTestNotification({
          channel: 'n8n',
          alertType: 'TESTE_PAINEL',
          webhookUrl: 'nao-e-url',
        }),
      ),
    ).toBe(false);
  });

  it('o schema reprova o que o formulario tem de barrar antes de enviar', () => {
    // Prova de que a fixture invalida reprova igual nas duas pontas: estes sao
    // os mesmos casos que `supabase/functions/_shared/contract.test.ts` roda.
    expect(aceita(payloadTestNotification({ channel: 'email', alertType: '' }))).toBe(false);
    expect(aceita(payloadTestNotification({ channel: 'pombo' as never, alertType: 'X' }))).toBe(
      false,
    );
  });
});
