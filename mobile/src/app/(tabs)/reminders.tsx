import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { isAfter, isPast, parseISO } from 'date-fns';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { getNextOccurrence } from '@/utils/recurrence';
import {
  EmptyState,
  Input,
  Select,
  Tabs,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import { ReminderCard } from '@/components/reminders/ReminderCard';
import { FloatingActionButton } from '@/components/common/FloatingActionButton';
import type { Priority, Reminder } from '@/types/reminder';

type FilterType = 'all' | 'active' | 'upcoming' | 'overdue' | 'paused' | 'completed';
type SortType = 'next' | 'created' | 'priority' | 'alpha';

const PRIORITY_WEIGHT: Record<Priority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export default function AllRemindersScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const reminders = useReminderStore((s) => s.reminders);
  const actions = useReminderActions();

  const [filter, setFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortType>('next');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const nonDeleted = useMemo(
    () => reminders.filter((r) => r.status !== 'deleted'),
    [reminders]
  );

  const filteredAndSorted = useMemo(() => {
    const now = new Date();
    const filtered = nonDeleted.filter((r) => {
      if (debouncedQuery) {
        const haystack = `${r.title} ${r.description ?? ''} ${r.category}`.toLowerCase();
        if (!haystack.includes(debouncedQuery)) return false;
      }

      const next = getNextOccurrence(r, now) ?? parseISO(r.startAt);
      const isValid = !Number.isNaN(next.getTime());
      const isOverdue =
        r.status !== 'completed' &&
        r.status !== 'paused' &&
        isValid &&
        isPast(next);

      switch (filter) {
        case 'active':
          return r.status === 'active' || r.status === 'snoozed';
        case 'upcoming':
          return (
            (r.status === 'active' || r.status === 'snoozed') &&
            isValid &&
            isAfter(next, now)
          );
        case 'overdue':
          return isOverdue;
        case 'paused':
          return r.status === 'paused';
        case 'completed':
          return r.status === 'completed';
        default:
          return true;
      }
    });

    return filtered.slice().sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'priority') {
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      }
      if (sortBy === 'created') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      const nextA = (getNextOccurrence(a) ?? parseISO(a.startAt)).getTime();
      const nextB = (getNextOccurrence(b) ?? parseISO(b.startAt)).getTime();
      return nextA - nextB;
    });
  }, [nonDeleted, debouncedQuery, filter, sortBy]);

  const tabs: TabItem<FilterType>[] = [
    { value: 'all', label: 'All', count: nonDeleted.length },
    { value: 'active', label: 'Active' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'paused', label: 'Paused' },
    { value: 'completed', label: 'Completed' },
  ];

  const sortOptions: SelectOption<SortType>[] = [
    { value: 'next', label: 'Next reminder' },
    { value: 'created', label: 'Creation date' },
    { value: 'priority', label: 'Priority' },
    { value: 'alpha', label: 'Alphabetical' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View className="px-5 pt-4 pb-2 gap-3">
        <View className="flex-row items-center justify-between">
          <Text style={{ color: colors.text }} className="text-2xl font-bold">
            Reminders
          </Text>
          <View className="w-40">
            <Select<SortType>
              value={sortBy}
              options={sortOptions}
              onValueChange={setSortBy}
            />
          </View>
        </View>

        <Input
          placeholder="Search reminders..."
          value={searchInput}
          onChangeText={setSearchInput}
          leftElement={
            <MaterialIcons name="search" size={20} color={colors.textSecondary} />
          }
          rightElement={
            searchInput ? (
              <Pressable onPress={() => setSearchInput('')}>
                <MaterialIcons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            ) : null
          }
        />

        <Tabs<FilterType>
          tabs={tabs}
          value={filter}
          onChange={setFilter}
          scrollable
        />
      </View>

      <FlatList<Reminder>
        data={filteredAndSorted}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, paddingBottom: 100, gap: 10 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <ReminderCard
            reminder={item}
            index={index}
            onPress={() => actions.openReminder(item.id)}
            onComplete={actions.completeReminder}
            onSnooze={actions.snoozeReminder}
            onEdit={actions.editReminder}
            onTogglePause={actions.togglePauseReminder}
            onDelete={actions.deleteReminder}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="search-off"
            title="No matching reminders"
            description="Try adjusting your filter or create a new reminder."
            actionLabel="New Reminder"
            onAction={() => router.push('/create')}
          />
        }
      />

      <FloatingActionButton onPress={() => router.push('/create')} />
    </SafeAreaView>
  );
}
