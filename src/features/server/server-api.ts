import { api } from '@/services/api';

/**
 * Comprueba que en esa URL responde la API de Odesk. Usa una ruta pública
 * (`GET /auth/google/disponible`), así no hace falta sesión.
 */
export async function probeServer(baseURL: string): Promise<void> {
  await api.get('/auth/google/disponible', { baseURL, skipAuth: true, timeout: 8000 });
}
