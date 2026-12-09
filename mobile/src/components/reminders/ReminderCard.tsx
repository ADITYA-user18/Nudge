import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { format, isPast, isToday, isTomorrow, parseISO } from 'date-fns';
import { CATEGORY_CONFIG, SNOOZE_OPTIONS } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { formatRecurrenceLabel, getNextOccurrence } from '@/utils/recurrence';
import { Badge, BottomSheet, Card, Checkbox, IconButton } from '@/components/ui';
import { PriorityIndicator } from './PriorityIndicator';
import type { Reminder } from '@/types/reminder';

interface ReminderCardProps {
  reminder: Reminder;
  index?: number;
  onPress?: () => void;
  onComplete: (id: string) => void;
  onSnooze: (id: string, minutes: number) => void;
  onEdit: (id: string) => void;
  onTogglePause: (id: string) => void;
  onDelete: (id: string) => void;
}

export const ReminderCard = React.memo(function ReminderCard({
  reminder,
  index = 0,
  onPress,
  onComplete,
  onSnooze,
  onEdit,
  onTogglePause,
  onDelete,
}: ReminderCardProps) {
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const nextDate =
    getNextOccurrence(reminder) ?? parseISO(reminder.startAt);
  const isValidDate = !Number.isNaN(nextDate.getTime());
  const isCompleted = reminder.status === 'completed';
  const isPaused = reminder.status === 'paused';
  const isSnoozed = reminder.status === 'snoozed';
  const isOverdue =
    !isCompleted &&
    !isPaused &&
    isValidDate &&
    isPast(nextDate);

  const formatScheduleTime = (): string => {
    if (!isValidDate) return 'No date';
    const timeStr = format(nextDate, 'h:mm a');
    if (isToday(nextDate)) return `Today, ${timeStr}`;
    if (isTomorrow(nextDate)) return `Tomorrow, ${timeStr}`;
    return format(nextDate, 'MMM d, h:mm a');
  };

  const categoryInfo = CATEGORY_CONFIG[reminder.category] ?? CATEGORY_CONFIG.other;

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 35).duration(220)}>
      <Pressable
        onPress={() => {
          void haptics.light();
          onPress?.();
        }}
      >
        <Card
          style={{
            opacity: isPaused ? 0.72 : 1,
            borderLeftWidth: isOverdue ? 3.5 : 1,
            borderLeftColor: isOverdue ? colors.danger : colors.border,
          }}
          className="gap-2.5"
        >
          <View className="flex-row items-start gap-3">
            <View className="pt-0.5">
              <Checkbox
                checked={isCompleted}
                onCheckedChange={() => onComplete(reminder.id)}
              />
            </View>

            <View className="flex-1 gap-1">
              <View className="flex-row items-center justify-between gap-2">
                <Text
                  style={{
                    color: isCompleted ? colors.textSecondary : colors.text,
                    textDecorationLine: isCompleted ? 'line-through' : 'none',
                  }}
                  className="flex-1 text-[15px] font-semibold leading-5"
                  numberOfLines={2}
                >
                  {reminder.title}
                </Text>
                <IconButton
                  accessibilityLabel="More actions"
                  size="sm"
                  variant="default"
                  onPress={() => setMenuOpen(true)}
                  icon={
                    <MaterialIcons
                      name="more-vert"
                      size={18}
                      color={colors.textSecondary}
                    />
                  }
                />
              </View>

              {reminder.description ? (
                <Text
                  style={{ color: colors.textSecondary }}
                  className="text-xs leading-4"
                  numberOfLines={2}
                >
                  {reminder.description}
                </Text>
              ) : null}

              <View className="mt-1 flex-row flex-wrap items-center gap-2">
                <View className="flex-row items-center gap-1">
                  <MaterialIcons
                    name="schedule"
                    size={13}
                    color={isOverdue ? colors.danger : colors.primary}
                  />
                  <Text
                    style={{
                      color: isOverdue ? colors.danger : colors.textSecondary,
                    }}
                    className="text-xs font-medium"
                  >
                    {formatScheduleTime()}
                  </Text>
                </View>

                {reminder.recurrenceEnabled ? (
                  <Badge
                    variant="primary"
                    label={formatRecurrenceLabel(reminder.schedule)}
                    icon={
                      <MaterialIcons
                        name="repeat"
                        size={11}
                        color={colors.primary}
                      />
                    }
                  />
                ) : null}

                <PriorityIndicator priority={reminder.priority} />

                {isPaused ? <Badge variant="warning" label="Paused" /> : null}
                {isSnoozed ? <Badge variant="info" label="Snoozed" /> : null}
                {isOverdue ? <Badge variant="danger" label="Overdue" /> : null}
              </View>

              <View className="mt-1 flex-row items-center justify-between">
                <View className="flex-row items-center gap-1">
                  <MaterialIcons
                    name={categoryInfo.icon as keyof typeof MaterialIcons.glyphMap}
                    size={12}
                    color={colors.textSecondary}
                  />
                  <Text
                    style={{ color: colors.textSecondary }}
                    className="text-[11px]"
                  >
                    {categoryInfo.label}
                  </Text>
                </View>

                {!isCompleted ? (
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => {
                        void haptics.light();
                        onSnooze(reminder.id, 10);
                      }}
                      style={{ backgroundColor: colors.mutedBg }}
                      className="flex-row items-center gap-1 rounded-lg px-2 py-1"
                    >
                      <MaterialIcons
                        name="snooze"
                        size={13}
                        color={colors.textSecondary}
                      />
                      <Text
                        style={{ color: colors.textSecondary }}
                        className="text-[11px] font-semibold"
                      >
                        10m
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </Card>
      </Pressable>

      <BottomSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={reminder.title}
      >
        <View className="gap-2">
          {!isCompleted ? (
            <ActionRow
              icon="check-circle-outline"
              label="Mark as completed"
              color={colors.success}
              onPress={() => {
                setMenuOpen(false);
                onComplete(reminder.id);
              }}
            />
          ) : null}
          {!isCompleted ? (
            <View className="gap-1.5 py-1">
              <Text
                style={{ color: colors.textSecondary }}
                className="px-2 text-xs font-semibold uppercase"
              >
                Snooze
              </Text>
              <View className="flex-row flex-wrap gap-2 px-1">
                {SNOOZE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.minutes}
                    onPress={() => {
                      setMenuOpen(false);
                      onSnooze(reminder.id, opt.minutes);
                    }}
                    style={{
                      backgroundColor: colors.mutedBg,
                      borderColor: colors.border,
                      borderWidth: 1,
                    }}
                    className="rounded-xl px-3 py-2"
                  >
                    <Text
                      style={{ color: colors.text }}
                      className="text-xs font-semibold"
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          <ActionRow
            icon="edit"
            label="Edit reminder"
            color={colors.text}
            onPress={() => {
              setMenuOpen(false);
              onEdit(reminder.id);
            }}
          />
          {!isCompleted ? (
            <ActionRow
              icon={isPaused ? 'play-arrow' : 'pause'}
              label={isPaused ? 'Resume reminder' : 'Pause reminder'}
              color={colors.warning}
              onPress={() => {
                setMenuOpen(false);
                onTogglePause(reminder.id);
              }}
            />
          ) : null}
          <ActionRow
            icon="delete-outline"
            label="Delete reminder"
            color={colors.danger}
            onPress={() => {
              setMenuOpen(false);
              onDelete(reminder.id);
            }}
          />
        </View>
      </BottomSheet>
    </Animated.View>
  );
});

function ActionRow({
  icon,
  label,
  color,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        void haptics.light();
        onPress();
      }}
      style={{ backgroundColor: colors.mutedBg }}
      className="flex-row items-center gap-3 rounded-xl px-4 py-3.5"
    >
      <MaterialIcons name={icon} size={20} color={color} />
      <Text style={{ color }} className="text-sm font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}
