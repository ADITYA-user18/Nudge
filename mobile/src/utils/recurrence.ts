import {
  addDays,
  addHours,
  addMonths,
  addWeeks,
  addYears,
  format,
  isAfter,
  isBefore,
  parseISO,
  setHours,
  setMinutes,
  setSeconds,
} from 'date-fns';
import { WEEKDAY_LABELS } from '@/constants/app';
import { formatTime24To12 } from '@/utils/timeFormat';
import type { RecurrenceFrequency, Reminder, ReminderSchedule } from '@/types/reminder';

export function formatRecurrenceLabel(schedule: ReminderSchedule | null): string {
  if (!schedule || schedule.frequency === 'none') {
    return 'One-time';
  }

  const { frequency, interval, weekdays, notificationTimes } = schedule;
  const timesSuffix =
    notificationTimes.length > 1
      ? ` (${notificationTimes.map(formatTime24To12).join(', ')})`
      : '';

  switch (frequency) {
    case 'hourly':
      return 'Every hour';
    case 'every_x_hours':
      return `Every ${interval} ${interval === 1 ? 'hour' : 'hours'}`;
    case 'daily':
      return `Daily${timesSuffix}`;
    case 'every_x_days':
      return `Every ${interval} ${interval === 1 ? 'day' : 'days'}${timesSuffix}`;
    case 'weekly': {
      if (weekdays.length > 0) {
        const days = weekdays
          .slice()
          .sort((a, b) => a - b)
          .map((d) => WEEKDAY_LABELS[d]?.short ?? '')
          .filter(Boolean)
          .join(', ');
        return `Weekly on ${days}${timesSuffix}`;
      }
      return `Weekly${timesSuffix}`;
    }
    case 'every_x_weeks':
      return `Every ${interval} ${interval === 1 ? 'week' : 'weeks'}${timesSuffix}`;
    case 'monthly':
      return `Monthly${timesSuffix}`;
    case 'yearly':
      return `Yearly${timesSuffix}`;
    case 'custom': {
      if (weekdays.length > 0) {
        const days = weekdays
          .slice()
          .sort((a, b) => a - b)
          .map((d) => WEEKDAY_LABELS[d]?.short ?? '')
          .filter(Boolean)
          .join(', ');
        return `Every ${days}${timesSuffix}`;
      }
      return `Custom${timesSuffix}`;
    }
    default:
      return 'Custom';
  }
}

function applyTime(date: Date, hhmm: string): Date {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  let d = setHours(date, Number.isNaN(h) ? 9 : h);
  d = setMinutes(d, Number.isNaN(m) ? 0 : m);
  d = setSeconds(d, 0);
  d.setMilliseconds(0);
  return d;
}

/**
 * Generates upcoming occurrence timestamps (Date[]) for a reminder within [fromDate, windowEnd].
 * Used by both the UI ("Preview next notification" & Calendar dots) and the Notification Engine.
 */
export function generateOccurrences(
  reminder: Pick<Reminder, 'startAt' | 'endAt' | 'snoozedUntil' | 'status' | 'recurrenceEnabled' | 'schedule'>,
  fromDate: Date,
  windowEnd: Date,
  maxCount = 24
): Date[] {
  if (reminder.status === 'completed' || reminder.status === 'paused' || reminder.status === 'deleted') {
    return [];
  }

  const results: Date[] = [];

  // If snoozed, the snoozedUntil time is the immediate next occurrence
  if (reminder.status === 'snoozed' && reminder.snoozedUntil) {
    const snoozeDate = parseISO(reminder.snoozedUntil);
    if (!Number.isNaN(snoozeDate.getTime()) && isAfter(snoozeDate, fromDate) && !isAfter(snoozeDate, windowEnd)) {
      results.push(snoozeDate);
    }
  }

  const startAtDate = parseISO(reminder.startAt);
  if (Number.isNaN(startAtDate.getTime())) return results;

  const endBoundary = reminder.endAt
    ? parseISO(reminder.endAt)
    : reminder.schedule?.endDate
    ? setHours(setMinutes(parseISO(reminder.schedule.endDate), 59), 23)
    : null;

  const effectiveEnd =
    endBoundary && isBefore(endBoundary, windowEnd) ? endBoundary : windowEnd;

  const schedule = reminder.schedule;
  if (!reminder.recurrenceEnabled || !schedule || schedule.frequency === 'none') {
    if (
      reminder.status !== 'snoozed' &&
      isAfter(startAtDate, fromDate) &&
      !isAfter(startAtDate, effectiveEnd)
    ) {
      results.push(startAtDate);
    }
    return results.slice(0, maxCount);
  }

  const freq: RecurrenceFrequency = schedule.frequency;
  const interval = Math.max(1, schedule.interval || 1);
  const times =
    schedule.notificationTimes && schedule.notificationTimes.length > 0
      ? schedule.notificationTimes.slice().sort()
      : [format(startAtDate, 'HH:mm')];

  // Hourly / Every X hours
  if (freq === 'hourly' || freq === 'every_x_hours') {
    const stepHours = freq === 'hourly' ? 1 : interval;
    let cursor = new Date(startAtDate);
    let safety = 0;
    while (!isAfter(cursor, effectiveEnd) && results.length < maxCount && safety < 500) {
      safety++;
      if (isAfter(cursor, fromDate)) {
        results.push(new Date(cursor));
      }
      cursor = addHours(cursor, stepHours);
    }
    return results;
  }

  // Day-based / Week-based / Month-based / Year-based / Custom weekdays
  let dayCursor = parseISO(schedule.startDate || format(startAtDate, 'yyyy-MM-dd'));
  if (Number.isNaN(dayCursor.getTime())) {
    dayCursor = new Date(startAtDate);
  }
  dayCursor = setHours(setMinutes(setSeconds(dayCursor, 0), 0), 0);

  let safety = 0;
  while (!isAfter(dayCursor, effectiveEnd) && results.length < maxCount && safety < 400) {
    safety++;

    if (freq === 'weekly' || freq === 'every_x_weeks' || freq === 'custom') {
      const targetDays =
        schedule.weekdays && schedule.weekdays.length > 0
          ? schedule.weekdays
          : [startAtDate.getDay()];

      // Iterate each day in the current week block
      for (let offset = 0; offset < 7 && results.length < maxCount; offset++) {
        const candidateDay = addDays(dayCursor, offset);
        if (isAfter(candidateDay, effectiveEnd)) break;
        if (targetDays.includes(candidateDay.getDay())) {
          for (const t of times) {
            const occ = applyTime(candidateDay, t);
            if (isAfter(occ, fromDate) && !isAfter(occ, effectiveEnd) && !isBefore(occ, startAtDate)) {
              results.push(occ);
              if (results.length >= maxCount) break;
            }
          }
        }
      }
      const weekStep = freq === 'every_x_weeks' ? interval : 1;
      dayCursor = addWeeks(dayCursor, weekStep);
    } else if (freq === 'daily' || freq === 'every_x_days') {
      for (const t of times) {
        const occ = applyTime(dayCursor, t);
        if (isAfter(occ, fromDate) && !isAfter(occ, effectiveEnd) && !isBefore(occ, startAtDate)) {
          results.push(occ);
          if (results.length >= maxCount) break;
        }
      }
      dayCursor = addDays(dayCursor, freq === 'daily' ? 1 : interval);
    } else if (freq === 'monthly') {
      for (const t of times) {
        const occ = applyTime(dayCursor, t);
        if (isAfter(occ, fromDate) && !isAfter(occ, effectiveEnd) && !isBefore(occ, startAtDate)) {
          results.push(occ);
          if (results.length >= maxCount) break;
        }
      }
      dayCursor = addMonths(dayCursor, interval);
    } else if (freq === 'yearly') {
      for (const t of times) {
        const occ = applyTime(dayCursor, t);
        if (isAfter(occ, fromDate) && !isAfter(occ, effectiveEnd) && !isBefore(occ, startAtDate)) {
          results.push(occ);
          if (results.length >= maxCount) break;
        }
      }
      dayCursor = addYears(dayCursor, interval);
    } else {
      break;
    }
  }

  return results
    .sort((a, b) => a.getTime() - b.getTime())
    .slice(0, maxCount);
}

export function getNextOccurrence(
  reminder: Pick<Reminder, 'startAt' | 'endAt' | 'snoozedUntil' | 'status' | 'recurrenceEnabled' | 'schedule'>,
  fromDate: Date = new Date()
): Date | null {
  const windowEnd = addYears(fromDate, 1);
  const occs = generateOccurrences(reminder, fromDate, windowEnd, 1);
  return occs[0] ?? null;
}
