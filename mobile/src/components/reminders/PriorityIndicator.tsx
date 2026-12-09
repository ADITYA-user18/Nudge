import React from 'react';
import { Text, View } from 'react-native';
import { PRIORITY_CONFIG } from '@/constants/app';
import { useTheme } from '@/theme/ThemeProvider';
import type { Priority } from '@/types/reminder';

interface PriorityIndicatorProps {
  priority: Priority;
  compact?: boolean;
}

export function PriorityIndicator({
  priority,
  compact = false,
}: PriorityIndicatorProps) {
  const { isDark } = useTheme();
  const cfg = PRIORITY_CONFIG[priority];
  const color = isDark ? cfg.colorDark : cfg.colorLight;
  const bg = isDark ? cfg.bgDark : cfg.bgLight;

  if (compact) {
    return (
      <View
        style={{ backgroundColor: color }}
        className="h-2.5 w-2.5 rounded-full"
      />
    );
  }

  return (
    <View
      style={{ backgroundColor: bg }}
      className="flex-row items-center gap-1.5 rounded-full px-2.5 py-0.5 self-start"
    >
      <View
        style={{ backgroundColor: color }}
        className="h-1.5 w-1.5 rounded-full"
      />
      <Text style={{ color }} className="text-[11px] font-semibold">
        {cfg.label}
      </Text>
    </View>
  );
}
