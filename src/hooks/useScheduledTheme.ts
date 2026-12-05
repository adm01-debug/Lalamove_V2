/**
 * Etapa 243: nome legado mantido apontando para a implementacao unica, no padrao
 * de `src/hooks/useGeo.ts`. Dois hooks escrevendo a classe `dark` com chaves
 * diferentes faziam o tema agendado sumir ao sair da tela de preferencias.
 */
export { useTheme as useScheduledTheme, type ThemeMode, type ScheduleSettings } from './useTheme';
