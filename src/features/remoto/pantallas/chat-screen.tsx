import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Aviso,
  BotonIcono,
  colores,
  esp,
  familias,
  haptica,
  HojaAcciones,
  Icono,
  PantallaFija,
  Pulsable,
  radio,
  Texto,
  Vacio,
  type AccionHoja,
} from '@/diseno';

import { elegirArchivos, elegirFotos, MAX_ADJUNTOS, subirAdjunto, tomarFoto, type AdjuntoSubido, type ArchivoLocal } from '../adjuntos';
import { clienteRemoto, ErrorRemoto, type EjecucionVista } from '../cliente';
import { Aprobacion } from '../componentes/aprobacion';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { BarraDictado, IDIOMAS_DICTADO, useDictado } from '../dictado';
import { useProyectos } from '../componentes/selector-proyecto';
import { TurnoVista, type AccionTurno } from '../componentes/turno-vista';
import { notificar, pedirConfirmacion } from '../contrasena-store';
import { herramienta, mensajeError, pedirMetodo } from '../herramientas';
import { useEquipoListo, useVivas } from '../hooks';
import { operar } from '../modulos';
import type { TurnoRemoto } from '../turnos';

type Transcripcion = { id: string; titulo: string; proyectoId?: string; turnos: TurnoRemoto[]; viva?: EjecucionVista };
type Item = { clave: string; turno: TurnoRemoto };
type Opciones = {
  modelos: { id: string; nombre?: string }[];
  ajustes: { modelo: string | null; autonomia: string; esfuerzo: string };
  comandos: { nombre: string; descripcion: string; uso?: string }[];
};
type Pendiente = { clave: string; archivo: ArchivoLocal; progreso: number; adjunto?: AdjuntoSubido; error?: string };

export const AUTONOMIAS: Record<string, { etiqueta: string; detalle: string }> = {
  preguntar: { etiqueta: 'Preguntar', detalle: 'Pide permiso antes de editar o ejecutar' },
  ediciones: { etiqueta: 'Ediciones', detalle: 'Edita archivos solo; pregunta antes de ejecutar' },
  autonomo: { etiqueta: 'Autónomo', detalle: 'Edita y ejecuta sin preguntar (salvo lo catastrófico)' },
};
export const ESFUERZOS: Record<string, string> = { auto: 'Auto', low: 'Bajo', medium: 'Medio', high: 'Alto', xhigh: 'Muy alto', max: 'Máximo' };
export const nombreModelo = (id: string | null, modelos: Opciones['modelos']) =>
  id === null ? 'Por defecto' : id === 'auto' ? 'Auto' : (modelos.find((m) => m.id === id)?.nombre ?? id.replace(/^claude-/, ''));

/** Lo que conviene pensarse dos veces antes de ejecutarlo en una terminal (mismo criterio que `avisosComando` del escritorio). */
const PELIGROSO = /\b(rm\s+-[a-z]*[rf]|sudo|mkfs|dd\s+if=|shutdown|reboot|git\s+push\b.*(-f|--force)|git\s+reset\s+--hard|git\s+clean\s+-[a-z]*f|chmod\s+-R|chown\s+-R|curl[^|]*\|\s*(ba)?sh|wget[^|]*\|\s*(ba)?sh|drop\s+(table|database))\b/i;

/** Markdown de toda la conversación (como «Exportar» del escritorio). */
function exportarMarkdown(titulo: string, turnos: TurnoRemoto[]): string {
  const partes = [`# ${titulo || 'Conversación'}`, ''];
  for (const t of turnos) {
    partes.push(`## ${t.lateral ? 'Pregunta sobre la tarea' : 'Tú'}`, '', t.prompt, '', '## Asistente', '');
    for (const b of t.bloques) {
      if (b.t === 'texto') partes.push(b.texto, '');
      else if (b.t === 'herramienta') partes.push(`- \`${b.nombre}\` ${b.resumen}${b.estado === 'error' ? ' (error)' : ''}`);
    }
    partes.push('');
  }
  return partes.join('\n');
}

/** Chat con el Asistente de un PC: lo mismo que el Asistente del escritorio (ajustes, adjuntos, «/», preguntar ahora, deshacer…). */
export function ChatScreen() {
  const params = useLocalSearchParams<{ id: string; sesionId?: string; proyectoId?: string; grupoId?: string; titulo?: string; contexto?: string; texto?: string }>();
  const id = params.id;
  const insets = useSafeAreaInsets();
  const [sesionId, setSesionId] = useState(params.sesionId || undefined);
  const proyectoId = params.proyectoId || undefined;
  const grupoId = proyectoId ? undefined : params.grupoId || undefined;
  const { listo, nombre } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [texto, setTexto] = useState(params.texto ?? '');
  const [contexto, setContexto] = useState(params.contexto || undefined);
  const [enviando, setEnviando] = useState<false | 'enviar' | 'lateral'>(false);
  const [error, setError] = useState('');
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [modoFlujo, setModoFlujo] = useState(false);
  const lista = useRef<FlatList<Item>>(null);
  const aprobaciones = useRef<ComponentRef<typeof ScrollView>>(null);
  // Al escribir el comentario o la contraseña, lleva al final de las aprobaciones (campo y botones) por encima del teclado.
  const verAprobacion = useCallback(() => void setTimeout(() => aprobaciones.current?.scrollToEnd({ animated: true }), 250), []);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);
  const alFinal = useRef(true);

  const opciones = useQuery({
    queryKey: ['remoto', id, 'opciones', proyectoId ?? 'global'],
    queryFn: () => clienteRemoto.pedir<Opciones>(id, 'opciones', proyectoId ? { proyectoId } : {}),
    enabled: listo,
  });

  const transcripcion = useQuery({
    queryKey: ['remoto', id, 'transcripcion', sesionId],
    queryFn: async () => {
      try {
        const t = await clienteRemoto.pedir<Transcripcion>(id, 'transcripcion', { sesionId });
        if (t.viva) clienteRemoto.sembrarEjecuciones(id, [t.viva]);
        return t;
      } catch (e) {
        // Una conversación recién empezada aún no está guardada (se guarda al terminar el turno): se muestra vacía.
        if (e instanceof ErrorRemoto && e.codigo === 'no-encontrado') return { id: sesionId ?? '', titulo: '', turnos: [] } as Transcripcion;
        throw e;
      }
    },
    enabled: listo && !!sesionId,
  });

  const vivas = useVivas(id, sesionId ?? '__ninguna__');
  const enCurso = vivas.filter((v) => v.turno.estado === 'en_curso');
  const solicitudes = vivas.flatMap((v) => v.pendientes);

  // Al terminar una ejecución, la transcripción guardada la sustituye; pero solo cuando de verdad ya la contiene (la interfaz del
  // PC guarda sus turnos un poco después): mientras tanto se sigue viendo el turno en vivo.
  const terminadas = vivas.filter((v) => v.turno.estado !== 'en_curso');
  const claveTerminadas = terminadas.map((v) => v.ejecucionId).join(',');
  useEffect(() => {
    if (!claveTerminadas) return;
    let vivo = true;
    let intento = 0;
    const revisar = async () => {
      const r = await transcripcion.refetch();
      if (!vivo) return;
      const guardados = r.data?.turnos ?? [];
      for (const v of terminadas) {
        if (guardados.some((g) => g.prompt === v.turno.prompt && g.estado !== 'en_curso')) clienteRemoto.olvidarEjecucion(id, v.ejecucionId);
      }
      if (++intento < 6 && terminadas.some((v) => !guardados.some((g) => g.prompt === v.turno.prompt))) t = setTimeout(revisar, 1500);
    };
    let t = setTimeout(revisar, 500);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveTerminadas, id]);

  const items = useMemo<Item[]>(() => {
    const guardados = (transcripcion.data?.turnos ?? []).map((t, i) => ({ clave: `g${i}`, turno: t }));
    const vivos = vivas.map((v) => ({ clave: v.ejecucionId, turno: v.turno }));
    return [...guardados, ...vivos];
  }, [transcripcion.data, vivas]);

  useEffect(() => {
    if (!alFinal.current) return;
    const t = setTimeout(() => lista.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [items]);

  // --- Dictado por voz (se graba aquí, el PC transcribe y el texto queda en el campo para editarlo, sin enviarse) ---
  const dictado = useDictado(id, (dicho) => {
    setTexto((t) => (t.trim() ? `${t.replace(/\s+$/, '')} ${dicho}` : dicho));
    setTimeout(() => entrada.current?.focus(), 100);
  });
  const menuIdiomaDictado = () =>
    setHoja({
      titulo: 'Idioma del dictado',
      acciones: (Object.entries(IDIOMAS_DICTADO) as [keyof typeof IDIOMAS_DICTADO, string][]).map(([codigo, nombre]) => ({
        titulo: nombre,
        ...(codigo === 'auto' ? { detalle: 'Lo adivina, pero acierta menos con frases cortas' } : {}),
        activa: dictado.idioma === codigo,
        alPulsar: () => dictado.fijarIdioma(codigo),
      })),
    });

  // --- Adjuntos ---
  const subiendo = pendientes.some((p) => !p.adjunto && !p.error);
  const adjuntar = async (elegir: () => Promise<ArchivoLocal[]>) => {
    setError('');
    let elegidos: ArchivoLocal[];
    try {
      elegidos = (await elegir()).slice(0, MAX_ADJUNTOS - pendientes.length);
    } catch (e) {
      return setError(mensajeError(e) ?? '');
    }
    for (const archivo of elegidos) {
      const clave = `${Date.now()}-${Math.random()}`;
      setPendientes((l) => [...l, { clave, archivo, progreso: 0 }]);
      const cambiar = (c: Partial<Pendiente>) => setPendientes((l) => l.map((p) => (p.clave === clave ? { ...p, ...c } : p)));
      try {
        const adjunto = await subirAdjunto(id, archivo, (progreso) => cambiar({ progreso }));
        cambiar({ adjunto, progreso: 1 });
      } catch (e) {
        cambiar({ error: mensajeError(e) ?? 'No se pudo subir' });
      }
    }
  };
  const menuAdjuntar = () =>
    setHoja({
      titulo: `Adjuntar (máx. ${MAX_ADJUNTOS})`,
      acciones: [
        { titulo: 'Fotos de la galería', icono: 'imagen', alPulsar: () => void adjuntar(elegirFotos) },
        { titulo: 'Tomar una foto', icono: 'camara', alPulsar: () => void adjuntar(tomarFoto) },
        { titulo: 'Archivo (PDF, texto, código…)', icono: 'archivo', alPulsar: () => void adjuntar(elegirArchivos) },
      ],
    });

  // --- Enviar, preguntar ahora, detener ---
  const listos = pendientes.filter((p) => p.adjunto).map((p) => p.adjunto!.id);
  const mandar = async (prompt: string, extra: { modo?: 'flujo'; adjuntos?: string[] } = {}) => {
    const r = await clienteRemoto.pedir<{ ejecucionId: string; sesionId: string }>(id, 'enviar', {
      prompt,
      ...(proyectoId ? { proyectoId } : {}),
      ...(grupoId ? { grupoId } : {}),
      ...(sesionId ? { sesionId } : {}),
      ...(!sesionId && contexto ? { contextoPrevio: contexto } : {}),
      ...extra,
    });
    clienteRemoto.anotarEjecucion(id, { ...r, prompt: prompt || 'Revisa los archivos adjuntos.', ...(proyectoId ? { proyectoId } : {}) });
    setContexto(undefined);
    alFinal.current = true;
    if (!sesionId && r.sesionId) {
      setSesionId(r.sesionId);
      router.setParams({ sesionId: r.sesionId, contexto: '' });
    }
  };

  const enviar = async () => {
    const prompt = texto.trim();
    if ((!prompt && !listos.length) || enviando || subiendo) return;
    setEnviando('enviar');
    setError('');
    try {
      await mandar(prompt, { ...(modoFlujo && proyectoId && !prompt.startsWith('/') ? { modo: 'flujo' as const } : {}), ...(listos.length ? { adjuntos: listos } : {}) });
      haptica.toque();
      setTexto('');
      setPendientes([]);
    } catch (e) {
      haptica.error();
      setError(mensajeError(e) ?? 'No se pudo enviar.');
    } finally {
      setEnviando(false);
    }
  };

  const preguntarAhora = async () => {
    const prompt = texto.trim();
    const viva = enCurso[0];
    if (!prompt || !viva || enviando) return;
    setEnviando('lateral');
    setError('');
    try {
      const r = await clienteRemoto.pedir<{ ejecucionId: string; sesionId: string }>(id, 'lateral', { ejecucionId: viva.ejecucionId, prompt, ...(listos.length ? { adjuntos: listos } : {}) });
      clienteRemoto.anotarEjecucion(id, { ...r, sesionId: sesionId ?? r.sesionId, prompt });
      setTexto('');
      setPendientes([]);
    } catch (e) {
      setError(mensajeError(e) ?? 'No se pudo preguntar.');
    } finally {
      setEnviando(false);
    }
  };

  const detener = async () => {
    haptica.aviso();
    for (const v of enCurso) await clienteRemoto.pedir(id, 'cancelar', { ejecucionId: v.ejecucionId }).catch((e: Error) => setError(e.message));
  };

  /** «Ejecutar en terminal»: en la terminal ⚡ del proyecto si está en el shell, o en una nueva; luego se abre para ver la salida. */
  const ejecutarEnTerminal = async (comando: string) => {
    if (!proyectoId) return notificar('Abre la conversación desde un proyecto para ejecutar en su terminal.', 'info');
    const ok = await pedirConfirmacion({ titulo: 'Ejecutar en la terminal del PC', texto: comando.length > 400 ? `${comando.slice(0, 400)}…` : comando, aceptar: 'Ejecutar', peligro: PELIGROSO.test(comando) });
    if (!ok) return;
    try {
      const nombreP = proyectos.find((p) => p.id === proyectoId)?.nombre ?? 'Proyecto';
      const vivas = await herramienta<{ id: string; titulo?: string; estado: string }[]>(id, 'terminal_listar', { proyecto_id: proyectoId });
      let terminal = Array.isArray(vivas) ? vivas.find((t) => t.titulo?.startsWith('⚡') && t.estado === 'esperando en el shell')?.id : undefined;
      if (!terminal) {
        const r = await herramienta<{ terminal: string }>(id, 'terminal_abrir', { proyecto_id: proyectoId, titulo: `⚡ ${nombreP}` });
        if (typeof r === 'object') terminal = r.terminal;
      }
      if (!terminal) throw new ErrorRemoto('No se pudo abrir una terminal.', 'interno');
      await herramienta(id, 'terminal_escribir', { terminal, texto: comando });
      router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: terminal, titulo: `⚡ ${nombreP}` } });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  // --- Acciones de un turno ---
  const alAccion = useCallback(
    async (accion: AccionTurno, turno: TurnoRemoto, mensaje?: string) => {
      setError('');
      if (accion === 'sugerencia' && mensaje) {
        try {
          await mandar(mensaje);
        } catch (e) {
          setError(mensajeError(e) ?? 'No se pudo enviar.');
        }
        return;
      }
      if (accion === 'ejecutar' && mensaje) return void ejecutarEnTerminal(mensaje);
      if (accion === 'copiar') {
        await Clipboard.setStringAsync(turno.bloques.flatMap((b) => (b.t === 'texto' ? [b.texto] : [])).join('\n\n'));
        haptica.exito();
        return notificar('Respuesta copiada.');
      }
      if (accion === 'editar') {
        setTexto(turno.prompt);
        setTimeout(() => entrada.current?.focus(), 50);
        return;
      }
      if (accion === 'reenviar') {
        try {
          await mandar(turno.prompt);
        } catch (e) {
          setError(mensajeError(e) ?? 'No se pudo enviar.');
        }
        return;
      }
      if (!sesionId || !turno.mensajeId) return;
      try {
        const vista = await clienteRemoto.pedir<{ puede: boolean; archivos: string[]; error?: string }>(id, 'deshacer', { sesionId, mensajeId: turno.mensajeId });
        if (!vista.puede || !vista.archivos.length) return setError(vista.error ?? 'No hay cambios de archivos que deshacer en ese mensaje.');
        const ok = await pedirConfirmacion({
          titulo: 'Deshacer cambios',
          texto: `Volverán a como estaban antes de ese mensaje:\n\n${vista.archivos.slice(0, 12).join('\n')}${vista.archivos.length > 12 ? `\n… y ${vista.archivos.length - 12} más` : ''}\n\nLo que hizo con comandos (Bash) no se deshace.`,
          aceptar: 'Deshacer',
          peligro: true,
        });
        if (!ok) return;
        const hecho = await pedirMetodo<{ puede: boolean; archivos: string[]; error?: string }>(id, 'deshacer', { sesionId, mensajeId: turno.mensajeId, confirmar: true }, 60_000);
        if (hecho.error) setError(hecho.error);
        else notificar(`${hecho.archivos.length} archivo(s) devueltos a como estaban.`);
      } catch (e) {
        const m = mensajeError(e);
        if (m) setError(m);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, sesionId, proyectoId, grupoId, contexto, proyectos],
  );

  // --- Ajustes del Asistente (modelo, autonomía, esfuerzo) ---
  const op = opciones.data;
  const fijar = async (cambio: Record<string, string | null>) => {
    setError('');
    try {
      await herramienta(id, 'ajustes_fijar', { ...(proyectoId ? { proyecto_id: proyectoId } : {}), ...cambio });
      haptica.seleccion();
      void opciones.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    }
  };
  const menuModelo = () =>
    op &&
    setHoja({
      titulo: 'Modelo',
      acciones: [
        { titulo: 'Por defecto', detalle: 'El Sonnet más avanzado', activa: op.ajustes.modelo === null, alPulsar: () => void fijar({ modelo: null }) },
        { titulo: 'Auto (router)', detalle: 'Elige según la complejidad', activa: op.ajustes.modelo === 'auto', alPulsar: () => void fijar({ modelo: 'auto' }) },
        ...op.modelos.map((m) => ({ titulo: m.nombre ?? m.id, ...(m.nombre ? { detalle: m.id } : {}), activa: op.ajustes.modelo === m.id, alPulsar: () => void fijar({ modelo: m.id }) })),
      ],
    });
  const menuAutonomia = () =>
    setHoja({
      titulo: proyectoId ? 'Autonomía en este proyecto' : 'Autonomía (chat general)',
      acciones: Object.entries(AUTONOMIAS).map(([k, v]) => ({ titulo: v.etiqueta, detalle: v.detalle, peligro: k === 'autonomo', activa: op?.ajustes.autonomia === k, alPulsar: () => void fijar({ autonomia: k }) })),
    });
  const menuEsfuerzo = () =>
    setHoja({ titulo: 'Esfuerzo de razonamiento', acciones: Object.entries(ESFUERZOS).map(([k, v]) => ({ titulo: v, activa: op?.ajustes.esfuerzo === k, alPulsar: () => void fijar({ esfuerzo: k }) })) });
  const menuAjustes = () =>
    setHoja({
      titulo: 'Ajustes del Asistente',
      acciones: [
        { titulo: `Modelo: ${op ? nombreModelo(op.ajustes.modelo, op.modelos) : '…'}`, icono: 'chispa', alPulsar: () => setTimeout(menuModelo, 250) },
        { titulo: `Autonomía: ${op ? (AUTONOMIAS[op.ajustes.autonomia]?.etiqueta ?? op.ajustes.autonomia) : '…'}`, icono: 'escudo', alPulsar: () => setTimeout(menuAutonomia, 250) },
        { titulo: `Esfuerzo: ${op ? (ESFUERZOS[op.ajustes.esfuerzo] ?? op.ajustes.esfuerzo) : '…'}`, icono: 'cerebro', alPulsar: () => setTimeout(menuEsfuerzo, 250) },
        { titulo: `Idioma del dictado: ${IDIOMAS_DICTADO[dictado.idioma]}`, detalle: 'En el que hablas al usar el micrófono', icono: 'mic', alPulsar: () => setTimeout(menuIdiomaDictado, 250) },
        ...(proyectoId ? [{ titulo: modoFlujo ? 'Modo: Flujo (cambiar a Chat)' : 'Modo: Chat (cambiar a Flujo)', detalle: 'Flujo = plan, implementación y revisión en una rama aislada', icono: 'fusion' as const, alPulsar: () => setModoFlujo((v) => !v) }] : []),
      ],
    });

  // --- Menú «⋯» de la conversación ---
  const titulo = transcripcion.data?.titulo || params.titulo || (sesionId ? 'Conversación' : grupoId ? 'Chat del grupo' : 'Nueva conversación');
  const destino = proyectoId ? (proyectos.find((p) => p.id === proyectoId)?.nombre ?? 'Proyecto') : grupoId ? 'Chat de grupo' : 'Chat general';
  const nuevaConContexto = async () => {
    if (!sesionId) return;
    try {
      notificar('Resumiendo la conversación…', 'info');
      const r = await operar<{ resumen: string }>(id, 'ia', 'traspasar', { id: sesionId }, 120_000);
      router.replace({ pathname: '/equipo/[id]/conversacion', params: { id, ...(proyectoId ? { proyectoId } : {}), ...(grupoId ? { grupoId } : {}), contexto: r.resumen } });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const menu = () =>
    setHoja({
      titulo,
      acciones: [
        { titulo: 'Nueva conversación', icono: 'mas', alPulsar: () => router.replace({ pathname: '/equipo/[id]/conversacion', params: { id, ...(proyectoId ? { proyectoId } : {}), ...(grupoId ? { grupoId } : {}) } }) },
        ...(sesionId ? [{ titulo: 'Nueva conversación con contexto', detalle: 'Resume esta y empieza otra en blanco con el resumen', icono: 'burbujas' as const, alPulsar: () => void nuevaConContexto() }] : []),
        ...(items.length ? [{ titulo: 'Exportar a Markdown', icono: 'descargar' as const, alPulsar: () => void Share.share({ title: titulo, message: exportarMarkdown(titulo, items.map((i) => i.turno)) }) }] : []),
        ...(sesionId
          ? [
              {
                titulo: 'Uso del contexto',
                icono: 'info' as const,
                alPulsar: async () => {
                  try {
                    const u = await operar<{ total: number; maximo: number; porcentaje: number } | null>(id, 'ia', 'contextoUso', { sesionId });
                    notificar(u ? `Contexto: ${Math.round(u.porcentaje)} % (${u.total.toLocaleString()} de ${u.maximo.toLocaleString()} tokens)` : 'No hay un proceso del Asistente abierto para esta conversación (o está trabajando).', 'info');
                  } catch (e) {
                    const m = mensajeError(e);
                    if (m) notificar(m, 'error');
                  }
                },
              },
              {
                titulo: 'Borrar conversación',
                icono: 'basura' as const,
                peligro: true,
                alPulsar: async () => {
                  try {
                    await operar(id, 'ia', 'sesionBorrar', { id: sesionId });
                    notificar('Conversación borrada.');
                    router.back();
                  } catch (e) {
                    const m = mensajeError(e);
                    if (m) notificar(m, 'error');
                  }
                },
              },
            ]
          : []),
      ],
    });

  // --- Comandos «/» ---
  const sugerencias = useMemo(() => {
    const m = /^\/([\w-]*)$/.exec(texto);
    if (!m || !op) return [];
    return op.comandos.filter((c) => c.nombre.startsWith(m[1]!.toLowerCase())).slice(0, 30);
  }, [texto, op]);

  const resumenAjustes = op ? `${nombreModelo(op.ajustes.modelo, op.modelos)} · ${AUTONOMIAS[op.ajustes.autonomia]?.etiqueta ?? op.ajustes.autonomia}${op.ajustes.esfuerzo !== 'auto' ? ` · ${ESFUERZOS[op.ajustes.esfuerzo] ?? op.ajustes.esfuerzo}` : ''}${modoFlujo ? ' · Flujo' : ''}` : 'Ajustes';
  const puedeEnviar = listo && !subiendo && (!!texto.trim() || !!listos.length) && !enviando;

  return (
    <PantallaFija titulo={titulo} subtitulo={`${destino} · ${nombre}`} acciones={<BotonIcono icono="puntos" etiqueta="Más opciones" onPress={menu} testID="chat-menu" />}>
      <FlatList
        ref={lista}
        data={items}
        keyExtractor={(i) => i.clave}
        style={estilos.flex}
        contentContainerStyle={estilos.lista}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onScroll={({ nativeEvent: n }) => (alFinal.current = n.contentOffset.y + n.layoutMeasurement.height >= n.contentSize.height - 80)}
        scrollEventThrottle={100}
        renderItem={({ item, index }) => <TurnoVista turno={item.turno} alAccion={alAccion} ultimo={index === items.length - 1} />}
        ListHeaderComponent={
          <View style={estilos.cabecera}>
            <AvisoEquipo id={id} />
            {!!contexto && (
              <View style={estilos.contexto}>
                <Icono nombre="burbujas" tam={16} color={colores.acento} />
                <Texto v="nota" tono="suave" style={{ flex: 1 }} numberOfLines={4}>
                  Contexto heredado: {contexto}
                </Texto>
                <Pulsable onPress={() => setContexto(undefined)} hitSlop={8} accessibilityLabel="Quitar contexto heredado">
                  <Icono nombre="cerrar" tam={15} color={colores.textoTenue} />
                </Pulsable>
              </View>
            )}
            {transcripcion.isLoading && (
              <Texto v="pie" tono="suave" centro>
                Cargando conversación…
              </Texto>
            )}
            {!!transcripcion.error && <Aviso texto={(transcripcion.error as Error).message} />}
          </View>
        }
        ListEmptyComponent={
          !transcripcion.isLoading ? (
            <Vacio
              icono="chispa"
              titulo={grupoId ? 'Pregunta a todo el grupo' : `¿Qué hacemos en ${destino}?`}
              texto={grupoId ? 'El Asistente trabaja con todos los proyectos del grupo a la vez.' : 'Pídele algo al Asistente del PC. Escribe «/» para ver los comandos.'}
            />
          ) : undefined
        }
      />

      <View style={[estilos.pie, { paddingBottom: Math.max(insets.bottom, esp.e2) }]}>
        {solicitudes.length > 0 && (
          // Se encoge con el teclado abierto (o con varias pendientes) y se desplaza: antes el pie se salía por abajo y tapaba la contraseña.
          <ScrollView ref={aprobaciones} style={estilos.aprobaciones} contentContainerStyle={estilos.aprobacionesLista} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {solicitudes.map((s) => (
              <Aprobacion key={s.solicitudId} equipoId={id} nombreEquipo={nombre} solicitud={s} alEnfocar={verAprobacion} />
            ))}
          </ScrollView>
        )}
        {!!error && <Aviso texto={error} alCerrar={() => setError('')} />}

        {sugerencias.length > 0 && (
          <ScrollView style={estilos.sugerencias} keyboardShouldPersistTaps="always" nestedScrollEnabled>
            {sugerencias.map((c) => (
              <Pulsable key={c.nombre} onPress={() => setTexto(`/${c.nombre} `)} style={estilos.sugerencia} resaltar escala={1} testID={`sugerencia-${c.nombre}`}>
                <Texto v="pie" peso="seminegrita" tono="claro">
                  /{c.nombre}
                </Texto>
                <Texto v="nota" tono="suave" numberOfLines={1}>
                  {c.descripcion}
                </Texto>
              </Pulsable>
            ))}
          </ScrollView>
        )}

        <BarraDictado d={dictado} />

        <View style={estilos.compositor}>
          {pendientes.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.adjuntos}>
              {pendientes.map((p) => (
                <View key={p.clave} style={[estilos.adjunto, p.error && { borderColor: 'rgba(248,113,113,0.5)' }]}>
                  <Icono nombre={p.error ? 'alerta' : 'clip'} tam={14} color={p.error ? colores.error : colores.textoSuave} />
                  <Texto v="nota" numberOfLines={1} style={{ maxWidth: 150 }}>
                    {p.adjunto || p.error ? p.archivo.nombre : `${Math.round(p.progreso * 100)}% ${p.archivo.nombre}`}
                  </Texto>
                  <Pulsable onPress={() => setPendientes((l) => l.filter((x) => x.clave !== p.clave))} hitSlop={8} accessibilityLabel={`Quitar ${p.archivo.nombre}`}>
                    <Icono nombre="cerrar" tam={13} color={colores.textoTenue} />
                  </Pulsable>
                </View>
              ))}
            </ScrollView>
          )}
          <TextInput
            ref={entrada}
            value={texto}
            onChangeText={setTexto}
            placeholder={enCurso.length ? 'Pregunta sobre la tarea o encola otro mensaje…' : modoFlujo ? 'Describe la funcionalidad (flujo)…' : 'Pídele algo al Asistente…'}
            placeholderTextColor={colores.textoTenue}
            selectionColor={colores.acento}
            multiline
            editable={listo && !enviando}
            style={estilos.entrada}
            maxFontSizeMultiplier={1.3}
            testID="chat-entrada"
          />
          <View style={estilos.barra}>
            <BotonIcono icono="mas" etiqueta="Adjuntar" onPress={menuAdjuntar} disabled={!listo || pendientes.length >= MAX_ADJUNTOS} tam={19} testID="chat-adjuntar" />
            <Pulsable onPress={menuAjustes} style={estilos.chip} disabled={!listo} testID="chip-ajustes">
              <Icono nombre="chispa" tam={14} color={colores.acentoClaro} />
              <Texto v="nota" peso="medio" tono="claro" numberOfLines={1} style={{ flexShrink: 1 }}>
                {resumenAjustes}
              </Texto>
              <Icono nombre="chevron" rot={90} tam={13} color={colores.acentoClaro} />
            </Pulsable>
            <View style={{ flex: 1 }} />
            {enCurso.length > 0 && <BotonIcono icono="detener" etiqueta="Detener" color={colores.error} onPress={() => void detener()} tam={18} testID="chat-detener" />}
            {enCurso.length > 0 && !!texto.trim() && (
              <Pulsable onPress={() => void preguntarAhora()} disabled={!listo || subiendo || enviando !== false} style={estilos.preguntar} testID="chat-lateral">
                <Texto v="nota" peso="seminegrita" tono="claro">
                  {enviando === 'lateral' ? 'Preguntando…' : 'Preguntar ahora'}
                </Texto>
              </Pulsable>
            )}
            <BotonIcono
              icono="mic"
              etiqueta={dictado.fase === 'grabando' ? 'Terminar el dictado' : 'Dictar por voz'}
              color={dictado.fase === 'grabando' ? colores.error : undefined}
              onPress={() => void (dictado.fase === 'grabando' ? dictado.terminar() : dictado.iniciar())}
              disabled={!listo || !!enviando || dictado.fase === 'procesando'}
              tam={19}
              testID="chat-dictar"
            />
            <Pulsable onPress={() => void enviar()} disabled={!puedeEnviar} style={[estilos.enviar, !puedeEnviar && { backgroundColor: colores.hover }]} accessibilityLabel={enCurso.length ? 'Encolar' : 'Enviar'} testID="chat-enviar" escala={0.9}>
              <Icono nombre="flechaArriba" tam={19} color={puedeEnviar ? '#fff' : colores.textoTenue} grosor={2.4} />
            </Pulsable>
          </View>
        </View>
      </View>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </PantallaFija>
  );
}

const estilos = StyleSheet.create({
  lista: { padding: esp.e4, gap: esp.e6, width: '100%', maxWidth: 820, alignSelf: 'center', flexGrow: 1 },
  cabecera: { gap: esp.e2 },
  contexto: { flexDirection: 'row', gap: esp.e2, alignItems: 'flex-start', backgroundColor: colores.acentoSuave, borderRadius: radio.base, padding: esp.e3 },
  pie: { flexShrink: 1, paddingHorizontal: esp.e3, paddingTop: esp.e2, gap: esp.e2, width: '100%', maxWidth: 820, alignSelf: 'center' },
  // Base 0: la lista ocupa lo que sobre y cede primero; el pie solo se encoge si no cabe ni con la lista vacía (teclado abierto).
  flex: { flex: 1 },
  aprobaciones: { flexGrow: 0, flexShrink: 1 },
  aprobacionesLista: { gap: esp.e2 },
  sugerencias: { maxHeight: 190, flexGrow: 0, borderRadius: radio.lg, backgroundColor: colores.popover, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  sugerencia: { paddingHorizontal: esp.e4, paddingVertical: 9, gap: 1 },
  compositor: { backgroundColor: colores.elevado, borderRadius: radio.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeFuerte, paddingTop: 6, paddingBottom: 8, paddingHorizontal: 8, gap: 4 },
  adjuntos: { gap: esp.e2, paddingHorizontal: 4, paddingTop: 2 },
  adjunto: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde, backgroundColor: colores.sutil, borderRadius: radio.pildora, paddingHorizontal: 10, height: 30 },
  entrada: { color: colores.texto, fontFamily: familias.regular, fontSize: 16, lineHeight: 22, minHeight: 40, maxHeight: 170, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6, textAlignVertical: 'top' },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 10, borderRadius: radio.pildora, backgroundColor: colores.acentoSuave, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.acentoBorde, flexShrink: 1, maxWidth: '58%' },
  preguntar: { height: 32, paddingHorizontal: 11, borderRadius: radio.pildora, backgroundColor: colores.acentoSuave, alignItems: 'center', justifyContent: 'center' },
  enviar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colores.acentoFuerte, alignItems: 'center', justifyContent: 'center' },
});
