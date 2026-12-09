import React from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'notifications-none',
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View className="items-center justify-center px-6 py-10 gap-3">
      <View
        style={{ backgroundColor: colors.primarySoft }}
        className="h-14 w-14 items-center justify-center rounded-full"
      >
        <MaterialIcons name={icon} size={28} color={colors.primary} />
      </View>
      <Text
        style={{ color: colors.text }}
        className="text-base font-bold text-center"
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={{ color: colors.textSecondary }}
          className="text-sm text-center leading-5 max-w-xs"
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-2">
          <Button label={actionLabel} onPress={onAction} size="sm" />
        </View>
      ) : null}
    </View>
  );
}
