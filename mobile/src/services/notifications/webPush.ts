import { Platform } from 'react-native';
import { apiRequest } from '@/services/api/client';
import { getOrCreateDeviceId } from '@/services/api/authService';
import type { PermissionStatus } from './notificationEngine';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerWebServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export function getWebNotificationPermission(): PermissionStatus {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('Notification' in window)
  ) {
    return 'undetermined';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'undetermined';
}

export async function subscribeWebPush(): Promise<PermissionStatus> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('Notification' in window)
  ) {
    return 'undetermined';
  }

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    return perm === 'denied' ? 'denied' : 'undetermined';
  }

  const reg = await registerWebServiceWorker();
  if (!reg || !('pushManager' in reg)) {
    return 'granted';
  }

  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { public_key } = await apiRequest<{ public_key: string }>(
        '/notifications/vapid-public-key'
      );
      if (public_key) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(public_key),
        });
      }
    }

    if (sub) {
      const deviceId = await getOrCreateDeviceId();
      await apiRequest('/devices/register', {
        method: 'POST',
        body: JSON.stringify({
          device_id: deviceId,
          platform: 'web_push',
          push_token: JSON.stringify(sub.toJSON()),
        }),
      });
    }
  } catch {
    // Backend may not be signed in yet; permission is still granted locally
  }

  return 'granted';
}
