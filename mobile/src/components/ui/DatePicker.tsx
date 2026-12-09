import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

interface DatePickerProps {
  label?: string;
  /** YYYY-MM-DD */
  value: string;
  onChange: (isoDate: string) => void;
  minimumDate?: Date;
  error?: string;
}

export function DatePicker({
  label,
  value,
  onChange,
  minimumDate,
  error,
}: DatePickerProps) {
  const { colors, isDark } = useTheme();
  const [show, setShow] = useState(false);

  const parsedDate = value ? parseISO(value) : new Date();
  const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const handleChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShow(false);
    }
    if (selected) {
      onChange(format(selected, 'yyyy-MM-dd'));
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View className="gap-1.5">
        {label ? (
          <Text style={{ color: colors.text }} className="text-sm font-medium">
            {label}
          </Text>
        ) : null}
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: 1,
          }}
          className="h-12 flex-row items-center rounded-xl px-3.5 gap-2.5"
        >
          <MaterialIcons name="calendar-today" size={18} color={colors.primary} />
          <input
            type="date"
            value={value}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              if (e.target.value) onChange(e.target.value);
            }}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: colors.text,
              fontSize: 15,
              fontFamily: 'inherit',
            }}
          />
        </View>
        {error ? (
          <Text style={{ color: colors.danger }} className="text-xs">
            {error}
          </Text>
        ) : null}
      </View>
    );
  }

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
          setShow(true);
        }}
        style={{
          backgroundColor: colors.surface,
          borderColor: error ? colors.danger : colors.border,
          borderWidth: 1,
        }}
        className="h-12 flex-row items-center justify-between rounded-xl px-3.5"
      >
        <View className="flex-row items-center gap-2.5">
          <MaterialIcons
            name="calendar-today"
            size={18}
            color={colors.primary}
          />
          <Text style={{ color: colors.text }} className="text-[15px] font-medium">
            {format(safeDate, 'EEE, MMM d, yyyy')}
          </Text>
        </View>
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

      {Platform.OS === 'android' && show ? (
        <DateTimePicker
          value={safeDate}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          onChange={handleChange}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <BottomSheet
          visible={show}
          onClose={() => setShow(false)}
          title={label || 'Select Date'}
        >
          <DateTimePicker
            value={safeDate}
            mode="date"
            display="spinner"
            minimumDate={minimumDate}
            onChange={handleChange}
            themeVariant={isDark ? 'dark' : 'light'}
          />
          <View className="mt-3">
            <Button label="Done" onPress={() => setShow(false)} fullWidth />
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
}
