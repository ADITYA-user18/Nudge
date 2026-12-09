import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { SECURE_STORE_KEYS } from '@/constants/app';
import {
  apiRequest,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from './client';
import { getExpoPushTokenSafe } from '@/services/notifications/notificationEngine';
import { subscribeWebPush } from '@/services/notifications/webPush';
import {
  webStorageGetString,
  webStorageRemove,
  webStorageSetString,
} from '@/services/database/webStorage';

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  username: string;
  timezone: string;
}

export async function getOrCreateDeviceId(): Promise<string> {
  if (Platform.OS === 'web') {
    const existing = webStorageGetString(SECURE_STORE_KEYS.DEVICE_ID);
    if (existing) return existing;
    const created = Crypto.randomUUID();
    webStorageSetString(SECURE_STORE_KEYS.DEVICE_ID, created);
    return created;
  }
  const existing = await SecureStore.getItemAsync(SECURE_STORE_KEYS.DEVICE_ID);
  if (existing) return existing;
  const created = Crypto.randomUUID();
  await SecureStore.setItemAsync(SECURE_STORE_KEYS.DEVICE_ID, created);
  return created;
}

export const authService = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const res = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    await setStoredToken(res.access_token);
    if (Platform.OS === 'web') {
      webStorageSetString(SECURE_STORE_KEYS.USER_USERNAME, res.username);
    } else {
      await SecureStore.setItemAsync(
        SECURE_STORE_KEYS.USER_USERNAME,
        res.username
      );
    }
    return res;
  },

  async logout(): Promise<void> {
    await clearStoredToken();
    if (Platform.OS === 'web') {
      webStorageRemove(SECURE_STORE_KEYS.USER_USERNAME);
    } else {
      await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.USER_USERNAME);
    }
  },

  async isAuthenticated(): Promise<boolean> {
    const token = await getStoredToken();
    return Boolean(token);
  },

  async getUsername(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return webStorageGetString(SECURE_STORE_KEYS.USER_USERNAME);
    }
    return SecureStore.getItemAsync(SECURE_STORE_KEYS.USER_USERNAME);
  },

  async registerPushDevice(): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        await subscribeWebPush();
      }
      return;
    }
    const pushToken = await getExpoPushTokenSafe();
    if (!pushToken) return;
    const deviceId = await getOrCreateDeviceId();
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';

    await apiRequest('/devices/register', {
      method: 'POST',
      body: JSON.stringify({
        device_id: deviceId,
        platform,
        push_token: pushToken,
      }),
    });
  },
};
