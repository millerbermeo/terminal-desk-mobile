import { getRandomValues } from 'expo-crypto';

/**
 * @noble (cifrado del control remoto) usa `crypto.getRandomValues`. Hermes no lo trae: se toma el de expo-crypto
 * (generador seguro del sistema). En web ya existe y no se toca.
 */
const g = globalThis as { crypto?: { getRandomValues?: unknown } };
if (typeof g.crypto?.getRandomValues !== 'function') {
  g.crypto = { ...(g.crypto ?? {}), getRandomValues: getRandomValues as unknown };
}
