import { create, isAxiosError, type AxiosError } from 'axios';

import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth-store';

/** Cliente HTTP contra terminal-desk-api. */
export const api = create({
  baseURL: env.apiUrl,
  timeout: env.apiTimeoutMs,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  },
);

/** Extrae un mensaje legible de un error de la API. */
export function getApiErrorMessage(error: unknown): string {
  if (isAxiosError<{ message?: string | string[] }>(error)) {
    const msg = error.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    return msg ?? error.message;
  }
  return error instanceof Error ? error.message : 'Error desconocido';
}
