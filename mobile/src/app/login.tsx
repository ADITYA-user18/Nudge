import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useSettingsStore } from '@/store/settingsStore';
import { authService } from '@/services/api/authService';
import { ApiError } from '@/services/api/client';
import { syncNow } from '@/services/synchronization/syncService';
import { Button, Card, IconButton, Input, toast } from '@/components/ui';

export default function LoginScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const apiBaseUrl = useSettingsStore((s) => s.apiBaseUrl);
  const setApiBaseUrl = useSettingsStore((s) => s.setApiBaseUrl);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState(apiBaseUrl);
  const [loading, setLoading] = useState(false);
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const authed = await authService.isAuthenticated();
      if (authed) {
        const name = await authService.getUsername();
        setSignedInUser(name || 'Connected');
      }
    })();
  }, []);

  const handleSignIn = async () => {
    if (!username.trim() || !password) {
      toast.error('Please enter your username and password');
      return;
    }
    setLoading(true);
    setApiBaseUrl(serverUrl.trim());
    try {
      const res = await authService.login(username.trim(), password);
      setSignedInUser(res.username);
      const syncResult = await syncNow();
      if (syncResult.synced) {
        toast.success(`Signed in and synced (${syncResult.appliedCount} pushed, ${syncResult.pulledCount} pulled)`);
      } else {
        toast.success('Signed in');
      }
      router.back();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
          ? err.message
          : 'Unable to reach backend';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await authService.logout();
    setSignedInUser(null);
    toast.info('Signed out');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View
          style={{ borderBottomColor: colors.border }}
          className="flex-row items-center justify-between border-b px-5 py-3.5"
        >
          <IconButton
            accessibilityLabel="Close"
            onPress={() => router.back()}
            icon={<MaterialIcons name="close" size={20} color={colors.text} />}
          />
          <Text style={{ color: colors.text }} className="text-base font-bold">
            Cloud Sync Account
          </Text>
          <View className="w-9" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          {signedInUser ? (
            <Card className="gap-4">
              <Text style={{ color: colors.text }} className="text-base font-bold">
                Connected as {signedInUser}
              </Text>
              <Text style={{ color: colors.textSecondary }} className="text-xs leading-4">
                Your reminders automatically synchronize with your backend whenever connectivity is available.
              </Text>
              <Button
                label="Sign Out"
                variant="danger"
                onPress={handleSignOut}
                fullWidth
              />
            </Card>
          ) : (
            <Card className="gap-4">
              <Text style={{ color: colors.textSecondary }} className="text-xs leading-4">
                Nudge works 100% offline. Sign in with your personal Nudge backend account to enable cloud backup and multi-device push sync.
              </Text>

              <Input
                label="Backend API URL"
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
                keyboardType="url"
                placeholder="https://your-nudge-api.onrender.com"
              />

              <Input
                label="Username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                placeholder="Enter username"
              />

              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Enter password"
              />

              <Button
                label="Sign In & Sync"
                onPress={handleSignIn}
                loading={loading}
                fullWidth
              />
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
