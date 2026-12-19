import { menuCategories } from './sidebar-config';

/**
 * Itens 621 (UX-053) e 622 (UX-054): estado do menu lateral (categorias
 * abertas e menu recolhido) sobrevive ao recarregamento da pagina.
 * Qualquer falha de localStorage cai no padrao de sempre: menu aberto,
 * apenas a categoria Principal expandida.
 */
export const CHAVE_MENU_RECOLHIDO = 'lalamove:menu:recolhido';
// Etapa 185 (item 676): preferencia explicita do usuario na faixa tablet. Sem
// ela, o tablet abre com o menu recolhido (decisao 2.4 do plano de navegacao).
export const CHAVE_MENU_PREFERENCIA_TABLET = 'lalamove:menu:preferencia-tablet';
export const CHAVE_CATEGORIAS_ABERTAS = 'lalamove:menu:categorias-abertas';

const CATEGORIAS_VALIDAS = new Set(menuCategories.map((categoria) => categoria.id));

export function lerMenuRecolhido(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_MENU_RECOLHIDO) === '1';
  } catch {
    return false;
  }
}

export function salvarMenuRecolhido(collapsed: boolean): void {
  try {
    window.localStorage.setItem(CHAVE_MENU_RECOLHIDO, collapsed ? '1' : '0');
  } catch {
    // Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu.
  }
}

export function lerPreferenciaTablet(): boolean | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE_MENU_PREFERENCIA_TABLET);
    if (bruto === '1') return true;
    if (bruto === '0') return false;
    return null;
  } catch {
    return null;
  }
}

export function salvarPreferenciaTablet(collapsed: boolean): void {
  try {
    window.localStorage.setItem(CHAVE_MENU_PREFERENCIA_TABLET, collapsed ? '1' : '0');
  } catch {
    // Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu.
  }
}

export function lerCategoriasAbertas(): string[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE_CATEGORIAS_ABERTAS);
    if (!bruto) return ['main'];
    const dados: unknown = JSON.parse(bruto);
    if (!Array.isArray(dados)) return ['main'];
    const ids = dados.filter(
      (id): id is string => typeof id === 'string' && CATEGORIAS_VALIDAS.has(id),
    );
    return Array.from(new Set(ids));
  } catch {
    return ['main'];
  }
}

export function salvarCategoriasAbertas(ids: string[]): void {
  try {
    window.localStorage.setItem(
      CHAVE_CATEGORIAS_ABERTAS,
      JSON.stringify(Array.from(new Set(ids))),
    );
  } catch {
    // Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu.
  }
}
