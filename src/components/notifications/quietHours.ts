import { logger } from '@/utils/logger';

const QUIET_HOURS_KEY = 'notification_quiet_hours';

interface QuietHours {
  enabled: boolean;
  startHour: number;
  endHour: number;
}

interface TypePreferences {
  [typeId: string]: boolean;
}

const getQuietHours = (): QuietHours => {
  try {
    const stored = localStorage.getItem(QUIET_HOURS_KEY);
    if (stored) return JSON.parse(stored);
  } catch (e) {
    logger.error('Error reading quiet hours:', e);
  }
  return { enabled: false, startHour: 22, endHour: 7 };
};

const saveQuietHours = (hours: QuietHours) => {
  localStorage.setItem(QUIET_HOURS_KEY, JSON.stringify(hours));
};

// Check if currently in quiet hours
export const isInQuietHours = (): boolean => {
  const hours = getQuietHours();
  if (!hours.enabled) return false;
  
  const now = new Date().getHours();
  if (hours.startHour > hours.endHour) {
    // Wraps around midnight
    return now >= hours.startHour || now < hours.endHour;
  }
  return now >= hours.startHour && now < hours.endHour;
};
