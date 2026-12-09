import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { formatTime24To12 } from '@/utils/timeFormat';

export { formatTime24To12 };

interface TimePickerProps {
  label?: string;
  /** "HH:mm" 24-hour string */
  value: string;
  onChange: (hhmm: string) => void;
  error?: string;
}

export function TimePicker({
  label,
  value,
  onChange,
  error,
}: TimePickerProps) {
  const { colors, isDark } = useTheme();
  const [show, setShow] = useState(false);

  const [hours, minutes] = (value || '09:00').split(':').map(Number);
  const dateValue = new Date();
  dateValue.setHours(Number.isNaN(hours) ? 9 : hours);
  dateValue.setMinutes(Number.isNaN(minutes) ? 0 : minutes);
  dateValue.setSeconds(0);

  const handleChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShow(false);
    }
    if (selected) {
      const hh = String(selected.getHours()).padStart(2, '0');
      const mm = String(selected.getMinutes()).padStart(2, '0');
      onChange(`${hh}:${mm}`);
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
          <MaterialIcons name="schedule" size={18} color={colors.primary} />
          <input
            type="time"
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
          <MaterialIcons name="schedule" size={18} color={colors.primary} />
          <Text style={{ color: colors.text }} className="text-[15px] font-medium">
            {formatTime24To12(value)}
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
          value={dateValue}
          mode="time"
          display="default"
          onChange={handleChange}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <BottomSheet
          visible={show}
          onClose={() => setShow(false)}
          title={label || 'Select Time'}
        >
          <DateTimePicker
            value={dateValue}
            mode="time"
            display="spinner"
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
