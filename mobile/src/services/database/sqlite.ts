import * as SQLite from 'expo-sqlite';

const DB_NAME = 'nudge.db';
const CURRENT_SCHEMA_VERSION = 1;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initDatabase();
  }
  return dbPromise;
}

async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const version = row?.user_version ?? 0;

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL DEFAULT 'personal',
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'active',
        start_at TEXT NOT NULL,
        end_at TEXT,
        snoozed_until TEXT,
        timezone TEXT NOT NULL DEFAULT 'UTC',
        recurrence_enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_status ON reminders(status);
      CREATE INDEX IF NOT EXISTS idx_reminders_start_at ON reminders(start_at);
      CREATE INDEX IF NOT EXISTS idx_reminders_sync_status ON reminders(sync_status);

      CREATE TABLE IF NOT EXISTS reminder_schedules (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL UNIQUE,
        frequency TEXT NOT NULL,
        interval INTEGER NOT NULL DEFAULT 1,
        weekdays TEXT NOT NULL DEFAULT '[]',
        month_day INTEGER,
        notification_times TEXT NOT NULL DEFAULT '[]',
        start_date TEXT NOT NULL,
        end_date TEXT,
        recurrence_rule TEXT,
        FOREIGN KEY (reminder_id) REFERENCES reminders(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_schedules_reminder_id ON reminder_schedules(reminder_id);

      CREATE TABLE IF NOT EXISTS reminder_history (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL,
        reminder_title TEXT NOT NULL,
        action TEXT NOT NULL,
        previous_status TEXT,
        new_status TEXT,
        metadata TEXT,
        action_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_history_action_at ON reminder_history(action_at DESC);
      CREATE INDEX IF NOT EXISTS idx_history_reminder_id ON reminder_history(reminder_id);

      CREATE TABLE IF NOT EXISTS scheduled_notifications (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL,
        notification_id TEXT NOT NULL,
        scheduled_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (reminder_id) REFERENCES reminders(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sched_notif_reminder_id ON scheduled_notifications(reminder_id);
      CREATE INDEX IF NOT EXISTS idx_sched_notif_notif_id ON scheduled_notifications(notification_id);

      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sync_queue_created ON sync_queue(created_at ASC);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};
    `);
  }

  return db;
}
