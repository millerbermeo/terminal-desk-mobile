import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Pantalla, Pildoras, Pulsable, Seccion, Segmentado, Texto, Vacio, type AccionHoja } from '@/diseno';
import type { DatosProyectos } from '@/escritorio/modelos';
import { rutaCorta } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo, useOperar } from '../modulos';
import { useIdEquipo } from '../equipo-actual';

type ProyectoPC = { id: string; nombre: string; carpeta: string; grupo?: string; grupo_id?: string; terminales: number; servicios_en_marcha: number };
type ResumenPC = { grupos: { id: string; nombre: string }[]; proyectos: ProyectoPC[]; pendientes: { id: string; nombre: string; repo: string }[] };

/** Pestaña Proyectos: la barra lateral del escritorio (grupos con sus proyectos y lo que falta en este PC). */
export function ProyectosScreen() {
  const id = useIdEquipo();
  const { listo, nombre } = useEquipoListo(id);
  const resumen = useHerramienta<ResumenPC>(id, 'odesk_proyectos', {}, { activo: listo, cada: 15_000 });
  const datos = useModulo<DatosProyectos>(id, 'proyectos', 'listar', {}, { activo: listo, cada: 30_000 });
  const accion = useOperar(id);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [agregando, setAgregando] = useState(false);
  const [cerrados, setCerrados] = useState<Set<string>>(new Set());

  const r = typeof resumen.data === 'object' ? resumen.data : undefined;
  const d = datos.data;
  const conteo = useMemo(() => new Map((r?.proyectos ?? []).map((p) => [p.id, p])), [r]);
  const secciones = useMemo(() => {
    if (!d) return [];
    const porGrupo = d.grupos.map((g) => ({ grupo: g as DatosProyectos['grupos'][number] | undefined, proyectos: d.proyectos.filter((p) => p.grupo === g.id) }));
    const sueltos = d.proyectos.filter((p) => !p.grupo || !d.grupos.some((g) => g.id === p.grupo));
    return [...porGrupo, ...(sueltos.length ? [{ grupo: undefined, proyectos: sueltos }] : [])];
  }, [d]);

  const hacer = async (op: string, entrada: Record<string, unknown>, exito: string) => {
    try {
      await accion.mutateAsync({ modulo: 'proyectos', op, entrada });
      void resumen.refetch();
      void datos.refetch();
      notificar(exito);
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const herramientaPC = async (nombreH: string, args: Record<string, unknown>, exito: string) => {
    try {
      const res = await herramienta(id, nombreH, args, 600_000);
      void resumen.refetch();
      void datos.refetch();
      notificar(typeof res === 'string' && res.length < 160 ? res : exito);
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const nuevoGrupo = async () => {
    const n = await pedirTexto({ titulo: 'Nuevo grupo', etiqueta: 'Nombre del grupo', placeholder: 'p. ej. Clientes', aceptar: 'Crear' });
    if (n) await herramientaPC('grupo_crear', { nombre: n }, `Grupo «${n}» creado.`);
  };

  const accionesGrupo = (g: DatosProyectos['grupos'][number]): AccionHoja[] => [
    { titulo: 'Conversación con el grupo', detalle: 'Pregunta a todos sus proyectos a la vez', icono: 'chispa', alPulsar: () => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, grupoId: g.id, titulo: `Grupo «${g.nombre}»` } }) },
    {
      titulo: 'Renombrar grupo',
      icono: 'lapiz',
      alPulsar: async () => {
        const n = await pedirTexto({ titulo: 'Renombrar grupo', etiqueta: 'Nombre nuevo', inicial: g.nombre, aceptar: 'Guardar' });
        if (n && n !== g.nombre) await herramientaPC('grupo_renombrar', { grupo_id: g.id, nombre: n }, 'Grupo renombrado.');
      },
    },
    { titulo: g.local ? 'Pasar a la cuenta (remoto)' : 'Hacer local (solo este PC)', detalle: g.local ? 'Lo verán tus otros equipos' : 'Deja de compartirse con tus otros equipos', icono: g.local ? 'nube' : 'monitor', alPulsar: () => void hacer('cambiarModo', { grupoId: g.id, modo: g.local ? 'remoto' : 'local' }, 'Modo del grupo cambiado.') },
    { titulo: 'Eliminar grupo', detalle: 'Sus proyectos no se borran: quedan sin grupo.', icono: 'basura', peligro: true, alPulsar: () => void hacer('eliminarGrupo', { id: g.id }, 'Grupo eliminado.') },
  ];

  return (
    <Pantalla
      titulo="Proyectos"
      subtitulo={nombre}
      conPestanas
      atras={false}
      acciones={
        <>
          <BotonIcono icono="engranaje" etiqueta="Configurar proyectos" onPress={() => router.push({ pathname: '/equipo/[id]/configurar', params: { id } })} />
          <BotonIcono icono="mas" etiqueta="Agregar proyecto" onPress={() => setAgregando(true)} disabled={!listo} testID="agregar-proyecto" />
        </>
      }
      refrescando={resumen.isRefetching}
      alRefrescar={() => {
        void resumen.refetch();
        void datos.refetch();
      }}
      testID="pantalla-proyectos">
      <AvisoEquipo id={id} />
      {!!datos.error && <Aviso texto={mensajeError(datos.error) ?? 'Error'} />}
      {datos.isLoading && listo && <Esqueletos n={5} />}
      {d && !d.proyectos.length && !d.grupos.length && <Vacio icono="carpeta" titulo="Este PC no tiene proyectos" texto="Agrega una carpeta del PC como proyecto." accion="Agregar proyecto" alAccion={() => setAgregando(true)} />}

      {secciones.map(({ grupo, proyectos }) => {
        const clave = grupo?.id ?? '__sin-grupo__';
        const cerrado = cerrados.has(clave);
        return (
          <View key={clave} style={estilos.seccion}>
            <View style={estilos.cabGrupo}>
              <Pulsable
                style={estilos.toggle}
                escala={0.98}
                onPress={() => setCerrados((s) => (s.has(clave) ? new Set([...s].filter((x) => x !== clave)) : new Set([...s, clave])))}
                accessibilityRole="button"
                accessibilityState={{ expanded: !cerrado }}>
                <BotonIcono icono="chevron" rot={cerrado ? 0 : 90} etiqueta="" fondo={false} tam={15} style={{ width: 20, height: 20 }} pointerEvents="none" />
                <Texto v="micro" tono="tenue">
                  {grupo ? grupo.nombre : 'Sin grupo'} · {proyectos.length}
                </Texto>
                {grupo?.local && <Chip texto="Local" />}
              </Pulsable>
              {grupo && <BotonIcono icono="puntos" etiqueta={`Opciones del grupo ${grupo.nombre}`} fondo={false} tam={18} onPress={() => setHoja({ titulo: `Grupo «${grupo.nombre}»`, acciones: accionesGrupo(grupo) })} testID={`grupo-${grupo.id}`} />}
            </View>
            {!cerrado &&
              (proyectos.length ? (
                <Grupo>
                  {proyectos.map((p) => {
                    const c = conteo.get(p.id);
                    const extra = [c?.terminales ? `${c.terminales} terminal${c.terminales > 1 ? 'es' : ''}` : '', c?.servicios_en_marcha ? `${c.servicios_en_marcha} servicio${c.servicios_en_marcha > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
                    return (
                      <Fila
                        key={p.id}
                        icono="carpeta"
                        tinte={c?.servicios_en_marcha ? colores.ok : colores.acento}
                        titulo={p.nombre}
                        detalle={[rutaCorta(p.ruta), extra].filter(Boolean).join('\n')}
                        valor={p.local ? 'Local' : undefined}
                        ir
                        alPulsar={() => router.push({ pathname: '/equipo/[id]/proyecto/[pid]', params: { id, pid: p.id } })}
                        testID={`proyecto-${p.id}`}
                      />
                    );
                  })}
                </Grupo>
              ) : (
                <Texto v="nota" tono="tenue" style={{ paddingHorizontal: esp.e1 }}>
                  Vacío. Mueve proyectos aquí desde Configurar proyectos.
                </Texto>
              ))}
          </View>
        );
      })}

      <Boton titulo="Nuevo grupo" icono="grupo" onPress={() => void nuevoGrupo()} disabled={!listo} testID="nuevo-grupo" />

      {!!r?.pendientes.length && (
        <Seccion titulo="En tu cuenta · faltan en este PC">
          <Grupo>
            {r.pendientes.map((p) => (
              <Fila
                key={p.id}
                icono="nube"
                tinte={colores.violeta}
                titulo={p.nombre}
                detalle={p.repo}
                alPulsar={() =>
                  setHoja({
                    titulo: p.nombre,
                    acciones: [
                      { titulo: 'Clonar aquí', detalle: 'Lo clona y lo enlaza al mismo proyecto (conserva tablero y conversaciones)', icono: 'descargar', alPulsar: () => void herramientaPC('proyecto_clonar', { proyecto_id: p.id }, `«${p.nombre}» clonado.`) },
                      {
                        titulo: 'Ya la tengo en este PC',
                        detalle: 'Enlazar una carpeta que ya existe, sin clonar',
                        icono: 'carpetaAbierta',
                        alPulsar: async () => {
                          const ruta = await pedirTexto({ titulo: 'Enlazar carpeta', etiqueta: `Carpeta en ${nombre}`, placeholder: '~/dev/mi-proyecto', aceptar: 'Enlazar', mono: true });
                          if (!ruta) return;
                          try {
                            await operar(id, 'equipos', 'enlazarPendiente', { proyectoId: p.id, ruta });
                            notificar('Carpeta enlazada.');
                          } catch (e) {
                            const m = mensajeError(e) ?? '';
                            if (/REQUIERE_CONFIRMACION|confirm/i.test(m)) {
                              await operar(id, 'equipos', 'enlazarPendiente', { proyectoId: p.id, ruta, confirmar: true }).then(() => notificar('Carpeta enlazada.')).catch((e2) => notificar(mensajeError(e2) ?? '', 'error'));
                            } else if (m) notificar(m, 'error');
                          }
                          void resumen.refetch();
                          void datos.refetch();
                        },
                      },
                      { titulo: 'Quitar de la cuenta', detalle: 'Borra el proyecto, su tablero y conversaciones', icono: 'basura', peligro: true, alPulsar: () => void operar(id, 'equipos', 'quitarPendiente', { proyectoId: p.id }).then(() => (notificar('Proyecto quitado de la cuenta.'), void resumen.refetch())).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
                    ],
                  })
                }
              />
            ))}
          </Grupo>
        </Seccion>
      )}

      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <AgregarProyecto
        equipoId={id}
        visible={agregando}
        grupos={d?.grupos ?? []}
        alCerrar={() => setAgregando(false)}
        alAgregar={() => {
          void resumen.refetch();
          void datos.refetch();
        }}
      />
    </Pantalla>
  );
}

/** Agregar una carpeta del PC como proyecto (como `ModalAgregar` del escritorio): ruta con sugerencias, nombre, grupo y modo. */
export function AgregarProyecto({ equipoId, visible, grupos, alCerrar, alAgregar }: { equipoId: string; visible: boolean; grupos: DatosProyectos['grupos']; alCerrar: () => void; alAgregar: () => void }) {
  const [ruta, setRuta] = useState('');
  const [nombre, setNombre] = useState('');
  const [grupo, setGrupo] = useState('');
  const [grupoNuevo, setGrupoNuevo] = useState('');
  const [modo, setModo] = useState<'compartido' | 'local'>('compartido');
  const [sugerencias, setSugerencias] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!visible || ruta.length < 1) return;
    const t = setTimeout(() => {
      void operar<string[]>(equipoId, 'proyectos', 'sugerirRutas', { prefijo: ruta })
        .then((l) => setSugerencias(Array.isArray(l) ? l.slice(0, 8) : []))
        .catch(() => setSugerencias([]));
    }, 250);
    return () => clearTimeout(t);
  }, [ruta, visible, equipoId]);

  const nombreAuto = ruta.split(/[\\/]/).filter(Boolean).pop() ?? '';
  const agregar = async () => {
    setError('');
    setOcupado(true);
    try {
      const r = await operar<{ errores: { mensaje: string }[]; avisos?: string[]; reanudados?: string[] }>(equipoId, 'proyectos', 'agregar', {
        modo,
        ...(grupo === '__nuevo__' ? { grupoNuevo: grupoNuevo.trim() } : grupo ? { grupoId: grupo } : {}),
        proyectos: [{ nombre: nombre.trim() || nombreAuto, ruta: ruta.trim() }],
      });
      if (r.errores?.length) return setError(r.errores.map((e) => e.mensaje).join('\n'));
      notificar(r.reanudados?.length ? 'Proyecto de la cuenta retomado en este PC.' : 'Proyecto agregado.');
      for (const a of r.avisos ?? []) notificar(a, 'info');
      setRuta('');
      setNombre('');
      alAgregar();
      alCerrar();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Hoja visible={visible} alCerrar={alCerrar} titulo="Agregar proyecto">
      <Campo etiqueta="Carpeta del PC" value={ruta} onChangeText={setRuta} placeholder="~/dev/mi-proyecto" autoCapitalize="none" autoCorrect={false} mono icono="carpeta" testID="agregar-ruta" />
      {visible && !!ruta && sugerencias.length > 0 && (
        <Grupo>
          {sugerencias.map((s) => (
            <Fila key={s} titulo={s.split(/[\\/]/).filter(Boolean).pop() ?? s} detalle={s} mono alPulsar={() => setRuta(s.endsWith('/') ? s : `${s}/`)} />
          ))}
        </Grupo>
      )}
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder={nombreAuto || 'Nombre del proyecto'} />
      <Texto v="pie" peso="medio" tono="suave">
        Grupo
      </Texto>
      <Pildoras opciones={[{ valor: '', etiqueta: 'Sin grupo' }, ...grupos.map((g) => ({ valor: g.id, etiqueta: g.nombre })), { valor: '__nuevo__', etiqueta: '+ Nuevo' }]} valor={grupo} alCambiar={setGrupo} />
      {grupo === '__nuevo__' && <Campo etiqueta="Nombre del grupo nuevo" value={grupoNuevo} onChangeText={setGrupoNuevo} />}
      <Segmentado
        opciones={[
          { valor: 'compartido', etiqueta: 'De la cuenta' },
          { valor: 'local', etiqueta: 'Solo este PC' },
        ]}
        valor={modo}
        alCambiar={setModo}
      />
      <Texto v="nota" tono="tenue">
        {modo === 'compartido' ? 'Se registra en tu cuenta con `.odesk/project.json` (para subir a git): tus otros equipos lo retoman con su tablero y conversaciones.' : 'Solo en este PC: no se comparte con tus otros equipos.'}
      </Texto>
      {!!error && <Aviso texto={error} />}
      <Boton titulo="Agregar" variante="primario" onPress={() => void agregar()} cargando={ocupado} disabled={!ruta.trim() || (grupo === '__nuevo__' && !grupoNuevo.trim())} testID="agregar-confirmar" />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: esp.e2 },
  cabGrupo: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
