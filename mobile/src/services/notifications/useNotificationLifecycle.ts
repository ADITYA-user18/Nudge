import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { create } from 'zustand';
import { NOTIFICATION_ACTION_IDS } from '@/constants/app';
import { useReminderStore } from '@/store/reminderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { reminderRepository } from '@/services/database/reminderRepository';
import {
  cancelReminderNotifications,
  getNotificationPermissionStatus,
  initializeNotificationSystem,
  reconcileAllSchedules,
  requestNotificationPermissions,
  scheduleReminderNotifications,
  type PermissionStatus,
} from './notificationEngine';

interface NotificationPermissionState {
  permissionStatus: PermissionStatus;
  setPermissionStatus: (status: PermissionStatus) => void;
  refreshPermissionStatus: () => Promise<PermissionStatus>;
  requestPermission: () => Promise<PermissionStatus>;
}

export const useNotificationPermissionStore = create<NotificationPermissionState>(
  (set) => ({
    permissionStatus: 'undetermined',
    setPermissionStatus: (permissionStatus) => set({ permissionStatus }),
    refreshPermissionStatus: async () => {
      const status = await getNotificationPermissionStatus();
      set({ permissionStatus: status });
      return status;
    },
    requestPermission: async () => {
      const status = await requestNotificationPermissions();
      set({ permissionStatus: status });
      if (status === 'granted') {
        await reconcileAllSchedules(useReminderStore.getState().reminders);
      }
      return status;
    },
  })
);

export function useNotificationLifecycle() {
  const router = useRouter();
  const isInitialized = useReminderStore((s) => s.isInitialized);
  const reminders = useReminderStore((s) => s.reminders);
  const setPermissionStatus = useNotificationPermissionStore(
    (s) => s.setPermissionStatus
  );
  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus) ?? 'active'
  );

  const handleNotificationAction = async (
    response: Notifications.NotificationResponse
  ) => {
    const data = response.notification.request.content.data as
      | { reminderId?: string }
      | undefined;
    const reminderId = data?.reminderId;
    if (!reminderId) return;

    const actionId = response.actionIdentifier;
    const store = useReminderStore.getState();

    if (actionId === NOTIFICATION_ACTION_IDS.COMPLETE) {
      const updated = store.completeReminder(reminderId);
      if (updated) {
        await reminderRepository.upsertReminder(updated);
        await reminderRepository.enqueueSync('reminder', updated.id, 'action', updated);
        const latestHistory = useReminderStore.getState().history[0];
        if (latestHistory) {
          await reminderRepository.insertHistoryEntry(latestHistory);
        }
        await cancelReminderNotifications(reminderId);
      }
      return;
    }

    if (
      actionId === NOTIFICATION_ACTION_IDS.SNOOZE_10 ||
      actionId === NOTIFICATION_ACTION_IDS.SNOOZE_30
    ) {
      const minutes = actionId === NOTIFICATION_ACTION_IDS.SNOOZE_30 ? 30 : 10;
      const updated = store.snoozeReminder(reminderId, minutes);
      if (updated) {
        await reminderRepository.upsertReminder(updated);
        await reminderRepository.enqueueSync('reminder', updated.id, 'action', updated);
        const latestHistory = useReminderStore.getState().history[0];
        if (latestHistory) {
          await reminderRepository.insertHistoryEntry(latestHistory);
        }
        await scheduleReminderNotifications(updated);
      }
      return;
    }

    // Default tap or OPEN_REMINDER
    router.push({ pathname: '/reminder/[id]', params: { id: reminderId } });
  };

  // Initialize channels, categories, permission status, and reconcile on startup
  useEffect(() => {
    if (!isInitialized) return;
    let mounted = true;

    async function setup() {
      let status = await initializeNotificationSystem();
      if (!mounted) return;
      if (status === 'undetermined') {
        status = await requestNotificationPermissions();
        if (!mounted) return;
      }
      setPermissionStatus(status);
      if (status === 'granted') {
        await reconcileAllSchedules(useReminderStore.getState().reminders);
      }

      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (lastResponse && mounted) {
        await handleNotificationAction(lastResponse);
      }
    }

    void setup();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized]);

  // Listen for notification action responses
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      void handleNotificationAction(res);
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconcile rolling schedules & check timezone changes when app becomes active
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        try {
          const deviceTz =
            Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
          const currentTz = useSettingsStore.getState().timezone;
          if (deviceTz !== currentTz) {
            useSettingsStore.getState().setTimezone(deviceTz);
          }
        } catch {
          // Ignore
        }

        const status = await getNotificationPermissionStatus();
        setPermissionStatus(status);
        if (status === 'granted') {
          await reconcileAllSchedules(reminders);
        }
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [reminders, setPermissionStatus]);
}
