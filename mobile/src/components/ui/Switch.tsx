import React from 'react';
import { Switch as RNSwitch, Text, View, Pressable } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { cn } from '@/utils/cn';

interface SwitchProps {
  value: boolean;
  onValueChange: (val: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  value,
  onValueChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  const { colors } = useTheme();

  const toggle = () => {
    if (disabled) return;
    void haptics.selection();
    onValueChange(!value);
  };

  return (
    <Pressable
      onPress={toggle}
      disabled={disabled}
      className={cn(
        'flex-row items-center justify-between gap-3 py-1',
        disabled && 'opacity-50',
        className
      )}
    >
      {label || description ? (
        <View className="flex-1 gap-0.5">
          {label ? (
            <Text style={{ color: colors.text }} className="text-sm font-medium">
              {label}
            </Text>
          ) : null}
          {description ? (
            <Text style={{ color: colors.textSecondary }} className="text-xs">
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}
      <RNSwitch
        value={value}
        onValueChange={(next) => {
          void haptics.selection();
          onValueChange(next);
        }}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#FFFFFF"
      />
    </Pressable>
  );
}
