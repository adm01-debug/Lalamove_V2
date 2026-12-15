import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

<<<<<<< HEAD
export type TestNotificationChannel =
  | 'whatsapp'
  | 'email'
  | 'slack'
  | 'bitrix24'
  | 'zapp_grupo'
  | 'n8n';
=======
export type TestNotificationChannel = 'whatsapp' | 'email' | 'slack' | 'n8n';
>>>>>>> origin/main

export interface TestNotificationParams {
  channel: TestNotificationChannel;
  alertType: string;
  recipients?: string[];
  webhookUrl?: string;
}

/**
 * Payload que o formulario manda para a edge `test-notification`.
 *
 * Extraido do hook (etapa 43) para `src/contracts/formularios.test.ts` validar
 * este objeto contra o schema real da edge — assim, se o contrato ganhar um
 * campo obrigatorio, o teste fica vermelho em vez de o operador levar um 422
 * em producao. Fica puro de proposito: nenhum zod entra no bundle por isso.
 */
export function payloadTestNotification(params: TestNotificationParams): TestNotificationParams {
  return params;
}

async function testNotification(params: TestNotificationParams): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke('test-notification', {
    body: payloadTestNotification(params),
  });

  if (error) {
    throw new Error(error.message || 'Erro ao testar notificação');
  }

  return data;
}

export function useTestNotification() {
  return useMutation({
    mutationFn: testNotification,
    onSuccess: (data) => {
      if (data.success) {
        toast.success('Teste enviado com sucesso!', {
          description: data.message,
        });
      } else {
        toast.warning('Teste executado', {
          description: data.message,
        });
      }
    },
    onError: (error: Error) => {
      toast.error('Erro ao testar notificação', {
        description: error.message,
      });
    },
  });
}
