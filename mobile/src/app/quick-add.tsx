import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useSettingsStore } from '@/store/settingsStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { parseNaturalReminder } from '@/utils/nlpParser';
import { formatRecurrenceLabel } from '@/utils/recurrence';
import {
  Badge,
  Button,
  Card,
  DatePicker,
  IconButton,
  Input,
  TextArea,
  TimePicker,
  formatTime24To12,
} from '@/components/ui';

const EXAMPLES = [
  'Remind me to collect payment from Rahul tomorrow at 10 AM.',
  'Remind me to submit the architecture document every Friday.',
  'Follow up with the client every 2 days until completed.',
  'Remind me to check the project status every 3 hours.',
  'Remind me about the pending payment at 10 AM and 5 PM daily.',
];

export default function QuickAddScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const timezone = useSettingsStore((s) => s.timezone);
  const { createReminder } = useReminderActions();

  const [inputText, setInputText] = useState('');
  const parsed = useMemo(() => parseNaturalReminder(inputText), [inputText]);

  const [editedTitle, setEditedTitle] = useState('');
  const [confirmedDate, setConfirmedDate] = useState(
    format(new Date(), 'yyyy-MM-dd')
  );
  const [confirmedTime, setConfirmedTime] = useState('10:00');
  const [userConfirmedAmbiguous, setUserConfirmedAmbiguous] = useState(false);

  const effectiveTitle = editedTitle || parsed.title;
  const effectiveDate = parsed.startDate || confirmedDate;
  const effectiveTimes =
    parsed.notificationTimes.length > 0
      ? parsed.notificationTimes
      : [confirmedTime];

  const handleSave = async () => {
    if (!effectiveTitle.trim()) return;
    if (parsed.isAmbiguous && !userConfirmedAmbiguous) {
      setUserConfirmedAmbiguous(true);
      return;
    }

    const primaryTime = effectiveTimes[0] || '09:00';
    const startAt = new Date(`${effectiveDate}T${primaryTime}:00`).toISOString();
    const recurrenceEnabled = parsed.frequency !== 'none';

    await createReminder({
      title: effectiveTitle,
      category: 'follow_up',
      priority: 'medium',
      startAt,
      timezone,
      recurrenceEnabled,
      schedule: recurrenceEnabled
        ? {
            frequency: parsed.frequency,
            interval: parsed.interval,
            weekdays: parsed.weekdays,
            notificationTimes: effectiveTimes,
            startDate: effectiveDate,
          }
        : null,
    });
    router.back();
  };

  const handleEditInFullForm = () => {
    router.replace({
      pathname: '/create',
      params: {
        title: effectiveTitle,
        date: effectiveDate,
        time: effectiveTimes[0] || '09:00',
        frequency: parsed.frequency,
        interval: String(parsed.interval),
        weekdays: parsed.weekdays.join(','),
        times: effectiveTimes.join(','),
      },
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{ borderBottomColor: colors.border }}
        className="flex-row items-center justify-between border-b px-5 py-3.5"
      >
        <IconButton
          accessibilityLabel="Close"
          onPress={() => router.back()}
          icon={<MaterialIcons name="close" size={20} color={colors.text} />}
        />
        <Text style={{ color: colors.text }} className="text-base font-bold">
          Quick Add
        </Text>
        <View className="w-9" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
      >
        <TextArea
          label="Describe your reminder"
          placeholder="e.g. Remind me to collect payment from Rahul every 2 days at 10 AM"
          value={inputText}
          onChangeText={(txt) => {
            setInputText(txt);
            setEditedTitle('');
            setUserConfirmedAmbiguous(false);
          }}
          minHeight={100}
        />

        {/* Example chips */}
        {!inputText.trim() ? (
          <View className="gap-2">
            <Text
              style={{ color: colors.textSecondary }}
              className="text-xs font-semibold uppercase"
            >
              Try an example
            </Text>
            {EXAMPLES.map((ex) => (
              <Pressable
                key={ex}
                onPress={() => setInputText(ex)}
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                }}
                className="rounded-xl px-3.5 py-2.5"
              >
                <Text style={{ color: colors.text }} className="text-xs leading-4">
                  "{ex}"
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Parsed Preview */}
        {inputText.trim().length > 0 ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text style={{ color: colors.text }} className="text-sm font-bold">
                Parsed Preview
              </Text>
              <Badge
                label={
                  parsed.confidence === 'high'
                    ? 'Ready'
                    : parsed.confidence === 'medium'
                    ? 'Needs confirmation'
                    : 'Incomplete'
                }
                variant={parsed.confidence === 'high' ? 'success' : 'warning'}
              />
            </View>

            <Input
              label="Title"
              value={effectiveTitle}
              onChangeText={setEditedTitle}
            />

            <View className="flex-row flex-wrap gap-2">
              <Badge
                variant="primary"
                label={formatRecurrenceLabel({
                  id: 'p',
                  reminderId: 'p',
                  frequency: parsed.frequency,
                  interval: parsed.interval,
                  weekdays: parsed.weekdays,
                  monthDay: null,
                  notificationTimes: effectiveTimes,
                  startDate: effectiveDate,
                  endDate: null,
                  recurrenceRule: null,
                })}
              />
              {parsed.notificationTimes.map((t) => (
                <Badge key={t} variant="info" label={formatTime24To12(t)} />
              ))}
            </View>

            {parsed.isAmbiguous ? (
              <View
                style={{
                  backgroundColor: colors.warningSoft,
                  borderColor: colors.warning,
                  borderWidth: 1,
                }}
                className="gap-2.5 rounded-xl p-3"
              >
                <View className="flex-row items-center gap-2">
                  <MaterialIcons name="warning" size={16} color={colors.warning} />
                  <Text
                    style={{ color: colors.text }}
                    className="flex-1 text-xs font-semibold"
                  >
                    {parsed.ambiguityReason}
                  </Text>
                </View>
                <View className="flex-row gap-2">
                  {!parsed.startDate ? (
                    <View className="flex-1">
                      <DatePicker
                        label="Confirm Date"
                        value={confirmedDate}
                        onChange={setConfirmedDate}
                      />
                    </View>
                  ) : null}
                  {parsed.notificationTimes.length === 0 ? (
                    <View className="flex-1">
                      <TimePicker
                        label="Confirm Time"
                        value={confirmedTime}
                        onChange={setConfirmedTime}
                      />
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            <View className="flex-row gap-2 pt-1">
              <View className="flex-1">
                <Button
                  label="Edit Details"
                  variant="outline"
                  onPress={handleEditInFullForm}
                  fullWidth
                />
              </View>
              <View className="flex-1">
                <Button
                  label={
                    parsed.isAmbiguous && !userConfirmedAmbiguous
                      ? 'Confirm & Save'
                      : 'Save Reminder'
                  }
                  onPress={handleSave}
                  fullWidth
                />
              </View>
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
