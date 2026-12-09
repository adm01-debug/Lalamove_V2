import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

interface ErrorPayload {
  errorId: string;
  errorName: string;
  errorMessage: string;
  stackTrace?: string;
  componentStack?: string;
  source: 'react-boundary' | 'unhandled-error' | 'unhandled-rejection' | 'network' | 'chunk-load' | 'manual';
  severity: 'warning' | 'error' | 'critical';
  url: string;
  userAgent: string;
  appVersion: string;
  metadata?: Record<string, unknown>;
}

function generateFingerprint(name: string, message: string, stack?: string): string {
  const significantStack = stack?.split('\n').slice(0, 3).join('') ?? '';
  const raw = `${name}::${message}::${significantStack}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return `fp_${Math.abs(hash).toString(36)}`;
}

function generateErrorId(): string {
  return `ERR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

// Etapa 165: vem do `define` do vite (package.json), nao de env var -- a env
// var nunca era exportada no build e todo erro saia como 1.0.0.
const APP_VERSION = globalThis.__APP_VERSION__ ?? '1.0.0';

// Deduplication: track recently sent fingerprints
const recentErrors = new Map<string, number>();
const DEDUP_WINDOW_MS = 30_000;

function isDuplicate(fingerprint: string): boolean {
  const lastSent = recentErrors.get(fingerprint);
  if (lastSent && Date.now() - lastSent < DEDUP_WINDOW_MS) {
    return true;
  }
  recentErrors.set(fingerprint, Date.now());
  if (recentErrors.size > 100) {
    const cutoff = Date.now() - DEDUP_WINDOW_MS;
    for (const [key, time] of recentErrors) {
      if (time < cutoff) recentErrors.delete(key);
    }
  }
  return false;
}

// O upsert vive no servidor (`upsert_runtime_error`): o contador sobe de forma
// atomica e o autor e sempre `auth.uid()`, nunca o que o cliente mandar.
async function rpcInsertError(
  payload: ErrorPayload,
  fingerprint: string,
): Promise<void> {
  const { error } = await supabase.rpc('upsert_runtime_error', {
    p_error_id: payload.errorId,
    p_error_name: payload.errorName,
    p_error_message: payload.errorMessage,
    p_fingerprint: fingerprint,
    p_source: payload.source,
    p_severity: payload.severity,
    p_stack_trace: payload.stackTrace?.substring(0, 4000) ?? null,
    p_component_stack: payload.componentStack?.substring(0, 4000) ?? null,
    p_url: payload.url,
    p_user_agent: payload.userAgent,
    p_app_version: payload.appVersion,
    // A coluna é `jsonb` (tipo `Json` no client): o cast é o que garante que
    // só JSON serializável chega — o payload vem de `window.onerror`.
    p_metadata: (payload.metadata ?? {}) as Json,
  });

  if (error) {
    logger.warn('[ErrorMonitoring] upsert_runtime_error falhou:', error.message);
  }
}

async function sendError(payload: ErrorPayload): Promise<void> {
  const fingerprint = generateFingerprint(payload.errorName, payload.errorMessage, payload.stackTrace);

  if (isDuplicate(fingerprint)) return;

  try {
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    if (!session?.access_token) return;
    await rpcInsertError(payload, fingerprint);
  } catch (err) {
    logger.warn('[ErrorMonitoring] Failed to send error:', err);
  }
}

export function captureError(
  error: Error,
  options?: {
    source?: ErrorPayload['source'];
    severity?: ErrorPayload['severity'];
    componentStack?: string;
    metadata?: Record<string, unknown>;
  }
): void {
  const payload: ErrorPayload = {
    errorId: generateErrorId(),
    errorName: error.name,
    errorMessage: error.message,
    stackTrace: error.stack,
    componentStack: options?.componentStack,
    source: options?.source ?? 'manual',
    severity: options?.severity ?? 'error',
    url: window.location.href,
    userAgent: navigator.userAgent,
    appVersion: APP_VERSION,
    metadata: options?.metadata,
  };

  sendError(payload);
}

export function initErrorMonitoring(): () => void {
  const handleError = (event: ErrorEvent) => {
    const isChunkError = event.message?.includes('Loading chunk') ||
      event.message?.includes('Failed to fetch dynamically imported module');

    captureError(
      event.error ?? new Error(event.message),
      {
        source: isChunkError ? 'chunk-load' : 'unhandled-error',
        severity: isChunkError ? 'warning' : 'error',
        metadata: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
      }
    );
  };

  const handleRejection = (event: PromiseRejectionEvent) => {
    const error = event.reason instanceof Error
      ? event.reason
      : new Error(String(event.reason));

    captureError(error, {
      source: 'unhandled-rejection',
      severity: 'error',
    });
  };

  window.addEventListener('error', handleError);
  window.addEventListener('unhandledrejection', handleRejection);

  logger.info('[ErrorMonitoring] Initialized — capturing unhandled errors and rejections');

  return () => {
    window.removeEventListener('error', handleError);
    window.removeEventListener('unhandledrejection', handleRejection);
  };
}
