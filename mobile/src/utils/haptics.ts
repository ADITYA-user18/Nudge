import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSettingsStore } from '@/store/settingsStore';

export const haptics = {
  light: async (): Promise<void> => {
    if (Platform.OS === 'web' || !useSettingsStore.getState().hapticsEnabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on unsupported simulators
    }
  },
  medium: async (): Promise<void> => {
    if (Platform.OS === 'web' || !useSettingsStore.getState().hapticsEnabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Ignore
    }
  },
  success: async (): Promise<void> => {
    if (Platform.OS === 'web' || !useSettingsStore.getState().hapticsEnabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Ignore
    }
  },
  warning: async (): Promise<void> => {
    if (Platform.OS === 'web' || !useSettingsStore.getState().hapticsEnabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Ignore
    }
  },
  selection: async (): Promise<void> => {
    if (Platform.OS === 'web' || !useSettingsStore.getState().hapticsEnabled) return;
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore
    }
  },
};
