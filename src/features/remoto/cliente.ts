import { create } from 'zustand';

import { getDeviceHeaders } from '@/lib/device';
import { useAuthStore } from '@/stores/auth-store';

import { normalizeServerUrl } from '@/features/server/server-url';

import {
  FiltroRepeticion,
  abrirSobre,
  azar,
  cifrarSobre,
  claveDePareja,
  leerQr,
  pruebaVinculacion,
} from './cripto';
import type { CodigoErrorRemoto, EjecucionRemota, MensajeRemoto, MetodoRemoto, SolicitudPendiente } from './protocolo';
import { aplicarEvento, resolverSolicitud, turnoNuevo, type EventoRemoto, type TurnoRemoto } from './turnos';
import { useVinculos } from './vinculos-store';

export type EquipoListado = {
  id: string;
  nombre: string;
  plataforma: string | null;
  version: string | null;
  clavePublica: string;
  enLinea: boolean;
  ultimaConexion: string;
  vinculoId?: string;
};

export type EjecucionVista = Omit<EjecucionRemota, 'pendientes'> & { pendientes: SolicitudPendiente[]; turno: TurnoRemoto };

export type EstadoConexion = 'desconectado' | 'conectando' | 'conectado';

type RemotoState = {
  conexion: EstadoConexion;
  equipos: EquipoListado[];
  /** Ejecuciones del Asistente en marcha, por escritorio y por id de ejecución. */
  vivas: Record<string, Record<string, EjecucionVista>>;
};

export const useRemoto = create<RemotoState>(() => ({ conexion: 'desconectado', equipos: [], vivas: {} }));

export class ErrorRemoto extends Error {
  constructor(
    message: string,
    readonly codigo?: CodigoErrorRemoto | 'desconectado' | 'sin-vinculo' | 'tiempo' | 'sin-conexion' | 'cancelado',
  ) {
    super(message);
    this.name = 'ErrorRemoto';
  }
}

type Pendiente = { equipoId: string; ok: (v: unknown) => void; mal: (e: Error) => void; t: ReturnType<typeof setTimeout> };
/** Eventos de los módulos (chat entre cuentas, «algo cambió») de un escritorio. */
export type OyenteModulo = (equipoId: string, canal: 'chat' | 'modulo', datos: Record<string, unknown>) => void;

const PAUSAS = [1000, 2000, 5000, 10_000];
/** Cada cuánto se comprueba que el relevo siga respondiendo. */
const LATIDO_MS = 15_000;
/** Sin respuesta al latido en este tiempo, la conexión está muerta aunque no se haya cerrado (cambio de wifi a datos, túnel…). */
const ESPERA_PONG_MS = 10_000;
/** Tope para abrir el socket y recibir `listo`. */
const ESPERA_LISTO_MS = 15_000;
/** Una petición hecha durante un corte breve espera a que vuelva la conexión antes de fallar. */
const ESPERA_RECONEXION_MS = 10_000;

/**
 * Cliente del control remoto: un WebSocket a `/remoto/ws` del servidor de la sesión. Lista los escritorios de la cuenta,
 * vincula por QR y habla con cada escritorio por sobres cifrados de extremo a extremo (el servidor solo los reenvía).
 */
class ClienteRemoto {
  private ws?: WebSocket;
  private activo = false;
  private intentos = 0;
  private reintento?: ReturnType<typeof setTimeout>;
  private latido?: ReturnType<typeof setTimeout>;
  private esperaListo?: ReturnType<typeof setTimeout>;
  private generacion = 0;
  /** Mensajes recibidos (cualquiera vale como respuesta al latido). */
  private recibidos = 0;
  private readonly pendientes = new Map<string, Pendiente>();
  private readonly vinculando = new Map<string, { ok: (v: Record<string, unknown>) => void; t: ReturnType<typeof setTimeout> }>();
  private readonly claves = new Map<string, Uint8Array>();
  private readonly filtro = new FiltroRepeticion();
  private suscrito?: string;
  private pilaSuscripciones: string[] = [];
  private pushToken?: string | null;
  private readonly oyentes = new Set<OyenteModulo>();

  /** Escucha los eventos de los módulos (chat, cambios) de los escritorios que se miran. Devuelve la función para dejar de escuchar. */
  escuchar(fn: OyenteModulo): () => void {
    this.oyentes.add(fn);
    return () => void this.oyentes.delete(fn);
  }

  iniciar(): void {
    if (this.activo) return;
    this.activo = true;
    this.intentos = 0;
    this.abrir();
  }

  detener(): void {
    this.activo = false;
    if (this.reintento) clearTimeout(this.reintento);
    this.reintento = undefined;
    this.soltarSocket();
    this.fallarTodo(new ErrorRemoto('Sin conexión con el servidor.', 'sin-conexion'));
    this.claves.clear();
    this.suscrito = undefined;
    this.pilaSuscripciones = [];
    useRemoto.setState({ conexion: 'desconectado', equipos: [], vivas: {} });
  }

  /**
   * Comprueba ya que la conexión siga viva y, si no, reconecta sin esperar la pausa: al volver la app al frente (el sistema suele
   * matar el socket en segundo plano sin avisar). Conectada: manda un latido y espera la respuesta. Esperando: reintenta ahora.
   */
  reconectarYa(): void {
    if (!this.activo) return;
    if (useRemoto.getState().conexion === 'conectado' && this.ws) return this.latir(this.generacion);
    if (this.ws) return; // se está abriendo: su propio tope (`ESPERA_LISTO_MS`) vigila
    if (this.reintento) clearTimeout(this.reintento);
    this.reintento = undefined;
    this.intentos = 0;
    this.abrir();
  }

  /** Suelta el socket actual sin esperar su `close` (en una conexión muerta puede no llegar nunca). */
  private soltarSocket(): void {
    this.generacion++;
    if (this.latido) clearTimeout(this.latido);
    if (this.esperaListo) clearTimeout(this.esperaListo);
    this.latido = this.esperaListo = undefined;
    const ws = this.ws;
    this.ws = undefined;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      try {
        ws.close();
      } catch {
        // ya estaba cerrado
      }
    }
  }

  /** La conexión se cortó o no responde: falla lo que esperaba respuesta, se descarta y se abre otra. */
  private descartar(): void {
    this.soltarSocket();
    this.fallarTodo(new ErrorRemoto('Se perdió la conexión con el servidor.', 'sin-conexion'));
    this.reintentar();
  }

  private abrir(): void {
    const sesion = useAuthStore.getState().session;
    if (!this.activo || !sesion) return;
    const gen = ++this.generacion;
    useRemoto.setState({ conexion: 'conectando' });
    const url = `${normalizeServerUrl(sesion.serverUrl).replace(/^http/i, 'ws')}/remoto/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      return this.reintentar();
    }
    this.ws = ws;
    // Si en `ESPERA_LISTO_MS` no se abrió y autenticó (red que se cuelga, servidor que no contesta), se descarta y se reintenta.
    this.esperaListo = setTimeout(() => {
      if (gen === this.generacion && useRemoto.getState().conexion !== 'conectado') this.descartar();
    }, ESPERA_LISTO_MS);
    ws.onopen = () => {
      if (gen !== this.generacion) return;
      const h = getDeviceHeaders();
      ws.send(
        JSON.stringify({
          t: 'auth',
          token: sesion.token,
          rol: 'controlador',
          dispositivo: {
            id: h['x-odesk-equipo'],
            nombre: decodeURIComponent(h['x-odesk-equipo-nombre'] ?? 'Celular'),
            plataforma: h['x-odesk-plataforma'],
            version: h['x-odesk-version'],
          },
        }),
      );
    };
    ws.onmessage = (e) => {
      if (gen !== this.generacion) return;
      this.recibidos++;
      try {
        this.alMensaje(JSON.parse(String(e.data)) as Record<string, unknown> & { t: string });
      } catch {
        // mensaje mal formado: se ignora
      }
    };
    ws.onclose = (e) => {
      if (gen !== this.generacion) return;
      // 4001: sesión no válida (el login lo resolverá). Pero «sin autenticar» es solo que el `auth` llegó tarde por una red lenta:
      // eso se reintenta; antes el celular dejaba de reconectar para siempre.
      if (e.code === 4001 && e.reason !== 'sin autenticar') {
        this.soltarSocket();
        this.fallarTodo(new ErrorRemoto('Se perdió la conexión con el servidor.', 'sin-conexion'));
        this.activo = false;
        useRemoto.setState({ conexion: 'desconectado' });
        return;
      }
      this.descartar();
    };
    ws.onerror = () => undefined;
  }

  private reintentar(): void {
    useRemoto.setState({ conexion: this.activo ? 'conectando' : 'desconectado' });
    if (!this.activo) return;
    if (this.reintento) clearTimeout(this.reintento);
    const base = PAUSAS[Math.min(this.intentos++, PAUSAS.length - 1)];
    this.reintento = setTimeout(() => {
      this.reintento = undefined;
      this.abrir();
    }, base + Math.floor(Math.random() * base * 0.3));
  }

  private programarLatido(gen: number): void {
    if (this.latido) clearTimeout(this.latido);
    this.latido = setTimeout(() => this.latir(gen), LATIDO_MS);
  }

  /** Manda un latido y espera respuesta: sin ella en `ESPERA_PONG_MS`, la conexión está muerta aunque no se haya cerrado. */
  private latir(gen: number): void {
    if (gen !== this.generacion || !this.ws) return;
    if (this.latido) clearTimeout(this.latido);
    const antes = this.recibidos;
    if (!this.enviarCrudo({ t: 'ping' })) return this.descartar();
    this.latido = setTimeout(() => {
      if (gen !== this.generacion) return;
      if (this.recibidos === antes) return this.descartar();
      this.programarLatido(gen);
    }, ESPERA_PONG_MS);
  }

  /**
   * Espera a que el relevo esté conectado (máx. `ms`): una petición hecha durante un corte breve sale al reconectar en vez de fallar.
   */
  private esperarConexion(ms = ESPERA_RECONEXION_MS): Promise<boolean> {
    if (useRemoto.getState().conexion === 'conectado') return Promise.resolve(true);
    if (!this.activo) return Promise.resolve(false);
    return new Promise((ok) => {
      const t = setTimeout(() => {
        quitar();
        ok(useRemoto.getState().conexion === 'conectado');
      }, ms);
      const quitar = useRemoto.subscribe((s) => {
        if (s.conexion !== 'conectado' && (s.conexion !== 'desconectado' || this.activo)) return;
        clearTimeout(t);
        quitar();
        ok(s.conexion === 'conectado');
      });
    });
  }

  private enviarCrudo(m: Record<string, unknown>): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(m));
      return true;
    } catch {
      return false;
    }
  }

  private alMensaje(m: Record<string, unknown> & { t: string }): void {
    switch (m.t) {
      case 'listo':
        this.intentos = 0;
        if (this.esperaListo) clearTimeout(this.esperaListo);
        this.esperaListo = undefined;
        useRemoto.setState({ conexion: 'conectado' });
        this.programarLatido(this.generacion);
        this.enviarCrudo({ t: 'equipos' });
        if (this.suscrito) this.mandar(this.suscrito, { k: 'suscribir', activo: true });
        if (this.pushToken !== undefined) this.enviarCrudo({ t: 'push', token: this.pushToken });
        return;
      case 'equipos':
        useRemoto.setState({ equipos: (m.lista as EquipoListado[]) ?? [] });
        return;
      case 'equipo': {
        const id = String(m.id);
        const enLinea = m.enLinea === true;
        const lista = useRemoto.getState().equipos;
        if (!lista.some((e) => e.id === id)) this.enviarCrudo({ t: 'equipos' });
        else useRemoto.setState({ equipos: lista.map((e) => (e.id === id ? { ...e, enLinea, ...(enLinea ? {} : { ultimaConexion: new Date().toISOString() }) } : e)) });
        if (!enLinea) {
          this.fallarEquipo(id, new ErrorRemoto('El equipo se desconectó.', 'desconectado'));
          useRemoto.setState((s) => ({ vivas: { ...s.vivas, [id]: {} } }));
        }
        return;
      }
      case 'vincular.res': {
        const v = this.vinculando.get(String(m.ref));
        if (!v) return;
        clearTimeout(v.t);
        this.vinculando.delete(String(m.ref));
        v.ok(m);
        return;
      }
      case 'vinculo.revocado':
        if (typeof m.equipo === 'string') {
          useVinculos.getState().olvidarEquipo(m.equipo);
          this.claves.delete(m.equipo);
          this.fallarEquipo(m.equipo, new ErrorRemoto('Este celular ya no está vinculado a ese equipo.', 'sin-vinculo'));
          this.enviarCrudo({ t: 'equipos' });
        }
        return;
      case 'error': {
        const equipo = typeof m.equipo === 'string' ? m.equipo : undefined;
        if (!equipo) return;
        const msg = m.codigo === 'desconectado' ? 'El equipo no está conectado.' : 'Este celular no está vinculado a ese equipo.';
        this.fallarEquipo(equipo, new ErrorRemoto(msg, m.codigo as 'desconectado' | 'sin-vinculo'));
        return;
      }
      case 'sobre':
        this.alSobre(String(m.de), String(m.d));
        return;
    }
  }

  private clave(equipoId: string): Uint8Array | undefined {
    let k = this.claves.get(equipoId);
    if (k) return k;
    const eq = useVinculos.getState().equipos[equipoId];
    const yo = useVinculos.getState().identidad;
    if (!eq || !yo) return undefined;
    k = claveDePareja(yo.secreta, eq.clavePublica, eq.clavePublica, yo.publica);
    this.claves.set(equipoId, k);
    return k;
  }

  private miId(): string {
    return getDeviceHeaders()['x-odesk-equipo'] ?? '';
  }

  private mandar(equipoId: string, m: Record<string, unknown>): string | undefined {
    const k = this.clave(equipoId);
    if (!k) return undefined;
    const id = azar(9);
    const d = cifrarSobre(k, 'c2e', equipoId, this.miId(), { ...m, id, ts: Date.now() });
    return this.enviarCrudo({ t: 'sobre', equipo: equipoId, d }) ? id : undefined;
  }

  private alSobre(equipoId: string, d: string): void {
    const k = this.clave(equipoId);
    if (!k) return;
    let msg: MensajeRemoto;
    try {
      msg = abrirSobre<MensajeRemoto>(k, 'e2c', equipoId, this.miId(), d);
    } catch {
      return;
    }
    if (!this.filtro.aceptar(msg.id, msg.ts)) return;
    if (msg.k === 'res') {
      const p = this.pendientes.get(msg.ref);
      if (!p) return;
      clearTimeout(p.t);
      this.pendientes.delete(msg.ref);
      if (msg.ok) p.ok(msg.datos);
      else p.mal(new ErrorRemoto(msg.error, msg.codigo));
      return;
    }
    if (msg.k === 'evt') this.alEvento(equipoId, msg.canal, msg.datos as Record<string, unknown>);
  }

  private alEvento(equipoId: string, canal: string, datos: Record<string, unknown>): void {
    if (canal === 'chat' || canal === 'modulo') {
      for (const fn of this.oyentes) {
        try {
          fn(equipoId, canal, datos);
        } catch {
          // un oyente que falla no corta a los demás
        }
      }
      return;
    }
    useRemoto.setState((s) => {
      const delEquipo = { ...(s.vivas[equipoId] ?? {}) };
      if (canal === 'ejecucion') {
        const e = datos.ejecucion as EjecucionVista;
        delEquipo[e.ejecucionId] = { ...delEquipo[e.ejecucionId], ...e };
      } else if (canal === 'asistente') {
        const ev = datos.evento as EventoRemoto;
        const previa = delEquipo[ev.ejecucionId] ?? {
          ejecucionId: ev.ejecucionId,
          prompt: ev.tipo === 'inicio' ? ev.prompt : '',
          origen: 'escritorio' as const,
          inicio: Date.now(),
          pendientes: [],
          turno: turnoNuevo(ev.tipo === 'inicio' ? ev.prompt : '', ev.ejecucionId),
          ...(typeof datos.sesionId === 'string' ? { sesionId: datos.sesionId } : {}),
          ...(typeof datos.proyectoId === 'string' ? { proyectoId: datos.proyectoId } : {}),
        };
        let pendientes = previa.pendientes;
        if (ev.tipo === 'solicitud_humana') {
          const { tipo: _t, agente: _a, profundidad: _p, ...sol } = ev;
          pendientes = [...pendientes.filter((p) => p.solicitudId !== ev.solicitudId), sol as SolicitudPendiente];
        }
        if (ev.tipo === 'fin') pendientes = [];
        delEquipo[ev.ejecucionId] = {
          ...previa,
          ...(typeof datos.sesionId === 'string' ? { sesionId: datos.sesionId } : {}),
          pendientes,
          turno: aplicarEvento(previa.turno, ev),
        };
      } else if (canal === 'resuelta') {
        const v = delEquipo[String(datos.ejecucionId)];
        if (v) {
          const sid = String(datos.solicitudId);
          delEquipo[v.ejecucionId] = { ...v, pendientes: v.pendientes.filter((p) => p.solicitudId !== sid), turno: resolverSolicitud(v.turno, sid) };
        }
      }
      return { vivas: { ...s.vivas, [equipoId]: delEquipo } };
    });
  }

  /** Quita de la vista una ejecución ya terminada (cuando la transcripción guardada la sustituye). */
  olvidarEjecucion(equipoId: string, ejecucionId: string): void {
    useRemoto.setState((s) => {
      const delEquipo = { ...(s.vivas[equipoId] ?? {}) };
      delete delEquipo[ejecucionId];
      return { vivas: { ...s.vivas, [equipoId]: delEquipo } };
    });
  }

  /**
   * Carga las ejecuciones en marcha que informa el escritorio (al abrirlo o reconectar): así se engancha a mitad de una. Con
   * `completa`, la lista es todo lo que sigue en marcha: lo que aquí figuraba en curso y ya no está terminó durante el corte (su
   * `fin` no llegó) y se quita; la transcripción guardada lo muestra.
   */
  sembrarEjecuciones(equipoId: string, lista: EjecucionVista[], completa = false): void {
    useRemoto.setState((s) => {
      const delEquipo = { ...(s.vivas[equipoId] ?? {}) };
      if (completa) {
        const siguen = new Set(lista.map((e) => e.ejecucionId));
        for (const [id, v] of Object.entries(delEquipo)) if (v.turno?.estado === 'en_curso' && !siguen.has(id)) delete delEquipo[id];
      }
      for (const e of lista) delEquipo[e.ejecucionId] = { ...delEquipo[e.ejecucionId], ...e };
      return { vivas: { ...s.vivas, [equipoId]: delEquipo } };
    });
  }

  /** Registra una ejecución recién lanzada desde este celular (antes de que lleguen sus eventos). */
  anotarEjecucion(equipoId: string, e: { ejecucionId: string; sesionId: string; proyectoId?: string; prompt: string }): void {
    useRemoto.setState((s) => {
      const delEquipo = { ...(s.vivas[equipoId] ?? {}) };
      const previa = delEquipo[e.ejecucionId];
      delEquipo[e.ejecucionId] = previa
        ? { ...previa, sesionId: e.sesionId }
        : { ...e, origen: 'celular', inicio: Date.now(), pendientes: [], turno: turnoNuevo(e.prompt, e.ejecucionId) };
      return { vivas: { ...s.vivas, [equipoId]: delEquipo } };
    });
  }

  async pedir<T = unknown>(equipoId: string, metodo: MetodoRemoto, params: Record<string, unknown> = {}, ms = 30_000): Promise<T> {
    const conectado = await this.esperarConexion();
    return new Promise<T>((ok, mal) => {
      if (!conectado) return mal(new ErrorRemoto('Sin conexión con el servidor.', 'sin-conexion'));
      const id = this.mandar(equipoId, { k: 'req', metodo, params });
      if (!id) return mal(new ErrorRemoto('Este celular no está vinculado a ese equipo.', 'sin-vinculo'));
      const t = setTimeout(() => {
        this.pendientes.delete(id);
        mal(new ErrorRemoto('El equipo no respondió a tiempo.', 'tiempo'));
      }, ms);
      this.pendientes.set(id, { equipoId, ok: ok as (v: unknown) => void, mal, t });
    });
  }

  /**
   * Recibir en vivo los eventos del Asistente de ese escritorio mientras una pantalla lo mira (uno a la vez). Devuelve la función
   * para soltarlo. Las pantallas se apilan (equipo → chat): al soltar la de arriba se vuelve a lo que mira la de debajo, que sigue
   * montada; si no, al volver del chat la pantalla del equipo se quedaba sin eventos en vivo.
   */
  suscribir(equipoId: string): () => void {
    this.pilaSuscripciones.push(equipoId);
    this.aplicarSuscripcion();
    let suelto = false;
    return () => {
      if (suelto) return;
      suelto = true;
      const i = this.pilaSuscripciones.lastIndexOf(equipoId);
      if (i >= 0) this.pilaSuscripciones.splice(i, 1);
      this.aplicarSuscripcion();
    };
  }

  private aplicarSuscripcion(): void {
    const nuevo = this.pilaSuscripciones.at(-1);
    if (nuevo === this.suscrito) return;
    if (this.suscrito) this.mandar(this.suscrito, { k: 'suscribir', activo: false });
    this.suscrito = nuevo;
    if (nuevo) this.mandar(nuevo, { k: 'suscribir', activo: true });
  }

  refrescarEquipos(): void {
    this.enviarCrudo({ t: 'equipos' });
  }

  fijarPush(token: string | null): void {
    this.pushToken = token;
    this.enviarCrudo({ t: 'push', token });
  }

  /** Vincula este celular con el escritorio del QR. El servidor solo reenvía: la prueba sale del secreto del QR. */
  async vincular(texto: string): Promise<{ equipoId: string; nombre: string }> {
    const qr = leerQr(texto);
    if (!qr) throw new ErrorRemoto('Ese no es un código de vinculación de Odesk Code.', 'entrada');
    const sesion = useAuthStore.getState().session;
    if (!sesion) throw new ErrorRemoto('Inicia sesión primero.', 'sin-conexion');
    if (normalizeServerUrl(qr.servidor) !== normalizeServerUrl(sesion.serverUrl)) {
      throw new ErrorRemoto(`Ese equipo usa otro servidor (${qr.servidor}). Cierra sesión y entra en ese servidor.`, 'entrada');
    }
    if (!(await this.esperarConexion())) throw new ErrorRemoto('Sin conexión con el servidor.', 'sin-conexion');
    const yo = useVinculos.getState().asegurarIdentidad();
    const ref = azar(9);
    const prueba = pruebaVinculacion(qr.secreto, qr.vinculacionId, this.miId(), yo.publica);
    const res = await new Promise<Record<string, unknown>>((ok, mal) => {
      const t = setTimeout(() => {
        this.vinculando.delete(ref);
        mal(new ErrorRemoto('El equipo no respondió. Inténtalo de nuevo.', 'tiempo'));
      }, 30_000);
      this.vinculando.set(ref, { ok, t });
      this.enviarCrudo({ t: 'vincular', ref, equipo: qr.equipoId, vinculacion: qr.vinculacionId, clavePublica: yo.publica, prueba });
    });
    if (res.ok !== true) throw new ErrorRemoto(String(res.motivo ?? 'No se pudo vincular.'), 'entrada');
    useVinculos.getState().guardarEquipo(qr.equipoId, {
      nombre: qr.nombre,
      clavePublica: qr.clavePublica,
      servidor: normalizeServerUrl(qr.servidor),
      ...(typeof res.vinculoId === 'string' ? { vinculoId: res.vinculoId } : {}),
      desde: Date.now(),
    });
    this.claves.delete(qr.equipoId);
    this.enviarCrudo({ t: 'equipos' });
    return { equipoId: qr.equipoId, nombre: qr.nombre };
  }

  private fallarEquipo(equipoId: string, e: Error): void {
    for (const [id, p] of this.pendientes) {
      if (p.equipoId !== equipoId) continue;
      clearTimeout(p.t);
      this.pendientes.delete(id);
      p.mal(e);
    }
  }

  private fallarTodo(e: Error): void {
    for (const [id, p] of this.pendientes) {
      clearTimeout(p.t);
      this.pendientes.delete(id);
      p.mal(e);
    }
  }
}

export const clienteRemoto = new ClienteRemoto();
