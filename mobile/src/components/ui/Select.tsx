import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { BottomSheet } from './BottomSheet';

export interface SelectOption<T extends string = string> {
  label: string;
  value: T;
  description?: string;
}

interface SelectProps<T extends string = string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  onValueChange: (value: T) => void;
  placeholder?: string;
  error?: string;
}

export function Select<T extends string = string>({
  label,
  value,
  options,
  onValueChange,
  placeholder = 'Select an option',
  error,
}: SelectProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <View className="gap-1.5">
      {label ? (
        <Text style={{ color: colors.text }} className="text-sm font-medium">
          {label}
        </Text>
      ) : null}
      <Pressable
        onPress={() => {
          void haptics.light();
          setOpen(true);
        }}
        style={{
          backgroundColor: colors.surface,
          borderColor: error ? colors.danger : colors.border,
          borderWidth: 1,
        }}
        className="h-12 flex-row items-center justify-between rounded-xl px-3.5"
      >
        <Text
          style={{
            color: selectedOption ? colors.text : colors.textSecondary,
          }}
          className="text-[15px]"
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <MaterialIcons
          name="keyboard-arrow-down"
          size={20}
          color={colors.textSecondary}
        />
      </Pressable>
      {error ? (
        <Text style={{ color: colors.danger }} className="text-xs">
          {error}
        </Text>
      ) : null}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label || 'Select'}
      >
        <View className="gap-1.5">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  void haptics.selection();
                  onValueChange(option.value);
                  setOpen(false);
                }}
                style={{
                  backgroundColor: isSelected ? colors.primarySoft : 'transparent',
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderWidth: 1,
                }}
                className="flex-row items-center justify-between rounded-xl px-4 py-3"
              >
                <View className="flex-1 gap-0.5">
                  <Text
                    style={{
                      color: isSelected ? colors.primary : colors.text,
                    }}
                    className="text-sm font-semibold"
                  >
                    {option.label}
                  </Text>
                  {option.description ? (
                    <Text
                      style={{ color: colors.textSecondary }}
                      className="text-xs"
                    >
                      {option.description}
                    </Text>
                  ) : null}
                </View>
                {isSelected ? (
                  <MaterialIcons name="check" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}
