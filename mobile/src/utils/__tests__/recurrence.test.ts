import { formatRecurrenceLabel, generateOccurrences } from '@/utils/recurrence';
import type { ReminderSchedule } from '@/types/reminder';

describe('recurrence utilities', () => {
  it('formats weekly multi-day recurrence label', () => {
    const schedule: ReminderSchedule = {
      id: '1',
      reminderId: 'r1',
      frequency: 'custom',
      interval: 1,
      weekdays: [1, 3, 5],
      monthDay: null,
      notificationTimes: ['10:00'],
      startDate: '2026-12-09',
      endDate: null,
      recurrenceRule: null,
    };
    expect(formatRecurrenceLabel(schedule)).toBe('Every Mon, Wed, Fri');
  });

  it('generates multiple daily occurrences within window', () => {
    const from = new Date('2026-12-09T08:00:00');
    const windowEnd = new Date('2026-12-11T23:59:59');
    const occs = generateOccurrences(
      {
        startAt: '2026-12-09T09:00:00',
        endAt: null,
        snoozedUntil: null,
        status: 'active',
        recurrenceEnabled: true,
        schedule: {
          id: '1',
          reminderId: 'r1',
          frequency: 'daily',
          interval: 1,
          weekdays: [],
          monthDay: null,
          notificationTimes: ['10:00', '17:00'],
          startDate: '2026-12-09',
          endDate: null,
          recurrenceRule: null,
        },
      },
      from,
      windowEnd,
      10
    );
    expect(occs).toHaveLength(6);
  });

  it('returns empty occurrences when reminder is paused or completed', () => {
    const from = new Date('2026-12-09T08:00:00');
    const windowEnd = new Date('2026-12-15T23:59:59');
    const occs = generateOccurrences(
      {
        startAt: '2026-12-09T10:00:00',
        endAt: null,
        snoozedUntil: null,
        status: 'paused',
        recurrenceEnabled: false,
        schedule: null,
      },
      from,
      windowEnd
    );
    expect(occs).toHaveLength(0);
  });
});
