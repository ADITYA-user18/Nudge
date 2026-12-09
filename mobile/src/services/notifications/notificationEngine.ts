import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Linking, Platform } from 'react-native';
import { addDays } from 'date-fns';
import {
  MAX_SCHEDULED_OCCURRENCES_PER_REMINDER,
  NOTIFICATION_ACTION_IDS,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  ROLLING_SCHEDULE_WINDOW_DAYS,
} from '@/constants/app';
import { reminderRepository } from '@/services/database/reminderRepository';
import { useSettingsStore } from '@/store/settingsStore';
import { generateOccurrences } from '@/utils/recurrence';
import {
  getWebNotificationPermission,
  registerWebServiceWorker,
  subscribeWebPush,
} from './webPush';
import type { Reminder } from '@/types/reminder';

export type PermissionStatus = 'granted' | 'denied' | 'undetermined';

let initialized = false;

export function configureForegroundHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: useSettingsStore.getState().defaultSoundEnabled,
      shouldSetBadge: true,
    }),
  });
}

export async function initializeNotificationSystem(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') {
    await registerWebServiceWorker();
    return getWebNotificationPermission();
  }

  if (!initialized) {
    configureForegroundHandler();
    await setupAndroidChannels();
    await setupNotificationCategories();
    initialized = true;
  }

  return getNotificationPermissionStatus();
}

export async function getNotificationPermissionStatus(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') {
    return getWebNotificationPermission();
  }
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return 'granted';
  }
  if (settings.canAskAgain === false) {
    return 'denied';
  }
  return 'undetermined';
}

export async function requestNotificationPermissions(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') {
    return subscribeWebPush();
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';

  if (current.canAskAgain === false) {
    await Linking.openSettings();
    return getNotificationPermissionStatus();
  }

  const req = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });

  if (req.granted) return 'granted';
  return req.canAskAgain === false ? 'denied' : 'undetermined';
}

async function setupAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.IMPORTANT, {
    name: 'Important Reminders',
    description: 'High-priority and urgent reminders that require immediate attention.',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 350, 200, 350, 200, 350],
    lightColor: '#635BFF',
    sound: 'nudge_chime.wav',
    enableVibrate: true,
    showBadge: true,
  });

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.REGULAR, {
    name: 'Regular Reminders',
    description: 'Standard personal and daily scheduled reminders.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 150, 200],
    sound: 'nudge_chime.wav',
    enableVibrate: true,
    showBadge: true,
  });

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.FOLLOW_UP, {
    name: 'Follow-up Notifications',
    description: 'Recurring follow-up nudges and snoozed reminders.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 150, 300],
    sound: 'nudge_chime.wav',
    enableVibrate: true,
    showBadge: true,
  });
}

async function setupNotificationCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(
    NOTIFICATION_CATEGORIES.REMINDER_ACTIONS,
    [
      {
        identifier: NOTIFICATION_ACTION_IDS.COMPLETE,
        buttonTitle: 'Mark Complete',
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTION_IDS.SNOOZE_10,
        buttonTitle: 'Snooze 10m',
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTION_IDS.SNOOZE_30,
        buttonTitle: 'Snooze 30m',
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTION_IDS.OPEN,
        buttonTitle: 'Open',
        options: { opensAppToForeground: true },
      },
    ]
  );
}

function selectChannelForReminder(reminder: Reminder): string {
  if (reminder.priority === 'urgent' || reminder.priority === 'high') {
    return NOTIFICATION_CHANNELS.IMPORTANT;
  }
  if (reminder.category === 'follow_up' || reminder.status === 'snoozed') {
    return NOTIFICATION_CHANNELS.FOLLOW_UP;
  }
  return NOTIFICATION_CHANNELS.REGULAR;
}

export async function cancelReminderNotifications(
  reminderId: string
): Promise<void> {
  if (Platform.OS === 'web') return;
  const existing = await reminderRepository.getNotificationMapsForReminder(reminderId);
  await Promise.all(
    existing.map((item) =>
      Notifications.cancelScheduledNotificationAsync(item.notificationId).catch(
        () => undefined
      )
    )
  );
  await reminderRepository.replaceNotificationMapsForReminder(reminderId, []);
}

export async function scheduleReminderNotifications(
  reminder: Reminder
): Promise<number> {
  if (Platform.OS === 'web') return 0;

  // Always cancel prior scheduled notifications for this reminder first to prevent duplicates
  await cancelReminderNotifications(reminder.id);

  if (
    reminder.status === 'paused' ||
    reminder.status === 'completed' ||
    reminder.status === 'deleted'
  ) {
    return 0;
  }

  const now = new Date();
  const windowEnd = addDays(now, ROLLING_SCHEDULE_WINDOW_DAYS);
  const occurrences = generateOccurrences(
    reminder,
    now,
    windowEnd,
    MAX_SCHEDULED_OCCURRENCES_PER_REMINDER
  );

  if (occurrences.length === 0) return 0;

  let perm = await getNotificationPermissionStatus();
  if (perm === 'undetermined') {
    perm = await requestNotificationPermissions();
  }
  if (perm !== 'granted') return 0;

  const soundEnabled = useSettingsStore.getState().defaultSoundEnabled;
  const channelId = selectChannelForReminder(reminder);
  const mappings: { notificationId: string; scheduledAt: string }[] = [];

  for (const occ of occurrences) {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.description || 'Tap to view or act on this reminder',
        sound: soundEnabled ? 'nudge_chime.wav' : false,
        categoryIdentifier: NOTIFICATION_CATEGORIES.REMINDER_ACTIONS,
        data: {
          reminderId: reminder.id,
          scheduledAt: occ.toISOString(),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: occ,
        ...(Platform.OS === 'android'
          ? { channelId, delivery: 'alarmClock' as const }
          : {}),
      },
    });

    mappings.push({
      notificationId,
      scheduledAt: occ.toISOString(),
    });
  }

  await reminderRepository.replaceNotificationMapsForReminder(
    reminder.id,
    mappings
  );

  return mappings.length;
}

export async function reconcileAllSchedules(
  reminders: Reminder[]
): Promise<void> {
  if (Platform.OS === 'web') return;

  const permission = await getNotificationPermissionStatus();
  if (permission !== 'granted') return;

  // Cancel any orphaned OS notifications whose reminder no longer exists or is inactive
  const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
  const activeIds = new Set(
    reminders
      .filter(
        (r) =>
          r.status === 'active' || r.status === 'snoozed'
      )
      .map((r) => r.id)
  );

  for (const req of allScheduled) {
    const rId = (req.content.data as { reminderId?: string } | undefined)?.reminderId;
    if (!rId || !activeIds.has(rId)) {
      await Notifications.cancelScheduledNotificationAsync(req.identifier).catch(
        () => undefined
      );
    }
  }

  for (const reminder of reminders) {
    if (reminder.status === 'active' || reminder.status === 'snoozed') {
      await scheduleReminderNotifications(reminder);
    } else {
      await cancelReminderNotifications(reminder.id);
    }
  }
}

export async function getScheduledOSNotificationsCount(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.length;
  } catch {
    return 0;
  }
}

export async function openAppNotificationSettings(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Linking.openSettings();
}

export async function scheduleTestNotification(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  let perm = await getNotificationPermissionStatus();
  if (perm !== 'granted') {
    perm = await requestNotificationPermissions();
  }
  if (perm !== 'granted') return false;

  const fireAt = new Date(Date.now() + 5000);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Nudge Test Reminder',
      body: 'Sound and vibration are working!',
      sound: 'nudge_chime.wav',
      categoryIdentifier: NOTIFICATION_CATEGORIES.REMINDER_ACTIONS,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
      ...(Platform.OS === 'android'
        ? {
            channelId: NOTIFICATION_CHANNELS.IMPORTANT,
            delivery: 'alarmClock' as const,
          }
        : {}),
    },
  });
  return true;
}

export async function getExpoPushTokenSafe(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  try {
    const permission = await getNotificationPermissionStatus();
    if (permission !== 'granted') return null;
    const tokenData = await Notifications.getExpoPushTokenAsync();
    return tokenData.data;
  } catch {
    return null;
  }
}
