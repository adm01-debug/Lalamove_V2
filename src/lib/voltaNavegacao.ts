/**
 * Item 609 (UX-033): o Voltar envia `state.via = 'back'` para a tela de
 * destino saber que a visita e uma volta e reaproveitar os dados em cache em
 * vez de refazer a requisicao do zero.
 */
export interface EstadoVolta {
  via: 'back';
}

export const ESTADO_VOLTA: EstadoVolta = { via: 'back' };

export function ehVolta(state: unknown): boolean {
  if (!state || typeof state !== 'object') return false;
  return (state as { via?: unknown }).via === 'back';
}

/**
 * Le a marca de volta da entrada atual do historico. O BrowserRouter guarda o
 * `location.state` em `history.state.usr`, entao o QueryClient consegue saber
 * se a montagem atual veio de um Voltar sem depender de contexto React.
 */
export function estaVoltandoNoNavegador(): boolean {
  if (typeof window === 'undefined') return false;
  const historico = window.history.state as { usr?: unknown } | null;
  return ehVolta(historico?.usr);
}
