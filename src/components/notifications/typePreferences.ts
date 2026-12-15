import { logger } from '@/utils/logger';

interface TypePreferences {
  [typeId: string]: boolean;
}


const TYPE_PREFS_KEY = 'notification_type_preferences';

const getTypePreferences = (): TypePreferences => {
  try {
    const stored = localStorage.getItem(TYPE_PREFS_KEY);
    if (stored) return JSON.parse(stored);
  } catch (e) {
    logger.error('Error reading type preferences:', e);
  }
  const defaults: TypePreferences = {};
  NOTIFICATION_TYPES.forEach(t => {
    defaults[t.id] = t.defaultEnabled;
  });
  return defaults;
};

const saveTypePreferences = (prefs: TypePreferences) => {
  localStorage.setItem(TYPE_PREFS_KEY, JSON.stringify(prefs));
};

// Check if a notification type is enabled
export const isTypeEnabled = (typeId: string): boolean => {
  const prefs = getTypePreferences();
  return prefs[typeId] ?? true;
};
