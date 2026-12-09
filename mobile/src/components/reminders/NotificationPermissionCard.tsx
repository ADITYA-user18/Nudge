import React from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { Button, Card } from '@/components/ui';

interface NotificationPermissionCardProps {
  status: 'granted' | 'denied' | 'undetermined';
  onRequestPermission: () => void;
  onDismiss?: () => void;
}

export function NotificationPermissionCard({
  status,
  onRequestPermission,
  onDismiss,
}: NotificationPermissionCardProps) {
  const { colors } = useTheme();

  if (status === 'granted') return null;

  const isDenied = status === 'denied';

  return (
    <Card
      style={{
        backgroundColor: isDenied ? colors.dangerSoft : colors.primarySoft,
        borderColor: isDenied ? colors.danger : colors.primary,
      }}
      className="gap-3"
    >
      <View className="flex-row items-start gap-3">
        <View
          style={{
            backgroundColor: isDenied ? colors.danger : colors.primary,
          }}
          className="h-10 w-10 items-center justify-center rounded-xl"
        >
          <MaterialIcons
            name={isDenied ? 'notifications-off' : 'notifications-active'}
            size={20}
            color="#FFFFFF"
          />
        </View>
        <View className="flex-1 gap-1">
          <Text style={{ color: colors.text }} className="text-sm font-bold">
            {isDenied
              ? 'Notifications are disabled'
              : 'Enable reminder notifications'}
          </Text>
          <Text
            style={{ color: colors.textSecondary }}
            className="text-xs leading-4"
          >
            {isDenied
              ? 'Nudge needs notification access to alert you even when the app is closed. Enable notifications in your device settings.'
              : 'Allow notifications so Nudge can deliver timely alerts, follow-ups, and snoozed reminders.'}
          </Text>
        </View>
      </View>
      <View className="flex-row justify-end gap-2">
        {onDismiss ? (
          <Button label="Later" variant="ghost" size="sm" onPress={onDismiss} />
        ) : null}
        <Button
          label={isDenied ? 'Open Settings' : 'Allow Notifications'}
          variant={isDenied ? 'danger' : 'primary'}
          size="sm"
          onPress={onRequestPermission}
        />
      </View>
    </Card>
  );
}
