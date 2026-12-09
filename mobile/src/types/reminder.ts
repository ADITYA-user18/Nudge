export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type ReminderStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'deleted'
  | 'snoozed';

export type RecurrenceFrequency =
  | 'none'
  | 'hourly'
  | 'every_x_hours'
  | 'daily'
  | 'every_x_days'
  | 'weekly'
  | 'every_x_weeks'
  | 'monthly'
  | 'yearly'
  | 'custom';

export type ReminderCategory =
  | 'personal'
  | 'work'
  | 'finance'
  | 'health'
  | 'follow_up'
  | 'other';

export interface ReminderSchedule {
  id: string;
  reminderId: string;
  frequency: RecurrenceFrequency;
  interval: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekdays: number[];
  /** 1..31 */
  monthDay: number | null;
  /** Array of "HH:mm" 24h strings, e.g. ["10:00", "17:00"] */
  notificationTimes: string[];
  /** ISO date string YYYY-MM-DD */
  startDate: string;
  /** Optional ISO date string YYYY-MM-DD */
  endDate: string | null;
  recurrenceRule: string | null;
}

export interface Reminder {
  id: string;
  userId: string | null;
  title: string;
  description: string | null;
  category: ReminderCategory;
  priority: Priority;
  status: ReminderStatus;
  /** ISO UTC timestamp for next scheduled trigger or primary start */
  startAt: string;
  /** Optional ISO UTC timestamp */
  endAt: string | null;
  /** Optional ISO UTC timestamp if snoozed */
  snoozedUntil: string | null;
  /** IANA timezone string e.g. "Asia/Kolkata" */
  timezone: string;
  recurrenceEnabled: boolean;
  schedule: ReminderSchedule | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  /** Local sync tracking */
  syncStatus: 'synced' | 'pending' | 'conflict';
  version: number;
}

export type HistoryAction =
  | 'created'
  | 'updated'
  | 'completed'
  | 'snoozed'
  | 'paused'
  | 'resumed'
  | 'deleted'
  | 'missed'
  | 'notified';

export interface ReminderHistoryEntry {
  id: string;
  reminderId: string;
  reminderTitle: string;
  action: HistoryAction;
  previousStatus: ReminderStatus | null;
  newStatus: ReminderStatus | null;
  metadata: string | null;
  actionAt: string;
}

export interface ScheduledNotificationMap {
  id: string;
  reminderId: string;
  notificationId: string;
  scheduledAt: string;
  createdAt: string;
}

export type SyncOperation = 'create' | 'update' | 'delete' | 'status' | 'action';

export interface SyncQueueItem {
  id: string;
  entityType: 'reminder' | 'schedule';
  entityId: string;
  operation: SyncOperation;
  payload: string;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface AppSettings {
  theme: ThemePreference;
  hapticsEnabled: boolean;
  defaultSnoozeMinutes: number;
  defaultSoundEnabled: boolean;
  timezone: string;
  biometricLockEnabled: boolean;
  apiBaseUrl: string;
  lastSyncedAt: string | null;
}

export interface ParsedNaturalReminder {
  title: string;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[];
  notificationTimes: string[];
  startDate: string | null;
  isAmbiguous: boolean;
  ambiguityReason: string | null;
  confidence: 'high' | 'medium' | 'low';
}
