import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';

import { pedirTexto } from '../contrasena-store';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { SelectorProyecto, useProyectos } from '../componentes/selector-proyecto';
import { VisorTexto } from '../componentes/visor-texto';
import { herramienta, mensajeError, useAccion, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Archivo = { ruta: string; estado?: string };
type EstadoGit = {
  repo?: false;
  mensaje?: string;
  rama: string;
  sigue_a?: string;
  por_enviar?: number;
  por_traer?: number;
  sin_rama_remota?: boolean;
  operacion_en_curso?: string;
  preparados: Archivo[];
  sin_preparar: Archivo[];
  nuevos_sin_seguimiento: string[];
  en_conflicto: string[];
};
type Commit = { hash: string; autor: string; fecha: string; asunto: string; refs?: string[] };
type Rama = { nombre: string; actual?: boolean; remota?: boolean; ultimo_commit?: string };

/** Versiones (git) de un proyecto del PC: estado, diffs, preparar, commit, enviar/traer, ramas e historial. */
export function GitScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [elegido, setProyecto] = useState<string | undefined>(inicial);
  const proyecto = elegido ?? proyectos[0]?.id;
  const estado = useHerramienta<EstadoGit>(id, 'git_estado', { proyecto_id: proyecto }, { activo: listo && !!proyecto, cada: 10_000 });
  const accion = useAccion(id);
  const [aviso, setAviso] = useState<{ texto: string; tono: 'error' | 'info' }>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [visor, setVisor] = useState<{ titulo: string; texto: string; diff?: boolean }>();
  const e = typeof estado.data === 'object' ? estado.data : undefined;

  const hacer = async (nombre: string, args: Record<string, unknown> = {}, exito?: (r: unknown) => string) => {
    setAviso(undefined);
    try {
      const r = await accion.mutateAsync({ nombre, args: { proyecto_id: proyecto, ...args }, ms: 120_000 });
      setAviso({ texto: exito ? exito(r) : typeof r === 'string' ? r : 'Hecho.', tono: 'info' });
    } catch (err) {
      const m = mensajeError(err);
      if (m) setAviso({ texto: m, tono: 'error' });
    }
  };
  const ver = async (titulo: string, nombre: string, args: Record<string, unknown>, diff = false, formatear?: (r: unknown) => string) => {
    try {
      const r = await herramienta(id, nombre, { proyecto_id: proyecto, ...args });
      setVisor({ titulo, texto: formatear ? formatear(r) : typeof r === 'string' ? r : JSON.stringify(r, null, 2), diff });
    } catch (err) {
      const m = mensajeError(err);
      if (m) setAviso({ texto: m, tono: 'error' });
    }
  };

  const commit = async () => {
    const mensaje = await pedirTexto({ titulo: 'Commit', etiqueta: 'Mensaje', placeholder: 'feat: …', aceptar: 'Confirmar' });
    if (mensaje) await hacer('git_commit', { mensaje }, (r) => (typeof r === 'object' && r && 'hash' in r ? `Commit ${String((r as { hash: string }).hash)} creado.` : 'Commit creado.'));
  };
  const ramas = async () => {
    try {
      const r = await herramienta<Rama[]>(id, 'git_ramas', { proyecto_id: proyecto });
      const locales = Array.isArray(r) ? r.filter((x) => !x.remota) : [];
      setHoja({
        titulo: 'Ramas',
        acciones: [
          ...locales.map((x) => ({ titulo: `${x.actual ? '● ' : ''}${x.nombre}`, ...(x.ultimo_commit ? { detalle: x.ultimo_commit } : {}), alPulsar: () => void (x.actual || hacer('git_cambiar_rama', { nombre: x.nombre }, () => `Ahora en «${x.nombre}».`)) })),
          {
            titulo: '+ Rama nueva',
            alPulsar: async () => {
              const nombre = await pedirTexto({ titulo: 'Rama nueva', etiqueta: 'Nombre', placeholder: 'feature/…', aceptar: 'Crear y cambiar' });
              if (nombre) await hacer('git_crear_rama', { nombre }, () => `Rama «${nombre}» creada.`);
            },
          },
        ],
      });
    } catch (err) {
      const m = mensajeError(err);
      if (m) setAviso({ texto: m, tono: 'error' });
    }
  };

  const archivo = (a: Archivo | string, preparado: boolean, nuevo = false) => {
    const ruta = typeof a === 'string' ? a : a.ruta;
    return (
      <Pressable key={`${preparado}-${ruta}`} onPress={() => void ver(ruta, 'git_diff', { ruta, preparado }, true)} style={styles.archivo} testID={`git-archivo-${ruta}`}>
        <ThemedText type="small" style={[styles.estadoArchivo, { color: nuevo ? '#30D158' : preparado ? Colors.primary : '#FF9F0A' }]}>
          {nuevo ? 'N' : (typeof a === 'object' && a.estado?.[0]?.toUpperCase()) || 'M'}
        </ThemedText>
        <ThemedText type="small" numberOfLines={1} style={[styles.flex, { fontFamily: Fonts.mono }]}>
          {ruta}
        </ThemedText>
      </Pressable>
    );
  };

  const cambios = e ? e.preparados.length + e.sin_preparar.length + e.nuevos_sin_seguimiento.length : 0;

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Versiones (git)' }} />
      <ScrollView contentContainerStyle={styles.contenido} refreshControl={<RefreshControl refreshing={false} onRefresh={() => void estado.refetch()} />}>
        <AvisoEquipo id={id} />
        <SelectorProyecto proyectos={proyectos} valor={proyecto} alCambiar={setProyecto} />
        {!!aviso && <Alert message={aviso.texto} tone={aviso.tono} />}
        {estado.error && <Alert message={mensajeError(estado.error) ?? 'Error'} />}
        {e?.repo === false && <ThemedText themeColor="textSecondary">{e.mensaje}</ThemedText>}
        {e && e.repo !== false && (
          <>
            <Pressable onPress={() => void ramas()} testID="git-rama">
              <ThemedView type="backgroundElement" style={styles.tarjeta}>
                <View style={styles.flex}>
                  <ThemedText type="smallBold">⎇ {e.rama}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {e.sin_rama_remota ? 'Sin rama remota' : `${e.sigue_a} · ↑${e.por_enviar ?? 0} ↓${e.por_traer ?? 0}`}
                    {e.operacion_en_curso ? ` · ${e.operacion_en_curso} en curso` : ''}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: Colors.primary }}>Ramas ›</ThemedText>
              </ThemedView>
            </Pressable>
            <View style={styles.botones}>
              <Button title="Traer" variant="secondary" style={styles.flex} disabled={!listo || accion.isPending} onPress={() => void hacer('git_traer', {}, (r) => String((r as { mensaje?: string })?.mensaje ?? 'Hecho.'))} testID="git-traer" />
              <Button title={`Enviar${e.por_enviar ? ` (${e.por_enviar})` : ''}`} variant="secondary" style={styles.flex} disabled={!listo || accion.isPending || e.sin_rama_remota} onPress={() => void hacer('git_enviar', {}, (r) => String((r as { mensaje?: string })?.mensaje ?? 'Enviado.'))} testID="git-enviar" />
              <Button title="Historial" variant="secondary" style={styles.flex} onPress={() => void ver('Historial', 'git_historial', { limite: 40 }, false, (r) => (Array.isArray(r) ? (r as Commit[]).map((c) => `${c.hash}  ${c.fecha}  ${c.autor}\n  ${c.asunto}${c.refs?.length ? `  (${c.refs.join(', ')})` : ''}`).join('\n\n') : String(r)))} testID="git-historial" />
            </View>

            {!!e.en_conflicto.length && <Alert message={`En conflicto: ${e.en_conflicto.join(', ')}. Resuélvelo en el PC.`} />}
            {!cambios && <ThemedText themeColor="textSecondary">Sin cambios: todo está confirmado.</ThemedText>}

            {!!e.preparados.length && (
              <View style={styles.seccion}>
                <View style={styles.cabecera}>
                  <ThemedText type="smallBold" style={styles.flex}>
                    Preparados · {e.preparados.length}
                  </ThemedText>
                  <Button title="Commit" onPress={() => void commit()} disabled={!listo} testID="git-commit" />
                </View>
                {e.preparados.map((a) => archivo(a, true))}
              </View>
            )}
            {!!(e.sin_preparar.length || e.nuevos_sin_seguimiento.length) && (
              <View style={styles.seccion}>
                <View style={styles.cabecera}>
                  <ThemedText type="smallBold" style={styles.flex}>
                    Sin preparar · {e.sin_preparar.length + e.nuevos_sin_seguimiento.length}
                  </ThemedText>
                  <Button title="Preparar todo" variant="secondary" onPress={() => void hacer('git_preparar', { todo: true })} disabled={!listo} testID="git-preparar" />
                </View>
                {e.sin_preparar.map((a) => archivo(a, false))}
                {e.nuevos_sin_seguimiento.map((r) => archivo(r, false, true))}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} diff={visor?.diff} alCerrar={() => setVisor(undefined)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  seccion: { gap: Spacing.one },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.one },
  botones: { flexDirection: 'row', gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  archivo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: 6 },
  estadoArchivo: { width: 16, fontWeight: '700' },
});
