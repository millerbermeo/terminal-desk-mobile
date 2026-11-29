import { create } from 'zustand';

/**
 * Modales que piden algo a la persona y devuelven una promesa: la contraseña del PC (lo que cierra, quita o desbloquea las
 * terminales) y un texto (nombre de un grupo, ruta de una carpeta…; Android no tiene `Alert.prompt`). Uno a la vez: abrir otro
 * cancela el anterior. Los pinta `ModalesRemotos` en el layout de la app.
 */

interface PeticionContrasena {
  tipo: 'contrasena';
  n: number;
  aviso: string;
  error?: string;
  resolver: (v: string | undefined) => void;
}

export interface CampoTexto {
  titulo: string;
  etiqueta: string;
  inicial?: string;
  placeholder?: string;
  aceptar?: string;
}

interface PeticionTexto extends CampoTexto {
  tipo: 'texto';
  n: number;
  resolver: (v: string | undefined) => void;
}

interface EstadoModales {
  actual?: PeticionContrasena | PeticionTexto;
}

export const useModales = create<EstadoModales>(() => ({}));

let contador = 0;
type SinNumero<T> = T extends unknown ? Omit<T, 'n'> : never;

function abrir(p: SinNumero<PeticionContrasena | PeticionTexto>): void {
  useModales.getState().actual?.resolver(undefined);
  useModales.setState({ actual: { ...p, n: ++contador } as PeticionContrasena | PeticionTexto });
}

/** Pide la contraseña del PC. `undefined` = cancelado. */
export function pedirContrasena(aviso: string, error?: string): Promise<string | undefined> {
  return new Promise((resolver) => abrir({ tipo: 'contrasena', aviso, ...(error ? { error } : {}), resolver }));
}

/** Pide un texto. `undefined` = cancelado; nunca devuelve un texto vacío. */
export function pedirTexto(campo: CampoTexto): Promise<string | undefined> {
  return new Promise((resolver) => abrir({ tipo: 'texto', ...campo, resolver }));
}

/** Cierra el modal abierto con esa respuesta. */
export function responderModal(valor: string | undefined): void {
  const a = useModales.getState().actual;
  useModales.setState({ actual: undefined });
  a?.resolver(valor);
}
