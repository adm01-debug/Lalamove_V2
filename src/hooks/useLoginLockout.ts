import { logger } from '@/utils/logger';
import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface LockoutStatus {
  isLocked: boolean;
  remainingSeconds: number;
  attemptCount: number;
}

type GuardAction = 'check' | 'record' | 'clear';

/**
 * Etapa 123: o IP do login só existe no servidor.
 *
 * O navegador não conhece o próprio IP público, então o front pedia o lockout
 * passando `p_ip_address: undefined` e o freio por IP (20 tentativas) e a
 * detecção de "mesmo IP, muitos e-mails" nunca ligavam. A edge `login-guard`
 * lê o IP do header `x-forwarded-for` e chama as RPCs v2 com ele; o valor vindo
 * do browser é ignorado lá de propósito.
 *
 * Se a edge ainda não estiver publicada no projeto (function ausente ou
 * projeto sem functions), cai na RPC direta, que continua protegendo por
 * e-mail — exatamente o comportamento anterior, nunca menos.
 */
async function callGuard(action: GuardAction, email: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabase.functions.invoke('login-guard', {
    body: { action, email },
  });

  if (!error && data && typeof data === 'object' && !(data as { error?: string }).error) {
    return data as Record<string, unknown>;
  }

  return null;
}

function toStatus(raw: Record<string, unknown> | null, secondsKey: 'remaining_seconds' | 'lockout_seconds'): LockoutStatus {
  if (!raw) return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
  return {
    isLocked: Boolean(raw.is_locked),
    remainingSeconds: Number(raw[secondsKey] ?? 0),
    attemptCount: Number(raw.attempt_count ?? 0),
  };
}

export function useLoginLockout() {
  const [lockoutStatus, setLockoutStatus] = useState<LockoutStatus>({
    isLocked: false,
    remainingSeconds: 0,
    attemptCount: 0,
  });

  const checkLockout = useCallback(async (email: string): Promise<LockoutStatus> => {
    try {
      // v2: além do lockout por e-mail, considera bloqueio/rate-limit por IP.
      const guarded = await callGuard('check', email);
      if (guarded) {
        const status = toStatus(guarded, 'remaining_seconds');
        setLockoutStatus(status);
        return status;
      }

      const { data, error } = await supabase.rpc('check_login_lockout_v2', {
        p_email: email,
      });

      if (error) {
        logger.error('Error checking lockout:', error);
        return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
      }

      const result = data?.[0] || { is_locked: false, remaining_seconds: 0, attempt_count: 0 };
      const status = toStatus(result as Record<string, unknown>, 'remaining_seconds');

      setLockoutStatus(status);
      return status;
    } catch (err) {
      logger.error('Error checking lockout:', err);
      return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
    }
  }, []);

  const recordFailedAttempt = useCallback(async (email: string): Promise<LockoutStatus> => {
    try {
      // v2: rate-limit progressivo + detecção de atividade suspeita por IP.
      const guarded = await callGuard('record', email);
      if (guarded) {
        const status = toStatus(guarded, 'lockout_seconds');
        setLockoutStatus(status);
        return status;
      }

      const { data, error } = await supabase.rpc('record_failed_login_v2', {
        p_email: email,
      });

      if (error) {
        logger.error('Error recording failed attempt:', error);
        return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
      }

      const result = data?.[0] || { is_locked: false, lockout_seconds: 0, attempt_count: 0 };
      const status = toStatus(result as Record<string, unknown>, 'lockout_seconds');

      setLockoutStatus(status);
      return status;
    } catch (err) {
      logger.error('Error recording failed attempt:', err);
      return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
    }
  }, []);

  const clearAttempts = useCallback(async (email: string): Promise<void> => {
    try {
      // Só o servidor zera o histórico: a RPC foi revogada para sessão de
      // usuário (migration 20261218090000). Chamar o fallback daqui daria
      // 42501 toda vez e, se um dia a permissão voltasse, o próprio login
      // bem-sucedido limparia as falhas anteriores.
      const guarded = await callGuard('clear', email);
      if (!guarded) {
        logger.warn('Login guard indisponível: histórico de falhas não foi zerado no servidor.');
      }
      setLockoutStatus({ isLocked: false, remainingSeconds: 0, attemptCount: 0 });
    } catch (err) {
      logger.error('Error clearing attempts:', err);
    }
  }, []);

  const formatRemainingTime = useCallback((seconds: number): string => {
    if (seconds < 60) {
      return `${seconds} segundo${seconds !== 1 ? 's' : ''}`;
    }
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} minuto${minutes !== 1 ? 's' : ''}`;
  }, []);

  return {
    lockoutStatus,
    checkLockout,
    recordFailedAttempt,
    clearAttempts,
    formatRemainingTime,
  };
}