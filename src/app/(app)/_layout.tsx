import { Stack } from 'expo-router';

import { colores } from '@/diseno/tokens';
import { ModalesRemotos } from '@/features/remoto/componentes/modales-remotos';
import { useConexionRemota } from '@/features/remoto/hooks';

export default function AppLayout() {
  useConexionRemota();
  return (
    <>
      {/* Cabeceras propias (`Pantalla`): entran y salen por la derecha, el mismo camino de ida y de vuelta. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo }, animation: 'slide_from_right', gestureEnabled: true }} />
      <ModalesRemotos />
    </>
  );
}
