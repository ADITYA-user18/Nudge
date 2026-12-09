import React from 'react';
import { View, type ViewProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { cn } from '@/utils/cn';

interface CardProps extends ViewProps {
  elevated?: boolean;
  padded?: boolean;
  className?: string;
}

export function Card({
  elevated = false,
  padded = true,
  className,
  style,
  children,
  ...props
}: CardProps) {
  const { colors, isDark } = useTheme();

  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: elevated ? colors.surfaceElevated : colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.25 : 0.04,
          shadowRadius: 8,
          elevation: isDark ? 3 : 1,
        },
        style,
      ]}
      className={cn('rounded-2xl', padded && 'p-4', className)}
    >
      {children}
    </View>
  );
}
