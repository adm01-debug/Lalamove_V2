import { logger } from '@/utils/logger';
import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface LockoutStatus {
  isLocked: boolean;
  remainingSeconds: number;
  attemptCount: number;
}

interface LockoutRow {
  is_locked: boolean;
  remaining_seconds?: number;
  attempt_count?: number;
  lockout_seconds?: number;
}

const EMPTY_STATUS: LockoutStatus = { isLocked: false, remainingSeconds: 0, attemptCount: 0 };

/**
 * Etapa 123: as RPCs v2 do lockout recebem `p_ip_address`, mas o navegador não
 * conhece o próprio IP — e, se mandasse um, o atacante escolheria qual endereço
 * bloquear. Quem descobre o IP é a edge `login-guard`, que o lê da requisição.
 * Aqui só encaminhamos a ação; qualquer falha vira `null` e o login segue como
 * antes (proteção por e-mail), sem travar o usuário.
 */
async function callLoginGuard(
  action: 'check' | 'record' | 'clear',
  email: string,
): Promise<LockoutRow | null> {
  const { data, error } = await supabase.functions.invoke('login-guard', {
    body: { action, email },
  });

  if (error) {
    logger.error('login-guard falhou:', error);
    return null;
  }
  return (data as LockoutRow | null) ?? null;
}

export function useLoginLockout() {
  const [lockoutStatus, setLockoutStatus] = useState<LockoutStatus>({
    isLocked: false,
    remainingSeconds: 0,
    attemptCount: 0,
  });

  const checkLockout = useCallback(async (email: string): Promise<LockoutStatus> => {
    try {
      const result = await callLoginGuard('check', email);
      if (!result) {
        return EMPTY_STATUS;
      }

      const status: LockoutStatus = {
        isLocked: Boolean(result.is_locked),
        remainingSeconds: result.remaining_seconds ?? 0,
        attemptCount: result.attempt_count ?? 0,
      };

      setLockoutStatus(status);
      return status;
    } catch (err) {
      logger.error('Error checking lockout:', err);
      return EMPTY_STATUS;
    }
  }, []);

  const recordFailedAttempt = useCallback(async (email: string): Promise<LockoutStatus> => {
    try {
      const result = await callLoginGuard('record', email);
      if (!result) {
        return EMPTY_STATUS;
      }

      const status: LockoutStatus = {
        isLocked: Boolean(result.is_locked),
        remainingSeconds: result.lockout_seconds ?? 0,
        attemptCount: result.attempt_count ?? 0,
      };

      setLockoutStatus(status);
      return status;
    } catch (err) {
      logger.error('Error recording failed attempt:', err);
      return EMPTY_STATUS;
    }
  }, []);

  const clearAttempts = useCallback(async (email: string): Promise<void> => {
    try {
      await callLoginGuard('clear', email);
      setLockoutStatus(EMPTY_STATUS);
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