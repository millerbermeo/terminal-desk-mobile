import { useEffect, useState } from 'react';

import { useVinculos } from '@/features/remoto/vinculos-store';
import { getServerUrl, useServerStore } from '@/features/server/server-store';
import { initDeviceHeaders } from '@/lib/device';
import { useAuthStore } from '@/stores/auth-store';

import { authApi } from '../auth-api';

/**
 * Arranque de la app: carga la sesión guardada y el servidor elegido.
 * - Si la sesión es de otro servidor, se descarta.
 * - Valida el token con `/auth/me` en segundo plano: si el servidor lo rechaza (401)
 *   se cierra; sin red se mantiene (la sesión sigue viva hasta que el servidor diga lo contrario).
 */
export function useSessionBootstrap(): boolean {
  const authHydrated = useAuthStore((s) => s.hydrated);
  const serverHydrated = useServerStore((s) => s.hydrated);
  const vinculosHydrated = useVinculos((s) => s.hydrated);
  const [deviceReady, setDeviceReady] = useState(false);

  useEffect(() => {
    initDeviceHeaders()
      .catch(() => undefined)
      .finally(() => setDeviceReady(true));
  }, []);

  const ready = authHydrated && serverHydrated && vinculosHydrated && deviceReady;

  useEffect(() => {
    if (!ready) return;
    const { session, clearSession, setUser } = useAuthStore.getState();
    if (!session) return;
    if (session.serverUrl !== getServerUrl()) {
      clearSession();
      return;
    }
    authApi
      .me()
      .then((user) => (user ? setUser(user) : clearSession()))
      // 401 lo cierra el interceptor; sin red u otros fallos la sesión se mantiene.
      .catch(() => undefined);
  }, [ready]);

  return ready;
}
