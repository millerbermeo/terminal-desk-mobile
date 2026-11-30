import { Tabs } from 'expo-router/js-tabs';

import { BarraPestanas } from '@/diseno/pestanas';
import { colores } from '@/diseno/tokens';
import { useNoLeidosChat } from '@/features/chat/no-leidos';
import { useIdEquipo } from '@/features/remoto/equipo-actual';

/** Las cinco pestañas de un PC: lo mismo que la barra lateral del escritorio, ordenado para el pulgar. */
export default function PestanasLayout() {
  const id = useIdEquipo();
  const noLeidos = useNoLeidosChat(id);
  return (
    <Tabs tabBar={(p) => <BarraPestanas {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colores.fondo } }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="asistente" options={{ title: 'Asistente' }} />
      <Tabs.Screen name="proyectos" options={{ title: 'Proyectos' }} />
      <Tabs.Screen name="chat" options={{ title: 'Chat', ...(noLeidos ? { tabBarBadge: noLeidos > 99 ? '99+' : noLeidos } : {}) }} />
      <Tabs.Screen name="mas" options={{ title: 'Más' }} />
    </Tabs>
  );
}
