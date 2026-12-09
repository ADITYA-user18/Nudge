import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { generateOccurrences } from '@/utils/recurrence';
import { Card, EmptyState, IconButton } from '@/components/ui';
import { ReminderCard } from '@/components/reminders/ReminderCard';
import { FloatingActionButton } from '@/components/common/FloatingActionButton';
import type { Reminder } from '@/types/reminder';

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const reminders = useReminderStore((s) => s.reminders);
  const actions = useReminderActions();

  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));

  const activeReminders = useMemo(
    () => reminders.filter((r) => r.status !== 'deleted'),
    [reminders]
  );

  // Map YYYY-MM-DD -> Reminder[]
  const dayReminderMap = useMemo(() => {
    const map = new Map<string, Reminder[]>();
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = addDays(endOfMonth(currentMonth), 1);

    for (const r of activeReminders) {
      const datesForReminder = new Set<string>();

      const startAt = parseISO(r.startAt);
      if (!Number.isNaN(startAt.getTime()) && isSameMonth(startAt, currentMonth)) {
        datesForReminder.add(format(startAt, 'yyyy-MM-dd'));
      }

      if (r.recurrenceEnabled && r.schedule) {
        const occs = generateOccurrences(r, monthStart, monthEnd, 60);
        for (const occ of occs) {
          datesForReminder.add(format(occ, 'yyyy-MM-dd'));
        }
      }

      for (const dateKey of datesForReminder) {
        const list = map.get(dateKey) ?? [];
        list.push(r);
        map.set(dateKey, list);
      }
    }
    return map;
  }, [activeReminders, currentMonth]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    return Array.from({ length: 42 }, (_, idx) => addDays(start, idx));
  }, [currentMonth]);

  const selectedKey = format(selectedDate, 'yyyy-MM-dd');
  const selectedReminders = dayReminderMap.get(selectedKey) ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 100, gap: 18 }}
      >
        <View className="flex-row items-center justify-between">
          <Text style={{ color: colors.text }} className="text-2xl font-bold">
            Calendar
          </Text>
          <View className="flex-row items-center gap-2">
            <IconButton
              accessibilityLabel="Previous month"
              onPress={() => setCurrentMonth((m) => subMonths(m, 1))}
              icon={
                <MaterialIcons name="chevron-left" size={22} color={colors.text} />
              }
            />
            <Text style={{ color: colors.text }} className="min-w-28 text-center text-sm font-bold">
              {format(currentMonth, 'MMMM yyyy')}
            </Text>
            <IconButton
              accessibilityLabel="Next month"
              onPress={() => setCurrentMonth((m) => addMonths(m, 1))}
              icon={
                <MaterialIcons name="chevron-right" size={22} color={colors.text} />
              }
            />
          </View>
        </View>

        <Card className="gap-2">
          <View className="flex-row">
            {DAY_HEADERS.map((d) => (
              <Text
                key={d}
                style={{ color: colors.textSecondary }}
                className="flex-1 text-center text-[11px] font-semibold"
              >
                {d}
              </Text>
            ))}
          </View>

          <View className="flex-row flex-wrap">
            {calendarDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const inMonth = isSameMonth(day, currentMonth);
              const isSelected = isSameDay(day, selectedDate);
              const isTodayDate = isSameDay(day, new Date());
              const hasReminders = (dayReminderMap.get(key)?.length ?? 0) > 0;

              return (
                <Pressable
                  key={key}
                  onPress={() => setSelectedDate(day)}
                  style={{ width: '14.285%' }}
                  className="items-center py-1.5"
                >
                  <View
                    style={{
                      backgroundColor: isSelected
                        ? colors.primary
                        : isTodayDate
                        ? colors.primarySoft
                        : 'transparent',
                    }}
                    className="h-9 w-9 items-center justify-center rounded-full"
                  >
                    <Text
                      style={{
                        color: isSelected
                          ? '#FFFFFF'
                          : !inMonth
                          ? colors.textSecondary
                          : isTodayDate
                          ? colors.primary
                          : colors.text,
                        opacity: inMonth ? 1 : 0.4,
                      }}
                      className="text-xs font-semibold"
                    >
                      {format(day, 'd')}
                    </Text>
                  </View>
                  <View className="h-1.5 mt-0.5 items-center justify-center">
                    {hasReminders ? (
                      <View
                        style={{
                          backgroundColor: isSelected ? colors.primary : colors.primary,
                        }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <View className="gap-2.5">
          <Text style={{ color: colors.text }} className="text-base font-bold">
            {format(selectedDate, 'EEEE, MMM d')}
          </Text>

          {selectedReminders.length === 0 ? (
            <Card>
              <EmptyState
                icon="event-available"
                title="Nothing scheduled"
                description="No reminders scheduled for this day."
                actionLabel="Add for this day"
                onAction={() =>
                  router.push({
                    pathname: '/create',
                    params: { date: selectedKey },
                  })
                }
              />
            </Card>
          ) : (
            selectedReminders.map((item, idx) => (
              <ReminderCard
                key={item.id}
                reminder={item}
                index={idx}
                onPress={() => actions.openReminder(item.id)}
                onComplete={actions.completeReminder}
                onSnooze={actions.snoozeReminder}
                onEdit={actions.editReminder}
                onTogglePause={actions.togglePauseReminder}
                onDelete={actions.deleteReminder}
              />
            ))
          )}
        </View>
      </ScrollView>

      <FloatingActionButton
        onPress={() =>
          router.push({ pathname: '/create', params: { date: selectedKey } })
        }
      />
    </SafeAreaView>
  );
}
