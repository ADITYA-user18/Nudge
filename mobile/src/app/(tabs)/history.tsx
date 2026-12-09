import React, { useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, parseISO } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { Badge, Card, EmptyState, Tabs, type TabItem } from '@/components/ui';
import type { HistoryAction, ReminderHistoryEntry } from '@/types/reminder';

type HistoryFilter = 'all' | 'completed' | 'snoozed' | 'missed' | 'deleted';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const history = useReminderStore((s) => s.history);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return history;
    return history.filter((h) => h.action === filter);
  }, [history, filter]);

  const tabs: TabItem<HistoryFilter>[] = [
    { value: 'all', label: 'All', count: history.length },
    { value: 'completed', label: 'Completed' },
    { value: 'snoozed', label: 'Snoozed' },
    { value: 'missed', label: 'Missed' },
    { value: 'deleted', label: 'Deleted' },
  ];

  const getBadgeProps = (action: HistoryAction) => {
    switch (action) {
      case 'completed':
        return { variant: 'success' as const, label: 'Completed', icon: 'check-circle' as const };
      case 'snoozed':
        return { variant: 'info' as const, label: 'Snoozed', icon: 'snooze' as const };
      case 'missed':
        return { variant: 'warning' as const, label: 'Missed', icon: 'warning' as const };
      case 'deleted':
        return { variant: 'danger' as const, label: 'Deleted', icon: 'delete' as const };
      case 'paused':
        return { variant: 'warning' as const, label: 'Paused', icon: 'pause' as const };
      default:
        return { variant: 'primary' as const, label: action, icon: 'history' as const };
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View className="px-5 pt-4 pb-2 gap-3">
        <Text style={{ color: colors.text }} className="text-2xl font-bold">
          History
        </Text>
        <Tabs<HistoryFilter>
          tabs={tabs}
          value={filter}
          onChange={setFilter}
          scrollable
        />
      </View>

      <FlatList<ReminderHistoryEntry>
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 10 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const badge = getBadgeProps(item.action);
          const dt = parseISO(item.actionAt);
          return (
            <Card className="flex-row items-center justify-between gap-3">
              <View className="flex-1 gap-1">
                <Text style={{ color: colors.text }} className="text-sm font-semibold" numberOfLines={1}>
                  {item.reminderTitle}
                </Text>
                <View className="flex-row items-center gap-2">
                  <Badge
                    variant={badge.variant}
                    label={badge.label}
                    icon={<MaterialIcons name={badge.icon} size={11} color={colors.text} />}
                  />
                  {item.metadata ? (
                    <Text style={{ color: colors.textSecondary }} className="text-xs">
                      {item.metadata}
                    </Text>
                  ) : null}
                </View>
              </View>
              <Text style={{ color: colors.textSecondary }} className="text-xs">
                {Number.isNaN(dt.getTime()) ? '' : format(dt, 'MMM d, h:mm a')}
              </Text>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="history"
            title="No activity yet"
            description="Completed, snoozed, missed, and deleted reminder events will appear here."
          />
        }
      />
    </SafeAreaView>
  );
}
