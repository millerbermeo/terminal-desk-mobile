import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, ThemeProvider } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colores } from '@/diseno/tokens';
import { queryClient } from '@/lib/query-client';

/** Solo modo oscuro, como el escritorio: el fondo de la navegación es el del sistema de diseño (sin destellos al cambiar de pantalla). */
const TEMA = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colores.acento, background: colores.fondo, card: colores.lateral, text: colores.texto, border: colores.borde, notification: colores.error },
};

/** Punto único para registrar providers globales. */
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colores.fondo }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={TEMA}>{children}</ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
