import { create } from 'zustand';
import { addMinutes } from 'date-fns';
import * as Crypto from 'expo-crypto';
import type {
  HistoryAction,
  Priority,
  RecurrenceFrequency,
  Reminder,
  ReminderCategory,
  ReminderHistoryEntry,
  ReminderSchedule,
  ReminderStatus,
} from '@/types/reminder';

export interface CreateReminderInput {
  title: string;
  description?: string | null;
  category: ReminderCategory;
  priority: Priority;
  startAt: string;
  endAt?: string | null;
  timezone: string;
  recurrenceEnabled: boolean;
  enabled?: boolean;
  schedule?: {
    frequency: RecurrenceFrequency;
    interval: number;
    weekdays: number[];
    monthDay?: number | null;
    notificationTimes: string[];
    startDate: string;
    endDate?: string | null;
    recurrenceRule?: string | null;
  } | null;
}

export interface UpdateReminderInput extends Partial<CreateReminderInput> {
  status?: ReminderStatus;
}

interface ReminderState {
  reminders: Reminder[];
  history: ReminderHistoryEntry[];
  isLoading: boolean;
  isInitialized: boolean;

  setReminders: (reminders: Reminder[]) => void;
  setHistory: (history: ReminderHistoryEntry[]) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;

  createReminder: (input: CreateReminderInput) => Reminder;
  updateReminder: (id: string, input: UpdateReminderInput) => Reminder | null;
  completeReminder: (id: string) => Reminder | null;
  snoozeReminder: (id: string, minutes: number) => Reminder | null;
  pauseReminder: (id: string) => Reminder | null;
  resumeReminder: (id: string) => Reminder | null;
  deleteReminder: (id: string) => void;
  addHistoryEntry: (
    reminderId: string,
    reminderTitle: string,
    action: HistoryAction,
    previousStatus: ReminderStatus | null,
    newStatus: ReminderStatus | null,
    metadata?: string | null
  ) => ReminderHistoryEntry;
}

export const useReminderStore = create<ReminderState>((set, get) => ({
  reminders: [],
  history: [],
  isLoading: false,
  isInitialized: false,

  setReminders: (reminders) => set({ reminders }),
  setHistory: (history) => set({ history }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (isInitialized) => set({ isInitialized }),

  addHistoryEntry: (
    reminderId,
    reminderTitle,
    action,
    previousStatus,
    newStatus,
    metadata = null
  ) => {
    const entry: ReminderHistoryEntry = {
      id: Crypto.randomUUID(),
      reminderId,
      reminderTitle,
      action,
      previousStatus,
      newStatus,
      metadata,
      actionAt: new Date().toISOString(),
    };
    set((state) => ({
      history: [entry, ...state.history],
    }));
    return entry;
  },

  createReminder: (input) => {
    const now = new Date().toISOString();
    const id = Crypto.randomUUID();
    const status: ReminderStatus = input.enabled === false ? 'paused' : 'active';

    const schedule: ReminderSchedule | null =
      input.recurrenceEnabled && input.schedule
        ? {
            id: Crypto.randomUUID(),
            reminderId: id,
            frequency: input.schedule.frequency,
            interval: input.schedule.interval,
            weekdays: input.schedule.weekdays,
            monthDay: input.schedule.monthDay ?? null,
            notificationTimes: input.schedule.notificationTimes,
            startDate: input.schedule.startDate,
            endDate: input.schedule.endDate ?? null,
            recurrenceRule: input.schedule.recurrenceRule ?? null,
          }
        : null;

    const reminder: Reminder = {
      id,
      userId: null,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      priority: input.priority,
      status,
      startAt: input.startAt,
      endAt: input.endAt ?? null,
      snoozedUntil: null,
      timezone: input.timezone,
      recurrenceEnabled: input.recurrenceEnabled,
      schedule,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      syncStatus: 'pending',
      version: 1,
    };

    set((state) => ({
      reminders: [reminder, ...state.reminders],
    }));
    get().addHistoryEntry(id, reminder.title, 'created', null, status);
    return reminder;
  },

  updateReminder: (id, input) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextRecurrenceEnabled =
      input.recurrenceEnabled !== undefined
        ? input.recurrenceEnabled
        : existing.recurrenceEnabled;

    let nextSchedule = existing.schedule;
    if (!nextRecurrenceEnabled) {
      nextSchedule = null;
    } else if (input.schedule) {
      nextSchedule = {
        id: existing.schedule?.id ?? Crypto.randomUUID(),
        reminderId: id,
        frequency: input.schedule.frequency,
        interval: input.schedule.interval,
        weekdays: input.schedule.weekdays,
        monthDay: input.schedule.monthDay ?? null,
        notificationTimes: input.schedule.notificationTimes,
        startDate: input.schedule.startDate,
        endDate: input.schedule.endDate ?? null,
        recurrenceRule: input.schedule.recurrenceRule ?? null,
      };
    }

    const nextStatus =
      input.status ??
      (input.enabled === false
        ? 'paused'
        : input.enabled === true && existing.status === 'paused'
        ? 'active'
        : existing.status);

    const updated: Reminder = {
      ...existing,
      title: input.title !== undefined ? input.title.trim() : existing.title,
      description:
        input.description !== undefined
          ? input.description?.trim() || null
          : existing.description,
      category: input.category ?? existing.category,
      priority: input.priority ?? existing.priority,
      status: nextStatus,
      startAt: input.startAt ?? existing.startAt,
      endAt: input.endAt !== undefined ? input.endAt : existing.endAt,
      timezone: input.timezone ?? existing.timezone,
      recurrenceEnabled: nextRecurrenceEnabled,
      schedule: nextSchedule,
      updatedAt: now,
      syncStatus: 'pending',
      version: existing.version + 1,
    };

    set((state) => ({
      reminders: state.reminders.map((r) => (r.id === id ? updated : r)),
    }));
    get().addHistoryEntry(
      id,
      updated.title,
      'updated',
      existing.status,
      updated.status
    );
    return updated;
  },

  completeReminder: (id) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const isReopening = existing.status === 'completed';
    const nextStatus: ReminderStatus = isReopening ? 'active' : 'completed';

    const updated: Reminder = {
      ...existing,
      status: nextStatus,
      snoozedUntil: null,
      completedAt: isReopening ? null : now,
      updatedAt: now,
      syncStatus: 'pending',
      version: existing.version + 1,
    };

    set((state) => ({
      reminders: state.reminders.map((r) => (r.id === id ? updated : r)),
    }));
    get().addHistoryEntry(
      id,
      updated.title,
      isReopening ? 'resumed' : 'completed',
      existing.status,
      nextStatus
    );
    return updated;
  },

  snoozeReminder: (id, minutes) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return null;

    const now = new Date();
    const snoozedUntil = addMinutes(now, minutes).toISOString();
    const updated: Reminder = {
      ...existing,
      status: 'snoozed',
      snoozedUntil,
      updatedAt: now.toISOString(),
      syncStatus: 'pending',
      version: existing.version + 1,
    };

    set((state) => ({
      reminders: state.reminders.map((r) => (r.id === id ? updated : r)),
    }));
    get().addHistoryEntry(
      id,
      updated.title,
      'snoozed',
      existing.status,
      'snoozed',
      `${minutes} minutes`
    );
    return updated;
  },

  pauseReminder: (id) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return null;

    const updated: Reminder = {
      ...existing,
      status: 'paused',
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
      version: existing.version + 1,
    };

    set((state) => ({
      reminders: state.reminders.map((r) => (r.id === id ? updated : r)),
    }));
    get().addHistoryEntry(id, updated.title, 'paused', existing.status, 'paused');
    return updated;
  },

  resumeReminder: (id) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return null;

    const updated: Reminder = {
      ...existing,
      status: 'active',
      snoozedUntil: null,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
      version: existing.version + 1,
    };

    set((state) => ({
      reminders: state.reminders.map((r) => (r.id === id ? updated : r)),
    }));
    get().addHistoryEntry(id, updated.title, 'resumed', existing.status, 'active');
    return updated;
  },

  deleteReminder: (id) => {
    const existing = get().reminders.find((r) => r.id === id);
    if (!existing) return;

    const now = new Date().toISOString();
    set((state) => ({
      reminders: state.reminders.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'deleted',
              updatedAt: now,
              syncStatus: 'pending',
              version: r.version + 1,
            }
          : r
      ),
    }));
    get().addHistoryEntry(id, existing.title, 'deleted', existing.status, 'deleted');
  },
}));
