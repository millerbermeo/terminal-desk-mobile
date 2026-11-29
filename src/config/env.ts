import { z } from 'zod';

/**
 * Variables de entorno validadas al arrancar. Solo las EXPO_PUBLIC_* llegan al
 * bundle, y deben leerse con acceso estático (process.env.EXPO_PUBLIC_X).
 * Ver `.env.example`.
 */
const optionalUrl = z.preprocess((v) => (v === '' ? undefined : v), z.url().optional());

const schema = z.object({
  appEnv: z.enum(['development', 'staging', 'production']).default('development'),
  apiUrlLocal: z.url().default('http://localhost:3000'),
  apiUrlProduction: optionalUrl,
  defaultServer: z.enum(['local', 'production']).optional(),
  apiTimeoutMs: z.coerce.number().int().positive().default(15000),
});

const parsed = schema.parse({
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  apiUrlLocal: process.env.EXPO_PUBLIC_API_URL_LOCAL,
  apiUrlProduction: process.env.EXPO_PUBLIC_API_URL_PRODUCTION,
  defaultServer: process.env.EXPO_PUBLIC_DEFAULT_SERVER || undefined,
  apiTimeoutMs: process.env.EXPO_PUBLIC_API_TIMEOUT_MS,
});

export const env = {
  ...parsed,
  /** Servidor inicial: el indicado, o producción en builds de producción si está configurada. */
  defaultServer:
    parsed.defaultServer ?? (parsed.appEnv === 'production' && parsed.apiUrlProduction ? 'production' : 'local'),
} as const;

export const isDev = env.appEnv === 'development';
