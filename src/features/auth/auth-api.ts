import { api } from '@/services/api';
import type { SessionResponse, User } from '@/types';

import type { LoginInput } from './auth-schemas';

export const authApi = {
  login: (input: LoginInput, baseURL: string) =>
    api.post<SessionResponse>('/auth/login', input, { baseURL, skipAuth: true }).then((r) => r.data),

  me: () => api.get<User | null>('/auth/me').then((r) => r.data),

  /** Cierra esta sesión en el servidor: el token deja de valer aunque no haya vencido. */
  logout: () => api.post('/auth/logout', {}).then(() => undefined),
};
