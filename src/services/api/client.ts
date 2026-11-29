import { create } from 'axios';

import { env } from '@/config/env';
import { getServerUrl } from '@/features/server/server-store';
import { getDeviceHeaders } from '@/lib/device';
import { useAuthStore } from '@/stores/auth-store';

import { ApiError, toApiError } from './errors';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** No adjuntar el token (login, pruebas de conexión). */
    skipAuth?: boolean;
  }
}

/** Cliente HTTP contra terminal-desk-api. La URL base es la del servidor elegido. */
export const api = create({
  timeout: env.apiTimeoutMs,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  config.baseURL ??= getServerUrl() ?? undefined;
  if (!config.baseURL) throw new ApiError('No hay un servidor configurado.');

  Object.assign(config.headers, getDeviceHeaders());
  const token = useAuthStore.getState().session?.token;
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: unknown) => {
    const apiError = toApiError(error);
    // El servidor rechazó el token (vencido o sesión cerrada en otro equipo): se cierra la sesión local.
    const sentToken = (error as { config?: { headers?: Record<string, unknown> } }).config?.headers?.Authorization;
    if (apiError.status === 401 && sentToken) {
      const current = useAuthStore.getState().session?.token;
      if (current && sentToken === `Bearer ${current}`) useAuthStore.getState().clearSession();
    }
    return Promise.reject(apiError);
  },
);
