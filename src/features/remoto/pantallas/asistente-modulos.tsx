import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, esp, Esqueletos, familias, Fila, Grupo, Hoja, HojaAcciones, Interruptor, Opcion, Pantalla, Pildoras, Punto, Seccion, Segmentado, Tarjeta, Texto, Vacio, type AccionHoja } from '@/diseno';
import type { InfoWorktree } from '@/escritorio/core/agente';
import { COMANDOS_INCLUIDOS, type ComandoUsuario } from '@/escritorio/core/comandos';
import type { InformeEval } from '@/escritorio/core/evals';
import type { EntradaMemoria, TipoMemoria } from '@/escritorio/core/memoria';
import type { ModoAutonomia, NuevaRegla, ReglaPermiso } from '@/escritorio/core/permisos';
import type { ResumenTraza, Span, Traza } from '@/escritorio/core/traza';
import type { CampoCredencial, CredencialPrueba } from '@/escritorio/credenciales';
import type { DatosProyectos } from '@/escritorio/modelos';
import type { Frecuencia, NuevaTareaProgramada, TareaProgramada } from '@/escritorio/programadas';
import { plural } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { haceCuanto } from './equipos-screen';
import { compacto } from './inicio-screen';

function useProyectosPC(id: string, listo: boolean) {
  return useModulo<DatosProyectos>(id, 'proyectos', 'listar', {}, { activo: listo }).data;
}
async function hacerIa<T>(id: string, op: string, entrada: Record<string, unknown>, exito?: string, releer?: () => unknown, modulo = 'ia'): Promise<T | undefined> {
  try {
    const r = await operar<T>(id, modulo, op, entrada, 300_000);
    if (exito) notificar(exito);
    releer?.();
    return r;
  } catch (e) {
    const m = mensajeError(e);
    if (m) notificar(m, 'error');
    return undefined;
  }
}

// ---------------------------------------------------------------- memoria

const TIPOS_MEMORIA: Record<TipoMemoria, string> = { regla: 'Regla', decision: 'Decisión', hecho: 'Hecho' };

/** Memoria de largo plazo del Asistente por proyecto (las reglas se inyectan siempre; decisiones y hechos, si son relevantes). */
export function MemoriaScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const [proyecto, setProyecto] = useState(inicial ?? '');
  const memoria = useModulo<EntradaMemoria[]>(id, 'ia', 'memoriaListar', proyecto ? { proyectoId: proyecto } : {}, { activo: listo });
  const [nueva, setNueva] = useState<{ tipo: TipoMemoria; titulo: string; contenido: string; etiquetas: string }>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const l = Array.isArray(memoria.data) ? memoria.data : [];
  return (
    <Pantalla titulo="Memoria" subtitulo="Lo que el Asistente recuerda entre conversaciones" acciones={<BotonIcono icono="mas" etiqueta="Nueva nota" onPress={() => setNueva({ tipo: 'regla', titulo: '', contenido: '', etiquetas: '' })} />} refrescando={memoria.isRefetching} alRefrescar={() => void memoria.refetch()}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={[{ valor: '', etiqueta: 'Global' }, ...(d?.proyectos ?? []).map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={proyecto} alCambiar={setProyecto} />
      {memoria.isLoading ? (
        <Esqueletos n={4} />
      ) : !l.length ? (
        <Vacio icono="cerebro" titulo="Sin notas" texto="Guarda reglas («usa pnpm»), decisiones y hechos del proyecto: el Asistente los tiene en cuenta." />
      ) : (
        (['regla', 'decision', 'hecho'] as TipoMemoria[]).map((t) =>
          l.some((x) => x.tipo === t) ? (
            <Seccion key={t} titulo={`${TIPOS_MEMORIA[t]}s`}>
              <Grupo>
                {l.filter((x) => x.tipo === t).map((x) => (
                  <Fila key={x.id} titulo={x.titulo} detalle={`${x.contenido}${x.etiquetas.length ? `\n#${x.etiquetas.join(' #')}` : ''}`} lineasDetalle={4} alMantener={() => setHoja({ titulo: x.titulo, acciones: [{ titulo: 'Borrar', icono: 'basura', peligro: true, alPulsar: () => void hacerIa(id, 'memoriaEliminar', { id: x.id, ...(proyecto ? { proyectoId: proyecto } : {}) }, 'Nota borrada.', () => void memoria.refetch()) }] })} />
                ))}
              </Grupo>
            </Seccion>
          ) : null,
        )
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={!!nueva} alCerrar={() => setNueva(undefined)} titulo="Nueva nota de memoria">
        {nueva && (
          <>
            <Segmentado opciones={(Object.keys(TIPOS_MEMORIA) as TipoMemoria[]).map((t) => ({ valor: t, etiqueta: TIPOS_MEMORIA[t] }))} valor={nueva.tipo} alCambiar={(tipo) => setNueva({ ...nueva, tipo })} />
            <Campo etiqueta="Título" value={nueva.titulo} onChangeText={(titulo) => setNueva({ ...nueva, titulo })} />
            <Campo etiqueta="Contenido" value={nueva.contenido} onChangeText={(contenido) => setNueva({ ...nueva, contenido })} multiline style={{ minHeight: 100 }} />
            <Campo etiqueta="Etiquetas (separadas por comas)" value={nueva.etiquetas} onChangeText={(etiquetas) => setNueva({ ...nueva, etiquetas })} autoCapitalize="none" />
            <Boton titulo="Guardar" variante="primario" disabled={!nueva.titulo.trim() || !nueva.contenido.trim()} onPress={() => void hacerIa(id, 'memoriaGuardar', { entrada: { tipo: nueva.tipo, titulo: nueva.titulo.trim(), contenido: nueva.contenido.trim(), etiquetas: nueva.etiquetas.split(',').map((x) => x.trim()).filter(Boolean) }, ...(proyecto ? { proyectoId: proyecto } : {}) }, 'Guardado en la memoria.', () => (void memoria.refetch(), setNueva(undefined)))} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- programadas

const DIAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const frecuenciaTexto = (f: Frecuencia) => (f.tipo === 'intervalo' ? `Cada ${f.horas} h` : `${f.hora} · ${f.dias.length === 7 ? 'todos los días' : f.dias.map((d) => DIAS[d]).join(' ')}`);

/** Tareas programadas: prompts que el Asistente del PC ejecuta solo a una hora (con la app abierta). */
export function ProgramadasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const lista = useModulo<TareaProgramada[]>(id, 'ia', 'programadasListar', {}, { activo: listo, cada: 30_000 });
  const [edit, setEdit] = useState<NuevaTareaProgramada>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const l = Array.isArray(lista.data) ? lista.data : [];
  const releer = () => void lista.refetch();
  const nombreP = (pid: string) => d?.proyectos.find((p) => p.id === pid)?.nombre ?? 'Proyecto';
  return (
    <Pantalla titulo="Tareas programadas" subtitulo="Se ejecutan en el PC sin nadie delante" acciones={<BotonIcono icono="mas" etiqueta="Nueva" onPress={() => setEdit({ nombre: '', proyectoId: d?.proyectos[0]?.id ?? '', prompt: '', frecuencia: { tipo: 'diaria', hora: '09:00', dias: [1, 2, 3, 4, 5] }, autonomia: 'preguntar', activa: true })} disabled={!d?.proyectos.length} />} refrescando={lista.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Aviso tono="info" texto="Sin nadie delante no se puede confirmar nada: en «Preguntar» queda en solo lectura; en «Autónomo» hace todo salvo lo catastrófico." />
      {lista.isLoading ? (
        <Esqueletos n={3} />
      ) : !l.length ? (
        <Vacio icono="reloj" titulo="Sin tareas programadas" texto="Por ejemplo: «revisa las dependencias desactualizadas cada lunes a las 9»." />
      ) : (
        <Grupo>
          {l.map((t) => (
            <Fila
              key={t.id}
              icono="reloj"
              tinte={t.activa ? colores.acento : colores.textoTenue}
              titulo={t.nombre}
              detalle={`${nombreP(t.proyectoId)} · ${frecuenciaTexto(t.frecuencia)} · ${t.autonomia}${t.proxima ? ` · próxima ${new Date(t.proxima).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}${t.ultima ? `\nÚltima: ${t.ultima.estado} · ${t.ultima.resumen}` : ''}`}
              lineasDetalle={4}
              derecha={t.ejecutando ? <Punto color={colores.ok} latido /> : undefined}
              alPulsar={() =>
                setHoja({
                  titulo: t.nombre,
                  acciones: [
                    { titulo: 'Ejecutar ahora', icono: 'play', alPulsar: () => void hacerIa(id, 'programadasEjecutar', { id: t.id }, 'Ejecutando…', releer) },
                    ...(t.ultima?.sesionId ? [{ titulo: 'Ver el último resultado', icono: 'chat' as const, alPulsar: () => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, sesionId: t.ultima!.sesionId!, proyectoId: t.proyectoId } }) }] : []),
                    { titulo: 'Editar', icono: 'lapiz', alPulsar: () => setEdit({ id: t.id, nombre: t.nombre, proyectoId: t.proyectoId, prompt: t.prompt, frecuencia: t.frecuencia, autonomia: t.autonomia, activa: t.activa, ...(t.modelo ? { modelo: t.modelo } : {}) }) },
                    { titulo: t.activa ? 'Pausar' : 'Reanudar', icono: t.activa ? 'pausa' : 'play', alPulsar: () => void hacerIa(id, 'programadasGuardar', { tarea: { id: t.id, nombre: t.nombre, proyectoId: t.proyectoId, prompt: t.prompt, frecuencia: t.frecuencia, autonomia: t.autonomia, activa: !t.activa, ...(t.modelo ? { modelo: t.modelo } : {}) } }, t.activa ? 'Pausada.' : 'Reanudada.', releer) },
                    { titulo: 'Borrar', icono: 'basura', peligro: true, alPulsar: () => void hacerIa(id, 'programadasEliminar', { id: t.id }, 'Borrada.', releer) },
                  ],
                })
              }
            />
          ))}
        </Grupo>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={!!edit} alCerrar={() => setEdit(undefined)} titulo={edit?.id ? 'Editar tarea programada' : 'Nueva tarea programada'}>
        {edit && (
          <>
            <Campo etiqueta="Nombre" value={edit.nombre} onChangeText={(nombre) => setEdit({ ...edit, nombre })} />
            <Pildoras opciones={(d?.proyectos ?? []).map((p) => ({ valor: p.id, etiqueta: p.nombre }))} valor={edit.proyectoId} alCambiar={(proyectoId) => setEdit({ ...edit, proyectoId })} />
            <Campo etiqueta="Qué debe hacer" value={edit.prompt} onChangeText={(prompt) => setEdit({ ...edit, prompt })} multiline style={{ minHeight: 100 }} />
            <Segmentado
              opciones={[
                { valor: 'diaria', etiqueta: 'A una hora' },
                { valor: 'intervalo', etiqueta: 'Cada X horas' },
              ]}
              valor={edit.frecuencia.tipo}
              alCambiar={(tipo) => setEdit({ ...edit, frecuencia: tipo === 'intervalo' ? { tipo, horas: 24 } : { tipo, hora: '09:00', dias: [1, 2, 3, 4, 5] } })}
            />
            {edit.frecuencia.tipo === 'intervalo' ? (
              <Campo etiqueta="Horas (1–168)" value={String(edit.frecuencia.horas)} onChangeText={(t) => setEdit({ ...edit, frecuencia: { tipo: 'intervalo', horas: Math.min(168, Math.max(1, Number(t.replace(/\D/g, '')) || 1)) } })} keyboardType="number-pad" />
            ) : (
              <>
                <Campo etiqueta="Hora (HH:MM)" value={edit.frecuencia.hora} onChangeText={(hora) => setEdit({ ...edit, frecuencia: { ...(edit.frecuencia as Extract<Frecuencia, { tipo: 'diaria' }>), hora } })} keyboardType="numbers-and-punctuation" mono />
                <View style={estilos.dias}>
                  {DIAS.map((dia, i) => {
                    const f = edit.frecuencia as Extract<Frecuencia, { tipo: 'diaria' }>;
                    const sel = f.dias.includes(i);
                    return <Chip key={i} texto={dia} activo={sel} alPulsar={() => setEdit({ ...edit, frecuencia: { ...f, dias: sel ? f.dias.filter((x) => x !== i) : [...f.dias, i].sort() } })} />;
                  })}
                </View>
              </>
            )}
            <Segmentado
              opciones={[
                { valor: 'preguntar', etiqueta: 'Preguntar' },
                { valor: 'ediciones', etiqueta: 'Ediciones' },
                { valor: 'autonomo', etiqueta: 'Autónomo' },
              ]}
              valor={edit.autonomia}
              alCambiar={(autonomia: ModoAutonomia) => setEdit({ ...edit, autonomia })}
            />
            <Opcion titulo="Activa" valor={edit.activa} alCambiar={(activa) => setEdit({ ...edit, activa })} />
            <Boton titulo="Guardar" variante="primario" disabled={!edit.nombre.trim() || !edit.prompt.trim() || !edit.proyectoId} onPress={() => void hacerIa(id, 'programadasGuardar', { tarea: { ...edit, nombre: edit.nombre.trim(), prompt: edit.prompt.trim() } }, 'Guardada.', () => (releer(), setEdit(undefined)))} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- comandos «/»

/** Comandos «/» del Asistente: los incluidos y los tuyos (globales o del proyecto), de tipo prompt o ejecutable. */
export function ComandosScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const [ambito, setAmbito] = useState(inicial ?? '');
  const lista = useModulo<ComandoUsuario[]>(id, 'ia', 'comandosListar', ambito ? { ambito } : {}, { activo: listo });
  const [edit, setEdit] = useState<ComandoUsuario & { linea?: string; nuevo?: boolean }>();
  const l = Array.isArray(lista.data) ? lista.data : [];
  const releer = () => void lista.refetch();
  return (
    <Pantalla titulo="Comandos «/»" subtitulo="Escríbelos en el chat del Asistente" acciones={<BotonIcono icono="mas" etiqueta="Nuevo comando" onPress={() => setEdit({ nombre: '', descripcion: '', tipo: 'prompt', plantilla: '', nuevo: true })} />} refrescando={lista.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={[{ valor: '', etiqueta: 'Globales' }, ...(d?.proyectos ?? []).map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={ambito} alCambiar={setAmbito} />
      <Seccion titulo="Tuyos">
        {lista.isLoading ? (
          <Esqueletos n={3} />
        ) : l.length ? (
          <Grupo>
            {l.map((c) => (
              <Fila key={c.nombre} icono={c.tipo === 'ejecutable' ? 'terminal' : 'chispa'} titulo={`/${c.nombre}`} detalle={`${c.descripcion}${c.tipo === 'ejecutable' ? `\n$ ${(c.comando ?? []).join(' ')}` : ''}`} lineasDetalle={3} ir alPulsar={() => setEdit({ ...c, linea: (c.comando ?? []).join(' ') })} />
            ))}
          </Grupo>
        ) : (
          <Texto v="nota" tono="tenue">
            Aún no tienes comandos {ambito ? 'en este proyecto' : 'globales'}.
          </Texto>
        )}
      </Seccion>
      <Seccion titulo="Incluidos">
        <Grupo>
          {COMANDOS_INCLUIDOS.map((c) => (
            <Fila key={c.nombre} icono="info" tinte={colores.textoSuave} titulo={`/${c.nombre}`} detalle={`${c.descripcion}${'uso' in c ? ` · ${c.uso}` : ''}`} />
          ))}
        </Grupo>
      </Seccion>
      <Hoja visible={!!edit} alCerrar={() => setEdit(undefined)} titulo={edit?.nuevo ? 'Nuevo comando' : `/${edit?.nombre}`}>
        {edit && (
          <>
            <Campo etiqueta="Nombre" value={edit.nombre} onChangeText={(nombre) => setEdit({ ...edit, nombre: nombre.toLowerCase().replace(/[^a-z0-9_-]/g, '') })} editable={!!edit.nuevo} autoCapitalize="none" mono />
            <Campo etiqueta="Descripción" value={edit.descripcion} onChangeText={(descripcion) => setEdit({ ...edit, descripcion })} />
            <Segmentado
              opciones={[
                { valor: 'prompt', etiqueta: 'Prompt' },
                { valor: 'ejecutable', etiqueta: 'Ejecutable' },
              ]}
              valor={edit.tipo}
              alCambiar={(tipo) => setEdit({ ...edit, tipo })}
            />
            {edit.tipo === 'prompt' ? (
              <Campo etiqueta="Plantilla" value={edit.plantilla ?? ''} onChangeText={(plantilla) => setEdit({ ...edit, plantilla })} multiline style={{ minHeight: 110 }} ayuda="$ARGUMENTOS = lo que escribas detrás del comando." />
            ) : (
              <>
                <Campo etiqueta="Programa y argumentos fijos" value={edit.linea ?? ''} onChangeText={(linea) => setEdit({ ...edit, linea })} placeholder="pnpm test" autoCapitalize="none" mono />
                <Opcion titulo="Admite argumentos extra" valor={!!edit.argumentos} alCambiar={(argumentos) => setEdit({ ...edit, argumentos })} />
                <Opcion titulo="No pedir confirmación" detalle="Nunca para lo destructivo" valor={!!edit.permitido} alCambiar={(permitido) => setEdit({ ...edit, permitido })} />
              </>
            )}
            <Boton
              titulo="Guardar"
              variante="primario"
              disabled={!edit.nombre || !edit.descripcion.trim() || (edit.tipo === 'prompt' ? !edit.plantilla?.trim() : !edit.linea?.trim())}
              onPress={() => {
                const { linea, nuevo: _n, ...c } = edit;
                const comando: ComandoUsuario = edit.tipo === 'prompt' ? { nombre: c.nombre, descripcion: c.descripcion.trim(), tipo: 'prompt', plantilla: c.plantilla!.trim() } : { nombre: c.nombre, descripcion: c.descripcion.trim(), tipo: 'ejecutable', comando: (linea ?? '').trim().split(/\s+/), argumentos: !!c.argumentos, permitido: !!c.permitido };
                void hacerIa(id, 'comandosGuardar', { comando, ...(ambito ? { ambito } : {}) }, 'Comando guardado.', () => (releer(), setEdit(undefined)));
              }}
            />
            {!edit.nuevo && <Boton titulo="Borrar el comando" variante="peligroSuave" onPress={() => void hacerIa(id, 'comandosEliminar', { nombre: edit.nombre, ...(ambito ? { ambito } : {}) }, 'Comando borrado.', () => (releer(), setEdit(undefined)))} />}
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- permisos

/** Reglas guardadas de lo que el Asistente puede (o no) hacer sin preguntar, globales o por proyecto. */
export function PermisosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const [ambito, setAmbito] = useState('');
  const reglas = useModulo<ReglaPermiso[]>(id, 'ia', 'permisosListar', ambito ? { ambito } : {}, { activo: listo });
  const [nueva, setNueva] = useState<NuevaRegla>();
  const l = Array.isArray(reglas.data) ? reglas.data : [];
  const releer = () => void reglas.refetch();
  return (
    <Pantalla titulo="Permisos" subtitulo="Lo destructivo y los guardrails siguen preguntando" acciones={<BotonIcono icono="mas" etiqueta="Nueva regla" onPress={() => setNueva({ tipo: 'comando', patron: '', accion: 'permitir' })} />} refrescando={reglas.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={[{ valor: '', etiqueta: 'Globales' }, ...(d?.proyectos ?? []).map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={ambito} alCambiar={setAmbito} />
      {reglas.isLoading ? (
        <Esqueletos n={3} />
      ) : !l.length ? (
        <Vacio icono="escudo" titulo="Sin reglas" texto="Cuando apruebas «siempre» en una confirmación, la regla aparece aquí." />
      ) : (
        <Grupo>
          {l.map((r) => (
            <Fila key={r.id} icono={r.accion === 'permitir' ? 'check' : 'cerrar'} tinte={r.accion === 'permitir' ? colores.ok : colores.error} titulo={r.patron} mono detalle={`${r.tipo === 'comando' ? 'Comando' : 'Herramienta'} · ${r.accion} · ${haceCuanto(r.creada)}`} derecha={<BotonIcono icono="basura" etiqueta="Quitar la regla" fondo={false} color={colores.textoTenue} onPress={() => void hacerIa(id, 'permisosEliminar', { id: r.id, ...(ambito ? { ambito } : {}) }, 'Regla quitada.', releer)} />} />
          ))}
        </Grupo>
      )}
      <Hoja visible={!!nueva} alCerrar={() => setNueva(undefined)} titulo="Nueva regla">
        {nueva && (
          <>
            <Segmentado
              opciones={[
                { valor: 'comando', etiqueta: 'Comando' },
                { valor: 'herramienta', etiqueta: 'Herramienta' },
              ]}
              valor={nueva.tipo}
              alCambiar={(tipo) => setNueva({ ...nueva, tipo })}
            />
            <Campo etiqueta="Patrón" value={nueva.patron} onChangeText={(patron) => setNueva({ ...nueva, patron })} placeholder={nueva.tipo === 'comando' ? 'pnpm test, git commit *' : 'mcp__db__*'} autoCapitalize="none" mono />
            <Segmentado
              opciones={[
                { valor: 'permitir', etiqueta: 'Permitir' },
                { valor: 'denegar', etiqueta: 'Denegar' },
              ]}
              valor={nueva.accion}
              alCambiar={(accion) => setNueva({ ...nueva, accion })}
            />
            <Boton titulo="Guardar" variante="primario" disabled={!nueva.patron.trim()} onPress={() => void hacerIa(id, 'permisosAgregar', { regla: { ...nueva, patron: nueva.patron.trim() }, ...(ambito ? { ambito } : {}) }, 'Regla guardada.', () => (releer(), setNueva(undefined)))} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- credenciales de prueba

/** Credenciales de prueba (usuarios y contraseñas de tus apps en desarrollo) por proyecto o grupo, para que el Asistente pruebe. */
export function CredencialesScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const opciones = useMemo(() => [...(d?.proyectos ?? []).map((p) => ({ valor: `proyecto:${p.id}`, etiqueta: p.nombre })), ...(d?.grupos ?? []).map((g) => ({ valor: `grupo:${g.id}`, etiqueta: `Grupo ${g.nombre}` }))], [d]);
  const [sel, setSel] = useState(inicial ? `proyecto:${inicial}` : '');
  const valor = sel || opciones[0]?.valor || '';
  const [tipo, aid] = valor.split(':') as ['proyecto' | 'grupo', string];
  const lista = useModulo<CredencialPrueba[]>(id, 'credenciales', 'listar', { ambito: { tipo, id: aid } }, { activo: listo && !!aid });
  const [edit, setEdit] = useState<{ id?: string; nombre: string; notas: string; campos: CampoCredencial[] }>();
  const [ver, setVer] = useState<Set<string>>(new Set());
  const l = Array.isArray(lista.data) ? lista.data : [];
  const releer = () => void lista.refetch();
  return (
    <Pantalla titulo="Credenciales de prueba" subtitulo="Cifradas en el PC; el Asistente las pide con tu contraseña" acciones={<BotonIcono icono="mas" etiqueta="Nueva" onPress={() => setEdit({ nombre: '', notas: '', campos: [{ clave: 'usuario', valor: '' }, { clave: 'contraseña', valor: '', secreto: true }] })} disabled={!aid} />} refrescando={lista.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={opciones} valor={valor} alCambiar={setSel} />
      {lista.isLoading ? (
        <Esqueletos n={3} />
      ) : !l.length ? (
        <Vacio icono="llave" titulo="Sin credenciales" texto="Guarda aquí los usuarios de prueba de tu app (admin, cliente…) para que el Asistente pueda entrar a probarla." />
      ) : (
        l.map((c) => (
          <Tarjeta key={c.id}>
            <View style={estilos.fila}>
              <Texto v="destacado" style={{ flex: 1 }}>
                {c.nombre}
              </Texto>
              <BotonIcono icono={ver.has(c.id) ? 'ojoNo' : 'ojo'} etiqueta="Ver valores" fondo={false} onPress={() => setVer((s) => (s.has(c.id) ? new Set([...s].filter((x) => x !== c.id)) : new Set([...s, c.id])))} />
              <BotonIcono icono="lapiz" etiqueta="Editar" fondo={false} onPress={() => setEdit({ id: c.id, nombre: c.nombre, notas: c.notas ?? '', campos: c.campos })} />
            </View>
            {c.campos.map((f) => (
              <View key={f.clave} style={estilos.fila}>
                <Texto v="nota" tono="tenue" style={{ width: 110 }}>
                  {f.clave}
                </Texto>
                <Text selectable style={estilos.valor}>
                  {f.secreto && !ver.has(c.id) ? '••••••••' : f.valor}
                </Text>
              </View>
            ))}
            {!!c.notas && (
              <Texto v="nota" tono="suave">
                {c.notas}
              </Texto>
            )}
          </Tarjeta>
        ))
      )}
      <Hoja visible={!!edit} alCerrar={() => setEdit(undefined)} titulo={edit?.id ? 'Editar credencial' : 'Nueva credencial'}>
        {edit && (
          <>
            <Campo etiqueta="Nombre" value={edit.nombre} onChangeText={(nombre) => setEdit({ ...edit, nombre })} placeholder="admin, cliente de prueba…" />
            {edit.campos.map((f, i) => (
              <View key={i} style={estilos.fila}>
                <Campo value={f.clave} onChangeText={(clave) => setEdit({ ...edit, campos: edit.campos.map((x, j) => (j === i ? { ...x, clave } : x)) })} placeholder="campo" autoCapitalize="none" contenedor={{ flex: 1 }} />
                <Campo value={f.valor} onChangeText={(v) => setEdit({ ...edit, campos: edit.campos.map((x, j) => (j === i ? { ...x, valor: v } : x)) })} placeholder="valor" autoCapitalize="none" secureTextEntry={f.secreto} revelable contenedor={{ flex: 1.3 }} />
                <Interruptor valor={!!f.secreto} alCambiar={(secreto) => setEdit({ ...edit, campos: edit.campos.map((x, j) => (j === i ? { ...x, secreto } : x)) })} />
              </View>
            ))}
            <Boton titulo="Añadir campo" icono="mas" compacto onPress={() => setEdit({ ...edit, campos: [...edit.campos, { clave: '', valor: '' }] })} />
            <Campo etiqueta="Notas" value={edit.notas} onChangeText={(notas) => setEdit({ ...edit, notas })} multiline />
            <Boton titulo="Guardar" variante="primario" disabled={!edit.nombre.trim()} onPress={() => void hacerIa(id, 'guardar', { ambito: { tipo, id: aid }, credencial: { ...(edit.id ? { id: edit.id } : {}), nombre: edit.nombre.trim(), ...(edit.notas.trim() ? { notas: edit.notas.trim() } : {}), campos: edit.campos.filter((f) => f.clave.trim()) } }, 'Credencial guardada.', () => (releer(), setEdit(undefined)), 'credenciales')} />
            {!!edit.id && <Boton titulo="Borrar" variante="peligroSuave" onPress={() => void hacerIa(id, 'eliminar', { ambito: { tipo, id: aid }, id: edit.id }, 'Credencial borrada.', () => (releer(), setEdit(undefined)), 'credenciales')} />}
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- ramas aisladas (worktrees)

/** Ramas aisladas del Asistente (git worktrees del modo Flujo o de «Aislar en rama git»): integrar o descartar. */
export function RamasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const d = useProyectosPC(id, listo);
  const [proyecto, setProyecto] = useState('');
  const pid = proyecto || d?.proyectos[0]?.id || '';
  const lista = useModulo<InfoWorktree[]>(id, 'ia', 'worktreesListar', { proyectoId: pid }, { activo: listo && !!pid });
  const l = Array.isArray(lista.data) ? lista.data : [];
  const releer = () => void lista.refetch();
  return (
    <Pantalla titulo="Ramas aisladas" subtitulo="Trabajo del Asistente fuera de tu carpeta" refrescando={lista.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={(d?.proyectos ?? []).map((p) => ({ valor: p.id, etiqueta: p.nombre }))} valor={pid} alCambiar={setProyecto} />
      {lista.isLoading ? (
        <Esqueletos n={2} />
      ) : !l.length ? (
        <Vacio icono="fusion" titulo="Sin ramas aisladas" texto="Aparecen cuando el Asistente trabaja en modo Flujo o con «Aislar en rama git»." />
      ) : (
        <Grupo>
          {l.map((w) => (
            <Fila
              key={w.id}
              icono="fusion"
              titulo={w.rama}
              detalle={w.ruta}
              mono
              derecha={
                <View style={{ flexDirection: 'row', gap: esp.e2 }}>
                  <Boton titulo="Integrar" compacto variante="primario" onPress={() => void hacerIa(id, 'worktreePublicar', { proyectoId: pid, id: w.id }, 'Cambios integrados.', releer)} />
                  <Boton titulo="Descartar" compacto variante="peligroSuave" onPress={() => void hacerIa(id, 'worktreeDescartar', { proyectoId: pid, id: w.id }, 'Rama descartada.', releer)} />
                </View>
              }
            />
          ))}
        </Grupo>
      )}
    </Pantalla>
  );
}

// ---------------------------------------------------------------- trazas

function SpanVista({ s, profundidad }: { s: Span; profundidad: number }) {
  return (
    <View style={[estilos.span, { marginLeft: profundidad * 12, borderLeftColor: s.estado === 'error' ? colores.error : s.tipo === 'llm' ? colores.violeta : s.tipo === 'herramienta' ? colores.acento : colores.bordeFuerte }]}>
      <Texto v="pie" peso="medio">
        {s.tipo} · {s.nombre} {s.duracionMs !== undefined ? `· ${s.duracionMs} ms` : ''}
        {s.uso ? ` · ${compacto(s.uso.tokensEntrada)}/${compacto(s.uso.tokensSalida)}` : ''}
      </Texto>
      {!!s.entrada && (
        <Texto v="codigo" tono="suave" numberOfLines={3}>
          {s.entrada}
        </Texto>
      )}
      {!!s.salida && (
        <Texto v="codigo" tono="tenue" numberOfLines={3}>
          → {s.salida}
        </Texto>
      )}
    </View>
  );
}

/** Trazas: qué hizo cada ejecución del Asistente, paso a paso (llamadas al modelo, herramientas, subagentes) y lo que gastó. */
export function TrazasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const lista = useModulo<ResumenTraza[]>(id, 'ia', 'trazasListar', { limite: 60 }, { activo: listo });
  const [traza, setTraza] = useState<Traza>();
  const l = Array.isArray(lista.data) ? lista.data : [];
  const abrir = async (t: ResumenTraza) => setTraza(await hacerIa<Traza>(id, 'trazaObtener', { id: t.id }));
  const arbol = (t: Traza) => {
    const hijos = new Map<string | undefined, Span[]>();
    for (const s of t.spans) hijos.set(s.padre, [...(hijos.get(s.padre) ?? []), s]);
    const out: { s: Span; p: number }[] = [];
    const recorrer = (padre: string | undefined, p: number) => {
      for (const s of hijos.get(padre) ?? []) {
        out.push({ s, p });
        if (out.length < 300) recorrer(s.id, p + 1);
      }
    };
    recorrer(undefined, 0);
    return out;
  };
  return (
    <Pantalla titulo="Trazas" subtitulo="Ejecuciones del Asistente paso a paso" refrescando={lista.isRefetching} alRefrescar={() => void lista.refetch()}>
      <AvisoEquipo id={id} />
      {lista.isLoading ? (
        <Esqueletos n={5} />
      ) : !l.length ? (
        <Vacio icono="actividad" titulo="Sin trazas" />
      ) : (
        <Grupo>
          {l.map((t) => (
            <Fila key={t.id} icono="actividad" tinte={t.estado === 'error' ? colores.error : t.estado === 'completado' ? colores.ok : colores.aviso} titulo={t.prompt || t.agente} detalle={`${t.modo} · ${t.estado} · ${plural(t.llamadasLlm, 'llamada')} · ${plural(t.herramientas, 'herramienta')}${t.errores ? ` · ${t.errores} errores` : ''} · ${compacto(t.uso.tokensEntrada + t.uso.tokensSalida)} tokens · ${haceCuanto(new Date(t.inicio).toISOString())}`} lineasDetalle={3} ir alPulsar={() => void abrir(t)} />
          ))}
        </Grupo>
      )}
      <Hoja visible={!!traza} alCerrar={() => setTraza(undefined)} titulo={traza ? traza.prompt.slice(0, 80) : ''}>
        {traza && (
          <>
            <Texto v="nota" tono="suave">
              {traza.agente} · {traza.estado} · {traza.duracionMs ?? '?'} ms · {compacto(traza.uso.tokensEntrada)} entrada / {compacto(traza.uso.tokensSalida)} salida{traza.truncada ? ' · recortada' : ''}
            </Texto>
            {arbol(traza).map(({ s, p }) => (
              <SpanVista key={s.id} s={s} profundidad={p} />
            ))}
            <Boton titulo="Borrar la traza" variante="peligroSuave" onPress={() => void hacerIa(id, 'trazaEliminar', { id: traza.id }, 'Traza borrada.', () => (setTraza(undefined), void lista.refetch()))} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

// ---------------------------------------------------------------- evals

/** Evals: suites de evaluación del Asistente (aserciones + juez), su última ejecución y los informes. Consume tokens. */
export function EvalsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const suites = useModulo<{ id: string; descripcion: string; casos?: number; umbral?: number }[]>(id, 'ia', 'evalsSuites', {}, { activo: listo });
  const [suite, setSuite] = useState<string>();
  const informes = useModulo<InformeEval[]>(id, 'ia', 'evalsInformes', { suiteId: suite }, { activo: listo && !!suite });
  const [ejecutando, setEjecutando] = useState(false);
  const l = Array.isArray(suites.data) ? suites.data : [];
  const ult = Array.isArray(informes.data) ? informes.data[0] : undefined;
  return (
    <Pantalla titulo="Evals" subtitulo="Mide si el Asistente sigue haciéndolo bien" refrescando={suites.isRefetching} alRefrescar={() => void suites.refetch()}>
      <AvisoEquipo id={id} />
      {suites.isLoading ? (
        <Esqueletos n={3} />
      ) : !l.length ? (
        <Vacio icono="evals" titulo="Sin suites" texto="Las suites viven en la carpeta evals/ del PC." />
      ) : (
        <Grupo>
          {l.map((s) => (
            <Fila key={s.id} icono="evals" titulo={s.id} detalle={s.descripcion} valor={suite === s.id ? 'elegida' : undefined} alPulsar={() => setSuite(s.id)} />
          ))}
        </Grupo>
      )}
      {!!suite && (
        <>
          <Boton
            titulo={ejecutando ? 'Ejecutando… (puede tardar)' : `Ejecutar «${suite}»`}
            icono="play"
            variante="primario"
            cargando={ejecutando}
            onPress={async () => {
              setEjecutando(true);
              await hacerIa(id, 'evalsEjecutar', { suiteId: suite }, 'Eval terminada.', () => void informes.refetch());
              setEjecutando(false);
            }}
          />
          {ult && (
            <Tarjeta tono={ult.superaUmbral ? 'ok' : 'error'}>
              <Texto v="destacado">
                {ult.pasan}/{ult.total} pasan · {Math.round(ult.tasa * 100)}% (umbral {Math.round(ult.umbral * 100)}%)
              </Texto>
              <Texto v="nota" tono="suave">
                {new Date(ult.fecha).toLocaleString()} · {ult.modelo ?? 'modelo por defecto'} · {compacto(ult.uso.tokensEntrada + ult.uso.tokensSalida)} tokens
              </Texto>
            </Tarjeta>
          )}
          {ult && (
            <Grupo>
              {ult.casos.map((c) => (
                <Fila key={c.id} icono={c.pasa ? 'check' : 'cerrar'} tinte={c.pasa ? colores.ok : colores.error} titulo={c.descripcion || c.id} detalle={c.error ?? c.aserciones.filter((a) => !a.ok).map((a) => `${a.tipo}: ${a.detalle}`).join('\n')} lineasDetalle={4} />
              ))}
            </Grupo>
          )}
          {(informes.data?.length ?? 0) > 1 && (
            <Seccion titulo="Informes anteriores">
              <Grupo>
                {informes.data!.slice(1, 10).map((i) => (
                  <Fila key={i.fecha} titulo={`${Math.round(i.tasa * 100)}% · ${i.pasan}/${i.total}`} detalle={new Date(i.fecha).toLocaleString()} />
                ))}
              </Grupo>
            </Seccion>
          )}
        </>
      )}
      <Aviso tono="info" texto="Las evals usan el modelo de verdad y consumen tokens de tu cuenta." />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  dias: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2 },
  valor: { flex: 1, fontFamily: familias.mono, fontSize: 13, color: colores.texto },
  span: { borderLeftWidth: 2, paddingLeft: esp.e2, paddingVertical: 4, gap: 2 },
});
