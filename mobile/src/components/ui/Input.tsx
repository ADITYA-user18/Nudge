import React, { useState } from 'react';
import { Platform, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { cn } from '@/utils/cn';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  helperText,
  leftElement,
  rightElement,
  containerClassName,
  style,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.danger
    : focused
    ? colors.primary
    : colors.border;

  return (
    <View className={cn('gap-1.5', containerClassName)}>
      {label ? (
        <Text style={{ color: colors.text }} className="text-sm font-medium">
          {label}
        </Text>
      ) : null}
      <View
        style={{
          backgroundColor: colors.surface,
          borderColor,
          borderWidth: focused ? 1.5 : 1,
        }}
        className="h-12 flex-row items-center rounded-xl px-3.5 gap-2"
      >
        {leftElement}
        <TextInput
          {...props}
          placeholderTextColor={colors.textSecondary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            { color: colors.text, flex: 1, fontSize: 15 },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined,
            style,
          ]}
        />
        {rightElement}
      </View>
      {error ? (
        <Text style={{ color: colors.danger }} className="text-xs">
          {error}
        </Text>
      ) : helperText ? (
        <Text style={{ color: colors.textSecondary }} className="text-xs">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
