import { z } from 'zod';

/**
 * Variables de entorno validadas al arrancar. Solo las EXPO_PUBLIC_* llegan al
 * bundle, y deben leerse con acceso estático (process.env.EXPO_PUBLIC_X).
 * Ver `.env.example`.
 */
const schema = z.object({
  appEnv: z.enum(['development', 'staging', 'production']).default('development'),
  apiUrl: z.url(),
  apiTimeoutMs: z.coerce.number().int().positive().default(15000),
});

export const env = schema.parse({
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  apiTimeoutMs: process.env.EXPO_PUBLIC_API_TIMEOUT_MS,
});

export const isDev = env.appEnv === 'development';
