import '@/lib/polyfills';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useSessionBootstrap } from '@/features/auth/hooks/use-session-bootstrap';
import { AppProviders } from '@/providers/app-providers';
import { useAuthStore } from '@/stores/auth-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AppProviders>
      <StatusBar style="auto" />
      <RootNavigator />
    </AppProviders>
  );
}

/** Con sesión solo se accede a (app); sin sesión, solo a (auth). Expo Router redirige solo. */
function RootNavigator() {
  const ready = useSessionBootstrap();
  const isLoggedIn = useAuthStore((s) => !!s.session);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // El splash sigue visible hasta saber si hay sesión guardada: sin parpadeo del login.
  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
