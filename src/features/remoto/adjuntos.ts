import * as DocumentPicker from 'expo-document-picker';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';

import { clienteRemoto, ErrorRemoto } from './cliente';

/** Archivo elegido en el celular, aún sin subir. */
export interface ArchivoLocal {
  uri: string;
  nombre: string;
  bytes?: number;
}

/** Adjunto ya guardado en el PC (lo que devuelve `nucleo.adjuntos.guardar`). */
export interface AdjuntoSubido {
  id: string;
  nombre: string;
  tipo: string;
  bytes: number;
}

export const MAX_ADJUNTOS = 5;

const nombreDe = (uri: string, alt: string) => uri.split('/').pop()?.split('?')[0] || alt;

export async function elegirFotos(): Promise<ArchivoLocal[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true, selectionLimit: MAX_ADJUNTOS });
  if (r.canceled) return [];
  return r.assets.map((a) => ({ uri: a.uri, nombre: a.fileName ?? nombreDe(a.uri, 'foto.jpg'), ...(a.fileSize ? { bytes: a.fileSize } : {}) }));
}

export async function tomarFoto(): Promise<ArchivoLocal[]> {
  const permiso = await ImagePicker.requestCameraPermissionsAsync();
  if (!permiso.granted) throw new ErrorRemoto('Sin permiso para usar la cámara.', 'entrada');
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
  if (r.canceled) return [];
  return r.assets.map((a) => ({ uri: a.uri, nombre: a.fileName ?? `foto-${Date.now()}.jpg`, ...(a.fileSize ? { bytes: a.fileSize } : {}) }));
}

export async function elegirArchivos(): Promise<ArchivoLocal[]> {
  // Sin copiar a la caché: en Expo Go esa copia queda fuera del ámbito de la app y no se puede leer; el content:// sí.
  const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: false, multiple: true });
  if (r.canceled) return [];
  return r.assets.map((a) => ({ uri: a.uri, nombre: a.name, ...(a.size ? { bytes: a.size } : {}) }));
}

/**
 * Contenido de un archivo elegido, en base64. Los selectores devuelven `file://` (fotos) o `content://` (documentos): la API
 * clásica de expo-file-system lee el primero; el segundo (y lo que Expo Go no deja leer por ámbito) se lee como blob.
 */
export async function leerBase64(uri: string): Promise<string> {
  try {
    return await readAsStringAsync(uri, { encoding: 'base64' });
  } catch {
    // XMLHttpRequest (red nativa de React Native) resuelve content:// con responseType blob; el fetch global de Expo no.
    const blob = await new Promise<Blob>((ok, mal) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = () => ok(xhr.response as Blob);
      xhr.onerror = () => mal(new ErrorRemoto('No se pudo leer el archivo.', 'entrada'));
      xhr.responseType = 'blob';
      xhr.open('GET', uri);
      xhr.send();
    });
    const dataUrl = await new Promise<string>((ok, mal) => {
      const lector = new FileReader();
      lector.onload = () => ok(String(lector.result));
      lector.onerror = () => mal(new ErrorRemoto('No se pudo leer el archivo.', 'entrada'));
      lector.readAsDataURL(blob);
    });
    return dataUrl.slice(dataUrl.indexOf(',') + 1);
  }
}

/**
 * Sube un archivo al PC por trozos (los sobres del relevo tienen tope): `inicio` → `trozo`s en orden → `fin`. El PC comprueba el
 * tipo real y los límites (imágenes 5 MB, PDF 20 MB, texto 200 KB) y devuelve el adjunto para mandarlo con el mensaje.
 */
export async function subirAdjunto(equipoId: string, archivo: ArchivoLocal, alProgreso?: (fraccion: number) => void): Promise<AdjuntoSubido> {
  return subir<AdjuntoSubido>(equipoId, archivo, alProgreso);
}

/**
 * Sube un archivo para un módulo (p. ej. el chat entre cuentas): queda en el PC 10 min y se usa pasando su id como `subida` en la
 * entrada de `operar`.
 */
export async function subirParaModulo(equipoId: string, archivo: ArchivoLocal, alProgreso?: (fraccion: number) => void): Promise<{ id: string; nombre: string; bytes: number }> {
  return subir(equipoId, archivo, alProgreso, 'modulo');
}

async function subir<T>(equipoId: string, archivo: ArchivoLocal, alProgreso?: (fraccion: number) => void, para?: 'modulo'): Promise<T> {
  const b64 = (await leerBase64(archivo.uri)).replace(/\s+/g, '');
  const relleno = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const bytes = (b64.length / 4) * 3 - relleno;
  if (!bytes) throw new ErrorRemoto('El archivo está vacío.', 'entrada');
  const inicio = await clienteRemoto.pedir<{ id: string; trozo: number }>(equipoId, 'adjunto', { accion: 'inicio', nombre: archivo.nombre, bytes });
  // Trozos de base64 alineados a 4 caracteres (3 bytes): cada uno se decodifica por separado en el PC.
  const paso = Math.floor(inicio.trozo / 3) * 4;
  for (let n = 0, desde = 0; desde < b64.length; n++, desde += paso) {
    await clienteRemoto.pedir(equipoId, 'adjunto', { accion: 'trozo', id: inicio.id, n, datos: b64.slice(desde, desde + paso) }, 60_000);
    alProgreso?.(Math.min(1, (desde + paso) / b64.length));
  }
  return clienteRemoto.pedir<T>(equipoId, 'adjunto', { accion: 'fin', id: inicio.id, ...(para ? { para } : {}) }, 60_000);
}
