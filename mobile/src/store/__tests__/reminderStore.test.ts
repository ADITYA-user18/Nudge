import { useReminderStore } from '@/store/reminderStore';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: () => `uuid-${++counter}`,
  };
});

describe('useReminderStore', () => {
  beforeEach(() => {
    useReminderStore.setState({
      reminders: [],
      history: [],
      isLoading: false,
      isInitialized: true,
    });
  });

  it('creates, snoozes, pauses, resumes, completes, and deletes a reminder', () => {
    const store = useReminderStore.getState();

    const created = store.createReminder({
      title: 'Collect payment',
      category: 'finance',
      priority: 'high',
      startAt: '2026-12-10T10:00:00.000Z',
      timezone: 'Asia/Kolkata',
      recurrenceEnabled: false,
    });
    expect(created.status).toBe('active');
    expect(useReminderStore.getState().reminders).toHaveLength(1);
    expect(useReminderStore.getState().history[0].action).toBe('created');

    const snoozed = useReminderStore.getState().snoozeReminder(created.id, 15);
    expect(snoozed?.status).toBe('snoozed');
    expect(snoozed?.snoozedUntil).toBeTruthy();

    const paused = useReminderStore.getState().pauseReminder(created.id);
    expect(paused?.status).toBe('paused');

    const resumed = useReminderStore.getState().resumeReminder(created.id);
    expect(resumed?.status).toBe('active');

    const completed = useReminderStore.getState().completeReminder(created.id);
    expect(completed?.status).toBe('completed');
    expect(completed?.completedAt).toBeTruthy();

    useReminderStore.getState().deleteReminder(created.id);
    expect(useReminderStore.getState().reminders[0].status).toBe('deleted');
    expect(useReminderStore.getState().history[0].action).toBe('deleted');
  });
});
