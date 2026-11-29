import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * Pide permiso de notificaciones y devuelve el token push de Expo, o `undefined` si no se puede (web, emulador, sin proyecto EAS
 * o sin permiso). Las notificaciones solo dicen «el Asistente terminó / pide aprobación»: el contenido nunca pasa por el push.
 */
export async function registrarPush(): Promise<string | undefined> {
  if (Platform.OS === 'web' || !Device.isDevice) return undefined;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) return undefined;
  try {
    const Notifications = await import('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return undefined;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return undefined;
  }
}
