import type {
  Priority,
  RecurrenceFrequency,
  ReminderCategory,
} from '@/types/reminder';

export const APP_NAME = 'Nudge';
export const APP_VERSION = '1.0.0';

export const NOTIFICATION_CHANNELS = {
  IMPORTANT: 'important_reminders_v2',
  REGULAR: 'regular_reminders_v2',
  FOLLOW_UP: 'follow_up_notifications_v2',
} as const;

export const NOTIFICATION_CATEGORIES = {
  REMINDER_ACTIONS: 'nudge_reminder_actions',
} as const;

export const NOTIFICATION_ACTION_IDS = {
  COMPLETE: 'MARK_COMPLETE',
  SNOOZE_10: 'SNOOZE_10',
  SNOOZE_30: 'SNOOZE_30',
  OPEN: 'OPEN_REMINDER',
} as const;

export const ROLLING_SCHEDULE_WINDOW_DAYS = 14;
export const MAX_SCHEDULED_OCCURRENCES_PER_REMINDER = 24;

export const SNOOZE_OPTIONS = [
  { label: '10 minutes', minutes: 10 },
  { label: '15 minutes', minutes: 15 },
  { label: '30 minutes', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '3 hours', minutes: 180 },
] as const;

export const PRIORITY_CONFIG: Record<
  Priority,
  { label: string; colorLight: string; colorDark: string; bgLight: string; bgDark: string }
> = {
  low: {
    label: 'Low',
    colorLight: '#64748B',
    colorDark: '#94A3B8',
    bgLight: '#F1F5F9',
    bgDark: '#1E293B',
  },
  medium: {
    label: 'Medium',
    colorLight: '#2563EB',
    colorDark: '#60A5FA',
    bgLight: '#EFF6FF',
    bgDark: '#172554',
  },
  high: {
    label: 'High',
    colorLight: '#D97706',
    colorDark: '#FBBF24',
    bgLight: '#FFFBEB',
    bgDark: '#451A03',
  },
  urgent: {
    label: 'Urgent',
    colorLight: '#DC2626',
    colorDark: '#F87171',
    bgLight: '#FEF2F2',
    bgDark: '#450A0A',
  },
};

export const CATEGORY_CONFIG: Record<
  ReminderCategory,
  { label: string; icon: string }
> = {
  personal: { label: 'Personal', icon: 'person-outline' },
  work: { label: 'Work', icon: 'work-outline' },
  finance: { label: 'Finance', icon: 'account-balance-wallet' },
  health: { label: 'Health', icon: 'favorite-outline' },
  follow_up: { label: 'Follow-up', icon: 'reply' },
  other: { label: 'Other', icon: 'label-outline' },
};

export const FREQUENCY_OPTIONS: {
  value: RecurrenceFrequency;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'none', label: 'Does not repeat', shortLabel: 'Once' },
  { value: 'hourly', label: 'Hourly', shortLabel: 'Hourly' },
  { value: 'every_x_hours', label: 'Every X hours', shortLabel: 'Every X hrs' },
  { value: 'daily', label: 'Daily', shortLabel: 'Daily' },
  { value: 'every_x_days', label: 'Every X days', shortLabel: 'Every X days' },
  { value: 'weekly', label: 'Weekly', shortLabel: 'Weekly' },
  { value: 'every_x_weeks', label: 'Every X weeks', shortLabel: 'Every X wks' },
  { value: 'monthly', label: 'Monthly', shortLabel: 'Monthly' },
  { value: 'yearly', label: 'Yearly', shortLabel: 'Yearly' },
  { value: 'custom', label: 'Custom weekdays', shortLabel: 'Custom' },
];

export const WEEKDAY_LABELS = [
  { index: 0, short: 'Sun', single: 'S', full: 'Sunday' },
  { index: 1, short: 'Mon', single: 'M', full: 'Monday' },
  { index: 2, short: 'Tue', single: 'T', full: 'Tuesday' },
  { index: 3, short: 'Wed', single: 'W', full: 'Wednesday' },
  { index: 4, short: 'Thu', single: 'T', full: 'Thursday' },
  { index: 5, short: 'Fri', single: 'F', full: 'Friday' },
  { index: 6, short: 'Sat', single: 'S', full: 'Saturday' },
] as const;

export const SECURE_STORE_KEYS = {
  ACCESS_TOKEN: 'nudge_access_token',
  REFRESH_TOKEN: 'nudge_refresh_token',
  USER_USERNAME: 'nudge_username',
  DEVICE_ID: 'nudge_device_id',
} as const;
