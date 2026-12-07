import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import { logger } from '@/utils/logger';
import ptBR from './locales/pt-BR.json';

// Etapa 96: só o pt-BR (idioma padrão) entra no bundle inicial. `en` e `es`
// chegam por `import()` quando o usuário troca de idioma.
type LazyLocaleCode = 'en' | 'es';

const lazyLocales: Record<LazyLocaleCode, () => Promise<{ default: Record<string, unknown> }>> = {
  en: () => import('./locales/en.json'),
  es: () => import('./locales/es.json'),
};

export const resources = {
  'pt-BR': { translation: ptBR },
};

const localeLoads = new Map<string, Promise<void>>();

export function loadLocale(language: string): Promise<void> {
  const code = language.split('-')[0] as LazyLocaleCode;
  const loader = lazyLocales[code];
  if (!loader) return Promise.resolve();

  const existing = localeLoads.get(code);
  if (existing) return existing;

  const load = loader().then((mod) => {
    i18n.addResourceBundle(code, 'translation', mod.default, true, true);
  }).catch((err) => {
    localeLoads.delete(code);
    logger.error(`Falha ao carregar o idioma ${code}`, err);
  });

  localeLoads.set(code, load);
  return load;
}

export async function changeLanguage(language: string): Promise<void> {
  await loadLocale(language);
  await i18n.changeLanguage(language);
}

export const supportedLanguages = [
  { code: 'pt-BR', name: 'Português (Brasil)', flag: '🇧🇷' },
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
];

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'pt-BR',
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage'],
    },
  });

// Etapa 119: <html lang> acompanha o idioma ativo. Leitores de tela e
// auditorias de acessibilidade usam o atributo para escolher a pronuncia.
const syncDocumentLang = (lng: string) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lng;
  }
};

syncDocumentLang(i18n.language ?? "pt-BR");
i18n.on("languageChanged", (lng) => {
  syncDocumentLang(lng);
  // Rede de segurança para quem chamar i18n.changeLanguage direto.
  void loadLocale(lng);
});

export default i18n;
