import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import {
  useReminderStore,
  type CreateReminderInput,
  type UpdateReminderInput,
} from '@/store/reminderStore';
import { reminderRepository } from '@/services/database/reminderRepository';
import {
  cancelReminderNotifications,
  scheduleReminderNotifications,
} from '@/services/notifications/notificationEngine';
import { syncNow } from '@/services/synchronization/syncService';
import { toast } from '@/components/ui';

export function useReminderActions() {
  const router = useRouter();
  const storeCreate = useReminderStore((s) => s.createReminder);
  const storeUpdate = useReminderStore((s) => s.updateReminder);
  const storeComplete = useReminderStore((s) => s.completeReminder);
  const storeSnooze = useReminderStore((s) => s.snoozeReminder);
  const storePause = useReminderStore((s) => s.pauseReminder);
  const storeResume = useReminderStore((s) => s.resumeReminder);
  const storeDelete = useReminderStore((s) => s.deleteReminder);

  const persistAndQueue = useCallback(
    async (
      reminderId: string,
      operation: 'create' | 'update' | 'delete' | 'status' | 'action'
    ) => {
      const state = useReminderStore.getState();
      const reminder = state.reminders.find((r) => r.id === reminderId);
      if (reminder) {
        await reminderRepository.upsertReminder(reminder);
        await reminderRepository.enqueueSync(
          'reminder',
          reminder.id,
          operation,
          reminder
        );
      }
      const latestHistory = state.history[0];
      if (latestHistory && latestHistory.reminderId === reminderId) {
        await reminderRepository.insertHistoryEntry(latestHistory);
      }
      void syncNow();
    },
    []
  );

  const createReminder = useCallback(
    async (input: CreateReminderInput) => {
      const created = storeCreate(input);
      await persistAndQueue(created.id, 'create');
      try {
        const scheduledCount = await scheduleReminderNotifications(created);
        if (created.status === 'active' && scheduledCount === 0) {
          toast.warning('Saved, but 0 alarms scheduled (time is in past or permission denied)');
        } else {
          toast.success(
            scheduledCount > 0
              ? 'Reminder saved • Alarm scheduled'
              : 'Reminder saved'
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to schedule OS alarm';
        toast.error(`Saved locally, but alarm error: ${msg}`);
      }
      return created;
    },
    [storeCreate, persistAndQueue]
  );

  const updateReminder = useCallback(
    async (id: string, input: UpdateReminderInput) => {
      const updated = storeUpdate(id, input);
      if (updated) {
        await persistAndQueue(updated.id, 'update');
        try {
          const scheduledCount = await scheduleReminderNotifications(updated);
          if (
            (updated.status === 'active' || updated.status === 'snoozed') &&
            scheduledCount === 0
          ) {
            toast.warning('Updated, but 0 alarms scheduled (check time/permissions)');
          } else {
            toast.success('Reminder updated');
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Failed to schedule OS alarm';
          toast.error(`Updated locally, but alarm error: ${msg}`);
        }
      }
      return updated;
    },
    [storeUpdate, persistAndQueue]
  );

  const completeReminder = useCallback(
    async (id: string) => {
      const updated = storeComplete(id);
      if (updated) {
        await persistAndQueue(updated.id, 'action');
        if (updated.status === 'completed') {
          await cancelReminderNotifications(updated.id);
        } else {
          await scheduleReminderNotifications(updated);
        }
        toast.success(
          updated.status === 'completed'
            ? 'Reminder completed'
            : 'Reminder reopened'
        );
      }
      return updated;
    },
    [storeComplete, persistAndQueue]
  );

  const snoozeReminder = useCallback(
    async (id: string, minutes: number) => {
      const updated = storeSnooze(id, minutes);
      if (updated) {
        await persistAndQueue(updated.id, 'action');
        await scheduleReminderNotifications(updated);
        toast.info(`Snoozed for ${minutes} minutes`);
      }
      return updated;
    },
    [storeSnooze, persistAndQueue]
  );

  const togglePauseReminder = useCallback(
    async (id: string) => {
      const existing = useReminderStore
        .getState()
        .reminders.find((r) => r.id === id);
      if (!existing) return null;

      if (existing.status === 'paused') {
        const resumed = storeResume(id);
        if (resumed) {
          await persistAndQueue(resumed.id, 'action');
          await scheduleReminderNotifications(resumed);
        }
        toast.info('Reminder resumed');
        return resumed;
      } else {
        const paused = storePause(id);
        if (paused) {
          await persistAndQueue(paused.id, 'action');
          await cancelReminderNotifications(paused.id);
        }
        toast.info('Reminder paused');
        return paused;
      }
    },
    [storePause, storeResume, persistAndQueue]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      storeDelete(id);
      await persistAndQueue(id, 'delete');
      await cancelReminderNotifications(id);
      toast.info('Reminder deleted');
    },
    [storeDelete, persistAndQueue]
  );

  const editReminder = useCallback(
    (id: string) => {
      router.push({ pathname: '/create', params: { id } });
    },
    [router]
  );

  const openReminder = useCallback(
    (id: string) => {
      router.push({ pathname: '/reminder/[id]', params: { id } });
    },
    [router]
  );

  return {
    createReminder,
    updateReminder,
    completeReminder,
    snoozeReminder,
    togglePauseReminder,
    deleteReminder,
    editReminder,
    openReminder,
  };
}
