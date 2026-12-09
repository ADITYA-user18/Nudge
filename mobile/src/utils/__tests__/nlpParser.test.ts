import { parseNaturalReminder } from '@/utils/nlpParser';

describe('parseNaturalReminder', () => {
  const refDate = new Date('2026-12-09T09:00:00');

  it('parses one-time reminder with tomorrow and 10 AM', () => {
    const res = parseNaturalReminder(
      'Remind me to collect payment from Rahul tomorrow at 10 AM.',
      refDate
    );
    expect(res.title).toBe('Collect payment from Rahul');
    expect(res.frequency).toBe('none');
    expect(res.startDate).toBe('2026-12-10');
    expect(res.notificationTimes).toEqual(['10:00']);
    expect(res.isAmbiguous).toBe(false);
  });

  it('parses every Friday and flags missing time as ambiguous', () => {
    const res = parseNaturalReminder(
      'Remind me to submit the architecture document every Friday.',
      refDate
    );
    expect(res.title).toBe('Submit the architecture document');
    expect(res.frequency).toBe('weekly');
    expect(res.weekdays).toEqual([5]);
    expect(res.isAmbiguous).toBe(true);
  });

  it('parses every 2 days', () => {
    const res = parseNaturalReminder(
      'Follow up with the client every 2 days until completed.',
      refDate
    );
    expect(res.title).toBe('Follow up with the client');
    expect(res.frequency).toBe('every_x_days');
    expect(res.interval).toBe(2);
    expect(res.isAmbiguous).toBe(true);
  });

  it('parses every 3 hours without ambiguity', () => {
    const res = parseNaturalReminder(
      'Remind me to check the project status every 3 hours.',
      refDate
    );
    expect(res.title).toBe('Check the project status');
    expect(res.frequency).toBe('every_x_hours');
    expect(res.interval).toBe(3);
    expect(res.isAmbiguous).toBe(false);
  });

  it('parses multiple daily times (10 AM and 5 PM)', () => {
    const res = parseNaturalReminder(
      'Remind me about the pending payment at 10 AM and 5 PM daily.',
      refDate
    );
    expect(res.title).toBe('Pending payment');
    expect(res.frequency).toBe('daily');
    expect(res.notificationTimes).toEqual(['10:00', '17:00']);
    expect(res.isAmbiguous).toBe(false);
  });

  it('parses explicit month/day date (December 15)', () => {
    const res = parseNaturalReminder(
      'Remind me to call the client on December 15.',
      refDate
    );
    expect(res.title).toBe('Call the client');
    expect(res.startDate).toBe('2026-12-15');
    expect(res.isAmbiguous).toBe(true);
  });
});
