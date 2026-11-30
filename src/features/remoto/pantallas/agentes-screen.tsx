import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, Esqueletos, esp, Fila, Grupo, Hoja, Interruptor, Pantalla, Pildoras, Seccion, Segmentado, Texto, Vacio } from '@/diseno';
import type { BibliotecaAgentes, DatosProyectos, Recurso, TipoRecurso } from '@/escritorio/modelos';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirConfirmacion } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';

type RecursoCarpeta = { tipo: TipoRecurso; clave: string; nombre: string; descripcion: string };
const kebab = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** «Agentes y skills» del escritorio: la biblioteca de Claude Code (compartidos o de un proyecto) y su activación por grupo o proyecto. */
export function AgentesScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const bib = useModulo<BibliotecaAgentes>(id, 'agentes', 'listar', {}, { activo: listo });
  const datos = useModulo<DatosProyectos>(id, 'proyectos', 'listar', {}, { activo: listo });
  const [vista, setVista] = useState<'biblioteca' | 'proyecto'>(inicial ? 'proyecto' : 'biblioteca');
  const [proyecto, setProyecto] = useState(inicial ?? '');
  const [editando, setEditando] = useState<Partial<Recurso>>();
  const pid = proyecto || datos.data?.proyectos[0]?.id || '';
  const p = datos.data?.proyectos.find((x) => x.id === pid);
  const sugerencias = useModulo<{ recursoId: string; motivos: string[] }[]>(id, 'agentes', 'sugerir', { proyectoId: pid }, { activo: listo && vista === 'proyecto' && !!pid });
  const carpeta = useModulo<RecursoCarpeta[]>(id, 'agentes', 'carpeta', { proyectoId: pid }, { activo: listo && vista === 'proyecto' && !!pid });
  const b = bib.data;
  const nombreProyecto = (x?: string) => datos.data?.proyectos.find((y) => y.id === x)?.nombre;
  const compartidos = useMemo(() => (b?.recursos ?? []).filter((r) => r.ambito === 'compartido'), [b]);
  const releer = () => void bib.refetch();

  const activar = async (destino: { tipo: 'proyecto' | 'grupo'; id: string }, rid: string, activo: boolean) => {
    try {
      await operar(id, 'agentes', 'activar', { destino, id: rid, activo });
      releer();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const copiar = async (item: RecursoCarpeta) => {
    const otros = (datos.data?.proyectos ?? []).filter((x) => x.id !== pid);
    if (!otros.length) return notificar('No hay otro proyecto al que copiarlo.', 'info');
    const destino = otros[0]!;
    const ok = await pedirConfirmacion({ titulo: `Copiar «${item.nombre}»`, texto: `Se copia a .claude/ de ${destino.nombre} (si ya existe, no se toca). Para otro destino, elige ese proyecto arriba y copia desde allí.`, aceptar: 'Copiar' });
    if (!ok) return;
    try {
      const r = await operar<{ estado: string; mensaje?: string }[]>(id, 'agentes', 'copiar', { origenId: pid, destinoId: destino.id, items: [{ tipo: item.tipo, clave: item.clave }] });
      notificar(r[0]?.estado === 'copiado' ? 'Copiado.' : r[0]?.estado === 'existe' ? 'Ya existía en el destino.' : (r[0]?.mensaje ?? 'No se pudo copiar.'), r[0]?.estado === 'error' ? 'error' : 'ok');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const fila = (r: Recurso) => (
    <Fila
      key={r.id}
      icono={r.tipo === 'agente' ? 'agente' : 'libro'}
      tinte={r.tipo === 'agente' ? colores.violeta : colores.acento}
      titulo={r.nombre}
      detalle={`${r.tipo === 'agente' ? 'Agente' : 'Skill'}${r.ambito === 'proyecto' ? ` · solo ${nombreProyecto(r.proyectoId) ?? 'un proyecto'}` : ' · compartido'} · ${r.descripcion}`}
      lineasDetalle={2}
      ir
      alPulsar={() => setEditando(r)}
    />
  );

  return (
    <Pantalla titulo="Agentes y skills" subtitulo="Se cargan en Claude Code (terminales ✦ y Asistente)" acciones={<BotonIcono icono="mas" etiqueta="Nuevo" onPress={() => setEditando({ tipo: 'agente', ambito: 'compartido' })} disabled={!listo} />} refrescando={bib.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Segmentado
        opciones={[
          { valor: 'biblioteca', etiqueta: 'Biblioteca' },
          { valor: 'proyecto', etiqueta: 'Por proyecto' },
        ]}
        valor={vista}
        alCambiar={setVista}
      />
      {!!bib.error && <Aviso texto={mensajeError(bib.error) ?? 'Error'} />}
      {bib.isLoading && listo && <Esqueletos n={4} />}

      {b && vista === 'biblioteca' &&
        (b.recursos.length ? (
          <>
            {(['agente', 'skill'] as const).map((tipo) => {
              const l = b.recursos.filter((r) => r.tipo === tipo);
              return (
                <Seccion key={tipo} titulo={`${tipo === 'agente' ? 'Agentes' : 'Skills'} · ${l.length}`}>
                  {l.length ? (
                    <Grupo>{l.map(fila)}</Grupo>
                  ) : (
                    <Texto v="nota" tono="tenue">
                      {tipo === 'agente' ? 'Ningún agente todavía: crea uno con +.' : 'Ninguna skill todavía: crea una con +.'}
                    </Texto>
                  )}
                </Seccion>
              );
            })}
          </>
        ) : (
          <Vacio icono="agente" titulo="La biblioteca está vacía" texto="Un agente es un especialista al que Claude delega; una skill, instrucciones que carga cuando las necesita." accion="Crear uno" alAccion={() => setEditando({ tipo: 'agente', ambito: 'compartido' })} />
        ))}

      {b && vista === 'proyecto' && (
        <>
          <Pildoras opciones={(datos.data?.proyectos ?? []).map((x) => ({ valor: x.id, etiqueta: x.nombre }))} valor={pid} alCambiar={setProyecto} />
          {!!sugerencias.data?.length && (
            <Seccion titulo="Sugeridos para su stack">
              <Grupo>
                {sugerencias.data
                  .map((s) => ({ s, r: b.recursos.find((r) => r.id === s.recursoId) }))
                  .filter((x): x is { s: { recursoId: string; motivos: string[] }; r: Recurso } => !!x.r)
                  .map(({ s, r }) => (
                    <Fila key={r.id} icono="estrella" tinte={colores.aviso} titulo={r.nombre} detalle={s.motivos.join(' · ')} derecha={<Boton titulo="Activar" compacto onPress={() => void activar({ tipo: 'proyecto', id: pid }, r.id, true)} />} />
                  ))}
              </Grupo>
            </Seccion>
          )}
          <Seccion titulo="Compartidos: activar en este proyecto o en su grupo">
            <Grupo>
              {compartidos.map((r) => {
                const enProyecto = (b.activaciones.proyectos[pid] ?? []).includes(r.id);
                const enGrupo = !!p?.grupo && (b.activaciones.grupos[p.grupo] ?? []).includes(r.id);
                return (
                  <Fila
                    key={r.id}
                    icono={r.tipo === 'agente' ? 'agente' : 'libro'}
                    titulo={r.nombre}
                    detalle={enGrupo ? 'Activo por su grupo' : r.descripcion}
                    lineasDetalle={1}
                    derecha={
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.e2 }}>
                        {!!p?.grupo && <Chip texto="Grupo" activo={enGrupo} alPulsar={() => void activar({ tipo: 'grupo', id: p.grupo! }, r.id, !enGrupo)} />}
                        <Interruptor valor={enProyecto} alCambiar={(v) => void activar({ tipo: 'proyecto', id: pid }, r.id, v)} />
                      </View>
                    }
                  />
                );
              })}
              {!compartidos.length && <Fila titulo="No hay recursos compartidos" />}
            </Grupo>
          </Seccion>
          <Seccion titulo="Solo de este proyecto">
            <Grupo>
              {b.recursos.filter((r) => r.ambito === 'proyecto' && r.proyectoId === pid).map(fila)}
              <Fila icono="mas" titulo="Crear uno solo para este proyecto" alPulsar={() => setEditando({ tipo: 'agente', ambito: 'proyecto', proyectoId: pid })} />
            </Grupo>
          </Seccion>
          <Seccion titulo="En la carpeta .claude/ del repositorio">
            {carpeta.data?.length ? (
              <Grupo>
                {carpeta.data.map((x) => (
                  <Fila key={`${x.tipo}-${x.clave}`} icono={x.tipo === 'agente' ? 'agente' : 'libro'} titulo={x.nombre} detalle={x.descripcion} lineasDetalle={2} derecha={<Boton titulo="Copiar" compacto variante="fantasma" onPress={() => void copiar(x)} />} />
                ))}
              </Grupo>
            ) : (
              <Texto v="nota" tono="tenue">
                {carpeta.isLoading ? 'Leyendo…' : 'El repositorio no trae agentes ni skills propios.'}
              </Texto>
            )}
          </Seccion>
        </>
      )}
      <EditorRecurso equipoId={id} recurso={editando} proyectos={datos.data?.proyectos ?? []} alCerrar={() => setEditando(undefined)} alGuardar={releer} />
    </Pantalla>
  );
}

function EditorRecurso({ equipoId, recurso, proyectos, alCerrar, alGuardar }: { equipoId: string; recurso?: Partial<Recurso>; proyectos: { id: string; nombre: string }[]; alCerrar: () => void; alGuardar: () => void }) {
  const [r, setR] = useState<Partial<Recurso>>({});
  const [ultimo, setUltimo] = useState<Partial<Recurso>>();
  if (recurso && recurso !== ultimo) {
    setUltimo(recurso);
    setR({ nombre: '', descripcion: '', contenido: '', ...recurso });
  }
  const cambiar = (c: Partial<Recurso>) => setR((x) => ({ ...x, ...c }));
  const valido = !!r.nombre?.trim() && !!r.descripcion?.trim() && !!r.contenido?.trim() && (r.ambito !== 'proyecto' || !!r.proyectoId);
  const guardar = async () => {
    try {
      await operar(equipoId, 'agentes', 'guardar', {
        recurso: { id: r.id ?? '', tipo: r.tipo ?? 'agente', nombre: kebab(r.nombre!), descripcion: r.descripcion!.trim(), contenido: r.contenido!, ambito: r.ambito ?? 'compartido', ...(r.ambito === 'proyecto' ? { proyectoId: r.proyectoId } : {}), ...(r.tipo === 'agente' && r.herramientas?.length ? { herramientas: r.herramientas } : {}), ...(r.tipo === 'agente' && r.modelo ? { modelo: r.modelo } : {}) },
      });
      notificar('Guardado en la biblioteca.');
      alGuardar();
      alCerrar();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <Hoja visible={!!recurso} alCerrar={alCerrar} titulo={r.id ? `Editar ${r.tipo === 'skill' ? 'skill' : 'agente'}` : 'Nuevo recurso'}>
      {!r.id && (
        <Segmentado
          opciones={[
            { valor: 'agente', etiqueta: 'Agente' },
            { valor: 'skill', etiqueta: 'Skill' },
          ]}
          valor={r.tipo ?? 'agente'}
          alCambiar={(tipo) => cambiar({ tipo })}
        />
      )}
      <Campo etiqueta="Nombre (kebab-case)" value={r.nombre ?? ''} onChangeText={(nombre) => cambiar({ nombre })} placeholder="revisor-de-seguridad" autoCapitalize="none" mono ayuda={r.nombre ? `Se guarda como «${kebab(r.nombre)}»` : undefined} />
      <Campo etiqueta="Cuándo usarlo" value={r.descripcion ?? ''} onChangeText={(descripcion) => cambiar({ descripcion })} multiline style={{ minHeight: 64 }} ayuda="Claude decide por esto: di CUÁNDO conviene." />
      <Campo etiqueta={r.tipo === 'skill' ? 'Instrucciones (markdown)' : 'Prompt del agente (markdown)'} value={r.contenido ?? ''} onChangeText={(contenido) => cambiar({ contenido })} multiline mono style={{ minHeight: 160 }} />
      {r.tipo !== 'skill' && (
        <>
          <Campo etiqueta="Herramientas (opcional, separadas por comas)" value={(r.herramientas ?? []).join(', ')} onChangeText={(t) => cambiar({ herramientas: t.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="Read, Grep, Glob" autoCapitalize="none" mono />
          <Campo etiqueta="Modelo (opcional)" value={r.modelo ?? ''} onChangeText={(modelo) => cambiar({ modelo })} placeholder="sonnet (por defecto)" autoCapitalize="none" mono />
        </>
      )}
      <Segmentado
        opciones={[
          { valor: 'compartido', etiqueta: 'Compartido' },
          { valor: 'proyecto', etiqueta: 'Solo un proyecto' },
        ]}
        valor={r.ambito ?? 'compartido'}
        alCambiar={(ambito) => cambiar({ ambito, ...(ambito === 'proyecto' && !r.proyectoId ? { proyectoId: proyectos[0]?.id } : {}) })}
      />
      {r.ambito === 'proyecto' && <Pildoras opciones={proyectos.map((x) => ({ valor: x.id, etiqueta: x.nombre }))} valor={r.proyectoId ?? ''} alCambiar={(proyectoId) => cambiar({ proyectoId })} />}
      <Boton titulo="Guardar" variante="primario" disabled={!valido} onPress={() => void guardar()} />
      {!!r.id && (
        <Boton
          titulo="Borrar de la biblioteca"
          variante="peligroSuave"
          onPress={async () => {
            try {
              await operar(equipoId, 'agentes', 'eliminar', { id: r.id });
              notificar('Borrado.');
              alGuardar();
              alCerrar();
            } catch (e) {
              const m = mensajeError(e);
              if (m) notificar(m, 'error');
            }
          }}
        />
      )}
    </Hoja>
  );
}
