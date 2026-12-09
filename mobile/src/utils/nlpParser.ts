import { addDays, format, isBefore, parse, startOfDay } from 'date-fns';
import type { ParsedNaturalReminder, RecurrenceFrequency } from '@/types/reminder';

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

const MONTH_NAMES =
  'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';

function to24Hour(hour: number, minute: number, meridiem?: string): string {
  let h = hour;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === 'pm' && h < 12) h += 12;
    if (m === 'am' && h === 12) h = 0;
  }
  return `${String(Math.min(23, Math.max(0, h))).padStart(2, '0')}:${String(
    Math.min(59, Math.max(0, minute))
  ).padStart(2, '0')}`;
}

function capitalizeFirst(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function parseNaturalReminder(
  rawInput: string,
  referenceDate: Date = new Date()
): ParsedNaturalReminder {
  const input = rawInput.trim();
  let working = input;

  let frequency: RecurrenceFrequency = 'none';
  let interval = 1;
  const weekdays: number[] = [];
  const notificationTimes: string[] = [];
  let startDate: string | null = null;

  // 1. Extract times: e.g. "10 AM", "10:30 pm", "17:00", "10 AM and 5 PM"
  const timeRegex = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = timeRegex.exec(input)) !== null) {
    if (match[1] !== undefined) {
      const h = parseInt(match[1], 10);
      const m = match[2] ? parseInt(match[2], 10) : 0;
      const t = to24Hour(h, m, match[3]);
      if (!notificationTimes.includes(t)) notificationTimes.push(t);
    } else if (match[4] !== undefined) {
      const h = parseInt(match[4], 10);
      const m = parseInt(match[5], 10);
      const t = to24Hour(h, m);
      if (!notificationTimes.includes(t)) notificationTimes.push(t);
    }
  }
  notificationTimes.sort();

  // 2. Extract recurrence patterns
  const everyXHours = /\bevery\s+(\d+)\s+hours?\b/i.exec(input);
  const hourly = /\b(hourly|every\s+hour)\b/i.exec(input);
  const everyXDays = /\bevery\s+(\d+)\s+days?\b/i.exec(input);
  const everyXWeeks = /\bevery\s+(\d+)\s+weeks?\b/i.exec(input);
  const daily = /\b(daily|every\s+day)\b/i.exec(input);
  const monthly = /\b(monthly|every\s+month)\b/i.exec(input);
  const yearly = /\b(yearly|annually|every\s+year)\b/i.exec(input);

  const weekdayListRegex =
    /\bevery\s+((?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues|tue|wed|thurs|thur|thu|fri|sat|sun)\b(?:\s*(?:,|and)\s*)?)+)/i.exec(
      input
    );

  if (everyXHours) {
    frequency = 'every_x_hours';
    interval = Math.max(1, parseInt(everyXHours[1], 10));
  } else if (hourly) {
    frequency = 'hourly';
  } else if (everyXDays) {
    frequency = 'every_x_days';
    interval = Math.max(1, parseInt(everyXDays[1], 10));
  } else if (everyXWeeks) {
    frequency = 'every_x_weeks';
    interval = Math.max(1, parseInt(everyXWeeks[1], 10));
  } else if (weekdayListRegex) {
    const dayTokens = weekdayListRegex[1].toLowerCase().split(/[\s,]+|and/);
    for (const tok of dayTokens) {
      const cleaned = tok.trim();
      if (cleaned && cleaned in WEEKDAY_MAP) {
        const idx = WEEKDAY_MAP[cleaned];
        if (!weekdays.includes(idx)) weekdays.push(idx);
      }
    }
    weekdays.sort((a, b) => a - b);
    frequency = weekdays.length > 1 ? 'custom' : 'weekly';
  } else if (daily) {
    frequency = 'daily';
  } else if (monthly) {
    frequency = 'monthly';
  } else if (yearly) {
    frequency = 'yearly';
  }

  // 3. Extract explicit date ("today", "tomorrow", "December 15", "Dec 15", "2026-12-15")
  if (/\btomorrow\b/i.test(input)) {
    startDate = format(addDays(referenceDate, 1), 'yyyy-MM-dd');
  } else if (/\btoday\b/i.test(input)) {
    startDate = format(referenceDate, 'yyyy-MM-dd');
  } else {
    const monthDayRegex = new RegExp(
      `\\b(?:on\\s+)?(${MONTH_NAMES})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
      'i'
    );
    const mdMatch = monthDayRegex.exec(input);
    if (mdMatch) {
      const monthStr = mdMatch[1].slice(0, 3);
      const dayNum = parseInt(mdMatch[2], 10);
      const yearNum = mdMatch[3]
        ? parseInt(mdMatch[3], 10)
        : referenceDate.getFullYear();
      const parsed = parse(`${monthStr} ${dayNum} ${yearNum}`, 'MMM d yyyy', referenceDate);
      if (!Number.isNaN(parsed.getTime())) {
        let candidate = parsed;
        if (!mdMatch[3] && isBefore(candidate, startOfDay(referenceDate))) {
          candidate = parse(`${monthStr} ${dayNum} ${yearNum + 1}`, 'MMM d yyyy', referenceDate);
        }
        startDate = format(candidate, 'yyyy-MM-dd');
      }
    } else {
      const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(input);
      if (isoMatch) {
        startDate = isoMatch[1];
      }
    }
  }

  // If weekly on a specific weekday and no explicit startDate, compute the next matching weekday
  if (!startDate && (frequency === 'weekly' || frequency === 'custom') && weekdays.length > 0) {
    const todayIdx = referenceDate.getDay();
    let minDiff = 7;
    for (const wd of weekdays) {
      const diff = (wd - todayIdx + 7) % 7;
      if (diff < minDiff) minDiff = diff;
    }
    startDate = format(addDays(referenceDate, minDiff), 'yyyy-MM-dd');
  }

  // 4. Clean title by removing trigger phrases & parsed date/time/recurrence tokens
  working = working
    .replace(/^(?:please\s+)?remind\s+me\s+(?:to|about)\s+(?:the\s+)?/i, '')
    .replace(/\buntil\s+completed\b/gi, '')
    .replace(/\bevery\s+\d+\s+(?:hours?|days?|weeks?)\b/gi, '')
    .replace(/\b(?:hourly|daily|weekly|monthly|yearly|annually|every\s+(?:hour|day|week|month|year))\b/gi, '')
    .replace(
      /\bevery\s+(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues|tue|wed|thurs|thur|thu|fri|sat|sun)\b(?:\s*(?:,|and)\s*)?)+/gi,
      ''
    )
    .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s+and\s+\d{1,2}(?::\d{2})?\s*(?:am|pm))*/gi, '')
    .replace(/\b(?:at\s+)?(?:[01]?\d|2[0-3]):[0-5]\d\b/gi, '')
    .replace(/\b(?:on\s+)?(?:tomorrow|today)\b/gi, '')
    .replace(
      new RegExp(
        `\\b(?:on\\s+)?(?:${MONTH_NAMES})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`,
        'gi'
      ),
      ''
    )
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, '')
    .replace(/\s+(?:at|on|and)\s*$/i, '')
    .replace(/[.]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const title = capitalizeFirst(working) || capitalizeFirst(input);

  // 5. Ambiguity detection — never silently invent missing dates or times
  let isAmbiguous = false;
  let ambiguityReason: string | null = null;

  const isHourly = frequency === 'hourly' || frequency === 'every_x_hours';
  if (!isHourly && notificationTimes.length === 0) {
    isAmbiguous = true;
    ambiguityReason = 'No time was specified. Please confirm the reminder time.';
  } else if (frequency === 'none' && !startDate && notificationTimes.length > 0) {
    isAmbiguous = true;
    ambiguityReason = 'No date was specified. Please confirm whether this is for today or another date.';
  } else if (frequency === 'none' && !startDate && notificationTimes.length === 0) {
    isAmbiguous = true;
    ambiguityReason = 'Could not detect a date or time. Please choose when to be reminded.';
  }

  const confidence: 'high' | 'medium' | 'low' = !isAmbiguous
    ? 'high'
    : notificationTimes.length > 0 || startDate !== null || frequency !== 'none'
    ? 'medium'
    : 'low';

  return {
    title,
    frequency,
    interval,
    weekdays,
    notificationTimes,
    startDate,
    isAmbiguous,
    ambiguityReason,
    confidence,
  };
}
