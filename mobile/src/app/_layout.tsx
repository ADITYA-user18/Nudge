import '../../global.css';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { ToastContainer } from '@/components/ui';
import { reminderRepository } from '@/services/database/reminderRepository';
import { useReminderStore } from '@/store/reminderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useNotificationLifecycle } from '@/services/notifications/useNotificationLifecycle';
import { useSyncLifecycle } from '@/services/synchronization/useSyncLifecycle';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 30,
    },
  },
});

function RootNavigator() {
  const { colors, isDark } = useTheme();
  const setReminders = useReminderStore((s) => s.setReminders);
  const setHistory = useReminderStore((s) => s.setHistory);
  const setInitialized = useReminderStore((s) => s.setInitialized);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);

  useNotificationLifecycle();
  useSyncLifecycle();

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [reminders, history, settings] = await Promise.all([
          reminderRepository.getAllReminders(),
          reminderRepository.getHistory(),
          reminderRepository.loadSettings(),
        ]);
        if (!mounted) return;
        setReminders(reminders);
        setHistory(history);
        hydrateSettings(settings);
        setInitialized(true);
      } catch (err) {
        console.error('SQLite bootstrap error:', err);
        if (mounted) setInitialized(true);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [setReminders, setHistory, hydrateSettings, setInitialized]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        ...(Platform.OS === 'web'
          ? { maxWidth: 480, width: '100%', alignSelf: 'center' as const }
          : {}),
      }}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="create"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="quick-add"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="reminder/[id]"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="login"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
      <ToastContainer />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
