import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { StorageKeys } from '@/lib/storage';

let headers: Record<string, string> = {};

/**
 * Identifica este dispositivo ante la API en cada petición (cabeceras `x-odesk-*`),
 * igual que la app de escritorio, para que aparezca en «Dispositivos conectados».
 */
export async function initDeviceHeaders(): Promise<void> {
  let id = await AsyncStorage.getItem(StorageKeys.deviceId);
  if (!id) {
    id = randomUUID();
    await AsyncStorage.setItem(StorageKeys.deviceId, id);
  }
  const name = Device.deviceName ?? Device.modelName ?? `Odesk ${Platform.OS}`;
  headers = {
    'x-odesk-equipo': id,
    // Una cabecera HTTP no admite tildes ni «ñ» tal cual.
    'x-odesk-equipo-nombre': encodeURIComponent(name.slice(0, 120)),
    'x-odesk-plataforma': Platform.OS,
    'x-odesk-version': Constants.expoConfig?.version ?? '0.0.0',
  };
}

export const getDeviceHeaders = () => headers;
