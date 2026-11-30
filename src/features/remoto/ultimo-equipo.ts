import AsyncStorage from '@react-native-async-storage/async-storage';

const CLAVE = 'odesk.ultimoEquipo';

/** El último PC que se abrió: la app vuelve a él al arrancar (como el escritorio, que abre directamente). */
export async function recordarUltimoEquipo(id: string): Promise<void> {
  await AsyncStorage.setItem(CLAVE, id).catch(() => undefined);
}

export async function ultimoEquipo(): Promise<string | undefined> {
  return (await AsyncStorage.getItem(CLAVE).catch(() => null)) ?? undefined;
}

export async function olvidarUltimoEquipo(): Promise<void> {
  await AsyncStorage.removeItem(CLAVE).catch(() => undefined);
}
