import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { FREQUENCY_OPTIONS, WEEKDAY_LABELS } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import {
  Input,
  Select,
  TimePicker,
  formatTime24To12,
  type SelectOption,
} from '@/components/ui';
import type { RecurrenceFrequency } from '@/types/reminder';

interface RecurrenceSelectorProps {
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[];
  notificationTimes: string[];
  onFrequencyChange: (freq: RecurrenceFrequency) => void;
  onIntervalChange: (interval: number) => void;
  onWeekdaysChange: (days: number[]) => void;
  onNotificationTimesChange: (times: string[]) => void;
}

export function RecurrenceSelector({
  frequency,
  interval,
  weekdays,
  notificationTimes,
  onFrequencyChange,
  onIntervalChange,
  onWeekdaysChange,
  onNotificationTimesChange,
}: RecurrenceSelectorProps) {
  const { colors } = useTheme();
  const [newTime, setNewTime] = useState('09:00');

  const freqOptions: SelectOption<RecurrenceFrequency>[] = FREQUENCY_OPTIONS.map(
    (f) => ({
      label: f.label,
      value: f.value,
    })
  );

  const showInterval =
    frequency === 'every_x_hours' ||
    frequency === 'every_x_days' ||
    frequency === 'every_x_weeks';

  const showWeekdays = frequency === 'weekly' || frequency === 'custom';
  const showMultipleTimes =
    frequency !== 'none' &&
    frequency !== 'hourly' &&
    frequency !== 'every_x_hours';

  const toggleWeekday = (dayIndex: number) => {
    void haptics.selection();
    if (weekdays.includes(dayIndex)) {
      onWeekdaysChange(weekdays.filter((d) => d !== dayIndex));
    } else {
      onWeekdaysChange([...weekdays, dayIndex].sort((a, b) => a - b));
    }
  };

  const addNotificationTime = (time: string) => {
    if (!notificationTimes.includes(time)) {
      void haptics.light();
      onNotificationTimesChange([...notificationTimes, time].sort());
    }
  };

  const removeNotificationTime = (time: string) => {
    if (notificationTimes.length <= 1) return;
    void haptics.light();
    onNotificationTimesChange(notificationTimes.filter((t) => t !== time));
  };

  return (
    <View className="gap-4">
      <Select<RecurrenceFrequency>
        label="Repeat frequency"
        value={frequency}
        options={freqOptions}
        onValueChange={onFrequencyChange}
      />

      {showInterval ? (
        <Input
          label={
            frequency === 'every_x_hours'
              ? 'Repeat every (hours)'
              : frequency === 'every_x_weeks'
              ? 'Repeat every (weeks)'
              : 'Repeat every (days)'
          }
          keyboardType="number-pad"
          value={String(interval)}
          onChangeText={(txt) => {
            const parsed = parseInt(txt.replace(/[^0-9]/g, ''), 10);
            onIntervalChange(Number.isNaN(parsed) || parsed < 1 ? 1 : Math.min(parsed, 365));
          }}
          placeholder="2"
        />
      ) : null}

      {showWeekdays ? (
        <View className="gap-2">
          <Text style={{ color: colors.text }} className="text-sm font-medium">
            Repeat on weekdays
          </Text>
          <View className="flex-row justify-between gap-1.5">
            {WEEKDAY_LABELS.map((day) => {
              const selected = weekdays.includes(day.index);
              return (
                <Pressable
                  key={day.index}
                  onPress={() => toggleWeekday(day.index)}
                  style={{
                    backgroundColor: selected ? colors.primary : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                    borderWidth: 1,
                  }}
                  className="h-10 flex-1 items-center justify-center rounded-xl"
                >
                  <Text
                    style={{
                      color: selected ? '#FFFFFF' : colors.text,
                    }}
                    className="text-xs font-bold"
                  >
                    {day.short}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {showMultipleTimes ? (
        <View className="gap-2">
          <Text style={{ color: colors.text }} className="text-sm font-medium">
            Notification times
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {notificationTimes.map((t) => (
              <View
                key={t}
                style={{
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                  borderWidth: 1,
                }}
                className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
              >
                <MaterialIcons name="alarm" size={14} color={colors.primary} />
                <Text
                  style={{ color: colors.primary }}
                  className="text-xs font-semibold"
                >
                  {formatTime24To12(t)}
                </Text>
                {notificationTimes.length > 1 ? (
                  <Pressable onPress={() => removeNotificationTime(t)} hitSlop={6}>
                    <MaterialIcons name="close" size={14} color={colors.primary} />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
          <View className="flex-row items-end gap-2 mt-1">
            <View className="flex-1">
              <TimePicker
                value={newTime}
                onChange={(t) => {
                  setNewTime(t);
                  addNotificationTime(t);
                }}
              />
            </View>
            <Pressable
              onPress={() => addNotificationTime(newTime)}
              style={{ backgroundColor: colors.primarySoft }}
              className="h-12 flex-row items-center gap-1 rounded-xl px-4"
            >
              <MaterialIcons name="add" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary }} className="text-xs font-bold">
                Add time
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
