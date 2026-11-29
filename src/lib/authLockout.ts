import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';

export interface LockoutResposta {
  is_locked: boolean;
  remaining_seconds: number;
  attempt_count: number;
  is_ip_blocked: boolean;
  block_reason: string | null;
}

/**
 * O IP do chamador so o servidor conhece. Esta edge le `x-forwarded-for` e
 * repassa o endereco real as RPCs de lockout - sem ela o limite por IP
 * (`blocked_ips`, 20 tentativas/hora) nunca era acionado (etapa 123 / M-044).
 */
export async function chamarLockout(
  action: 'check' | 'record' | 'clear',
  email: string,
  userAgent?: string,
): Promise<LockoutResposta | null> {
  const { data, error } = await supabase.functions.invoke('auth-lockout', {
    body: { action, email, userAgent },
  });
  if (error) {
    logger.error('Error in auth-lockout (' + action + '):', error);
    return null;
  }
  return (data as LockoutResposta) ?? null;
}
