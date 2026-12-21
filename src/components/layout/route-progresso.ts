/**
 * Item 480: barra de progresso no topo enquanto a proxima rota (lazy) carrega.
 * Quem suspende avisa pelo fallback; quando o conteudo monta a barra fecha.
 */
export type EstadoProgresso = { ativo: boolean; valor: number };

let estado: EstadoProgresso = { ativo: false, valor: 0 };
const ouvintes = new Set<() => void>();
let avanco: ReturnType<typeof setInterval> | undefined;
let encerramento: ReturnType<typeof setTimeout> | undefined;
let atraso: ReturnType<typeof setTimeout> | undefined;

/** A barra so aparece se a troca de tela demorar mais que isso (UX-101). */
export const ATRASO_BARRA_MS = 150;

function publicar(proximo: EstadoProgresso) {
  estado = proximo;
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function iniciarProgresso() {
  if (encerramento) {
    clearTimeout(encerramento);
    encerramento = undefined;
  }
  if (avanco) clearInterval(avanco);
  if (estado.ativo || atraso) return;
  atraso = setTimeout(() => {
    atraso = undefined;
    publicar({ ativo: true, valor: 12 });
    avanco = setInterval(() => {
      if (!estado.ativo) return;
      publicar({ ativo: true, valor: Math.min(90, estado.valor + 8) });
    }, 200);
  }, ATRASO_BARRA_MS);
}

export function concluirProgresso() {
  if (atraso) {
    clearTimeout(atraso);
    atraso = undefined;
  }
  if (avanco) {
    clearInterval(avanco);
    avanco = undefined;
  }
  if (!estado.ativo) return;
  publicar({ ativo: true, valor: 100 });
  encerramento = setTimeout(() => {
    publicar({ ativo: false, valor: 0 });
    encerramento = undefined;
  }, 200);
}

export function assinarProgresso(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function lerProgresso() {
  return estado;
}
