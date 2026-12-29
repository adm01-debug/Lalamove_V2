/**
 * QA-201 (item 564): preferencias que pertencem ao usuario que esta saindo.
 *
 * Em computador compartilhado o proximo login nao pode herdar tema, som,
 * notificacoes, atalhos, buscas, presets, regiao do mapa nem o historico de
 * navegacao do usuario anterior. As chaves de aparencia tambem tem copia no
 * servidor (user_preferences), entao sao reaplicadas no login do dono.
 *
 * Ficam de fora as chaves de dispositivo/transitorias: `lalamove-ui-evento`
 * (canal entre abas), `fab-shortcut-hint`, `lalamove:retry-reload` e cache de
 * configuracao de integracao (ex.: external_data_enabled).
 */
export const CHAVES_LOCAIS_POR_USUARIO: readonly string[] = [
  'lalamove-guardian-theme',
  'theme-settings',
  'accessibility_settings',
  'i18nextLng',
  'sound_settings',
  'push_notification_settings',
  'notification_type_preferences',
  'notification_quiet_hours',
  'dismissed_hints',
  'smart-breadcrumbs-recent',
  'smart-breadcrumbs-favorites',
  'commandPalette:recentSearches',
  'commandPalette:favorites',
  'advanced-reports-presets:v1',
  'mapbox-region-cache:v1',
];

export const CHAVES_SESSAO_POR_USUARIO: readonly string[] = [
  'lalamove:scroll-por-rota',
  'lalamove:navegacao:historico',
];

const PREFIXOS_LOCAIS_POR_USUARIO: readonly string[] = [
  'achievements:',
  'achievement-points:',
];

function limpar(store: Storage | null, chaves: readonly string[], prefixos: readonly string[] = []): void {
  if (!store) return;
  try {
    for (const chave of chaves) store.removeItem(chave);
    if (prefixos.length === 0) return;
    const paraRemover: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const chave = store.key(i);
      if (chave && prefixos.some((prefixo) => chave.startsWith(prefixo))) {
        paraRemover.push(chave);
      }
    }
    for (const chave of paraRemover) store.removeItem(chave);
  } catch {
    /* storage indisponivel */
  }
}

export function limparPreferenciasDoUsuario(): void {
  limpar(acessar(() => window.localStorage), CHAVES_LOCAIS_POR_USUARIO, PREFIXOS_LOCAIS_POR_USUARIO);
  limpar(acessar(() => window.sessionStorage), CHAVES_SESSAO_POR_USUARIO);
}

function acessar(obter: () => Storage): Storage | null {
  try {
    return obter();
  } catch {
    return null;
  }
}
