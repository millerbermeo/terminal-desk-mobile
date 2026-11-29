/** Quita espacios y barras finales: `https://api.x.com/` y `https://api.x.com` son el mismo servidor. */
export function normalizeServerUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** Devuelve un mensaje de error si la dirección no es válida, o `null` si lo es. */
export function validateServerUrl(raw: string): string | null {
  const url = normalizeServerUrl(raw);
  if (!url) return 'Escribe la dirección del servidor.';
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return 'La dirección no es válida (ej. https://api.midominio.com).';
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'La dirección debe empezar por http:// o https://.';
  if (!u.hostname) return 'Falta el dominio o la IP del servidor.';
  return null;
}

const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|\[::1\]|10\.0\.2\.2|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|[a-z0-9-]+\.local)$/i;

/**
 * ¿Se pueden enviar credenciales a este servidor? Solo por https, o por http dentro de
 * la red local (este equipo, emulador Android 10.0.2.2, IPs privadas, *.local).
 * Mismo criterio que `servidorSeguro` de la app de escritorio, ampliado a la LAN
 * porque desde el móvil el servidor local nunca es `localhost`.
 */
export function isSecureServer(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || (u.protocol === 'http:' && PRIVATE_HOST.test(u.hostname));
  } catch {
    return false;
  }
}
