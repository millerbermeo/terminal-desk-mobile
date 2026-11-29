import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

import { pedirTexto } from '../contrasena-store';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { herramienta, mensajeError, useAccion, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Grupo = { id: string; nombre: string };
type Proyecto = { id: string; nombre: string; carpeta: string; grupo?: string; grupo_id?: string; terminales: number; servicios_en_marcha: number };
type Pendiente = { id: string; nombre: string; repo: string };
type Datos = { grupos: Grupo[]; proyectos: Proyecto[]; pendientes: Pendiente[] };

/** Grupos y proyectos del PC: crear, renombrar, mover, quitar, agregar carpetas, clonar los pendientes y saltar a sus servicios, terminales o chat. */
export function ProyectosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo, nombre } = useEquipoListo(id);
  const datos = useHerramienta<Datos>(id, 'odesk_proyectos', {}, { activo: listo, cada: 15_000 });
  const accion = useAccion(id);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [aviso, setAviso] = useState<{ texto: string; tono: 'error' | 'info' }>();

  const d = typeof datos.data === 'object' ? datos.data : undefined;
  const secciones = useMemo(() => {
    if (!d) return [];
    const porGrupo = d.grupos.map((g) => ({ grupo: g as Grupo | undefined, proyectos: d.proyectos.filter((p) => p.grupo_id === g.id) }));
    const sueltos = d.proyectos.filter((p) => !p.grupo_id || !d.grupos.some((g) => g.id === p.grupo_id));
    return [...porGrupo, ...(sueltos.length ? [{ grupo: undefined, proyectos: sueltos }] : [])];
  }, [d]);

  /** Ejecuta en el PC y muestra el resultado (o el error) arriba. */
  const hacer = async (nombreHerramienta: string, args: Record<string, unknown> = {}, exito?: string) => {
    setAviso(undefined);
    try {
      const r = await accion.mutateAsync({ nombre: nombreHerramienta, args });
      setAviso({ texto: exito ?? (typeof r === 'string' ? r : 'Hecho.'), tono: 'info' });
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) setAviso({ texto: m, tono: 'error' });
      return undefined;
    }
  };

  const nuevoGrupo = async () => {
    const n = await pedirTexto({ titulo: 'Nuevo grupo', etiqueta: 'Nombre del grupo', placeholder: 'p. ej. Clientes', aceptar: 'Crear' });
    if (n) await hacer('grupo_crear', { nombre: n }, `Grupo «${n}» creado.`);
  };

  const agregarCarpeta = async () => {
    const ruta = await pedirTexto({ titulo: 'Agregar proyecto', etiqueta: `Carpeta en ${nombre}`, placeholder: '~/dev/mi-proyecto', aceptar: 'Agregar' });
    if (ruta) await hacer('proyecto_agregar', { ruta });
  };

  const accionesGrupo = (g: Grupo): AccionHoja[] => [
    {
      titulo: 'Conversación con el grupo',
      detalle: 'Pregunta a todos sus proyectos a la vez',
      alPulsar: () => router.push({ pathname: '/equipo/[id]/chat', params: { id, grupoId: g.id, titulo: `Grupo «${g.nombre}»` } }),
    },
    {
      titulo: 'Renombrar grupo',
      alPulsar: async () => {
        const n = await pedirTexto({ titulo: 'Renombrar grupo', etiqueta: 'Nombre nuevo', inicial: g.nombre, aceptar: 'Guardar' });
        if (n && n !== g.nombre) await hacer('grupo_renombrar', { grupo_id: g.id, nombre: n });
      },
    },
    { titulo: 'Eliminar grupo', detalle: 'Sus proyectos no se borran: quedan sin grupo.', peligro: true, alPulsar: () => void hacer('grupo_eliminar', { grupo_id: g.id }) },
  ];

  const moverA = (p: Proyecto) =>
    setHoja({
      titulo: `Mover «${p.nombre}» a…`,
      acciones: [
        ...(d?.grupos ?? []).filter((g) => g.id !== p.grupo_id).map((g) => ({ titulo: g.nombre, alPulsar: () => void hacer('proyecto_mover_grupo', { proyecto_id: p.id, grupo_id: g.id }) })),
        ...(p.grupo_id ? [{ titulo: 'Sin grupo', alPulsar: () => void hacer('proyecto_mover_grupo', { proyecto_id: p.id, grupo_id: 'ninguno' }) }] : []),
      ],
    });

  const accionesProyecto = (p: Proyecto): AccionHoja[] => [
    { titulo: 'Conversación con el Asistente', alPulsar: () => router.push({ pathname: '/equipo/[id]/chat', params: { id, proyectoId: p.id } }) },
    { titulo: 'Servicios', detalle: p.servicios_en_marcha ? `${p.servicios_en_marcha} en marcha` : undefined, alPulsar: () => router.push({ pathname: '/equipo/[id]/servicios', params: { id, proyecto: p.id } }) },
    {
      titulo: 'Abrir una terminal',
      alPulsar: async () => {
        try {
          const r = await herramienta<{ terminal: string; titulo: string }>(id, 'terminal_abrir', { proyecto_id: p.id, titulo: `${p.nombre} · celular` });
          if (typeof r === 'object') router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: r.terminal, titulo: r.titulo } });
        } catch (e) {
          const m = mensajeError(e);
          if (m) setAviso({ texto: m, tono: 'error' });
        }
      },
    },
    { titulo: 'Abrir en el PC', detalle: 'Lo muestra en la ventana de Odesk Code', alPulsar: () => void hacer('proyecto_abrir', { proyecto_id: p.id }) },
    {
      titulo: 'Renombrar',
      alPulsar: async () => {
        const n = await pedirTexto({ titulo: 'Renombrar proyecto', etiqueta: 'Nombre nuevo', inicial: p.nombre, aceptar: 'Guardar' });
        if (n && n !== p.nombre) await hacer('proyecto_renombrar', { proyecto_id: p.id, nombre: n });
      },
    },
    { titulo: 'Mover a otro grupo', alPulsar: () => moverA(p) },
    { titulo: 'Quitar de este equipo', detalle: 'La carpeta no se borra', peligro: true, alPulsar: () => void hacer('proyecto_quitar', { proyecto_id: p.id }) },
  ];

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Proyectos y grupos' }} />
      <ScrollView
        contentContainerStyle={styles.contenido}
        refreshControl={<RefreshControl refreshing={datos.isFetching && !datos.isLoading} onRefresh={() => void datos.refetch()} />}>
        <AvisoEquipo id={id} />
        {!!aviso && <Alert message={aviso.texto} tone={aviso.tono} />}
        {datos.error && <Alert message={mensajeError(datos.error) ?? 'Error'} />}

        <View style={styles.botones}>
          <Button title="+ Proyecto" style={styles.flex} onPress={() => void agregarCarpeta()} disabled={!listo} testID="agregar-proyecto" />
          <Button title="+ Grupo" variant="secondary" style={styles.flex} onPress={() => void nuevoGrupo()} disabled={!listo} testID="nuevo-grupo" />
        </View>

        {datos.isLoading && listo && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
        {d && !d.proyectos.length && !d.grupos.length && <ThemedText themeColor="textSecondary">Este PC no tiene proyectos todavía.</ThemedText>}

        {secciones.map(({ grupo, proyectos }) => (
          <View key={grupo?.id ?? 'sin-grupo'} style={styles.seccion}>
            <View style={styles.cabecera}>
              <ThemedText type="smallBold" style={styles.flex}>
                {grupo ? grupo.nombre : 'Sin grupo'}
                <ThemedText type="small" themeColor="textSecondary">{`  ${proyectos.length}`}</ThemedText>
              </ThemedText>
              {grupo && (
                <Pressable onPress={() => setHoja({ titulo: `Grupo «${grupo.nombre}»`, acciones: accionesGrupo(grupo) })} hitSlop={12} accessibilityLabel={`Opciones del grupo ${grupo.nombre}`} testID={`grupo-${grupo.id}`}>
                  <ThemedText style={{ color: Colors.primary }}>•••</ThemedText>
                </Pressable>
              )}
            </View>
            {!proyectos.length && (
              <ThemedText type="small" themeColor="textSecondary">
                Vacío. Mueve proyectos aquí desde sus opciones.
              </ThemedText>
            )}
            {proyectos.map((p) => (
              <Pressable key={p.id} onPress={() => setHoja({ titulo: p.nombre, acciones: accionesProyecto(p) })} testID={`proyecto-${p.id}`}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                    <View style={styles.flex}>
                      <ThemedText type="smallBold" numberOfLines={1}>
                        {p.nombre}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {p.carpeta}
                      </ThemedText>
                      {(p.terminales > 0 || p.servicios_en_marcha > 0) && (
                        <ThemedText type="small" style={{ color: Colors.primary }}>
                          {[p.terminales ? `${p.terminales} terminal${p.terminales > 1 ? 'es' : ''}` : '', p.servicios_en_marcha ? `${p.servicios_en_marcha} servicio${p.servicios_en_marcha > 1 ? 's' : ''} en marcha` : ''].filter(Boolean).join(' · ')}
                        </ThemedText>
                      )}
                    </View>
                    <ThemedText style={{ color: Colors.primary }}>•••</ThemedText>
                  </ThemedView>
                )}
              </Pressable>
            ))}
          </View>
        ))}

        {!!d?.pendientes.length && (
          <View style={styles.seccion}>
            <ThemedText type="smallBold">En tu cuenta, sin carpeta en este PC</ThemedText>
            {d.pendientes.map((p) => (
              <ThemedView key={p.id} type="backgroundElement" style={styles.tarjeta}>
                <View style={styles.flex}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {p.nombre}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {p.repo}
                  </ThemedText>
                </View>
                <Button title="Clonar" variant="secondary" onPress={() => void hacer('proyecto_clonar', { proyecto_id: p.id }, `«${p.nombre}» clonado.`)} />
              </ThemedView>
            ))}
          </View>
        )}
      </ScrollView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.four, width: '100%', maxWidth: 720, alignSelf: 'center' },
  botones: { flexDirection: 'row', gap: Spacing.two },
  seccion: { gap: Spacing.two },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
});
