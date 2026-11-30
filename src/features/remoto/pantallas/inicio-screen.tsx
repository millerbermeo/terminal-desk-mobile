import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Anillo, Aviso, Barras, BotonIcono, colores, esp, Fila, Grupo, Icono, Pantalla, Progreso, Pulsable, Punto, radio, Seccion, Tarjeta, Texto, type NombreIcono } from '@/diseno';
import type { ResumenUso } from '@/escritorio/core/uso';
import { resumirTareas, type EstadoTarea, type Tarea } from '@/escritorio/tareas';
import type { Commit, EstadoGit } from '@/escritorio/versiones';
import { plural } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useHerramienta } from '../herramientas';
import { useEquipoListo, useVivas } from '../hooks';
import { operar, useModulo } from '../modulos';
import { useIdEquipo } from '../equipo-actual';

type ProyectoPC = { id: string; nombre: string; carpeta: string; grupo?: string; grupo_id?: string; terminales: number; servicios_en_marcha: number };
type DatosProyectos = { grupos: { id: string; nombre: string }[]; proyectos: ProyectoPC[]; pendientes: { id: string; nombre: string; repo: string }[] };

const DIAS = 14;
const MAX_REPOS = 8;
export const compacto = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} k` : String(n));

function saludo(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

/** Inicio de un PC: lo mismo que el Inicio del escritorio (qué pide atención, cifras, tareas, cambios, actividad y consumo de IA). */
export function InicioScreen() {
  const id = useIdEquipo();
  const { listo, nombre, enLinea, listado } = useEquipoListo(id);
  const vivas = useVivas(id);
  const enCurso = vivas.filter((v) => v.turno.estado === 'en_curso');
  const pendientesAsistente = enCurso.reduce((a, v) => a + v.pendientes.length, 0);

  const proyectos = useHerramienta<DatosProyectos>(id, 'odesk_proyectos', {}, { activo: listo, cada: 20_000 });
  const d = typeof proyectos.data === 'object' ? proyectos.data : undefined;
  const tareas = useModulo<Tarea[]>(id, 'tareas', 'listar', {}, { activo: listo, cada: 30_000 });
  const estados = useModulo<EstadoTarea[]>(id, 'tareas', 'estados', {}, { activo: listo });
  const uso = useModulo<ResumenUso>(id, 'ia', 'uso', {}, { activo: listo, cada: 45_000 });

  const lote = (d?.proyectos ?? []).slice(0, MAX_REPOS);
  const git = useQueries({
    queries: lote.map((p) => ({
      queryKey: ['remoto', id, 'modulo', 'git', 'inicio', p.id],
      enabled: listo,
      refetchInterval: 45_000,
      queryFn: async () => {
        const estado = await operar<EstadoGit>(id, 'git', 'estado', { proyectoId: p.id });
        let commits: Commit[] = [];
        if (estado.repo && !estado.sinCommits) commits = (await operar<{ commits: Commit[] }>(id, 'git', 'historial', { proyectoId: p.id, limite: 150 })).commits;
        return { proyecto: p, estado, commits };
      },
    })),
  });
  const gits = git.flatMap((q) => (q.data ? [q.data] : []));

  const lista = useMemo(() => (Array.isArray(tareas.data) ? tareas.data : []), [tareas.data]);
  const ests = useMemo(() => (Array.isArray(estados.data) ? estados.data : []), [estados.data]);
  const resumen = useMemo(() => resumirTareas(lista, lista, ests), [lista, ests]);
  const actividad = useMemo(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const inicio = hoy.getTime() - (DIAS - 1) * 86_400_000;
    const dias = new Array<number>(DIAS).fill(0);
    for (const g of gits)
      for (const c of g.commits) {
        const f = new Date(c.fecha);
        f.setHours(0, 0, 0, 0);
        const i = Math.round((f.getTime() - inicio) / 86_400_000);
        if (i >= 0 && i < DIAS) dias[i]!++;
      }
    return dias;
  }, [gits]);
  const conCambios = gits.filter((g) => g.estado.archivos.length > 0).sort((a, b) => b.estado.archivos.length - a.estado.archivos.length);
  const cambiosTotales = gits.reduce((a, g) => a + g.estado.archivos.length, 0);
  const porSubir = gits.filter((g) => g.estado.adelante > 0);
  const maxCambios = Math.max(1, ...conCambios.map((g) => g.estado.archivos.length));
  const terminales = (d?.proyectos ?? []).reduce((a, p) => a + p.terminales, 0);
  const servicios = (d?.proyectos ?? []).reduce((a, p) => a + p.servicios_en_marcha, 0);
  const u = uso.data;
  const plan = u?.plan;
  // El plan puede llegar sin ventanas (sin sesión de Claude o con error de consulta): entonces se muestra el anillo de tokens.
  const conVentanas = !!(plan?.cincoHoras || plan?.semana);
  const grupos = d ? [...d.grupos.map((g) => ({ id: g.id, nombre: g.nombre, n: d.proyectos.filter((p) => p.grupo_id === g.id).length })), { id: '', nombre: 'Sin grupo', n: d.proyectos.filter((p) => !p.grupo_id).length }].filter((g) => g.n > 0) : [];
  const maxGrupo = Math.max(1, ...grupos.map((g) => g.n));

  const ir = (ruta: string, params: Record<string, string> = {}) => router.push({ pathname: ruta as never, params: { id, ...params } });

  const atencion: { clave: string; texto: string; tono: 'error' | 'aviso' | 'info'; alPulsar: () => void }[] = [];
  if (pendientesAsistente > 0) atencion.push({ clave: 'as', texto: `El Asistente espera tu aprobación (${pendientesAsistente})`, tono: 'aviso', alPulsar: () => ir('/equipo/[id]/asistente') });
  if (resumen.vencidas.length) atencion.push({ clave: 'ven', texto: `${resumen.vencidas.length} ${resumen.vencidas.length === 1 ? 'tarea vencida' : 'tareas vencidas'}`, tono: 'error', alPulsar: () => ir('/equipo/[id]/tareas') });
  if (resumen.bloqueadas.length) atencion.push({ clave: 'blo', texto: `${resumen.bloqueadas.length} ${resumen.bloqueadas.length === 1 ? 'tarea bloqueada' : 'tareas bloqueadas'}`, tono: 'aviso', alPulsar: () => ir('/equipo/[id]/tareas') });
  if (porSubir.length) atencion.push({ clave: 'sub', texto: `${porSubir.length} ${porSubir.length === 1 ? 'proyecto con commits sin subir' : 'proyectos con commits sin subir'}`, tono: 'info', alPulsar: () => ir('/equipo/[id]/versiones', { proyecto: porSubir[0]!.proyecto.id }) });
  if (d?.pendientes.length) atencion.push({ clave: 'cl', texto: `${d.pendientes.length} ${d.pendientes.length === 1 ? 'proyecto de tu cuenta falta' : 'proyectos de tu cuenta faltan'} en este PC`, tono: 'info', alPulsar: () => ir('/equipo/[id]/proyectos') });
  if (plan?.cincoHoras && plan.cincoHoras.porcentaje >= 80) atencion.push({ clave: 'plan', texto: `Plan de IA al ${Math.round(plan.cincoHoras.porcentaje)} % en la ventana de 5 h`, tono: 'aviso', alPulsar: () => ir('/equipo/[id]/consumo') });

  const kpis: { t: string; v: string; s: string; icono: NombreIcono; c: string; ruta: string }[] = [
    { t: 'Terminales', v: String(terminales), s: 'abiertas', icono: 'terminal', c: colores.acento, ruta: '/equipo/[id]/terminales' },
    { t: 'Servicios', v: String(servicios), s: 'en marcha', icono: 'rayo', c: colores.ok, ruta: '/equipo/[id]/servicios' },
    { t: 'Tareas', v: String(resumen.abiertas), s: 'abiertas', icono: 'tareas', c: colores.violeta, ruta: '/equipo/[id]/tareas' },
    { t: 'Cambios', v: String(cambiosTotales), s: 'sin confirmar', icono: 'rama', c: colores.aviso, ruta: '/equipo/[id]/versiones' },
  ];

  return (
    <Pantalla
      titulo={nombre}
      subtitulo={`${saludo()} · ${enLinea ? `Odesk Code abierto${listado?.plataforma ? ` · ${listado.plataforma}` : ''}` : 'sin conexión'}`}
      conPestanas
      atras={false}
      acciones={<BotonIcono icono="monitor" etiqueta="Cambiar de equipo" onPress={() => router.navigate('/')} testID="cambiar-equipo" />}
      refrescando={proyectos.isRefetching}
      alRefrescar={() => {
        void proyectos.refetch();
        void tareas.refetch();
        void uso.refetch();
        for (const q of git) void q.refetch();
      }}
      testID="pantalla-inicio">
      <AvisoEquipo id={id} />

      {atencion.length > 0 && (
        <Seccion titulo="Pide tu atención">
          <Grupo>
            {atencion.map((a) => (
              <Fila key={a.clave} icono={a.tono === 'error' ? 'alerta' : a.tono === 'aviso' ? 'campana' : 'info'} tinte={a.tono === 'error' ? colores.error : a.tono === 'aviso' ? colores.aviso : colores.acento} titulo={a.texto} ir alPulsar={a.alPulsar} />
            ))}
          </Grupo>
        </Seccion>
      )}

      <View style={estilos.kpis}>
        {kpis.map((k) => (
          <Pulsable key={k.t} style={estilos.kpi} onPress={() => ir(k.ruta)} testID={`kpi-${k.t}`}>
            <View style={estilos.kpiCab}>
              <Icono nombre={k.icono} tam={16} color={k.c} />
              <Texto v="micro" tono="tenue">
                {k.t}
              </Texto>
            </View>
            <Texto v="pagina" style={{ fontVariant: ['tabular-nums'] }}>
              {listo ? k.v : '—'}
            </Texto>
            <Texto v="nota" tono="suave">
              {k.s}
            </Texto>
          </Pulsable>
        ))}
      </View>

      {enCurso.length > 0 && (
        <Seccion titulo="El Asistente está trabajando">
          <Grupo>
            {enCurso.map((v) => (
              <Fila
                key={v.ejecucionId}
                icono="chispa"
                tinte={v.pendientes.length ? colores.aviso : colores.acento}
                titulo={v.prompt || 'Asistente'}
                detalle={`${v.proyectoId ? (d?.proyectos.find((p) => p.id === v.proyectoId)?.nombre ?? 'Proyecto') : 'Chat general'} · ${v.origen === 'celular' ? 'desde el celular' : 'desde el PC'}${v.pendientes.length ? ' · espera tu aprobación' : ''}`}
                derecha={<Punto color={v.pendientes.length ? colores.aviso : colores.acento} latido />}
                ir
                alPulsar={() => ir('/equipo/[id]/conversacion', { ...(v.sesionId ? { sesionId: v.sesionId } : {}), ...(v.proyectoId ? { proyectoId: v.proyectoId } : {}) })}
              />
            ))}
          </Grupo>
        </Seccion>
      )}

      <Seccion titulo="Tareas" accion="Abrir tablero" alAccion={() => ir('/equipo/[id]/tareas')}>
        <Tarjeta>
          {!lista.length ? (
            <Texto v="pie" tono="suave">
              {tareas.isLoading ? 'Cargando…' : 'Aún no hay tareas. Créalas en Tareas o pídeselas al Asistente.'}
            </Texto>
          ) : (
            <>
              <View style={estilos.fila}>
                <Anillo valor={resumen.progreso} tam={70} trazo={8} color={colores.ok}>
                  <Texto v="destacado">{Math.round(resumen.progreso)}%</Texto>
                </Anillo>
                <View style={[estilos.flex, { gap: 6 }]}>
                  {resumen.porEstado.filter((e) => e.cantidad).slice(0, 5).map((e) => (
                    <View key={e.estado} style={estilos.fila}>
                      <Texto v="pie" tono="suave" style={estilos.flex} numberOfLines={1}>
                        {e.nombre}
                      </Texto>
                      <Texto v="pie" peso="seminegrita" style={{ fontVariant: ['tabular-nums'] }}>
                        {e.cantidad}
                      </Texto>
                    </View>
                  ))}
                </View>
              </View>
              {!!resumen.siguiente && (
                <Pulsable style={estilos.siguiente} onPress={() => ir('/equipo/[id]/tarea', { tarea: resumen.siguiente!.id })}>
                  <Texto v="micro" tono="tenue">
                    Siguiente recomendada
                  </Texto>
                  <Texto v="pie" peso="medio" numberOfLines={2}>
                    #{resumen.siguiente.numero} {resumen.siguiente.titulo}
                  </Texto>
                </Pulsable>
              )}
            </>
          )}
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Cambios por proyecto" accion="Versiones" alAccion={() => ir('/equipo/[id]/versiones')}>
        <Tarjeta>
          {git.some((q) => q.isLoading) && !gits.length ? (
            <Texto v="pie" tono="suave">
              Leyendo repositorios…
            </Texto>
          ) : !conCambios.length ? (
            <Texto v="pie" tono="suave">
              Todo limpio: no hay cambios sin confirmar.
            </Texto>
          ) : (
            conCambios.map((g) => (
              <Pulsable key={g.proyecto.id} style={estilos.barraFila} onPress={() => ir('/equipo/[id]/versiones', { proyecto: g.proyecto.id })}>
                <View style={estilos.fila}>
                  <Texto v="pie" peso="medio" style={estilos.flex} numberOfLines={1}>
                    {g.proyecto.nombre}
                  </Texto>
                  <Texto v="nota" tono="suave">
                    {g.estado.archivos.length} archivo{g.estado.archivos.length === 1 ? '' : 's'}
                    {g.estado.adelante ? ` · ↑${g.estado.adelante}` : ''}
                    {g.estado.atras ? ` · ↓${g.estado.atras}` : ''}
                  </Texto>
                </View>
                <Progreso valor={g.estado.archivos.length / maxCambios} color={colores.aviso} />
              </Pulsable>
            ))
          )}
        </Tarjeta>
      </Seccion>

      <Seccion titulo={`Actividad de commits · ${DIAS} días`}>
        <Tarjeta>
          <View style={estilos.fila}>
            <Texto v="titulo">{actividad.reduce((a, b) => a + b, 0)}</Texto>
            <Texto v="pie" tono="suave">
              commits en {gits.length} {gits.length === 1 ? 'repositorio' : 'repositorios'}
            </Texto>
          </View>
          <Barras valores={actividad} />
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Consumo de IA" accion="Detalle" alAccion={() => ir('/equipo/[id]/consumo')}>
        <Tarjeta>
          {!u ? (
            <Texto v="pie" tono="suave">
              {uso.isLoading ? 'Cargando…' : 'Sin datos de consumo todavía.'}
            </Texto>
          ) : (
            <>
              <View style={estilos.anillos}>
                {plan?.cincoHoras && (
                  <View style={estilos.anilloEt}>
                    <Anillo valor={plan.cincoHoras.porcentaje} color={plan.cincoHoras.porcentaje >= 80 ? colores.aviso : colores.acento}>
                      <Texto v="destacado">{Math.round(plan.cincoHoras.porcentaje)}%</Texto>
                    </Anillo>
                    <Texto v="nota" tono="suave">
                      Ventana 5 h
                    </Texto>
                  </View>
                )}
                {plan?.semana && (
                  <View style={estilos.anilloEt}>
                    <Anillo valor={plan.semana.porcentaje} color={colores.violeta}>
                      <Texto v="destacado">{Math.round(plan.semana.porcentaje)}%</Texto>
                    </Anillo>
                    <Texto v="nota" tono="suave">
                      Semana
                    </Texto>
                  </View>
                )}
                {!conVentanas && (
                  <View style={estilos.anilloEt}>
                    <Anillo valor={Math.min(100, ((u.total.entrada + u.total.salida) / Math.max(1, u.ultimos7Dias.entrada + u.ultimos7Dias.salida)) * 100)}>
                      <Texto v="pie" peso="seminegrita">
                        {compacto(u.total.entrada + u.total.salida)}
                      </Texto>
                    </Anillo>
                    <Texto v="nota" tono="suave">
                      Hoy / 7 días
                    </Texto>
                  </View>
                )}
              </View>
              <View style={estilos.datos}>
                <Dato t="Hoy" v={`${compacto(u.total.entrada + u.total.salida)} tokens · ${plural(u.total.llamadas, 'llamada')}`} />
                <Dato t="7 días" v={`${compacto(u.ultimos7Dias.entrada + u.ultimos7Dias.salida)} tokens`} />
                {Object.keys(u.hoy).length > 0 && <Dato t="Modelo principal" v={Object.entries(u.hoy).sort((a, b) => b[1].entrada + b[1].salida - (a[1].entrada + a[1].salida))[0]![0]} />}
                {plan && !conVentanas && <Dato t="Plan de Claude" v={plan.error ?? 'Sin datos del plan todavía'} />}
              </View>
            </>
          )}
        </Tarjeta>
      </Seccion>

      {grupos.length > 0 && (
        <Seccion titulo="Proyectos por grupo" accion="Gestionar" alAccion={() => ir('/equipo/[id]/proyectos')}>
          <Tarjeta>
            {grupos.map((g) => (
              <View key={g.id || 'sin'} style={estilos.barraFila}>
                <View style={estilos.fila}>
                  <Texto v="pie" peso="medio" style={estilos.flex} numberOfLines={1}>
                    {g.nombre}
                  </Texto>
                  <Texto v="nota" tono="suave">
                    {g.n}
                  </Texto>
                </View>
                <Progreso valor={g.n / maxGrupo} />
              </View>
            ))}
          </Tarjeta>
        </Seccion>
      )}

      {!!proyectos.error && <Aviso texto={(proyectos.error as Error).message} />}
    </Pantalla>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <View style={estilos.fila}>
      <Texto v="nota" tono="tenue" style={{ width: 120 }}>
        {t}
      </Texto>
      <Texto v="pie" style={estilos.flex} numberOfLines={1}>
        {v}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e3 },
  kpi: { width: '47.8%', flexGrow: 1, backgroundColor: colores.sutil, borderRadius: radio.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeTenue, borderTopColor: colores.canto, padding: esp.e4, gap: 2 },
  kpiCab: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  siguiente: { marginTop: esp.e2, padding: esp.e3, borderRadius: radio.base, backgroundColor: colores.acentoSuave, gap: 4 },
  barraFila: { gap: 6, paddingVertical: 4 },
  anillos: { flexDirection: 'row', gap: esp.e5, justifyContent: 'center', paddingVertical: esp.e2 },
  anilloEt: { alignItems: 'center', gap: 6 },
  datos: { gap: 6, marginTop: esp.e2 },
});
