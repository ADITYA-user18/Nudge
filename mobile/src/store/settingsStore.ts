import { Platform } from 'react-native';
import { create } from 'zustand';
import { reminderRepository } from '@/services/database/reminderRepository';
import type { AppSettings, ThemePreference } from '@/types/reminder';

const getDeviceTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

interface SettingsState extends AppSettings {
  isHydrated: boolean;
  permissionBannerDismissed: boolean;
  setTheme: (theme: ThemePreference) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setDefaultSnoozeMinutes: (minutes: number) => void;
  setDefaultSoundEnabled: (enabled: boolean) => void;
  setTimezone: (timezone: string) => void;
  setBiometricLockEnabled: (enabled: boolean) => void;
  setApiBaseUrl: (url: string) => void;
  setLastSyncedAt: (timestamp: string | null) => void;
  setPermissionBannerDismissed: (dismissed: boolean) => void;
  hydrateSettings: (partial: Partial<AppSettings>) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: 'system',
  hapticsEnabled: true,
  defaultSnoozeMinutes: 10,
  defaultSoundEnabled: true,
  timezone: getDeviceTimezone(),
  biometricLockEnabled: false,
  apiBaseUrl:
    process.env.EXPO_PUBLIC_API_URL ||
    (Platform.OS === 'web' ? 'http://localhost:8000' : 'http://10.0.2.2:8000'),
  lastSyncedAt: null,
  isHydrated: false,
  permissionBannerDismissed: false,

  setTheme: (theme) => {
    set({ theme });
    void reminderRepository.saveSetting('theme', theme);
  },
  setHapticsEnabled: (hapticsEnabled) => {
    set({ hapticsEnabled });
    void reminderRepository.saveSetting('hapticsEnabled', hapticsEnabled);
  },
  setDefaultSnoozeMinutes: (defaultSnoozeMinutes) => {
    set({ defaultSnoozeMinutes });
    void reminderRepository.saveSetting('defaultSnoozeMinutes', defaultSnoozeMinutes);
  },
  setDefaultSoundEnabled: (defaultSoundEnabled) => {
    set({ defaultSoundEnabled });
    void reminderRepository.saveSetting('defaultSoundEnabled', defaultSoundEnabled);
  },
  setTimezone: (timezone) => {
    set({ timezone });
    void reminderRepository.saveSetting('timezone', timezone);
  },
  setBiometricLockEnabled: (biometricLockEnabled) => {
    set({ biometricLockEnabled });
    void reminderRepository.saveSetting('biometricLockEnabled', biometricLockEnabled);
  },
  setApiBaseUrl: (apiBaseUrl) => {
    set({ apiBaseUrl });
    void reminderRepository.saveSetting('apiBaseUrl', apiBaseUrl);
  },
  setLastSyncedAt: (lastSyncedAt) => {
    set({ lastSyncedAt });
    void reminderRepository.saveSetting('lastSyncedAt', lastSyncedAt);
  },
  setPermissionBannerDismissed: (permissionBannerDismissed) =>
    set({ permissionBannerDismissed }),
  hydrateSettings: (partial) => set({ ...partial, isHydrated: true }),
}));
