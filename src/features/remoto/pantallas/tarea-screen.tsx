import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Aviso, BotonIcono, Cargando, Chip, colores, esp, Fila, Grupo, haptica, HojaAcciones, Icono, Pantalla, Pildoras, Pulsable, Seccion, Segmentado, Tarjeta, Texto, type AccionHoja } from '@/diseno';
import { COLORES_TAREA, NOMBRE_RESPONSABLE, PRIORIDADES, type DetalleTarea, type EstadoTarea, type ItemLista, type ParcheTarea, type Prioridad, type Tarea } from '@/escritorio/tareas';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { cambiarEstado, COLOR_TARJETA, NOMBRE_PRIORIDAD } from './tareas-screen';

const fecha = (ms: number) => new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const aFecha = (texto: string): number | null | undefined => {
  if (!texto.trim()) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto.trim());
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59);
  return Number.isNaN(d.getTime()) ? undefined : d.getTime();
};
const iso = (ms?: number) => (ms ? new Date(ms).toISOString().slice(0, 10) : '');

/** Una tarea del tablero con todo lo que tiene en el escritorio (`TareaDetalle`): campos, listas, dependencias, comentarios y actividad. */
export function TareaScreen() {
  const { id, tarea: tareaId } = useLocalSearchParams<{ id: string; tarea: string }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const detalle = useModulo<DetalleTarea>(id, 'tareas', 'obtener', { tarea: tareaId }, { activo: listo, mantener: true });
  const estados = useModulo<EstadoTarea[]>(id, 'tareas', 'estados', {}, { activo: listo });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const d = detalle.data;
  const t = d?.tarea;
  const ests = Array.isArray(estados.data) ? estados.data : [];

  const hacer = async (op: string, entrada: Record<string, unknown>, exito?: string) => {
    try {
      await operar<Tarea>(id, 'tareas', op, { tarea: tareaId, ...entrada });
      if (exito) notificar(exito);
      void detalle.refetch();
      return true;
    } catch (e) {
      const m = mensajeError(e) ?? '';
      if (/motivo/i.test(m) && op === 'editar') {
        const motivo = await pedirTexto({ titulo: 'Motivo del cambio', etiqueta: 'Motivo', aceptar: 'Guardar' });
        if (motivo) return hacer(op, { ...entrada, motivo }, exito);
      } else if (m) notificar(m, 'error');
      return false;
    }
  };
  const editar = (parche: ParcheTarea, exito?: string) => hacer('editar', { parche }, exito);
  const editarTexto = async (campo: 'titulo' | 'descripcion' | 'notasTecnicas' | 'hito', titulo: string, multilinea = false) => {
    const v = await pedirTexto({ titulo, etiqueta: titulo, inicial: (t?.[campo] as string | undefined) ?? '', aceptar: 'Guardar', multilinea });
    if (v !== undefined) await editar({ [campo]: v } as ParcheTarea, 'Guardado.');
  };
  const item = (lista: 'criterios' | 'checklist', accion: 'anadir' | 'marcar' | 'quitar' | 'editar', extra: Record<string, unknown>) => hacer('item', { lista, accion, ...extra });

  const listaItems = (lista: 'criterios' | 'checklist', items: ItemLista[], titulo: string) => (
    <Seccion
      titulo={`${titulo} · ${items.filter((i) => i.hecho).length}/${items.length}`}
      accion="Añadir"
      alAccion={async () => {
        const texto = await pedirTexto({ titulo: `Añadir a ${titulo.toLowerCase()}`, etiqueta: 'Texto', aceptar: 'Añadir' });
        if (texto) await item(lista, 'anadir', { texto });
      }}>
      {items.length ? (
        <Grupo>
          {items.map((i) => (
            <Fila
              key={i.id}
              titulo={i.texto}
              derecha={
                <Pulsable
                  onPress={() => {
                    haptica.seleccion();
                    void item(lista, 'marcar', { itemId: i.id, hecho: !i.hecho });
                  }}
                  hitSlop={8}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: i.hecho }}
                  style={[estilos.check, i.hecho && { backgroundColor: colores.ok, borderColor: colores.ok }]}>
                  {i.hecho && <Icono nombre="check" tam={14} color="#03140d" grosor={3} />}
                </Pulsable>
              }
              alMantener={() =>
                setHoja({
                  titulo: i.texto,
                  acciones: [
                    {
                      titulo: 'Editar',
                      icono: 'lapiz',
                      alPulsar: async () => {
                        const texto = await pedirTexto({ titulo: 'Editar', etiqueta: 'Texto', inicial: i.texto, aceptar: 'Guardar' });
                        if (texto && texto !== i.texto) await item(lista, 'editar', { itemId: i.id, texto });
                      },
                    },
                    { titulo: 'Quitar', icono: 'basura', peligro: true, alPulsar: () => void item(lista, 'quitar', { itemId: i.id }) },
                  ],
                })
              }
            />
          ))}
        </Grupo>
      ) : (
        <Texto v="nota" tono="tenue" style={{ paddingHorizontal: esp.e1 }}>
          Ninguno todavía.
        </Texto>
      )}
    </Seccion>
  );

  const menu = () =>
    t &&
    setHoja({
      titulo: `#${t.numero} ${t.titulo}`,
      acciones: [
        { titulo: 'Cambiar título', icono: 'lapiz', alPulsar: () => void editarTexto('titulo', 'Título') },
        { titulo: 'Pedírsela al Asistente', detalle: 'Abre una conversación en su proyecto con la tarea', icono: 'chispa', alPulsar: () => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, ...(t.proyectoId ? { proyectoId: t.proyectoId } : {}), texto: `Trabaja en la tarea #${t.numero}: ${t.titulo}` } }) },
        {
          titulo: 'Borrar la tarea',
          icono: 'basura',
          peligro: true,
          alPulsar: async () => {
            try {
              await operar(id, 'tareas', 'eliminar', { tarea: t.id });
              notificar(`Tarea #${t.numero} borrada.`);
              router.back();
            } catch (e) {
              const m = mensajeError(e);
              if (m) notificar(m, 'error');
            }
          },
        },
      ],
    });

  if (!t)
    return (
      <Pantalla titulo="Tarea">
        <AvisoEquipo id={id} />
        {detalle.error ? <Aviso texto={mensajeError(detalle.error) ?? 'Error'} /> : <Cargando />}
      </Pantalla>
    );

  const estado = ests.find((e) => e.id === t.estado);
  return (
    <Pantalla
      titulo={`#${t.numero} ${t.titulo}`}
      subtitulo={`${estado?.nombre ?? t.estado} · actualizada ${fecha(t.actualizada)}`}
      acciones={<BotonIcono icono="puntos" etiqueta="Opciones de la tarea" onPress={menu} testID="tarea-menu" />}
      refrescando={detalle.isRefetching}
      alRefrescar={() => void detalle.refetch()}>
      <AvisoEquipo id={id} />
      {!!d.bloqueadaPor.length && <Aviso tono="aviso" texto={`Espera a ${d.bloqueadaPor.map((b) => `#${b.numero} ${b.titulo}`).join(', ')}`} />}

      <Tarjeta>
        <Texto v="micro" tono="tenue">
          Estado
        </Texto>
        <Pildoras opciones={ests.map((e) => ({ valor: e.id, etiqueta: e.nombre }))} valor={t.estado} alCambiar={(v) => { const e = ests.find((x) => x.id === v); if (e) void cambiarEstado(id, t, e).then(() => void detalle.refetch()); }} />
        <Texto v="micro" tono="tenue" style={{ marginTop: esp.e2 }}>
          Prioridad
        </Texto>
        <Segmentado opciones={PRIORIDADES.map((p) => ({ valor: p, etiqueta: NOMBRE_PRIORIDAD[p] }))} valor={t.prioridad} alCambiar={(p: Prioridad) => void editar({ prioridad: p })} />
        <Texto v="micro" tono="tenue" style={{ marginTop: esp.e2 }}>
          Responsable
        </Texto>
        <Segmentado
          opciones={[
            { valor: '', etiqueta: 'Sin asignar' },
            { valor: 'usuario', etiqueta: NOMBRE_RESPONSABLE.usuario },
            { valor: 'ia', etiqueta: NOMBRE_RESPONSABLE.ia },
          ]}
          valor={t.responsable ?? ''}
          alCambiar={(r) => void editar({ responsable: r ? (r as 'usuario' | 'ia') : null })}
        />
      </Tarjeta>

      <Seccion titulo="Descripción" accion="Editar" alAccion={() => void editarTexto('descripcion', 'Descripción', true)}>
        <Tarjeta>
          <Texto v="pie" tono={t.descripcion ? 'texto' : 'tenue'} selectable>
            {t.descripcion || 'Sin descripción.'}
          </Texto>
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Detalles">
        <Grupo>
          <Fila
            icono="carpeta"
            titulo="Proyecto"
            valor={proyectos.find((p) => p.id === t.proyectoId)?.nombre ?? 'Sin proyecto'}
            alPulsar={() =>
              setHoja({
                titulo: 'Proyecto de la tarea',
                acciones: [
                  { titulo: 'Sin proyecto', activa: !t.proyectoId, alPulsar: () => void editar({ proyectoId: null }) },
                  ...proyectos.map((p) => ({ titulo: p.nombre, activa: p.id === t.proyectoId, alPulsar: () => void editar({ proyectoId: p.id }) })),
                ],
              })
            }
          />
          <Fila icono="etiqueta" titulo="Hito" valor={t.hito || '—'} alPulsar={() => void editarTexto('hito', 'Hito, sprint o versión')} />
          <Fila
            icono="evals"
            titulo="Estimación"
            valor={t.estimacion !== undefined ? `${t.estimacion} pts` : '—'}
            alPulsar={async () => {
              const v = await pedirTexto({ titulo: 'Estimación', etiqueta: 'Puntos (0–999, vacío = sin estimar)', inicial: t.estimacion !== undefined ? String(t.estimacion) : '', aceptar: 'Guardar' });
              if (v !== undefined) await editar({ estimacion: v.trim() ? Math.min(999, Math.max(0, Number(v.replace(/\D/g, '')) || 0)) : null });
            }}
          />
          <Fila
            icono="reloj"
            titulo="Vence"
            valor={t.vence ? new Date(t.vence).toLocaleDateString() : '—'}
            alPulsar={async () => {
              const v = await pedirTexto({ titulo: 'Fecha de vencimiento', etiqueta: 'AAAA-MM-DD (vacío = sin fecha)', inicial: iso(t.vence), aceptar: 'Guardar', mono: true });
              if (v === undefined) return;
              const f = aFecha(v);
              if (f === undefined) return notificar('Usa el formato AAAA-MM-DD.', 'error');
              await editar({ vence: f });
            }}
          />
          <Fila
            icono="etiqueta"
            titulo="Etiquetas"
            valor={t.etiquetas.length ? t.etiquetas.join(', ') : '—'}
            alPulsar={async () => {
              const v = await pedirTexto({ titulo: 'Etiquetas', etiqueta: 'Separadas por comas', inicial: t.etiquetas.join(', '), aceptar: 'Guardar' });
              if (v !== undefined) await editar({ etiquetas: v.split(',').map((x) => x.trim()).filter(Boolean) });
            }}
          />
        </Grupo>
        <Pildoras opciones={[{ valor: '', etiqueta: 'Sin color' }, ...COLORES_TAREA.map((c) => ({ valor: c, etiqueta: c[0]!.toUpperCase() + c.slice(1) }))]} valor={t.color ?? ''} alCambiar={(c) => void editar({ color: c ? (c as (typeof COLORES_TAREA)[number]) : null })} />
        {!!t.color && <View style={[estilos.color, { backgroundColor: COLOR_TARJETA[t.color] }]} />}
      </Seccion>

      {listaItems('criterios', t.criterios, 'Criterios de aceptación')}
      {listaItems('checklist', t.checklist, 'Subtareas')}

      <Seccion
        titulo="Dependencias"
        accion="Editar"
        alAccion={async () => {
          const v = await pedirTexto({ titulo: 'Depende de', etiqueta: 'Números de tarea separados por comas (#3, #7)', inicial: d.bloqueadaPor.map((b) => `#${b.numero}`).join(', '), aceptar: 'Guardar' });
          if (v !== undefined) await hacer('dependencias', { dependeDe: v.split(',').map((x) => x.trim()).filter(Boolean) }, 'Dependencias guardadas.');
        }}>
        <Grupo>
          {d.bloqueadaPor.map((b) => (
            <Fila key={b.id} icono="candado" tinte={colores.aviso} titulo={`#${b.numero} ${b.titulo}`} detalle="Debe terminar antes" ir alPulsar={() => router.push({ pathname: '/equipo/[id]/tarea', params: { id, tarea: b.id } })} />
          ))}
          {d.bloquea.map((b) => (
            <Fila key={b.id} icono="flechaAbajo" titulo={`#${b.numero} ${b.titulo}`} detalle="Espera a esta" ir alPulsar={() => router.push({ pathname: '/equipo/[id]/tarea', params: { id, tarea: b.id } })} />
          ))}
          {!d.bloqueadaPor.length && !d.bloquea.length && <Fila titulo="Sin dependencias" />}
        </Grupo>
      </Seccion>

      <Seccion
        titulo="Referencias"
        accion="Añadir"
        alAccion={async () => {
          const destino = await pedirTexto({ titulo: 'Añadir referencia', etiqueta: 'Enlace, ruta de un archivo o una nota', aceptar: 'Añadir' });
          if (!destino) return;
          const tipo = /^https?:\/\//.test(destino) ? 'enlace' : /[\\/]|\.\w{1,6}$/.test(destino) ? 'archivo' : 'nota';
          await hacer('referencia', { accion: 'anadir', tipo, destino, titulo: destino.slice(0, 60) }, 'Referencia añadida.');
        }}>
        <Grupo>
          {t.referencias.map((r) => (
            <Fila
              key={r.id}
              icono={r.tipo === 'enlace' ? 'enlace' : r.tipo === 'archivo' ? 'archivo' : 'info'}
              titulo={r.titulo || r.destino}
              detalle={r.titulo && r.titulo !== r.destino ? r.destino : undefined}
              alPulsar={r.tipo === 'enlace' ? () => void Linking.openURL(r.destino) : undefined}
              alMantener={() => setHoja({ titulo: r.titulo || r.destino, acciones: [{ titulo: 'Quitar', icono: 'basura', peligro: true, alPulsar: () => void hacer('referencia', { accion: 'quitar', referenciaId: r.id }) }] })}
            />
          ))}
          {!t.referencias.length && <Fila titulo="Sin referencias" />}
        </Grupo>
      </Seccion>

      <Seccion titulo="Notas técnicas" accion="Editar" alAccion={() => void editarTexto('notasTecnicas', 'Notas técnicas', true)}>
        <Tarjeta>
          <Texto v="pie" tono={t.notasTecnicas ? 'texto' : 'tenue'} selectable>
            {t.notasTecnicas || 'Sin notas.'}
          </Texto>
        </Tarjeta>
      </Seccion>

      <Seccion
        titulo={`Comentarios · ${t.comentarios.length}`}
        accion="Comentar"
        alAccion={async () => {
          const texto = await pedirTexto({ titulo: `Comentar #${t.numero}`, etiqueta: 'Comentario', aceptar: 'Comentar', multilinea: true });
          if (texto) await hacer('comentar', { texto }, 'Comentario añadido.');
        }}>
        {t.comentarios.length ? (
          <Grupo>
            {t.comentarios.map((c) => (
              <Fila key={c.id} icono={c.autor === 'ia' ? 'chispa' : 'usuario'} tinte={c.autor === 'ia' ? colores.violeta : colores.acento} titulo={c.texto} detalle={`${c.autor === 'ia' ? 'IA' : 'Tú'} · ${fecha(c.fecha)}`} lineasDetalle={1} />
            ))}
          </Grupo>
        ) : (
          <Texto v="nota" tono="tenue" style={{ paddingHorizontal: esp.e1 }}>
            Sin comentarios.
          </Texto>
        )}
      </Seccion>

      <Seccion titulo="Actividad">
        <Grupo>
          {d.actividad.slice(0, 30).map((a) => (
            <Fila key={a.id} icono={a.autor === 'ia' ? 'chispa' : 'usuario'} tinte={a.autor === 'ia' ? colores.violeta : colores.textoSuave} titulo={a.detalle} detalle={fecha(a.fecha)} />
          ))}
        </Grupo>
      </Seccion>
      <View style={estilos.chips}>
        <Chip texto={`Creada ${fecha(t.creada)}`} />
        {!!t.completada && <Chip tono="ok" texto={`Terminada ${fecha(t.completada)}`} />}
        <Chip texto={NOMBRE_PRIORIDAD[t.prioridad]} tono={t.prioridad === 'urgente' ? 'error' : t.prioridad === 'alta' ? 'aviso' : undefined} />
      </View>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: colores.bordeHover, alignItems: 'center', justifyContent: 'center' },
  color: { height: 4, borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2 },
});
