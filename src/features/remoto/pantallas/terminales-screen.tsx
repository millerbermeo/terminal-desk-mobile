import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Terminal = { id: string; titulo?: string; proyecto?: string; proyecto_id?: string; claude_code?: boolean; abierta_por_ia?: boolean; estado: string };
type Proyecto = { id: string; nombre: string };

/** Terminales abiertas en el PC (de proyectos, de servicios o de la IA) y abrir una nueva en un proyecto. */
export function TerminalesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const terminales = useHerramienta<Terminal[]>(id, 'terminal_listar', {}, { activo: listo, cada: 5_000 });
  const proyectos = useHerramienta<{ proyectos: Proyecto[] }>(id, 'odesk_proyectos', {}, { activo: listo });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [error, setError] = useState<string>();
  const lista = Array.isArray(terminales.data) ? terminales.data : [];

  const abrir = (t: { id: string; titulo?: string }) => router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: t.id, titulo: t.titulo ?? 'Terminal' } });

  const nueva = async (p: Proyecto, claude: boolean) => {
    setError(undefined);
    try {
      const r = await herramienta<{ terminal: string; titulo: string }>(id, 'terminal_abrir', { proyecto_id: p.id, claude, titulo: `${p.nombre}${claude ? ' · Claude' : ''} · celular` });
      if (typeof r === 'object') abrir({ id: r.terminal, titulo: r.titulo });
      void terminales.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    }
  };

  const elegirProyecto = () => {
    const ps = typeof proyectos.data === 'object' ? proyectos.data.proyectos : [];
    setHoja({
      titulo: 'Abrir una terminal en…',
      acciones: ps.flatMap((p) => [
        { titulo: p.nombre, detalle: 'Terminal', alPulsar: () => void nueva(p, false) },
        { titulo: `${p.nombre} · Claude Code`, detalle: 'Terminal con Claude Code lanzado', alPulsar: () => void nueva(p, true) },
      ]),
    });
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Terminales' }} />
      <ScrollView contentContainerStyle={styles.contenido} refreshControl={<RefreshControl refreshing={false} onRefresh={() => void terminales.refetch()} />}>
        <AvisoEquipo id={id} />
        {!!error && <Alert message={error} />}
        {terminales.error && <Alert message={mensajeError(terminales.error) ?? 'Error'} />}
        <Pressable onPress={elegirProyecto} disabled={!listo} testID="terminal-nueva">
          <ThemedView type="backgroundElement" style={[styles.tarjeta, !listo && { opacity: 0.5 }]}>
            <ThemedText style={{ color: Colors.primary }}>+ Abrir una terminal en un proyecto</ThemedText>
          </ThemedView>
        </Pressable>
        {terminales.isLoading && listo && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
        {!terminales.isLoading && listo && !lista.length && <ThemedText themeColor="textSecondary">No hay terminales abiertas en el PC.</ThemedText>}
        {lista.map((t) => (
          <Pressable key={t.id} onPress={() => abrir(t)} testID={`terminal-${t.id}`}>
            {({ pressed }) => (
              <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                <View style={styles.flex}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {t.titulo ?? t.id}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {[t.proyecto, t.claude_code ? 'Claude Code' : '', t.abierta_por_ia ? 'abierta por la IA' : '', t.estado].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: Colors.primary }}>›</ThemedText>
              </ThemedView>
            )}
          </Pressable>
        ))}
      </ScrollView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
});
