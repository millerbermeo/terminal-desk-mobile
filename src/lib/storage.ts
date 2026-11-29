import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

/**
 * Almacenamiento seguro (Keychain / Keystore) para secretos como tokens.
 * En web no existe SecureStore: se usa localStorage (no es seguro, solo desarrollo).
 */
export const secureStorage: StateStorage<Promise<void>> = {
  async getItem(key) {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    return SecureStore.getItemAsync(key);
  },
  async setItem(key, value) {
    if (Platform.OS === 'web') return globalThis.localStorage?.setItem(key, value);
    return SecureStore.setItemAsync(key, value);
  },
  async removeItem(key) {
    if (Platform.OS === 'web') return globalThis.localStorage?.removeItem(key);
    return SecureStore.deleteItemAsync(key);
  },
};

/** Almacenamiento para datos no sensibles (preferencias, servidor elegido). */
export const appStorage: StateStorage<Promise<void>> = AsyncStorage;

/** Claves con prefijo propio. SecureStore solo admite [A-Za-z0-9._-]. */
export const StorageKeys = {
  session: 'odesk.session',
  server: 'odesk.server',
  deviceId: 'odesk.deviceId',
} as const;
