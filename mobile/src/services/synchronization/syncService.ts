import { apiRequest } from '@/services/api/client';
import { authService } from '@/services/api/authService';
import { reminderRepository } from '@/services/database/reminderRepository';
import { reconcileAllSchedules } from '@/services/notifications/notificationEngine';
import { useReminderStore } from '@/store/reminderStore';
import { useSettingsStore } from '@/store/settingsStore';
import type {
  Priority,
  RecurrenceFrequency,
  Reminder,
  ReminderCategory,
  ReminderStatus,
} from '@/types/reminder';

interface ApiSchedulePayload {
  id: string;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[];
  month_day: number | null;
  notification_times: string[];
  start_date: string;
  end_date: string | null;
  recurrence_rule: string | null;
}

interface ApiReminderPayload {
  id: string;
  user_id?: string | null;
  title: string;
  description: string | null;
  category: ReminderCategory;
  priority: Priority;
  status: ReminderStatus;
  start_at: string;
  end_at: string | null;
  snoozed_until: string | null;
  timezone: string;
  recurrence_enabled: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  schedule: ApiSchedulePayload | null;
}

interface SyncApiResponse {
  server_time: string;
  applied_ids: string[];
  conflicts: {
    reminder_id: string;
    reason: string;
    server_record: ApiReminderPayload;
  }[];
  server_changes: ApiReminderPayload[];
}

function toApiReminder(r: Reminder): ApiReminderPayload {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    start_at: r.startAt,
    end_at: r.endAt,
    snoozed_until: r.snoozedUntil,
    timezone: r.timezone,
    recurrence_enabled: r.recurrenceEnabled,
    version: r.version,
    created_at: r.createdAt,
    updated_at: r.updatedAt,
    completed_at: r.completedAt,
    schedule:
      r.recurrenceEnabled && r.schedule
        ? {
            id: r.schedule.id,
            frequency: r.schedule.frequency,
            interval: r.schedule.interval,
            weekdays: r.schedule.weekdays,
            month_day: r.schedule.monthDay,
            notification_times: r.schedule.notificationTimes,
            start_date: r.schedule.startDate,
            end_date: r.schedule.endDate,
            recurrence_rule: r.schedule.recurrenceRule,
          }
        : null,
  };
}

function fromApiReminder(api: ApiReminderPayload): Reminder {
  return {
    id: api.id,
    userId: api.user_id ?? null,
    title: api.title,
    description: api.description,
    category: api.category,
    priority: api.priority,
    status: api.status,
    startAt: api.start_at,
    endAt: api.end_at,
    snoozedUntil: api.snoozed_until,
    timezone: api.timezone,
    recurrenceEnabled: api.recurrence_enabled,
    version: api.version,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    completedAt: api.completed_at,
    syncStatus: 'synced',
    schedule: api.schedule
      ? {
          id: api.schedule.id,
          reminderId: api.id,
          frequency: api.schedule.frequency,
          interval: api.schedule.interval,
          weekdays: api.schedule.weekdays,
          monthDay: api.schedule.month_day,
          notificationTimes: api.schedule.notification_times,
          startDate: api.schedule.start_date,
          endDate: api.schedule.end_date,
          recurrenceRule: api.schedule.recurrence_rule,
        }
      : null,
  };
}

let isSyncing = false;

export interface SyncResult {
  synced: boolean;
  appliedCount: number;
  pulledCount: number;
  conflictCount: number;
  error?: string;
}

export async function syncNow(): Promise<SyncResult> {
  if (isSyncing) {
    return {
      synced: false,
      appliedCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      error: 'Sync already in progress',
    };
  }

  const authed = await authService.isAuthenticated();
  if (!authed) {
    return {
      synced: false,
      appliedCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      error: 'Not authenticated',
    };
  }

  isSyncing = true;
  try {
    const queue = await reminderRepository.getSyncQueue();
    const remindersById = new Map(
      useReminderStore.getState().reminders.map((r) => [r.id, r])
    );

    // Deduplicate changes by reminder ID (latest local state wins for outbound push)
    const uniqueReminderIds = Array.from(new Set(queue.map((q) => q.entityId)));
    const changes: ApiReminderPayload[] = [];
    for (const id of uniqueReminderIds) {
      const rem = remindersById.get(id);
      if (rem) changes.push(toApiReminder(rem));
    }

    const lastSyncedAt = useSettingsStore.getState().lastSyncedAt;

    const response = await apiRequest<SyncApiResponse>('/sync', {
      method: 'POST',
      body: JSON.stringify({
        last_synced_at: lastSyncedAt,
        changes,
      }),
    });

    const appliedSet = new Set(response.applied_ids);
    for (const item of queue) {
      if (appliedSet.has(item.entityId)) {
        await reminderRepository.removeSyncQueueItem(item.id);
      }
    }

    await reminderRepository.markRemindersSynced(response.applied_ids);

    // Apply server changes & resolve conflicts with server authoritative record
    const incomingRecords: Reminder[] = [
      ...response.server_changes.map(fromApiReminder),
      ...response.conflicts.map((c) => fromApiReminder(c.server_record)),
    ];

    for (const rec of incomingRecords) {
      await reminderRepository.upsertReminder(rec);
    }

    // Refresh store from SQLite and reconcile notifications
    const freshReminders = await reminderRepository.getAllReminders();
    useReminderStore.getState().setReminders(freshReminders);
    await reconcileAllSchedules(freshReminders);

    useSettingsStore.getState().setLastSyncedAt(response.server_time);

    // Best-effort device push token registration
    await authService.registerPushDevice().catch(() => undefined);

    return {
      synced: true,
      appliedCount: response.applied_ids.length,
      pulledCount: response.server_changes.length,
      conflictCount: response.conflicts.length,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    return {
      synced: false,
      appliedCount: 0,
      pulledCount: 0,
      conflictCount: 0,
      error: message,
    };
  } finally {
    isSyncing = false;
  }
}
