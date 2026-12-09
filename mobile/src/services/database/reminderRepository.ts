import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { getDatabase } from './sqlite';
import { webStorageGet, webStorageSet } from './webStorage';
import type {
  AppSettings,
  Priority,
  RecurrenceFrequency,
  Reminder,
  ReminderCategory,
  ReminderHistoryEntry,
  ReminderSchedule,
  ReminderStatus,
  ScheduledNotificationMap,
  SyncOperation,
  SyncQueueItem,
} from '@/types/reminder';

interface ReminderRow {
  id: string;
  user_id: string | null;
  title: string;
  description: string | null;
  category: string;
  priority: string;
  status: string;
  start_at: string;
  end_at: string | null;
  snoozed_until: string | null;
  timezone: string;
  recurrence_enabled: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  sync_status: string;
  version: number;
}

interface ScheduleRow {
  id: string;
  reminder_id: string;
  frequency: string;
  interval: number;
  weekdays: string;
  month_day: number | null;
  notification_times: string;
  start_date: string;
  end_date: string | null;
  recurrence_rule: string | null;
}

function safeParseJsonArray<T>(raw: string, fallback: T[]): T[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function mapScheduleRow(row: ScheduleRow): ReminderSchedule {
  return {
    id: row.id,
    reminderId: row.reminder_id,
    frequency: row.frequency as RecurrenceFrequency,
    interval: row.interval,
    weekdays: safeParseJsonArray<number>(row.weekdays, []),
    monthDay: row.month_day,
    notificationTimes: safeParseJsonArray<string>(row.notification_times, []),
    startDate: row.start_date,
    endDate: row.end_date,
    recurrenceRule: row.recurrence_rule,
  };
}

function mapReminderRow(
  row: ReminderRow,
  schedule: ReminderSchedule | null
): Reminder {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category as ReminderCategory,
    priority: row.priority as Priority,
    status: row.status as ReminderStatus,
    startAt: row.start_at,
    endAt: row.end_at,
    snoozedUntil: row.snoozed_until,
    timezone: row.timezone,
    recurrenceEnabled: row.recurrence_enabled === 1,
    schedule,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    syncStatus: (row.sync_status as Reminder['syncStatus']) ?? 'pending',
    version: row.version,
  };
}

const WEB_KEYS = {
  REMINDERS: 'nudge_web_reminders',
  HISTORY: 'nudge_web_history',
  SYNC_QUEUE: 'nudge_web_sync_queue',
  SETTINGS: 'nudge_web_settings',
} as const;

export const reminderRepository = {
  async getAllReminders(): Promise<Reminder[]> {
    if (Platform.OS === 'web') {
      return webStorageGet<Reminder[]>(WEB_KEYS.REMINDERS, []);
    }
    const db = await getDatabase();
    const rows = await db.getAllAsync<ReminderRow>(
      'SELECT * FROM reminders ORDER BY created_at DESC;'
    );
    const schedRows = await db.getAllAsync<ScheduleRow>(
      'SELECT * FROM reminder_schedules;'
    );

    const scheduleMap = new Map<string, ReminderSchedule>();
    for (const s of schedRows) {
      scheduleMap.set(s.reminder_id, mapScheduleRow(s));
    }

    return rows.map((row) =>
      mapReminderRow(row, scheduleMap.get(row.id) ?? null)
    );
  },

  async upsertReminder(reminder: Reminder): Promise<void> {
    if (Platform.OS === 'web') {
      const list = webStorageGet<Reminder[]>(WEB_KEYS.REMINDERS, []);
      const idx = list.findIndex((r) => r.id === reminder.id);
      if (idx >= 0) {
        list[idx] = reminder;
      } else {
        list.unshift(reminder);
      }
      webStorageSet(WEB_KEYS.REMINDERS, list);
      return;
    }
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO reminders (
          id, user_id, title, description, category, priority, status,
          start_at, end_at, snoozed_until, timezone, recurrence_enabled,
          created_at, updated_at, completed_at, sync_status, version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_id = excluded.user_id,
          title = excluded.title,
          description = excluded.description,
          category = excluded.category,
          priority = excluded.priority,
          status = excluded.status,
          start_at = excluded.start_at,
          end_at = excluded.end_at,
          snoozed_until = excluded.snoozed_until,
          timezone = excluded.timezone,
          recurrence_enabled = excluded.recurrence_enabled,
          updated_at = excluded.updated_at,
          completed_at = excluded.completed_at,
          sync_status = excluded.sync_status,
          version = excluded.version;`,
        [
          reminder.id,
          reminder.userId,
          reminder.title,
          reminder.description,
          reminder.category,
          reminder.priority,
          reminder.status,
          reminder.startAt,
          reminder.endAt,
          reminder.snoozedUntil,
          reminder.timezone,
          reminder.recurrenceEnabled ? 1 : 0,
          reminder.createdAt,
          reminder.updatedAt,
          reminder.completedAt,
          reminder.syncStatus,
          reminder.version,
        ]
      );

      if (reminder.recurrenceEnabled && reminder.schedule) {
        const s = reminder.schedule;
        await db.runAsync(
          `INSERT INTO reminder_schedules (
            id, reminder_id, frequency, interval, weekdays, month_day,
            notification_times, start_date, end_date, recurrence_rule
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(reminder_id) DO UPDATE SET
            frequency = excluded.frequency,
            interval = excluded.interval,
            weekdays = excluded.weekdays,
            month_day = excluded.month_day,
            notification_times = excluded.notification_times,
            start_date = excluded.start_date,
            end_date = excluded.end_date,
            recurrence_rule = excluded.recurrence_rule;`,
          [
            s.id,
            reminder.id,
            s.frequency,
            s.interval,
            JSON.stringify(s.weekdays),
            s.monthDay,
            JSON.stringify(s.notificationTimes),
            s.startDate,
            s.endDate,
            s.recurrenceRule,
          ]
        );
      } else {
        await db.runAsync(
          'DELETE FROM reminder_schedules WHERE reminder_id = ?;',
          [reminder.id]
        );
      }
    });
  },

  async getHistory(limit = 200): Promise<ReminderHistoryEntry[]> {
    if (Platform.OS === 'web') {
      return webStorageGet<ReminderHistoryEntry[]>(WEB_KEYS.HISTORY, []).slice(0, limit);
    }
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      reminder_id: string;
      reminder_title: string;
      action: string;
      previous_status: string | null;
      new_status: string | null;
      metadata: string | null;
      action_at: string;
    }>('SELECT * FROM reminder_history ORDER BY action_at DESC LIMIT ?;', [
      limit,
    ]);

    return rows.map((r) => ({
      id: r.id,
      reminderId: r.reminder_id,
      reminderTitle: r.reminder_title,
      action: r.action as ReminderHistoryEntry['action'],
      previousStatus: r.previous_status as ReminderStatus | null,
      newStatus: r.new_status as ReminderStatus | null,
      metadata: r.metadata,
      actionAt: r.action_at,
    }));
  },

  async insertHistoryEntry(entry: ReminderHistoryEntry): Promise<void> {
    if (Platform.OS === 'web') {
      const list = webStorageGet<ReminderHistoryEntry[]>(WEB_KEYS.HISTORY, []);
      list.unshift(entry);
      webStorageSet(WEB_KEYS.HISTORY, list.slice(0, 300));
      return;
    }
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO reminder_history (
        id, reminder_id, reminder_title, action, previous_status, new_status, metadata, action_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        entry.id,
        entry.reminderId,
        entry.reminderTitle,
        entry.action,
        entry.previousStatus,
        entry.newStatus,
        entry.metadata,
        entry.actionAt,
      ]
    );
  },

  // --- Scheduled Notification ID Mappings ---
  async getNotificationMapsForReminder(
    reminderId: string
  ): Promise<ScheduledNotificationMap[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      reminder_id: string;
      notification_id: string;
      scheduled_at: string;
      created_at: string;
    }>('SELECT * FROM scheduled_notifications WHERE reminder_id = ?;', [
      reminderId,
    ]);
    return rows.map((r) => ({
      id: r.id,
      reminderId: r.reminder_id,
      notificationId: r.notification_id,
      scheduledAt: r.scheduled_at,
      createdAt: r.created_at,
    }));
  },

  async getAllNotificationMaps(): Promise<ScheduledNotificationMap[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      reminder_id: string;
      notification_id: string;
      scheduled_at: string;
      created_at: string;
    }>('SELECT * FROM scheduled_notifications;');
    return rows.map((r) => ({
      id: r.id,
      reminderId: r.reminder_id,
      notificationId: r.notification_id,
      scheduledAt: r.scheduled_at,
      createdAt: r.created_at,
    }));
  },

  async replaceNotificationMapsForReminder(
    reminderId: string,
    mappings: { notificationId: string; scheduledAt: string }[]
  ): Promise<void> {
    const db = await getDatabase();
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'DELETE FROM scheduled_notifications WHERE reminder_id = ?;',
        [reminderId]
      );
      for (const m of mappings) {
        await db.runAsync(
          `INSERT INTO scheduled_notifications (
            id, reminder_id, notification_id, scheduled_at, created_at
          ) VALUES (?, ?, ?, ?, ?);`,
          [Crypto.randomUUID(), reminderId, m.notificationId, m.scheduledAt, now]
        );
      }
    });
  },

  // --- Sync Queue ---
  async enqueueSync(
    entityType: 'reminder' | 'schedule',
    entityId: string,
    operation: SyncOperation,
    payload: unknown
  ): Promise<void> {
    if (Platform.OS === 'web') {
      const queue = webStorageGet<SyncQueueItem[]>(WEB_KEYS.SYNC_QUEUE, []);
      queue.push({
        id: Crypto.randomUUID(),
        entityType,
        entityId,
        operation,
        payload: JSON.stringify(payload),
        retryCount: 0,
        lastError: null,
        createdAt: new Date().toISOString(),
      });
      webStorageSet(WEB_KEYS.SYNC_QUEUE, queue);
      return;
    }
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO sync_queue (
        id, entity_type, entity_id, operation, payload, retry_count, last_error, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?);`,
      [
        Crypto.randomUUID(),
        entityType,
        entityId,
        operation,
        JSON.stringify(payload),
        new Date().toISOString(),
      ]
    );
  },

  async getSyncQueue(): Promise<SyncQueueItem[]> {
    if (Platform.OS === 'web') {
      return webStorageGet<SyncQueueItem[]>(WEB_KEYS.SYNC_QUEUE, []);
    }
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      entity_type: string;
      entity_id: string;
      operation: string;
      payload: string;
      retry_count: number;
      last_error: string | null;
      created_at: string;
    }>('SELECT * FROM sync_queue ORDER BY created_at ASC;');

    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type as SyncQueueItem['entityType'],
      entityId: r.entity_id,
      operation: r.operation as SyncOperation,
      payload: r.payload,
      retryCount: r.retry_count,
      lastError: r.last_error,
      createdAt: r.created_at,
    }));
  },

  async removeSyncQueueItem(id: string): Promise<void> {
    if (Platform.OS === 'web') {
      const queue = webStorageGet<SyncQueueItem[]>(WEB_KEYS.SYNC_QUEUE, []).filter(
        (item) => item.id !== id
      );
      webStorageSet(WEB_KEYS.SYNC_QUEUE, queue);
      return;
    }
    const db = await getDatabase();
    await db.runAsync('DELETE FROM sync_queue WHERE id = ?;', [id]);
  },

  async markSyncQueueError(id: string, error: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'UPDATE sync_queue SET retry_count = retry_count + 1, last_error = ? WHERE id = ?;',
      [error, id]
    );
  },

  async markRemindersSynced(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    if (Platform.OS === 'web') {
      const idSet = new Set(ids);
      const list = webStorageGet<Reminder[]>(WEB_KEYS.REMINDERS, []).map((r) =>
        idSet.has(r.id) ? { ...r, syncStatus: 'synced' as const } : r
      );
      webStorageSet(WEB_KEYS.REMINDERS, list);
      return;
    }
    const db = await getDatabase();
    const placeholders = ids.map(() => '?').join(',');
    await db.runAsync(
      `UPDATE reminders SET sync_status = 'synced' WHERE id IN (${placeholders});`,
      ids
    );
  },

  // --- App Settings ---
  async loadSettings(): Promise<Partial<AppSettings>> {
    if (Platform.OS === 'web') {
      return webStorageGet<Partial<AppSettings>>(WEB_KEYS.SETTINGS, {});
    }
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM app_settings;'
    );
    const result: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        result[row.key] = JSON.parse(row.value);
      } catch {
        result[row.key] = row.value;
      }
    }
    return result as Partial<AppSettings>;
  },

  async saveSetting<K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ): Promise<void> {
    if (Platform.OS === 'web') {
      const current = webStorageGet<Partial<AppSettings>>(WEB_KEYS.SETTINGS, {});
      webStorageSet(WEB_KEYS.SETTINGS, { ...current, [key]: value });
      return;
    }
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
      [key, JSON.stringify(value)]
    );
  },
};
