import { Stack } from 'expo-router';

import { ModalesRemotos } from '@/features/remoto/componentes/modales-remotos';
import { useConexionRemota } from '@/features/remoto/hooks';
import { useTheme } from '@/hooks/use-theme';

export default function AppLayout() {
  useConexionRemota();
  const theme = useTheme();
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerShadowVisible: false,
          headerBackTitle: 'Atrás',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="vincular" options={{ title: 'Vincular equipo' }} />
        <Stack.Screen name="equipo/[id]/index" options={{ title: 'Equipo' }} />
        <Stack.Screen name="equipo/[id]/chat" options={{ title: 'Asistente' }} />
        <Stack.Screen name="equipo/[id]/proyectos" options={{ title: 'Proyectos y grupos' }} />
        <Stack.Screen name="equipo/[id]/servicios" options={{ title: 'Servicios' }} />
        <Stack.Screen name="equipo/[id]/terminales" options={{ title: 'Terminales' }} />
        <Stack.Screen name="equipo/[id]/terminal/[pty]" options={{ title: 'Terminal' }} />
        <Stack.Screen name="equipo/[id]/tareas" options={{ title: 'Tareas' }} />
        <Stack.Screen name="equipo/[id]/git" options={{ title: 'Versiones (git)' }} />
        <Stack.Screen name="equipo/[id]/herramientas" options={{ title: 'Todas las herramientas' }} />
        <Stack.Screen name="equipo/[id]/herramienta/[nombre]" options={{ title: 'Herramienta' }} />
      </Stack>
      <ModalesRemotos />
    </>
  );
}
