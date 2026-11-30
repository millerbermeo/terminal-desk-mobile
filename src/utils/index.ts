/** Utilidades puras compartidas. */
export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** «1 cambio», «3 cambios»: el número con la palabra en singular o plural (plural regular por defecto: + «s»). */
export function plural(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * Ruta de una carpeta del PC para mostrar en una fila del celular: la carpeta personal como «~» y, si sigue siendo larga,
 * solo los últimos tramos («…/clientes/tienda»), que son los que distinguen un proyecto de otro.
 */
export function rutaCorta(ruta: string, max = 36): string {
  const r = ruta.replace(/^(\/home\/[^/]+|\/Users\/[^/]+|[A-Za-z]:\\Users\\[^\\]+)(?=[/\\]|$)/, '~');
  if (r.length <= max) return r;
  const sep = r.includes('\\') && !r.includes('/') ? '\\' : '/';
  const tramos = r.split(sep).filter(Boolean);
  let fin = tramos.pop() ?? r;
  while (tramos.length && `…${sep}${tramos[tramos.length - 1]}${sep}${fin}`.length <= max) fin = `${tramos.pop()}${sep}${fin}`;
  return `…${sep}${fin}`;
}
