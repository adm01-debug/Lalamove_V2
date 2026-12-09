import { formatCurrency, formatDateTime as formatDateTimeBase } from '@/lib/format';

export function formatCents(cents: number): string {
  return formatCurrency((cents ?? 0) / 100);
}

export function formatDateTime(value: string | null): string {
  return formatDateTimeBase(value);
}

export const PREVIEW_VALUES: Record<string, string> = {
  driver_name: 'João',
  customer_name: 'Maria',
  order_code: 'LM-1234',
  pickup_address: 'Rua A, 100',
  delivery_address: 'Av. B, 200',
  eta_minutes: '12',
  company_name: 'Promo Brindes',
};

export const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  queued: 'secondary',
  sent: 'outline',
  delivered: 'default',
  read: 'default',
  failed: 'destructive',
  suppressed: 'secondary',
  expired: 'outline',
};
