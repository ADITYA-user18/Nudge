import React, { useState } from 'react';
import { Platform, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { cn } from '@/utils/cn';

interface TextAreaProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  containerClassName?: string;
  minHeight?: number;
}

export function TextArea({
  label,
  error,
  helperText,
  containerClassName,
  minHeight = 96,
  style,
  onFocus,
  onBlur,
  ...props
}: TextAreaProps) {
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
          minHeight,
        }}
        className="rounded-xl px-3.5 py-2.5"
      >
        <TextInput
          {...props}
          multiline
          textAlignVertical="top"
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
            { color: colors.text, flex: 1, fontSize: 15, minHeight: minHeight - 20 },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined,
            style,
          ]}
        />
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
