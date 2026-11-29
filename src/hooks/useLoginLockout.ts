import { logger } from '@/utils/logger';
import { useState, useCallback } from 'react';
import { chamarLockout } from '@/lib/authLockout';

interface LockoutStatus {
  isLocked: boolean;
  remainingSeconds: number;
  attemptCount: number;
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
      const result = await chamarLockout('check', email);
      if (!result) {
        return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
      }

      const status: LockoutStatus = {
        isLocked: result.is_locked,
        remainingSeconds: result.remaining_seconds,
        attemptCount: result.attempt_count,
      };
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
      const result = await chamarLockout('record', email, navigator.userAgent);
      if (!result) {
        return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
      }

      const status: LockoutStatus = {
        isLocked: result.is_locked,
        remainingSeconds: result.remaining_seconds,
        attemptCount: result.attempt_count,
      };
      setLockoutStatus(status);
      return status;
    } catch (err) {
      logger.error('Error recording failed attempt:', err);
      return { isLocked: false, remainingSeconds: 0, attemptCount: 0 };
    }
  }, []);

  const clearAttempts = useCallback(async (email: string): Promise<void> => {
    try {
      await chamarLockout('clear', email);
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
