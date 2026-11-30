import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { colores } from '@/diseno/tokens';
import { clienteRemoto, type EjecucionVista } from '@/features/remoto/cliente';
import { EquipoActual } from '@/features/remoto/equipo-actual';
import { useEquipoListo } from '@/features/remoto/hooks';
import { recordarUltimoEquipo } from '@/features/remoto/ultimo-equipo';

/**
 * Todo lo de un PC (pestañas y pantallas encima). Mientras se mira cualquiera de ellas, el celular recibe en vivo los eventos de ese
 * PC (Asistente, chat, cambios) y se recuerda como el último usado (la app vuelve a él al abrirse).
 */
export default function EquipoLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  useEffect(() => {
    if (id) void recordarUltimoEquipo(id);
  }, [id]);
  useEffect(() => {
    if (!listo) return;
    const soltar = clienteRemoto.suscribir(id);
    void clienteRemoto
      .pedir<EjecucionVista[]>(id, 'ejecuciones')
      .then((l) => clienteRemoto.sembrarEjecuciones(id, l))
      .catch(() => undefined);
    return soltar;
  }, [id, listo]);
  return (
    <EquipoActual.Provider value={id ?? null}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo }, animation: 'slide_from_right' }} />
    </EquipoActual.Provider>
  );
}
