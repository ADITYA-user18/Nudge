import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { addDays, format, parseISO } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { CATEGORY_CONFIG, SNOOZE_OPTIONS } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { formatRecurrenceLabel, generateOccurrences } from '@/utils/recurrence';
import { Badge, Button, Card, Dialog, IconButton } from '@/components/ui';
import { PriorityIndicator } from '@/components/reminders/PriorityIndicator';

export default function ReminderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const reminder = useReminderStore((s) =>
    s.reminders.find((r) => r.id === id)
  );
  const allHistory = useReminderStore((s) => s.history);
  const history = useMemo(
    () => allHistory.filter((h) => h.reminderId === id),
    [allHistory, id]
  );
  const actions = useReminderActions();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const upcomingOccurrences = useMemo(() => {
    if (!reminder) return [];
    const now = new Date();
    return generateOccurrences(reminder, now, addDays(now, 30), 5);
  }, [reminder]);

  if (!reminder) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View className="flex-1 items-center justify-center p-6 gap-4">
          <Text style={{ color: colors.text }} className="text-lg font-bold">
            Reminder not found
          </Text>
          <Button label="Go Back" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const categoryInfo = CATEGORY_CONFIG[reminder.category] ?? CATEGORY_CONFIG.other;
  const startAtDate = parseISO(reminder.startAt);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{ borderBottomColor: colors.border }}
        className="flex-row items-center justify-between border-b px-5 py-3.5"
      >
        <IconButton
          accessibilityLabel="Back"
          onPress={() => router.back()}
          icon={<MaterialIcons name="arrow-back" size={20} color={colors.text} />}
        />
        <Text style={{ color: colors.text }} className="text-base font-bold">
          Reminder Details
        </Text>
        <IconButton
          accessibilityLabel="Edit"
          onPress={() => actions.editReminder(reminder.id)}
          icon={<MaterialIcons name="edit" size={20} color={colors.primary} />}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
      >
        <Card className="gap-3">
          <View className="flex-row flex-wrap items-center gap-2">
            <PriorityIndicator priority={reminder.priority} />
            <Badge label={categoryInfo.label} />
            <Badge
              label={reminder.status}
              variant={
                reminder.status === 'completed'
                  ? 'success'
                  : reminder.status === 'paused'
                  ? 'warning'
                  : 'primary'
              }
            />
          </View>

          <Text style={{ color: colors.text }} className="text-xl font-bold">
            {reminder.title}
          </Text>

          {reminder.description ? (
            <Text style={{ color: colors.textSecondary }} className="text-sm leading-5">
              {reminder.description}
            </Text>
          ) : null}

          <View className="gap-1.5 pt-2">
            <View className="flex-row items-center gap-2">
              <MaterialIcons name="schedule" size={16} color={colors.primary} />
              <Text style={{ color: colors.text }} className="text-sm font-medium">
                {Number.isNaN(startAtDate.getTime())
                  ? 'No start time'
                  : format(startAtDate, 'EEE, MMM d, yyyy • h:mm a')}
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <MaterialIcons name="repeat" size={16} color={colors.primary} />
              <Text style={{ color: colors.textSecondary }} className="text-sm">
                {formatRecurrenceLabel(reminder.schedule)}
              </Text>
            </View>
          </View>
        </Card>

        {upcomingOccurrences.length > 0 ? (
          <Card className="gap-2.5">
            <Text style={{ color: colors.text }} className="text-sm font-bold">
              Upcoming Notifications
            </Text>
            {upcomingOccurrences.map((occ, idx) => (
              <View key={idx} className="flex-row items-center gap-2">
                <View
                  style={{ backgroundColor: colors.primary }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                <Text style={{ color: colors.textSecondary }} className="text-xs">
                  {format(occ, 'EEE, MMM d • h:mm a')}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <View className="gap-2.5">
          <Button
            label={
              reminder.status === 'completed'
                ? 'Reopen Reminder'
                : 'Mark Completed'
            }
            onPress={() => actions.completeReminder(reminder.id)}
            fullWidth
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label={`Snooze ${SNOOZE_OPTIONS[0].minutes}m`}
                variant="secondary"
                onPress={() =>
                  actions.snoozeReminder(reminder.id, SNOOZE_OPTIONS[0].minutes)
                }
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label={reminder.status === 'paused' ? 'Resume' : 'Pause'}
                variant="outline"
                onPress={() => actions.togglePauseReminder(reminder.id)}
                fullWidth
              />
            </View>
          </View>
          <Button
            label="Delete Reminder"
            variant="danger"
            onPress={() => setConfirmDelete(true)}
            fullWidth
          />
        </View>

        {history.length > 0 ? (
          <Card className="gap-2.5">
            <Text style={{ color: colors.text }} className="text-sm font-bold">
              Activity Log
            </Text>
            {history.slice(0, 10).map((entry) => (
              <View key={entry.id} className="flex-row items-center justify-between">
                <Text style={{ color: colors.text }} className="text-xs font-medium capitalize">
                  {entry.action}
                  {entry.metadata ? ` (${entry.metadata})` : ''}
                </Text>
                <Text style={{ color: colors.textSecondary }} className="text-xs">
                  {format(parseISO(entry.actionAt), 'MMM d, h:mm a')}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete reminder?"
        description="This will cancel all scheduled notifications for this reminder."
        confirmLabel="Delete"
        confirmVariant="danger"
        onConfirm={() => {
          setConfirmDelete(false);
          void actions.deleteReminder(reminder.id);
          router.back();
        }}
      />
    </SafeAreaView>
  );
}
