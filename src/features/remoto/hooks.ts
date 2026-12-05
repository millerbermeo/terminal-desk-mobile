import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useAuthStore } from '@/stores/auth-store';

import { clienteRemoto, useRemoto, type EjecucionVista } from './cliente';
import { registrarPush } from './push';
import { useVinculos } from './vinculos-store';

/**
 * Mantiene abierto el WebSocket remoto mientras haya sesión. Se reconecta solo tras cualquier corte; al volver la app al frente
 * comprueba la conexión al momento (en segundo plano el sistema suele matar el socket sin avisar).
 */
export function useConexionRemota(): void {
  const token = useAuthStore((s) => s.session?.token);
  const serverUrl = useAuthStore((s) => s.session?.serverUrl);
  const hydrated = useVinculos((s) => s.hydrated);

  useEffect(() => {
    if (!token || !hydrated) return;
    clienteRemoto.iniciar();
    void registrarPush().then((t) => t !== undefined && clienteRemoto.fijarPush(t));
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') clienteRemoto.reconectarYa();
    });
    return () => {
      sub.remove();
      clienteRemoto.detener();
    };
  }, [token, serverUrl, hydrated]);
}

/** Escritorio de la lista del servidor + si este celular lo tiene vinculado. */
export function useEquipo(id: string | undefined) {
  const listado = useRemoto((s) => s.equipos.find((e) => e.id === id));
  const vinculado = useVinculos((s) => (id ? s.equipos[id] : undefined));
  return { listado, vinculado, enLinea: listado?.enLinea ?? false, nombre: listado?.nombre ?? vinculado?.nombre ?? 'Equipo' };
}

/** Si se puede hablar ahora con ese escritorio: vinculado, con Odesk abierto y el relevo conectado. */
export function useEquipoListo(id: string | undefined) {
  const e = useEquipo(id);
  const conectado = useRemoto((s) => s.conexion === 'conectado');
  return { ...e, conectado, listo: !!e.vinculado && e.enLinea && conectado };
}

/** Ejecuciones en marcha de un escritorio (opcionalmente de una conversación). */
export function useVivas(equipoId: string | undefined, sesionId?: string): EjecucionVista[] {
  const todas = useRemoto(useShallow((s) => Object.values((equipoId && s.vivas[equipoId]) || {})));
  return useMemo(() => (sesionId === undefined ? todas : todas.filter((v) => v.sesionId === sesionId)).sort((a, b) => a.inicio - b.inicio), [todas, sesionId]);
}

/** «Ahora» que avanza solo cada `cada` ms (para vencimientos, «escribiendo…», límites): la hora no se lee durante el render. */
export function useAhora(cada = 15_000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), cada);
    return () => clearInterval(t);
  }, [cada]);
  return ahora;
}
