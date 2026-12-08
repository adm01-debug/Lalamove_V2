export const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCents(cents: number): string {
  return brl.format((cents ?? 0) / 100);
}

export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR');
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
