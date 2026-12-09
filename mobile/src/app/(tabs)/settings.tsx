import React, { useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format, parseISO } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { APP_NAME, APP_VERSION, SNOOZE_OPTIONS } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import { useSettingsStore } from '@/store/settingsStore';
import { useNotificationPermissionStore } from '@/services/notifications/useNotificationLifecycle';
import { syncNow } from '@/services/synchronization/syncService';
import {
  Badge,
  Button,
  Card,
  Select,
  Switch,
  Tabs,
  toast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import type { ThemePreference } from '@/types/reminder';

export default function SettingsScreen() {
  const { colors, themePreference, setThemePreference } = useTheme();
  const router = useRouter();

  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);
  const defaultSnoozeMinutes = useSettingsStore((s) => s.defaultSnoozeMinutes);
  const setDefaultSnoozeMinutes = useSettingsStore((s) => s.setDefaultSnoozeMinutes);
  const defaultSoundEnabled = useSettingsStore((s) => s.defaultSoundEnabled);
  const setDefaultSoundEnabled = useSettingsStore((s) => s.setDefaultSoundEnabled);
  const lastSyncedAt = useSettingsStore((s) => s.lastSyncedAt);
  const permissionStatus = useNotificationPermissionStore((s) => s.permissionStatus);
  const requestPermission = useNotificationPermissionStore((s) => s.requestPermission);
  const [syncing, setSyncing] = useState(false);

  const handleSyncNow = async () => {
    setSyncing(true);
    const res = await syncNow();
    setSyncing(false);
    if (res.synced) {
      toast.success(`Synced (${res.appliedCount} pushed, ${res.pulledCount} pulled)`);
    } else if (res.error === 'Not authenticated') {
      toast.info('Sign in to sync with cloud backup');
      router.push('/login');
    } else {
      toast.error(res.error || 'Sync failed');
    }
  };

  const themeTabs: TabItem<ThemePreference>[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];

  const snoozeOptions: SelectOption<string>[] = SNOOZE_OPTIONS.map((opt) => ({
    value: String(opt.minutes),
    label: opt.label,
  }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 18 }}
      >
        <Text style={{ color: colors.text }} className="text-2xl font-bold">
          Settings
        </Text>

        {/* Appearance */}
        <Card className="gap-3">
          <Text style={{ color: colors.text }} className="text-sm font-bold">
            Appearance
          </Text>
          <Tabs<ThemePreference>
            tabs={themeTabs}
            value={themePreference}
            onChange={setThemePreference}
          />
        </Card>

        {/* Notifications & Feedback */}
        <Card className="gap-4">
          <View className="flex-row items-center justify-between">
            <Text style={{ color: colors.text }} className="text-sm font-bold">
              Notifications & Feedback
            </Text>
            <Badge
              label={permissionStatus === 'granted' ? 'Enabled' : permissionStatus === 'denied' ? 'Denied' : 'Not set'}
              variant={permissionStatus === 'granted' ? 'success' : permissionStatus === 'denied' ? 'danger' : 'warning'}
            />
          </View>

          {permissionStatus !== 'granted' ? (
            <Button
              label={permissionStatus === 'denied' ? 'Open Notification Settings' : 'Enable Notifications'}
              variant="secondary"
              size="sm"
              onPress={() => void requestPermission()}
              fullWidth
            />
          ) : null}

          <Select<string>
            label="Default snooze duration"
            value={String(defaultSnoozeMinutes)}
            options={snoozeOptions}
            onValueChange={(val) => setDefaultSnoozeMinutes(parseInt(val, 10) || 10)}
          />

          <Switch
            label="Reminder sound"
            description="Play notification sound for scheduled reminders"
            value={defaultSoundEnabled}
            onValueChange={setDefaultSoundEnabled}
          />

          {Platform.OS !== 'web' ? (
            <Switch
              label="Haptic feedback"
              description="Subtle vibration when completing or editing reminders"
              value={hapticsEnabled}
              onValueChange={setHapticsEnabled}
            />
          ) : null}
        </Card>

        {/* Backup & Sync */}
        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <View className="gap-0.5">
              <Text style={{ color: colors.text }} className="text-sm font-bold">
                Backup & Synchronization
              </Text>
              <Text style={{ color: colors.textSecondary }} className="text-xs">
                {lastSyncedAt
                  ? `Last synced ${format(parseISO(lastSyncedAt), 'MMM d, h:mm a')}`
                  : 'Local offline mode active'}
              </Text>
            </View>
            <MaterialIcons name="cloud-queue" size={22} color={colors.primary} />
          </View>

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                label="Account & Sync"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/login')}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Sync Now"
                variant="outline"
                size="sm"
                loading={syncing}
                onPress={() => void handleSyncNow()}
                fullWidth
              />
            </View>
          </View>
        </Card>

        {/* About */}
        <Card className="gap-1.5">
          <Text style={{ color: colors.text }} className="text-sm font-bold">
            About {APP_NAME}
          </Text>
          <Text style={{ color: colors.textSecondary }} className="text-xs">
            Version {APP_VERSION} • Personal Reminder & Smart Follow-Up
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
