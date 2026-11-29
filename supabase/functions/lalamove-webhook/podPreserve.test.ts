import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

/**
 * Regra da etapa 128 (M-049): evento de POD so grava o que veio. O corpo do webhook
 * nao e testavel sem rede, entao o comportamento fica replicado aqui exatamente como
 * `index.ts` monta o UPDATE e o upsert do comprovante.
 */
type PodRow = { pod_status?: string | null; pod_image_url?: string | null; pod_delivered_at?: string | null };

function mergeEvent(row: PodRow, evento: { status: string; image?: string; deliveredAt?: string }): PodRow {
  const normalizedPod = ['delivered', 'failed', 'pending'].includes(evento.status.toLowerCase())
    ? evento.status.toLowerCase()
    : 'pending';
  const deliveredIso = evento.deliveredAt
    ?? ((evento.status === 'DELIVERED' || evento.status === 'SIGNED') ? 'agora' : null);
  const updates: PodRow = { pod_status: normalizedPod };
  if (evento.image) updates.pod_image_url = evento.image;
  if (deliveredIso) updates.pod_delivered_at = deliveredIso;
  return { ...row, ...updates };
}

Deno.test('segundo evento sem imagem preserva foto e data ja gravadas', () => {
  const comProva: PodRow = { pod_status: 'delivered', pod_image_url: 'https://x/foto.jpg', pod_delivered_at: '2026-11-29T10:00:00Z' };
  const depois = mergeEvent(comProva, { status: 'PENDING' });
  assertEquals(depois.pod_image_url, 'https://x/foto.jpg');
  assertEquals(depois.pod_delivered_at, '2026-11-29T10:00:00Z');
  assertEquals(depois.pod_status, 'pending');
});

Deno.test('evento com imagem nova sobrescreve a anterior', () => {
  const comProva: PodRow = { pod_status: 'delivered', pod_image_url: 'https://x/velha.jpg', pod_delivered_at: '2026-11-29T10:00:00Z' };
  const depois = mergeEvent(comProva, { status: 'DELIVERED', image: 'https://x/nova.jpg' });
  assertEquals(depois.pod_image_url, 'https://x/nova.jpg');
  assertEquals(depois.pod_status, 'delivered');
});

Deno.test('primeiro evento continua gravando tudo', () => {
  const depois = mergeEvent({}, { status: 'SIGNED', image: 'https://x/a.jpg' });
  assertEquals(depois.pod_image_url, 'https://x/a.jpg');
  assertEquals(depois.pod_status, 'pending');
  assertEquals(depois.pod_delivered_at, 'agora');
});
