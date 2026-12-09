import * as Notifications from 'expo-notifications';
import { addHours } from 'date-fns';
import {
  cancelReminderNotifications,
  reconcileAllSchedules,
  scheduleReminderNotifications,
} from '../notificationEngine';
import { reminderRepository } from '@/services/database/reminderRepository';
import type { Reminder } from '@/types/reminder';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  scheduleNotificationAsync: jest.fn(async () => `notif-${Math.random()}`),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
}));

jest.mock('expo-device', () => ({ isDevice: false }));

jest.mock('@/services/database/reminderRepository', () => ({
  reminderRepository: {
    getNotificationMapsForReminder: jest.fn(async () => []),
    replaceNotificationMapsForReminder: jest.fn(async () => undefined),
  },
}));

describe('notificationEngine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const makeReminder = (overrides: Partial<Reminder> = {}): Reminder => ({
    id: 'rem-1',
    userId: null,
    title: 'Pay vendor',
    description: 'Invoice #12',
    category: 'finance',
    priority: 'high',
    status: 'active',
    startAt: addHours(new Date(), 2).toISOString(),
    endAt: null,
    snoozedUntil: null,
    timezone: 'UTC',
    recurrenceEnabled: false,
    schedule: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    completedAt: null,
    syncStatus: 'pending',
    version: 1,
    ...overrides,
  });

  it('cancels existing notifications before scheduling new ones', async () => {
    (
      reminderRepository.getNotificationMapsForReminder as jest.Mock
    ).mockResolvedValueOnce([
      {
        id: 'm1',
        reminderId: 'rem-1',
        notificationId: 'old-notif-1',
        scheduledAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
    ]);

    const count = await scheduleReminderNotifications(makeReminder());

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      'old-notif-1'
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(count).toBe(1);
  });

  it('cancels notifications and schedules zero when reminder is paused', async () => {
    const count = await scheduleReminderNotifications(
      makeReminder({ status: 'paused' })
    );
    expect(count).toBe(0);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('reconciles orphaned OS notifications and active reminders', async () => {
    (
      Notifications.getAllScheduledNotificationsAsync as jest.Mock
    ).mockResolvedValueOnce([
      { identifier: 'orphan-1', content: { data: { reminderId: 'deleted-id' } } },
    ]);

    await reconcileAllSchedules([
      makeReminder({ id: 'rem-1', status: 'active' }),
      makeReminder({ id: 'rem-2', status: 'completed' }),
    ]);

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      'orphan-1'
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('cancelReminderNotifications clears repository mappings', async () => {
    await cancelReminderNotifications('rem-1');
    expect(
      reminderRepository.replaceNotificationMapsForReminder
    ).toHaveBeenCalledWith('rem-1', []);
  });
});
