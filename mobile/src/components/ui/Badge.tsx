import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { cn } from '@/utils/cn';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  className?: string;
}

export function Badge({
  label,
  variant = 'default',
  icon,
  className,
}: BadgeProps) {
  const { colors } = useTheme();

  const palette: Record<BadgeVariant, { bg: string; fg: string }> = {
    default: { bg: colors.mutedBg, fg: colors.textSecondary },
    primary: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info },
  };

  const { bg, fg } = palette[variant];

  return (
    <View
      style={{ backgroundColor: bg }}
      className={cn(
        'flex-row items-center gap-1 self-start rounded-full px-2.5 py-1',
        className
      )}
    >
      {icon}
      <Text style={{ color: fg }} className="text-[11px] font-semibold">
        {label}
      </Text>
    </View>
  );
}
