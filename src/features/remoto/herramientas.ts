import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { clienteRemoto, ErrorRemoto } from './cliente';
import type { MetodoRemoto } from './protocolo';
import { pedirContrasena } from './contrasena-store';

/**
 * Herramientas de Odesk Code en el PC (las mismas con las que la IA controla la app: proyectos, grupos, servicios, terminales…),
 * por el método remoto `herramienta`. El PC devuelve texto: JSON cuando hay datos, o una frase. Lo que cierra, quita o borra
 * pide la contraseña del PC (`confirmar`): se pregunta aquí con el modal común y se reintenta.
 */

interface ResultadoHerramienta {
  texto: string;
  error?: boolean;
}

/** El texto del PC como datos si es JSON; si no, el texto tal cual. */
export function interpretar<T>(texto: string): T | string {
  const t = texto.trim();
  if (!t.startsWith('{') && !t.startsWith('[')) return t;
  try {
    return JSON.parse(t) as T;
  } catch {
    return t;
  }
}

async function llamar(equipoId: string, nombre: string, args: Record<string, unknown>, password?: string, ms?: number): Promise<string> {
  const r = await clienteRemoto.pedir<ResultadoHerramienta>(equipoId, 'herramienta', { nombre, args, ...(password !== undefined ? { password } : {}) }, ms);
  if (r.error) throw new ErrorRemoto(r.texto, 'interno');
  return r.texto;
}

/**
 * Llama a algo del PC que puede pedir la contraseña (`confirmar`): la pide con el modal común y reintenta, también si era
 * incorrecta. Cancelar el modal lanza `ErrorRemoto` con código `cancelado`.
 */
export async function conContrasena<T>(llamada: (password?: string) => Promise<T>): Promise<T> {
  try {
    return await llamada();
  } catch (e) {
    if (!(e instanceof ErrorRemoto) || e.codigo !== 'confirmar') throw e;
    let aviso = e.message;
    let error: string | undefined;
    for (;;) {
      const password = await pedirContrasena(aviso, error);
      if (password === undefined) throw new ErrorRemoto('Cancelado.', 'cancelado');
      try {
        return await llamada(password);
      } catch (e2) {
        if (e2 instanceof ErrorRemoto && (e2.codigo === 'contrasena' || e2.codigo === 'confirmar')) {
          error = e2.message;
          if (e2.codigo === 'confirmar') aviso = e2.message;
          continue;
        }
        throw e2;
      }
    }
  }
}

/** Ejecuta una herramienta en el PC (con la contraseña si la pide). */
export async function herramienta<T = unknown>(equipoId: string, nombre: string, args: Record<string, unknown> = {}, ms?: number): Promise<T | string> {
  return interpretar<T>(await conContrasena((pw) => llamar(equipoId, nombre, args, pw, ms)));
}

/** Un método del protocolo que puede pedir la contraseña (deshacer…). */
export function pedirMetodo<T>(equipoId: string, metodo: MetodoRemoto, params: Record<string, unknown>, ms?: number): Promise<T> {
  return conContrasena((pw) => clienteRemoto.pedir<T>(equipoId, metodo, { ...params, ...(pw !== undefined ? { password: pw } : {}) }, ms));
}

/** Lectura con caché (react-query). `cada` = refresco automático en ms. */
export function useHerramienta<T>(equipoId: string, nombre: string, args: Record<string, unknown> = {}, opciones: { activo?: boolean; cada?: number } = {}) {
  return useQuery({
    queryKey: ['remoto', equipoId, 'herramienta', nombre, args],
    queryFn: () => herramienta<T>(equipoId, nombre, args),
    enabled: opciones.activo ?? true,
    ...(opciones.cada ? { refetchInterval: opciones.cada } : {}),
  });
}

/** Acción que cambia algo en el PC; al terminar invalida las lecturas de ese equipo para que se repinten. */
export function useAccion(equipoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nombre, args, ms }: { nombre: string; args?: Record<string, unknown>; ms?: number }) => herramienta(equipoId, nombre, args ?? {}, ms),
    onSettled: () => qc.invalidateQueries({ queryKey: ['remoto', equipoId, 'herramienta'] }),
  });
}

/** Mensaje para mostrar de un error (nada si el usuario canceló). */
export function mensajeError(e: unknown): string | undefined {
  if (e instanceof ErrorRemoto && e.codigo === 'cancelado') return undefined;
  return e instanceof Error ? e.message : String(e);
}
