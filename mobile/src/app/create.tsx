import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addMinutes, format, parseISO } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { CATEGORY_CONFIG, PRIORITY_CONFIG } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import { useReminderStore } from '@/store/reminderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useReminderActions } from '@/hooks/useReminderActions';
import { getNextOccurrence } from '@/utils/recurrence';
import {
  Button,
  Card,
  DatePicker,
  IconButton,
  Input,
  Select,
  Switch,
  TextArea,
  TimePicker,
  type SelectOption,
} from '@/components/ui';
import { RecurrenceSelector } from '@/components/reminders/RecurrenceSelector';
import type {
  Priority,
  RecurrenceFrequency,
  ReminderCategory,
} from '@/types/reminder';

const reminderSchema = z.object({
  title: z.string().trim().min(1, 'Reminder title is required').max(160),
  description: z.string().max(1000).optional(),
  date: z.string().min(1, 'Date is required'),
  time: z.string().min(1, 'Time is required'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  category: z.enum(['personal', 'work', 'finance', 'health', 'follow_up', 'other']),
  enabled: z.boolean(),
});

type FormValues = z.infer<typeof reminderSchema>;

export default function CreateReminderScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    title?: string;
    date?: string;
    time?: string;
    frequency?: RecurrenceFrequency;
    interval?: string;
    weekdays?: string;
    times?: string;
  }>();

  const existing = useReminderStore((s) =>
    params.id ? s.reminders.find((r) => r.id === params.id) : undefined
  );
  const timezone = useSettingsStore((s) => s.timezone);
  const { createReminder, updateReminder } = useReminderActions();

  const fiveMinsAhead = useMemo(() => addMinutes(new Date(), 5), []);

  const defaultDate = existing
    ? format(parseISO(existing.startAt), 'yyyy-MM-dd')
    : params.date || format(fiveMinsAhead, 'yyyy-MM-dd');
  const defaultTime = existing
    ? format(parseISO(existing.startAt), 'HH:mm')
    : params.time || format(fiveMinsAhead, 'HH:mm');

  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    existing?.schedule?.frequency ?? params.frequency ?? 'none'
  );
  const [interval, setInterval] = useState<number>(
    existing?.schedule?.interval ?? (params.interval ? parseInt(params.interval, 10) || 1 : 1)
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    existing?.schedule?.weekdays ??
      (params.weekdays
        ? params.weekdays.split(',').map(Number).filter((n) => !Number.isNaN(n))
        : [])
  );
  const [notificationTimes, setNotificationTimes] = useState<string[]>(
    existing?.schedule?.notificationTimes ??
      (params.times ? params.times.split(',').filter(Boolean) : [defaultTime])
  );
  const [hasEndDate, setHasEndDate] = useState<boolean>(
    Boolean(existing?.schedule?.endDate)
  );
  const [endDate, setEndDate] = useState<string>(
    existing?.schedule?.endDate ?? format(new Date(), 'yyyy-MM-dd')
  );

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      title: existing?.title ?? params.title ?? '',
      description: existing?.description ?? '',
      date: defaultDate,
      time: defaultTime,
      priority: existing?.priority ?? 'medium',
      category: existing?.category ?? 'personal',
      enabled: existing ? existing.status !== 'paused' : true,
    },
  });

  const watchedDate = watch('date');
  const watchedTime = watch('time');
  const watchedEnabled = watch('enabled');

  useEffect(() => {
    if (frequency === 'none' || notificationTimes.length === 0) {
      setNotificationTimes([watchedTime]);
    }
  }, [watchedTime, frequency, notificationTimes.length]);

  const previewNext = useMemo(() => {
    const startIso = new Date(`${watchedDate}T${watchedTime}:00`).toISOString();
    const recurrenceEnabled = frequency !== 'none';
    const next = getNextOccurrence({
      startAt: startIso,
      endAt: hasEndDate ? new Date(`${endDate}T23:59:59`).toISOString() : null,
      snoozedUntil: null,
      status: watchedEnabled ? 'active' : 'paused',
      recurrenceEnabled,
      schedule: recurrenceEnabled
        ? {
            id: 'preview',
            reminderId: 'preview',
            frequency,
            interval,
            weekdays,
            monthDay: null,
            notificationTimes,
            startDate: watchedDate,
            endDate: hasEndDate ? endDate : null,
            recurrenceRule: null,
          }
        : null,
    });
    return next;
  }, [
    watchedDate,
    watchedTime,
    watchedEnabled,
    frequency,
    interval,
    weekdays,
    notificationTimes,
    hasEndDate,
    endDate,
  ]);

  const onSubmit = async (values: FormValues) => {
    const startAt = new Date(`${values.date}T${values.time}:00`).toISOString();
    const recurrenceEnabled = frequency !== 'none';
    const endAt = hasEndDate
      ? new Date(`${endDate}T23:59:59`).toISOString()
      : null;

    const payload = {
      title: values.title,
      description: values.description || null,
      category: values.category as ReminderCategory,
      priority: values.priority as Priority,
      startAt,
      endAt,
      timezone,
      recurrenceEnabled,
      enabled: values.enabled,
      schedule: recurrenceEnabled
        ? {
            frequency,
            interval,
            weekdays,
            notificationTimes:
              notificationTimes.length > 0 ? notificationTimes : [values.time],
            startDate: values.date,
            endDate: hasEndDate ? endDate : null,
          }
        : null,
    };

    if (existing) {
      await updateReminder(existing.id, payload);
    } else {
      await createReminder(payload);
    }
    router.back();
  };

  const priorityOptions: SelectOption<Priority>[] = (
    Object.keys(PRIORITY_CONFIG) as Priority[]
  ).map((key) => ({
    value: key,
    label: PRIORITY_CONFIG[key].label,
  }));

  const categoryOptions: SelectOption<ReminderCategory>[] = (
    Object.keys(CATEGORY_CONFIG) as ReminderCategory[]
  ).map((key) => ({
    value: key,
    label: CATEGORY_CONFIG[key].label,
  }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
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
            {existing ? 'Edit Reminder' : 'New Reminder'}
          </Text>
          <View className="w-9" />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
        >
          <Controller
            control={control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <Input
                label="Title"
                placeholder="e.g. Collect payment from Rahul"
                value={value}
                onChangeText={onChange}
                error={errors.title?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <TextArea
                label="Notes (optional)"
                placeholder="Add context, links, or follow-up details..."
                value={value}
                onChangeText={onChange}
                error={errors.description?.message}
              />
            )}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="date"
                render={({ field: { onChange, value } }) => (
                  <DatePicker
                    label="Start date"
                    value={value}
                    onChange={onChange}
                    error={errors.date?.message}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="time"
                render={({ field: { onChange, value } }) => (
                  <TimePicker
                    label="Time"
                    value={value}
                    onChange={onChange}
                    error={errors.time?.message}
                  />
                )}
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="priority"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Priority"
                    value={value}
                    options={priorityOptions}
                    onValueChange={onChange}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="category"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Category"
                    value={value}
                    options={categoryOptions}
                    onValueChange={onChange}
                  />
                )}
              />
            </View>
          </View>

          <Card className="gap-4">
            <RecurrenceSelector
              frequency={frequency}
              interval={interval}
              weekdays={weekdays}
              notificationTimes={notificationTimes}
              onFrequencyChange={setFrequency}
              onIntervalChange={setInterval}
              onWeekdaysChange={setWeekdays}
              onNotificationTimesChange={setNotificationTimes}
            />

            {frequency !== 'none' ? (
              <View className="gap-3 pt-1">
                <Switch
                  label="Set end date"
                  description="Stop repeating after a specific date"
                  value={hasEndDate}
                  onValueChange={setHasEndDate}
                />
                {hasEndDate ? (
                  <DatePicker
                    label="End date"
                    value={endDate}
                    onChange={setEndDate}
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          <Card>
            <Controller
              control={control}
              name="enabled"
              render={({ field: { onChange, value } }) => (
                <Switch
                  label="Reminder enabled"
                  description="Pause notifications without deleting this reminder"
                  value={value}
                  onValueChange={onChange}
                />
              )}
            />
          </Card>

          {/* Preview next notification */}
          <Card
            style={{
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            }}
            className="flex-row items-center gap-3"
          >
            <MaterialIcons name="notifications-active" size={20} color={colors.primary} />
            <View className="flex-1">
              <Text style={{ color: colors.primary }} className="text-xs font-bold uppercase">
                Next notification preview
              </Text>
              <Text style={{ color: colors.text }} className="text-sm font-semibold">
                {!watchedEnabled
                  ? 'Paused — no notifications scheduled'
                  : previewNext
                  ? format(previewNext, 'EEE, MMM d, yyyy • h:mm a')
                  : 'Scheduled time is in the past'}
              </Text>
            </View>
          </Card>

          <View className="flex-row gap-3 pt-2">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="outline"
                onPress={() => router.back()}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label={existing ? 'Save Changes' : 'Save Reminder'}
                onPress={() => void handleSubmit(onSubmit)()}
                loading={isSubmitting}
                fullWidth
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
