import { useEffect, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useReminderStore } from '@/store/reminderStore';
import { syncNow } from './syncService';

export function useSyncLifecycle() {
  const isInitialized = useReminderStore((s) => s.isInitialized);
  const wasConnectedRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (!isInitialized) return;

    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      if (connected && wasConnectedRef.current !== true) {
        void syncNow();
      }
      wasConnectedRef.current = connected;
    });

    return () => unsubscribe();
  }, [isInitialized]);
}
