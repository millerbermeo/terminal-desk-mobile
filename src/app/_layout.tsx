import '@/lib/polyfills';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useFuentes } from '@/diseno/fuentes';
import { colores } from '@/diseno/tokens';
import { useSessionBootstrap } from '@/features/auth/hooks/use-session-bootstrap';
import { AppProviders } from '@/providers/app-providers';
import { useAuthStore } from '@/stores/auth-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AppProviders>
      <StatusBar style="light" />
      <RootNavigator />
    </AppProviders>
  );
}

/** Con sesión solo se accede a (app); sin sesión, solo a (auth). Expo Router redirige solo. */
function RootNavigator() {
  const ready = useSessionBootstrap();
  const fuentes = useFuentes();
  const isLoggedIn = useAuthStore((s) => !!s.session);

  useEffect(() => {
    if (ready && fuentes) SplashScreen.hideAsync();
  }, [ready, fuentes]);

  // El splash sigue visible hasta saber si hay sesión guardada y tener las fuentes: sin parpadeo del login ni salto de letra.
  if (!ready || !fuentes) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo }, animation: 'fade' }}>
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
