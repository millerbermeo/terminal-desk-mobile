import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Chip, colores, esp, Fila, Grupo, HojaAcciones, Icono, Pantalla, Seccion, Tarjeta, Texto, type AccionHoja } from '@/diseno';
import type { ResumenSesion } from '@/escritorio/core/sesion';
import type { DatosProyectos } from '@/escritorio/modelos';
import type { EstadoGit } from '@/escritorio/versiones';
import { plural, rutaCorta } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo, useVivas } from '../hooks';
import { operar, useModulo } from '../modulos';
import { fechaCorta } from './asistente-screen';
import { useState } from 'react';

type ProyectoPC = { id: string; terminales: number; servicios_en_marcha: number };

/** Un proyecto del PC: lo que en el escritorio es su celda (Terminal · Asistente · Archivos) y todos sus módulos a mano. */
export function ProyectoScreen() {
  const { id, pid } = useLocalSearchParams<{ id: string; pid: string }>();
  const { listo, nombre: nombrePC } = useEquipoListo(id);
  const datos = useModulo<DatosProyectos>(id, 'proyectos', 'listar', {}, { activo: listo });
  const resumen = useHerramienta<{ proyectos: ProyectoPC[] }>(id, 'odesk_proyectos', {}, { activo: listo, cada: 15_000 });
  const git = useModulo<EstadoGit>(id, 'git', 'estado', { proyectoId: pid }, { activo: listo, cada: 20_000 });
  const sesiones = useModulo<ResumenSesion[]>(id, 'ia', 'sesionesListar', { proyectoId: pid }, { activo: listo });
  const vivas = useVivas(id).filter((v) => v.proyectoId === pid && v.turno.estado === 'en_curso');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();

  const p = datos.data?.proyectos.find((x) => x.id === pid);
  const grupo = datos.data?.grupos.find((g) => g.id === p?.grupo);
  const c = typeof resumen.data === 'object' ? resumen.data.proyectos.find((x) => x.id === pid) : undefined;
  const g = git.data;
  const nombre = p?.nombre ?? 'Proyecto';
  const ir = (ruta: string, extra: Record<string, string> = {}) => router.push({ pathname: ruta as never, params: { id, proyecto: pid, ...extra } });

  const hacer = async (fn: () => Promise<unknown>, exito: string) => {
    try {
      await fn();
      notificar(exito);
      void datos.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const abrirTerminal = async () => {
    try {
      const r = await herramienta<{ terminal: string; titulo: string }>(id, 'terminal_abrir', { proyecto_id: pid, titulo: `${nombre} · celular` });
      if (typeof r === 'object') router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: r.terminal, titulo: r.titulo } });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const abrirClaude = async () => {
    try {
      const r = await herramienta<{ terminal: string; titulo: string }>(id, 'terminal_abrir', { proyecto_id: pid, claude: true, titulo: `${nombre} · Claude` });
      if (typeof r === 'object') router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: r.terminal, titulo: r.titulo } });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const menu = () =>
    setHoja({
      titulo: nombre,
      acciones: [
        { titulo: 'Abrir en el PC', detalle: 'Lo muestra en la ventana de Odesk Code', icono: 'ventana', alPulsar: () => void hacer(() => herramienta(id, 'proyecto_abrir', { proyecto_id: pid }), 'Abierto en el PC.') },
        { titulo: 'Abrir en VS Code (en el PC)', icono: 'archivo', alPulsar: () => void hacer(() => operar(id, 'archivos', 'abrirVscode', { proyectoId: pid }), 'Abriendo VS Code en el PC…') },
        {
          titulo: 'Renombrar',
          icono: 'lapiz',
          alPulsar: async () => {
            const n = await pedirTexto({ titulo: 'Renombrar proyecto', etiqueta: 'Nombre nuevo', inicial: nombre, aceptar: 'Guardar' });
            if (n && n !== nombre) await hacer(() => operar(id, 'proyectos', 'renombrar', { id: pid, nombre: n }), 'Proyecto renombrado.');
          },
        },
        {
          titulo: 'Mover a otro grupo',
          icono: 'grupo',
          alPulsar: () =>
            setTimeout(
              () =>
                setHoja({
                  titulo: `Mover «${nombre}» a…`,
                  acciones: [
                    ...(datos.data?.grupos ?? []).filter((x) => x.id !== p?.grupo).map((x) => ({ titulo: x.nombre, icono: 'grupo' as const, alPulsar: () => void hacer(() => operar(id, 'proyectos', 'moverGrupo', { id: pid, grupoId: x.id }), `Movido a «${x.nombre}».`) })),
                    ...(p?.grupo ? [{ titulo: 'Sin grupo', icono: 'carpeta' as const, alPulsar: () => void hacer(() => operar(id, 'proyectos', 'moverGrupo', { id: pid, grupoId: null }), 'Ahora sin grupo.') }] : []),
                  ],
                }),
              260,
            ),
        },
        {
          titulo: 'Cambiar carpeta',
          detalle: 'Corrige un enlace equivocado',
          icono: 'carpetaAbierta',
          alPulsar: async () => {
            const ruta = await pedirTexto({ titulo: 'Cambiar carpeta', etiqueta: `Carpeta en ${nombrePC}`, inicial: p?.ruta, aceptar: 'Cambiar', mono: true });
            if (!ruta || ruta === p?.ruta) return;
            try {
              const r = await operar<{ aviso?: string }>(id, 'proyectos', 'cambiarCarpeta', { id: pid, ruta });
              notificar(r.aviso ?? 'Carpeta cambiada.', r.aviso ? 'info' : 'ok');
            } catch (e) {
              const m = mensajeError(e) ?? '';
              if (/confirm/i.test(m)) await hacer(() => operar(id, 'proyectos', 'cambiarCarpeta', { id: pid, ruta, confirmar: true }), 'Carpeta cambiada.');
              else if (m) notificar(m, 'error');
            }
            void datos.refetch();
          },
        },
        { titulo: 'Quitar de este PC', detalle: 'La carpeta no se borra; sus tareas quedan sueltas', icono: 'basura', peligro: true, alPulsar: () => void hacer(() => operar(id, 'proyectos', 'eliminar', { id: pid }), 'Proyecto quitado de este PC.').then(() => router.back()) },
      ],
    });

  const ultimas = (Array.isArray(sesiones.data) ? sesiones.data : []).slice(0, 4);

  return (
    <Pantalla
      titulo={nombre}
      subtitulo={p?.ruta ? rutaCorta(p.ruta, 44) : undefined}
      acciones={<BotonIcono icono="puntos" etiqueta="Opciones del proyecto" onPress={menu} testID="proyecto-menu" />}
      refrescando={git.isRefetching}
      alRefrescar={() => {
        void git.refetch();
        void sesiones.refetch();
        void datos.refetch();
      }}>
      <AvisoEquipo id={id} />
      {!p && datos.data && <Aviso texto="Este proyecto ya no está en este PC." />}

      <View style={estilos.chips}>
        {grupo && <Chip icono="grupo" texto={grupo.nombre} />}
        {p?.local && <Chip icono="monitor" texto="Solo este PC" />}
        {g?.repo && <Chip icono="rama" texto={g.rama ?? g.desacoplado ?? 'sin rama'} activo />}
        {!!g?.archivos.length && <Chip tono="aviso" texto={`${plural(g.archivos.length, 'cambio')}`} />}
        {!!g?.adelante && <Chip tono="acento" texto={`↑${g.adelante} por enviar`} />}
        {!!g?.atras && <Chip tono="acento" texto={`↓${g.atras} por traer`} />}
        {!!c?.servicios_en_marcha && <Chip tono="ok" icono="rayo" texto={`${c.servicios_en_marcha} en marcha`} />}
      </View>

      <View style={estilos.principales}>
        <Boton titulo="Asistente" icono="chispa" variante="primario" style={estilos.flex} onPress={() => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, proyectoId: pid } })} testID="proyecto-asistente" />
        <Boton titulo="Terminal" icono="terminal" style={estilos.flex} onPress={() => void abrirTerminal()} disabled={!listo} testID="proyecto-terminal" />
        <Boton titulo="Archivos" icono="carpetaAbierta" style={estilos.flex} onPress={() => ir('/equipo/[id]/archivos')} testID="proyecto-archivos" />
      </View>

      {vivas.length > 0 && (
        <Tarjeta tono="acento">
          <View style={estilos.fila}>
            <Icono nombre="chispa" tam={18} color={colores.acento} />
            <Texto v="pie" peso="medio" style={estilos.flex}>
              El Asistente está trabajando en este proyecto ({vivas.length})
            </Texto>
          </View>
        </Tarjeta>
      )}

      <Seccion titulo="Conversaciones" accion="Ver todas" alAccion={() => router.navigate({ pathname: '/equipo/[id]/asistente', params: { id } })}>
        <Grupo>
          {ultimas.map((s) => (
            <Fila key={s.id} icono="chat" titulo={s.titulo || 'Conversación'} detalle={`${s.turnos} ${s.turnos === 1 ? 'mensaje' : 'mensajes'}`} valor={fechaCorta(s.actualizada)} alPulsar={() => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, sesionId: s.id, proyectoId: pid, titulo: s.titulo } })} />
          ))}
          <Fila icono="mas" titulo="Nueva conversación" alPulsar={() => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, proyectoId: pid } })} />
        </Grupo>
      </Seccion>

      <Seccion titulo="Módulos del proyecto">
        <Grupo>
          <Fila icono="rama" tinte={colores.aviso} titulo="Versiones" detalle={g?.repo ? `${g.rama ?? 'cabeza suelta'} · ${plural(g.archivos.length, 'cambio')}` : 'Git del proyecto'} ir alPulsar={() => ir('/equipo/[id]/versiones')} />
          <Fila icono="rayo" tinte={colores.ok} titulo="Servicios" detalle={c?.servicios_en_marcha ? `${c.servicios_en_marcha} en marcha` : 'Comandos de arranque'} ir alPulsar={() => ir('/equipo/[id]/servicios')} />
          <Fila icono="terminal" titulo="Terminales" detalle={c?.terminales ? plural(c.terminales, 'abierta') : 'Ninguna abierta'} ir alPulsar={() => ir('/equipo/[id]/terminales')} />
          <Fila icono="chispa" titulo="Claude Code en una terminal" detalle="Abre una terminal ✦ con los agentes y skills del proyecto" alPulsar={() => void abrirClaude()} />
          <Fila icono="tareas" tinte={colores.violeta} titulo="Tareas" ir alPulsar={() => ir('/equipo/[id]/tareas')} />
          <Fila icono="agente" titulo="Agentes y skills" ir alPulsar={() => ir('/equipo/[id]/agentes')} />
          <Fila icono="cerebro" tinte={colores.violeta} titulo="Memoria" ir alPulsar={() => ir('/equipo/[id]/memoria')} />
          <Fila icono="llave" tinte={colores.aviso} titulo="Credenciales de prueba" ir alPulsar={() => ir('/equipo/[id]/credenciales')} />
          <Fila icono="terminal" titulo="Comandos «/»" ir alPulsar={() => ir('/equipo/[id]/comandos')} />
          <Fila icono="reloj" titulo="Historial local" detalle="Versiones de archivos guardadas en el PC" ir alPulsar={() => ir('/equipo/[id]/versiones', { seccion: 'historial' })} />
        </Grupo>
      </Seccion>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2, marginTop: -esp.e2 },
  principales: { flexDirection: 'row', gap: esp.e2 },
});
