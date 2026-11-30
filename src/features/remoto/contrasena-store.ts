import { create } from 'zustand';

/**
 * Lo que la app le pide a la persona y devuelve una promesa: la contraseña del PC (lo que borra, publica o desbloquea), un texto
 * (nombre de un grupo, ruta…; Android no tiene `Alert.prompt`) y una confirmación. Uno a la vez: abrir otro cancela el anterior.
 * Los pinta `ModalesRemotos` en el layout de la app. Además, avisos breves (toasts) con `notificar`.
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
  /** Texto de ayuda bajo el campo. */
  ayuda?: string;
  multilinea?: boolean;
  mono?: boolean;
}

interface PeticionTexto extends CampoTexto {
  tipo: 'texto';
  n: number;
  resolver: (v: string | undefined) => void;
}

export interface Confirmacion {
  titulo: string;
  texto?: string;
  aceptar?: string;
  peligro?: boolean;
}

interface PeticionConfirmar extends Confirmacion {
  tipo: 'confirmar';
  n: number;
  resolver: (v: string | undefined) => void;
}

type Peticion = PeticionContrasena | PeticionTexto | PeticionConfirmar;

interface EstadoModales {
  actual?: Peticion;
}

export const useModales = create<EstadoModales>(() => ({}));

let contador = 0;
type SinNumero<T> = T extends unknown ? Omit<T, 'n'> : never;

function abrir(p: SinNumero<Peticion>): void {
  useModales.getState().actual?.resolver(undefined);
  useModales.setState({ actual: { ...p, n: ++contador } as Peticion });
}

/** Pide la contraseña del PC. `undefined` = cancelado. */
export function pedirContrasena(aviso: string, error?: string): Promise<string | undefined> {
  return new Promise((resolver) => abrir({ tipo: 'contrasena', aviso, ...(error ? { error } : {}), resolver }));
}

/** Pide un texto. `undefined` = cancelado; nunca devuelve un texto vacío. */
export function pedirTexto(campo: CampoTexto): Promise<string | undefined> {
  return new Promise((resolver) => abrir({ tipo: 'texto', ...campo, resolver }));
}

/** Pide confirmar una acción (solo para lo que de verdad no se puede deshacer). */
export function pedirConfirmacion(c: Confirmacion): Promise<boolean> {
  return new Promise((ok) => abrir({ tipo: 'confirmar', ...c, resolver: (v) => ok(v === 'si') }));
}

/** Cierra el modal abierto con esa respuesta. */
export function responderModal(valor: string | undefined): void {
  const a = useModales.getState().actual;
  useModales.setState({ actual: undefined });
  a?.resolver(valor);
}

// --- Avisos breves ---

export type TonoAviso = 'ok' | 'error' | 'info' | 'aviso';
export interface AvisoBreve {
  id: number;
  texto: string;
  tono: TonoAviso;
}

export const useAvisosBreves = create<{ lista: AvisoBreve[] }>(() => ({ lista: [] }));

/** Aviso breve sobre la barra de abajo (confirmar que algo se hizo, o un error que no es de un formulario). */
export function notificar(texto: string, tono: TonoAviso = 'ok'): void {
  const id = ++contador;
  useAvisosBreves.setState((s) => ({ lista: [...s.lista.slice(-2), { id, texto, tono }] }));
  setTimeout(() => useAvisosBreves.setState((s) => ({ lista: s.lista.filter((a) => a.id !== id) })), tono === 'error' ? 5000 : 2600);
}

export function quitarAviso(id: number): void {
  useAvisosBreves.setState((s) => ({ lista: s.lista.filter((a) => a.id !== id) }));
}
