import type { DriverStatus } from '@/types';

export const statusLabels: Record<DriverStatus, string> = {
  APPROVED: 'Aprovado',
  PENDING_APPROVAL: 'Pendente',
  BLOCKED: 'Bloqueado',
  WHITELIST: 'Whitelist',
  BLACKLIST: 'Blacklist',
};
