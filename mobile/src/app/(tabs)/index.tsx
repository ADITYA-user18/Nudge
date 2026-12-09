import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { format, isPast, isToday, parseISO, startOfDay, isAfter } from 'date-fns';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { useNotificationPermissionStore } from '@/services/notifications/useNotificationLifecycle';
import { getNextOccurrence } from '@/utils/recurrence';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import { ReminderCard } from '@/components/reminders/ReminderCard';
import { NotificationPermissionCard } from '@/components/reminders/NotificationPermissionCard';
import { FloatingActionButton } from '@/components/common/FloatingActionButton';
import type { Reminder } from '@/types/reminder';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeDashboardScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const reminders = useReminderStore((s) => s.reminders);
  const bannerDismissed = useSettingsStore((s) => s.permissionBannerDismissed);
  const setBannerDismissed = useSettingsStore((s) => s.setPermissionBannerDismissed);
  const permissionStatus = useNotificationPermissionStore((s) => s.permissionStatus);
  const requestPermission = useNotificationPermissionStore((s) => s.requestPermission);
  const actions = useReminderActions();

  const activeReminders = useMemo(
    () => reminders.filter((r) => r.status !== 'deleted'),
    [reminders]
  );

  const {
    todayList,
    upcomingList,
    overdueList,
    recentlyCompleted,
    nextReminder,
  } = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now);

    const overdue: Reminder[] = [];
    const today: Reminder[] = [];
    const upcoming: Reminder[] = [];
    const completed: Reminder[] = [];

    for (const r of activeReminders) {
      if (r.status === 'completed') {
        completed.push(r);
        continue;
      }
      if (r.status === 'paused') continue;

      const next = getNextOccurrence(r, todayStart) ?? parseISO(r.startAt);
      if (Number.isNaN(next.getTime())) continue;

      if (isPast(next) && !isToday(next)) {
        overdue.push(r);
      } else if (isToday(next)) {
        if (isPast(next)) {
          overdue.push(r);
        } else {
          today.push(r);
        }
      } else if (isAfter(next, now)) {
        upcoming.push(r);
      }
    }

    const futureCandidates = [...today, ...upcoming]
      .map((r) => ({ r, next: getNextOccurrence(r, now) ?? parseISO(r.startAt) }))
      .filter((item) => !Number.isNaN(item.next.getTime()) && isAfter(item.next, now))
      .sort((a, b) => a.next.getTime() - b.next.getTime());

    return {
      todayList: today,
      upcomingList: upcoming.slice(0, 5),
      overdueList: overdue,
      recentlyCompleted: completed.slice(0, 3),
      nextReminder: futureCandidates[0]?.r ?? null,
    };
  }, [activeReminders]);

  const nextReminderTime = useMemo(() => {
    if (!nextReminder) return null;
    const occ = getNextOccurrence(nextReminder) ?? parseISO(nextReminder.startAt);
    return Number.isNaN(occ.getTime()) ? null : occ;
  }, [nextReminder]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 100, gap: 20 }}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between">
          <View className="gap-0.5">
            <Text style={{ color: colors.textSecondary }} className="text-xs font-semibold uppercase tracking-wider">
              {format(new Date(), 'EEEE, MMM d')}
            </Text>
            <Text style={{ color: colors.text }} className="text-2xl font-bold">
              {getGreeting()}
            </Text>
          </View>
          <Button
            label="Quick Add"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/quick-add')}
            leftIcon={<MaterialIcons name="bolt" size={16} color={colors.primary} />}
          />
        </View>

        {/* Stats Row */}
        <View className="flex-row gap-3">
          <StatCard label="Today" value={todayList.length} accent={colors.primary} />
          <StatCard label="Overdue" value={overdueList.length} accent={colors.danger} />
          <StatCard label="Done" value={recentlyCompleted.length} accent={colors.success} />
        </View>

        {/* Live OS Notification Permission Status */}
        {!bannerDismissed && permissionStatus !== 'granted' ? (
          <NotificationPermissionCard
            status={permissionStatus}
            onRequestPermission={() => void requestPermission()}
            onDismiss={() => setBannerDismissed(true)}
          />
        ) : null}

        {/* Next Upcoming Spotlight */}
        {nextReminder && nextReminderTime ? (
          <Pressable onPress={() => actions.openReminder(nextReminder.id)}>
            <Card
              style={{
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              }}
              className="gap-2"
            >
              <View className="flex-row items-center justify-between">
                <Badge label="Next Up" variant="primary" />
                <Text style={{ color: colors.primary }} className="text-xs font-bold">
                  {format(nextReminderTime, isToday(nextReminderTime) ? 'h:mm a' : 'MMM d, h:mm a')}
                </Text>
              </View>
              <Text style={{ color: colors.text }} className="text-base font-bold" numberOfLines={1}>
                {nextReminder.title}
              </Text>
            </Card>
          </Pressable>
        ) : null}

        {/* Empty State if no reminders yet */}
        {activeReminders.length === 0 ? (
          <Card>
            <EmptyState
              icon="notifications-active"
              title="No reminders yet"
              description="Create a structured reminder or type naturally like 'Follow up with Rahul every 2 days at 10 AM'."
              actionLabel="Create Reminder"
              onAction={() => router.push('/create')}
            />
          </Card>
        ) : null}

        {/* Overdue Section */}
        {overdueList.length > 0 ? (
          <ReminderSection
            title="Overdue"
            count={overdueList.length}
            accent={colors.danger}
            items={overdueList}
            actions={actions}
          />
        ) : null}

        {/* Today Section */}
        {todayList.length > 0 ? (
          <ReminderSection
            title="Today"
            count={todayList.length}
            accent={colors.primary}
            items={todayList}
            actions={actions}
          />
        ) : null}

        {/* Upcoming Section */}
        {upcomingList.length > 0 ? (
          <ReminderSection
            title="Upcoming"
            count={upcomingList.length}
            accent={colors.info}
            items={upcomingList}
            actions={actions}
          />
        ) : null}

        {/* Recently Completed Section */}
        {recentlyCompleted.length > 0 ? (
          <ReminderSection
            title="Recently Completed"
            count={recentlyCompleted.length}
            accent={colors.success}
            items={recentlyCompleted}
            actions={actions}
          />
        ) : null}
      </ScrollView>

      <FloatingActionButton
        onPress={() => router.push('/create')}
        onLongPress={() => router.push('/quick-add')}
      />
    </SafeAreaView>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: string;
}) {
  const { colors } = useTheme();
  return (
    <Card className="flex-1 items-start gap-1 py-3 px-3.5">
      <Text style={{ color: accent }} className="text-2xl font-bold">
        {value}
      </Text>
      <Text style={{ color: colors.textSecondary }} className="text-xs font-medium">
        {label}
      </Text>
    </Card>
  );
}

function ReminderSection({
  title,
  count,
  accent,
  items,
  actions,
}: {
  title: string;
  count: number;
  accent: string;
  items: Reminder[];
  actions: ReturnType<typeof useReminderActions>;
}) {
  const { colors } = useTheme();
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View style={{ backgroundColor: accent }} className="h-2 w-2 rounded-full" />
          <Text style={{ color: colors.text }} className="text-base font-bold">
            {title}
          </Text>
        </View>
        <Text style={{ color: colors.textSecondary }} className="text-xs font-semibold">
          {count}
        </Text>
      </View>
      <View className="gap-2.5">
        {items.map((item, idx) => (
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
        ))}
      </View>
    </View>
  );
}
