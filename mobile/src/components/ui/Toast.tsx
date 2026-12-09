import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useTheme } from '@/theme/ThemeProvider';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastStore {
  toasts: ToastMessage[];
  show: (message: string, type?: ToastType) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  show: (message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, type }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 3200);
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

export const toast = {
  success: (msg: string) => useToastStore.getState().show(msg, 'success'),
  error: (msg: string) => useToastStore.getState().show(msg, 'error'),
  info: (msg: string) => useToastStore.getState().show(msg, 'info'),
  warning: (msg: string) => useToastStore.getState().show(msg, 'warning'),
};

export function ToastContainer() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ top: insets.top + 8 }}
      className="absolute left-4 right-4 z-50 gap-2"
    >
      {toasts.map((item) => {
        const iconName =
          item.type === 'success'
            ? 'check-circle'
            : item.type === 'error'
            ? 'error'
            : item.type === 'warning'
            ? 'warning'
            : 'info';

        const accent =
          item.type === 'success'
            ? colors.success
            : item.type === 'error'
            ? colors.danger
            : item.type === 'warning'
            ? colors.warning
            : colors.primary;

        return (
          <Animated.View
            key={item.id}
            entering={FadeInUp.duration(200)}
            exiting={FadeOutUp.duration(160)}
          >
            <Pressable
              onPress={() => dismiss(item.id)}
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                borderWidth: 1,
                borderLeftColor: accent,
                borderLeftWidth: 4,
              }}
              className="flex-row items-center gap-2.5 rounded-xl px-4 py-3 shadow-md"
            >
              <MaterialIcons name={iconName} size={20} color={accent} />
              <Text
                style={{ color: colors.text }}
                className="flex-1 text-sm font-medium"
                numberOfLines={2}
              >
                {item.message}
              </Text>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}
