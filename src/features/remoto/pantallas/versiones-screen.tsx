import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, Campo, Chip, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Opcion, Pantalla, Pildoras, Seccion, Tarjeta, Texto, Vacio, type AccionHoja, type NombreIcono } from '@/diseno';
import type { PrevisualizacionFusion, ResolucionFusion } from '@/escritorio/fusion';
import type { ArchivoCambio, Commit, DetalleCommit, DiffArchivo, EstadoGit, Rama, ResultadoCambioConflicto, ResultadoRemoto, SecretoDetectado } from '@/escritorio/versiones';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { VisorTexto } from '../componentes/visor-texto';
import { notificar, pedirConfirmacion, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { AvisoIdentidad, EquiposProyecto, EtiquetasGit, GitHubProyecto, HistorialLocalProyecto, RemotosGit, StashGit } from './versiones-extra';

type Apartado = 'cambios' | 'historial' | 'ramas' | 'stash' | 'etiquetas' | 'remotos' | 'github' | 'equipos' | 'historial-local';
const SECCIONES: { valor: Apartado; etiqueta: string; icono: NombreIcono }[] = [
  { valor: 'cambios', etiqueta: 'Cambios', icono: 'lapiz' },
  { valor: 'historial', etiqueta: 'Historial', icono: 'commit' },
  { valor: 'ramas', etiqueta: 'Ramas', icono: 'rama' },
  { valor: 'stash', etiqueta: 'Stash', icono: 'archivar' },
  { valor: 'etiquetas', etiqueta: 'Etiquetas', icono: 'etiqueta' },
  { valor: 'remotos', etiqueta: 'Remotos', icono: 'nube' },
  { valor: 'github', etiqueta: 'GitHub', icono: 'gitHub' },
  { valor: 'equipos', etiqueta: 'Equipos', icono: 'monitor' },
  { valor: 'historial-local', etiqueta: 'Historial local', icono: 'reloj' },
];
export const COLOR_ESTADO_GIT: Record<string, string> = { M: colores.aviso, A: colores.ok, D: colores.error, R: colores.acento, C: colores.acento, T: colores.aviso, U: colores.error, N: colores.ok, '.': colores.textoTenue };

/** Ejecuta una operación de git en el PC y avisa del resultado; devuelve lo que responda (o `undefined` si falló o se canceló). */
export function usarGit(equipoId: string, proyectoId: string | undefined, releer: () => void) {
  return async <T,>(op: string, entrada: Record<string, unknown> = {}, exito?: string | ((r: T) => string)): Promise<T | undefined> => {
    try {
      const r = await operar<T>(equipoId, 'git', op, { proyectoId, ...entrada }, 180_000);
      if (exito) notificar(typeof exito === 'function' ? exito(r) : exito);
      releer();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };
}

/** Versiones (git) de un proyecto del PC: las mismas pestañas del escritorio (cambios, historial, ramas, stash, etiquetas, remotos, GitHub, equipos e historial local). */
export function VersionesScreen() {
  const { id, proyecto: inicial, seccion: secInicial } = useLocalSearchParams<{ id: string; proyecto?: string; seccion?: Apartado }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [elegido, setProyecto] = useState(inicial);
  const proyecto = elegido ?? proyectos[0]?.id;
  const [seccion, setSeccion] = useState<Apartado>(secInicial ?? 'cambios');
  const estado = useModulo<EstadoGit>(id, 'git', 'estado', { proyectoId: proyecto }, { activo: listo && !!proyecto, cada: 8_000, mantener: true });
  const e = estado.data;
  const releer = () => void estado.refetch();
  const git = usarGit(id, proyecto, releer);
  const nombreProyecto = proyectos.find((p) => p.id === proyecto)?.nombre ?? 'Proyecto';

  return (
    <Pantalla
      titulo="Versiones"
      subtitulo={e?.repo ? `${nombreProyecto} · ${e.rama ?? `desacoplado en ${e.desacoplado}`}${e.upstream ? ` → ${e.upstream}` : ''}` : nombreProyecto}
      refrescando={estado.isRefetching}
      alRefrescar={releer}
      cabeceraExtra={
        <View style={{ gap: esp.e3 }}>
          <Pildoras opciones={proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))} valor={proyecto ?? ''} alCambiar={setProyecto} />
          <Pildoras opciones={SECCIONES.map((s) => ({ ...s, ...(s.valor === 'cambios' && e?.archivos.length ? { insignia: e.archivos.length } : {}) }))} valor={seccion} alCambiar={setSeccion} />
        </View>
      }>
      <AvisoEquipo id={id} />
      {!!estado.error && <Aviso texto={mensajeError(estado.error) ?? 'Error'} />}
      {!proyecto ? (
        <Vacio icono="rama" titulo="Sin proyectos" />
      ) : e && !e.repo && seccion !== 'historial-local' && seccion !== 'equipos' ? (
        <Vacio icono="rama" titulo="No es un repositorio git" texto="Inícialo para empezar a guardar versiones." accion="Iniciar repositorio" alAccion={() => void git('iniciar', { rama: 'main' }, 'Repositorio iniciado.')} />
      ) : seccion === 'cambios' ? (
        e ? <Cambios equipoId={id} proyectoId={proyecto} e={e} git={git} /> : <Esqueletos n={5} />
      ) : seccion === 'historial' ? (
        <HistorialGit equipoId={id} proyectoId={proyecto} git={git} />
      ) : seccion === 'ramas' ? (
        <RamasGit equipoId={id} proyectoId={proyecto} git={git} actual={e?.rama} />
      ) : seccion === 'stash' ? (
        <StashGit equipoId={id} proyectoId={proyecto} git={git} />
      ) : seccion === 'etiquetas' ? (
        <EtiquetasGit equipoId={id} proyectoId={proyecto} git={git} />
      ) : seccion === 'remotos' ? (
        <RemotosGit equipoId={id} proyectoId={proyecto} git={git} />
      ) : seccion === 'github' ? (
        <GitHubProyecto equipoId={id} proyectoId={proyecto} rama={e?.rama} />
      ) : seccion === 'equipos' ? (
        <EquiposProyecto equipoId={id} proyectoId={proyecto} />
      ) : (
        <HistorialLocalProyecto equipoId={id} proyectoId={proyecto} />
      )}
    </Pantalla>
  );
}

type Git = ReturnType<typeof usarGit>;

function Cambios({ equipoId, proyectoId, e, git }: { equipoId: string; proyectoId: string; e: EstadoGit; git: Git }) {
  const [mensaje, setMensaje] = useState('');
  const [enmendar, setEnmendar] = useState(false);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [visor, setVisor] = useState<{ titulo: string; texto: string }>();
  const [ocupado, setOcupado] = useState<string>();
  const preparados = e.archivos.filter((a) => a.indice !== '.' && !a.conflicto && !a.sinSeguimiento);
  const sinPreparar = e.archivos.filter((a) => (a.trabajo !== '.' || a.sinSeguimiento) && !a.conflicto);
  const conflictos = e.archivos.filter((a) => a.conflicto);

  const verDiff = async (a: ArchivoCambio, preparado: boolean) => {
    try {
      const d = await operar<DiffArchivo>(equipoId, 'git', 'diff', { proyectoId, ruta: a.ruta, preparado });
      setVisor({ titulo: a.ruta, texto: d.binario ? '(archivo binario)' : `${d.texto || '(sin diferencias)'}${d.truncado ? '\n… (diff recortado)' : ''}` });
    } catch (err) {
      const m = mensajeError(err);
      if (m) notificar(m, 'error');
    }
  };
  const remoto = async (op: 'obtener' | 'traer' | 'enviar') => {
    setOcupado(op);
    const r = await git<ResultadoRemoto | ResultadoCambioConflicto>(op, {}, (x) => x.mensaje || (op === 'enviar' ? 'Enviado.' : op === 'traer' ? 'Traído.' : 'Actualizado.'));
    if (r && 'conflictos' in r && r.conflictos) notificar('Hay conflictos: resuélvelos en Ramas → fusión, o en el PC.', 'aviso');
    setOcupado(undefined);
  };
  const commit = async () => {
    if (!mensaje.trim()) return;
    setOcupado('commit');
    try {
      // Igual que en el escritorio: antes de confirmar se miran las líneas añadidas por si llevan credenciales.
      const secretos = await operar<SecretoDetectado[]>(equipoId, 'git', 'secretosPreparados', { proyectoId });
      let permitir = false;
      if (secretos.length) {
        permitir = await pedirConfirmacion({
          titulo: 'Posibles credenciales en el commit',
          texto: `${secretos.slice(0, 6).map((s) => `${s.archivo}${s.linea ? `:${s.linea}` : ''} — ${s.mensaje}`).join('\n')}${secretos.length > 6 ? `\n… y ${secretos.length - 6} más` : ''}\n\n¿Confirmar igual?`,
          aceptar: 'Confirmar igual',
          peligro: true,
        });
        if (!permitir) return;
      }
      const r = await git<{ hash: string }>('commit', { mensaje: mensaje.trim(), ...(enmendar ? { enmendar: true } : {}), ...(permitir ? { permitirSecretos: true } : {}) }, (x) => `Commit ${x.hash.slice(0, 7)} creado.`);
      if (r) {
        setMensaje('');
        setEnmendar(false);
      }
    } catch (err) {
      const m = mensajeError(err);
      if (m) notificar(m, 'error');
    } finally {
      setOcupado(undefined);
    }
  };
  const acciones = (a: ArchivoCambio, preparado: boolean): AccionHoja[] => [
    { titulo: 'Ver cambios', icono: 'rama', alPulsar: () => void verDiff(a, preparado) },
    preparado ? { titulo: 'Quitar de preparados', icono: 'flechaAbajo', alPulsar: () => void git('despreparar', { rutas: [a.ruta] }) } : { titulo: 'Preparar', icono: 'flechaArriba', alPulsar: () => void git('preparar', { rutas: [a.ruta] }) },
    { titulo: 'Abrir el archivo', icono: 'archivo', alPulsar: () => router.push({ pathname: '/equipo/[id]/archivo', params: { id: equipoId, proyecto: proyectoId, ruta: a.ruta } }) },
    { titulo: a.sinSeguimiento ? 'Borrar (sin seguimiento)' : 'Descartar los cambios', detalle: 'No se puede recuperar', icono: 'basura', peligro: true, alPulsar: () => void git('descartar', { rutas: [a.ruta] }, 'Cambios descartados.') },
  ];
  const fila = (a: ArchivoCambio, preparado: boolean) => {
    const cod = a.sinSeguimiento ? 'N' : preparado ? a.indice : a.trabajo;
    return (
      <Fila
        key={`${preparado}-${a.ruta}`}
        titulo={a.ruta.split('/').pop() ?? a.ruta}
        detalle={a.anterior ? `${a.anterior} → ${a.ruta}` : a.ruta}
        mono
        lineasDetalle={1}
        derecha={<Texto v="pie" peso="seminegrita" color={COLOR_ESTADO_GIT[cod] ?? colores.textoSuave}>{cod}</Texto>}
        alPulsar={() => void verDiff(a, preparado)}
        alMantener={() => setHoja({ titulo: a.ruta, acciones: acciones(a, preparado) })}
        testID={`git-archivo-${a.ruta}`}
      />
    );
  };

  return (
    <>
      <Tarjeta>
        <View style={estilos.fila}>
          <Texto v="destacado" style={{ flex: 1 }} numberOfLines={1}>
            {e.rama ?? `Desacoplado (${e.desacoplado})`}
          </Texto>
          {!!e.adelante && <Chip tono="acento" texto={`↑${e.adelante}`} />}
          {!!e.atras && <Chip tono="aviso" texto={`↓${e.atras}`} />}
        </View>
        <Texto v="nota" tono="suave">
          {e.sinCommits ? 'Aún sin commits' : e.upstream ? `Sigue a ${e.upstream}` : 'Sin rama remota'}
        </Texto>
        <View style={estilos.botones}>
          <Boton titulo="Obtener" icono="nube" compacto style={estilos.flex} cargando={ocupado === 'obtener'} disabled={!!ocupado} onPress={() => void remoto('obtener')} testID="git-obtener" />
          <Boton titulo={`Traer${e.atras ? ` (${e.atras})` : ''}`} icono="flechaAbajo" compacto style={estilos.flex} cargando={ocupado === 'traer'} disabled={!!ocupado || !e.upstream} onPress={() => void remoto('traer')} testID="git-traer" />
          <Boton titulo={`Enviar${e.adelante ? ` (${e.adelante})` : ''}`} icono="flechaArriba" compacto style={estilos.flex} cargando={ocupado === 'enviar'} disabled={!!ocupado || e.sinCommits} onPress={() => void remoto('enviar')} testID="git-enviar" />
        </View>
      </Tarjeta>

      {!!e.operacion && (
        <Aviso
          tono="aviso"
          texto={`Hay ${e.operacion === 'fusion' ? 'una fusión' : e.operacion === 'rebase' ? 'un rebase' : e.operacion === 'revert' ? 'un revert' : 'un cherry-pick'} en curso.`}
          accion={e.operacion === 'rebase' ? 'Continuar' : 'Abortar'}
          alAccion={() => void (e.operacion === 'rebase' ? git('continuar', {}, 'Continuando…') : git('abortar', {}, 'Operación abortada.'))}
        />
      )}
      {!!conflictos.length && (
        <Seccion titulo={`En conflicto · ${conflictos.length}`}>
          <Grupo>{conflictos.map((a) => fila(a, false))}</Grupo>
          <Texto v="nota" tono="tenue">
            Resuélvelos editando los archivos (Archivos) y prepáralos; o aborta la operación.
          </Texto>
        </Seccion>
      )}

      <Seccion titulo={`Preparados · ${preparados.length}`} accion={preparados.length ? 'Quitar todo' : undefined} alAccion={() => void git('despreparar', {})}>
        {preparados.length ? <Grupo>{preparados.map((a) => fila(a, true))}</Grupo> : <Texto v="nota" tono="tenue" style={estilos.margen}>Nada preparado para el commit.</Texto>}
      </Seccion>
      <Seccion titulo={`Sin preparar · ${sinPreparar.length}`} accion={sinPreparar.length ? 'Preparar todo' : undefined} alAccion={() => void git('preparar', {})}>
        {sinPreparar.length ? <Grupo>{sinPreparar.map((a) => fila(a, false))}</Grupo> : <Texto v="nota" tono="tenue" style={estilos.margen}>{e.archivos.length ? 'Todo preparado.' : 'Sin cambios: todo está confirmado.'}</Texto>}
      </Seccion>
      {e.truncado && <Aviso tono="info" texto="Hay más archivos con cambios de los que se muestran." />}

      <AvisoIdentidad equipoId={equipoId} proyectoId={proyectoId} git={git} />
      <Seccion titulo="Confirmar (commit)">
        <Campo value={mensaje} onChangeText={setMensaje} placeholder="feat: describe el cambio" multiline style={{ minHeight: 70 }} testID="git-mensaje" />
        <Opcion titulo="Enmendar el último commit" valor={enmendar} alCambiar={setEnmendar} />
        <Boton titulo={enmendar ? 'Enmendar commit' : `Commit${preparados.length ? ` (${preparados.length})` : ''}`} icono="commit" variante="primario" onPress={() => void commit()} cargando={ocupado === 'commit'} disabled={!mensaje.trim() || (!preparados.length && !enmendar)} testID="git-commit" />
      </Seccion>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} diff alCerrar={() => setVisor(undefined)} />
    </>
  );
}

function HistorialGit({ equipoId, proyectoId, git }: { equipoId: string; proyectoId: string; git: Git }) {
  const [texto, setTexto] = useState('');
  const [todas, setTodas] = useState(false);
  const [limite, setLimite] = useState(50);
  const historial = useModulo<{ commits: Commit[]; hayMas: boolean }>(equipoId, 'git', 'historial', { proyectoId, limite, ...(todas ? { todas: true } : {}), ...(texto.trim().length > 1 ? { texto: texto.trim() } : {}) }, { mantener: true });
  const [detalle, setDetalle] = useState<DetalleCommit>();
  const [visor, setVisor] = useState<{ titulo: string; texto: string }>();
  const abrir = async (c: Commit) => {
    try {
      setDetalle(await operar<DetalleCommit>(equipoId, 'git', 'detalleCommit', { proyectoId, hash: c.hash }));
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const diffArchivo = async (hash: string, ruta: string) => {
    try {
      const d = await operar<DiffArchivo>(equipoId, 'git', 'diff', { proyectoId, ruta, hash });
      setVisor({ titulo: `${hash.slice(0, 7)} · ${ruta}`, texto: d.binario ? '(archivo binario)' : d.texto });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const commits = historial.data?.commits ?? [];
  return (
    <>
      <Campo icono="buscar" placeholder="Buscar en los mensajes" value={texto} onChangeText={setTexto} autoCorrect={false} />
      <Opcion titulo="Todas las ramas" valor={todas} alCambiar={setTodas} />
      {historial.isLoading ? (
        <Esqueletos n={8} />
      ) : !commits.length ? (
        <Vacio icono="commit" titulo="Sin commits" />
      ) : (
        <Grupo>
          {commits.map((c) => (
            <Fila
              key={c.hash}
              titulo={c.asunto}
              detalle={`${c.corto} · ${c.autor} · ${new Date(c.fecha).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${c.refs.length ? ` · ${c.refs.map((r) => r.nombre).join(', ')}` : ''}`}
              lineasDetalle={2}
              ir
              alPulsar={() => void abrir(c)}
            />
          ))}
        </Grupo>
      )}
      {historial.data?.hayMas && <Boton titulo="Cargar más" onPress={() => setLimite((l) => l + 50)} cargando={historial.isFetching} />}
      <Hoja visible={!!detalle} alCerrar={() => setDetalle(undefined)} titulo={detalle ? `${detalle.commit.corto} · ${detalle.commit.autor}` : ''}>
        {detalle && (
          <>
            <Texto v="destacado" selectable>
              {detalle.commit.asunto}
            </Texto>
            {!!detalle.cuerpo && (
              <Texto v="pie" tono="suave" selectable>
                {detalle.cuerpo}
              </Texto>
            )}
            <Texto v="nota" tono="tenue">
              {new Date(detalle.commit.fecha).toLocaleString()} · {detalle.commit.correo}
            </Texto>
            <Grupo>
              {detalle.archivos.map((a) => (
                <Fila key={a.ruta} titulo={a.ruta.split('/').pop() ?? a.ruta} detalle={a.ruta} mono lineasDetalle={1} valor={a.adiciones !== null ? `+${a.adiciones} −${a.eliminaciones}` : a.estado} alPulsar={() => void diffArchivo(detalle.commit.hash, a.ruta)} />
              ))}
            </Grupo>
            <View style={estilos.botones}>
              <Boton
                titulo="Revertir"
                icono="deshacer"
                compacto
                style={estilos.flex}
                onPress={async () => {
                  const h = detalle.commit.hash;
                  setDetalle(undefined);
                  const r = await git<ResultadoCambioConflicto>('revertir', { hash: h }, (x) => x.mensaje || 'Commit revertido.');
                  if (r?.conflictos) notificar('El revert tiene conflictos: resuélvelos o abórtalo en Cambios.', 'aviso');
                }}
              />
              <Boton
                titulo="Rama aquí"
                icono="rama"
                compacto
                style={estilos.flex}
                onPress={async () => {
                  const h = detalle.commit.hash;
                  const nombre = await pedirTexto({ titulo: 'Rama desde este commit', etiqueta: 'Nombre', placeholder: 'fix/…', aceptar: 'Crear y cambiar' });
                  if (nombre) {
                    setDetalle(undefined);
                    await git('crearRama', { nombre, desde: h, cambiar: true }, `Ahora en «${nombre}».`);
                  }
                }}
              />
              <Boton
                titulo="Etiqueta"
                icono="etiqueta"
                compacto
                style={estilos.flex}
                onPress={async () => {
                  const h = detalle.commit.hash;
                  const nombre = await pedirTexto({ titulo: 'Etiquetar este commit', etiqueta: 'Nombre', placeholder: 'v1.2.0', aceptar: 'Crear' });
                  if (nombre) await git('crearEtiqueta', { nombre, commit: h }, `Etiqueta ${nombre} creada.`);
                }}
              />
            </View>
          </>
        )}
      </Hoja>
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} diff alCerrar={() => setVisor(undefined)} />
    </>
  );
}

function RamasGit({ equipoId, proyectoId, git, actual }: { equipoId: string; proyectoId: string; git: Git; actual?: string }) {
  const ramas = useModulo<Rama[]>(equipoId, 'git', 'ramas', { proyectoId }, { mantener: true });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [fusion, setFusion] = useState<PrevisualizacionFusion>();
  const [resoluciones, setResoluciones] = useState<Record<string, ResolucionFusion>>({});
  const lista = Array.isArray(ramas.data) ? ramas.data : [];
  const locales = lista.filter((r) => !r.remota);
  const remotas = lista.filter((r) => r.remota);
  const releer = () => void ramas.refetch();

  const previa = async (origen: string) => {
    try {
      setResoluciones({});
      setFusion(await operar<PrevisualizacionFusion>(equipoId, 'git', 'fusionPrevia', { proyectoId, origen }));
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const aplicarFusion = async () => {
    if (!fusion) return;
    const conConflicto = fusion.archivos.filter((a) => a.estado === 'conflicto');
    if (conConflicto.length === 0) {
      setFusion(undefined);
      const r = await git<ResultadoCambioConflicto>('fusionar', { rama: fusion.origen }, (x) => x.mensaje || 'Fusión hecha.');
      if (r?.conflictos) notificar('La fusión dejó conflictos.', 'aviso');
    } else {
      if (conConflicto.some((a) => !resoluciones[a.ruta])) return notificar('Elige qué versión queda en cada archivo en conflicto.', 'aviso');
      const origen = fusion.origen;
      setFusion(undefined);
      await git('fusionAplicar', { origen, resoluciones }, 'Fusión hecha con tus resoluciones.');
    }
    releer();
  };
  const acciones = (r: Rama): AccionHoja[] => [
    ...(!r.actual ? [{ titulo: r.remota ? 'Crear local y cambiar' : 'Cambiar a esta rama', icono: 'rama' as const, alPulsar: () => void git('cambiarRama', { nombre: r.nombre, ...(r.remota ? { remota: true } : {}) }, `Ahora en «${r.nombre}».`).then(releer) }] : []),
    ...(!r.actual ? [{ titulo: `Fusionar en ${actual ?? 'la actual'}`, detalle: 'Ver antes qué archivos trae y si hay conflictos', icono: 'fusion' as const, alPulsar: () => void previa(r.nombre) }] : []),
    { titulo: 'Rama nueva desde aquí', icono: 'mas', alPulsar: async () => {
      const nombre = await pedirTexto({ titulo: `Rama desde ${r.nombre}`, etiqueta: 'Nombre', placeholder: 'feature/…', aceptar: 'Crear y cambiar' });
      if (nombre) await git('crearRama', { nombre, desde: r.nombre, cambiar: true }, `Ahora en «${nombre}».`).then(releer);
    } },
    ...(!r.actual && !r.remota ? [{ titulo: 'Borrar la rama', icono: 'basura' as const, peligro: true, alPulsar: () => void git('eliminarRama', { nombre: r.nombre }, 'Rama borrada.').then(releer) }] : []),
  ];
  const fila = (r: Rama) => (
    <Fila
      key={`${r.remota}-${r.nombre}`}
      icono={r.actual ? 'check' : r.remota ? 'nube' : 'rama'}
      tinte={r.actual ? colores.ok : colores.acento}
      titulo={r.nombre}
      detalle={`${r.asunto}${r.upstream ? ` · → ${r.upstream}` : ''}${r.adelante || r.atras ? ` · ↑${r.adelante} ↓${r.atras}` : ''}`}
      lineasDetalle={1}
      alPulsar={() => setHoja({ titulo: r.nombre, acciones: acciones(r) })}
    />
  );
  return (
    <>
      <Boton
        titulo="Rama nueva"
        icono="mas"
        variante="primario"
        onPress={async () => {
          const nombre = await pedirTexto({ titulo: 'Rama nueva', etiqueta: 'Nombre', placeholder: 'feature/…', aceptar: 'Crear y cambiar' });
          if (nombre) await git('crearRama', { nombre, cambiar: true }, `Ahora en «${nombre}».`).then(releer);
        }}
        testID="git-rama-nueva"
      />
      {ramas.isLoading ? <Esqueletos n={5} /> : <Seccion titulo={`Locales · ${locales.length}`}><Grupo>{locales.map(fila)}</Grupo></Seccion>}
      {!!remotas.length && <Seccion titulo={`Remotas · ${remotas.length}`}><Grupo>{remotas.map(fila)}</Grupo></Seccion>}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={!!fusion} alCerrar={() => setFusion(undefined)} titulo={fusion ? `${fusion.origen} → ${fusion.actual}` : ''}>
        {fusion && (
          <>
            <Texto v="pie" tono="suave">
              {fusion.commits} commits nuevos · {fusion.archivos.length} archivos{fusion.truncado ? ' (y más)' : ''}
            </Texto>
            <Grupo>
              {fusion.archivos.map((a) => (
                <Fila
                  key={a.ruta}
                  titulo={a.ruta}
                  mono
                  detalle={a.estado === 'conflicto' ? `${a.conflictos} conflictos · ${resoluciones[a.ruta] ? (resoluciones[a.ruta]!.tipo === 'actual' ? 'queda la actual' : 'queda la de origen') : 'elige una versión'}` : a.estado === 'ambos' ? 'Cambió en las dos: se fusiona solo' : 'Solo cambió en el origen'}
                  derecha={<Texto v="pie" peso="seminegrita" color={a.estado === 'conflicto' ? colores.error : a.estado === 'ambos' ? colores.aviso : colores.ok}>{a.estado === 'conflicto' ? '!' : a.estado === 'ambos' ? '≈' : '+'}</Texto>}
                  alPulsar={
                    a.estado === 'conflicto'
                      ? () =>
                          setHoja({
                            titulo: a.ruta,
                            acciones: [
                              { titulo: `Quedarse con ${fusion.actual} (actual)`, activa: resoluciones[a.ruta]?.tipo === 'actual', alPulsar: () => setResoluciones((r) => ({ ...r, [a.ruta]: { tipo: 'actual' } })) },
                              { titulo: `Quedarse con ${fusion.origen} (origen)`, activa: resoluciones[a.ruta]?.tipo === 'origen', alPulsar: () => setResoluciones((r) => ({ ...r, [a.ruta]: { tipo: 'origen' } })) },
                            ],
                          })
                      : undefined
                  }
                />
              ))}
            </Grupo>
            <Boton titulo="Fusionar" icono="fusion" variante="primario" onPress={() => void aplicarFusion()} />
            <Texto v="nota" tono="tenue">
              Para mezclar línea a línea dentro de un archivo, usa el editor de fusión del PC.
            </Texto>
          </>
        )}
      </Hoja>
    </>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  botones: { flexDirection: 'row', gap: esp.e2, marginTop: esp.e2 },
  margen: { paddingHorizontal: esp.e1 },
});
