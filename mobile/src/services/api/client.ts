import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SECURE_STORE_KEYS } from '@/constants/app';
import { useSettingsStore } from '@/store/settingsStore';
import {
  webStorageGetString,
  webStorageRemove,
  webStorageSetString,
} from '@/services/database/webStorage';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webStorageGetString(SECURE_STORE_KEYS.ACCESS_TOKEN);
  }
  try {
    return await SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorageSetString(SECURE_STORE_KEYS.ACCESS_TOKEN, token);
    return;
  }
  await SecureStore.setItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN, token);
}

export async function clearStoredToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webStorageRemove(SECURE_STORE_KEYS.ACCESS_TOKEN);
    return;
  }
  await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = useSettingsStore.getState().apiBaseUrl.replace(/\/+$/, '');
  const token = await getStoredToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const detail =
      (json as { detail?: string } | null)?.detail ||
      `Request failed (${response.status})`;
    throw new ApiError(response.status, detail);
  }

  return json as T;
}
