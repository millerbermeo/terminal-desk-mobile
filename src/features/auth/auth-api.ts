import { api } from '@/services/api';
import type { SessionResponse, User } from '@/types';

import type { LoginInput } from './auth-schemas';

/** Paso que no inicia sesión (registro, reenvío, olvido): la API responde igual exista o no la cuenta. */
export type Paso = { pendiente: true; mensaje: string };

/** Sesión abierta de la cuenta («Dispositivos conectados»). */
export interface Dispositivo {
  id: string;
  actual: boolean;
  nombre?: string | null;
  plataforma?: string | null;
  version?: string | null;
  ip?: string | null;
  createdAt: string;
  lastSeenAt: string;
}

const sinToken = (baseURL: string) => ({ baseURL, skipAuth: true });

/** Las mismas operaciones de cuenta que el acceso y el panel «Cuenta» del escritorio, contra la API. */
export const authApi = {
  login: (input: LoginInput, baseURL: string) => api.post<SessionResponse>('/auth/login', input, sinToken(baseURL)).then((r) => r.data),
  registrar: (email: string, password: string, baseURL: string) => api.post<Paso>('/auth/register', { email, password }, sinToken(baseURL)).then((r) => r.data),
  verificar: (email: string, code: string, password: string, baseURL: string) => api.post<SessionResponse>('/auth/verify', { email, code, password }, sinToken(baseURL)).then((r) => r.data),
  reenviar: (email: string, baseURL: string) => api.post<Paso>('/auth/verify/resend', { email }, sinToken(baseURL)).then((r) => r.data),
  olvido: (email: string, baseURL: string) => api.post<Paso>('/auth/password/forgot', { email }, sinToken(baseURL)).then((r) => r.data),
  restablecer: (email: string, code: string, password: string, baseURL: string) => api.post<SessionResponse>('/auth/password/reset', { email, code, password }, sinToken(baseURL)).then((r) => r.data),

  me: () => api.get<User | null>('/auth/me').then((r) => r.data),
  /** Cambia la contraseña: cierra la sesión en los demás dispositivos (esta sigue abierta). */
  cambiarPassword: (actual: string, nueva: string) => api.post('/auth/password', { actual, nueva }).then((r) => r.data),
  dispositivos: () => api.get<Dispositivo[]>('/auth/sessions').then((r) => r.data),
  cerrarDispositivo: (id: string) => api.delete(`/auth/sessions/${id}`).then(() => undefined),
  cerrarOtros: () => api.post('/auth/sessions/close-others', {}).then((r) => r.data),
  /** Cierra esta sesión en el servidor: el token deja de valer aunque no haya vencido. */
  logout: () => api.post('/auth/logout', {}).then(() => undefined),
  /** Cierra la sesión en todos los dispositivos (también este). */
  logoutTodas: () => api.post('/auth/logout-all', {}).then(() => undefined),
};
