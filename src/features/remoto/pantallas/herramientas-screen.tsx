import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Alert, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { clienteRemoto } from '../cliente';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';

export type EsquemaPropiedad = { type?: string | string[]; description?: string; enum?: string[]; items?: { type?: string } };
export type DefHerramienta = { nombre: string; descripcion: string; riesgo: string; esquema?: { properties?: Record<string, EsquemaPropiedad>; required?: string[] } };

/** Categoría de una herramienta por su nombre (para agruparlas). */
export function categoriaDe(nombre: string): string {
  const reglas: [RegExp, string][] = [
    [/^(odesk_proyectos|proyecto_|grupo_|listar_proyectos)/, 'Proyectos y grupos'],
    [/^servicio/, 'Servicios'],
    [/^terminal_/, 'Terminales'],
    [/^asistente_/, 'Asistente'],
    [/tarea/, 'Tareas'],
    [/^git_/, 'Git'],
    [/^github_/, 'GitHub'],
    [/^historial_/, 'Historial local'],
    [/^memoria_/, 'Memoria del Asistente'],
    [/^(ajustes_|cuenta_|consumo)/, 'Ajustes, cuenta y consumo'],
    [/^comando/, 'Comandos «/»'],
    [/^agente/, 'Agentes y skills'],
    [/^equipos_/, 'Mis equipos'],
    [/^api_/, 'Cliente API'],
    [/^chat_/, 'Chat entre cuentas'],
  ];
  return reglas.find(([re]) => re.test(nombre))?.[1] ?? 'Otras';
}

export function useHerramientas(equipoId: string, activo: boolean) {
  return useQuery({ queryKey: ['remoto', equipoId, 'lista-herramientas'], queryFn: () => clienteRemoto.pedir<DefHerramienta[]>(equipoId, 'herramientas'), enabled: activo, staleTime: 5 * 60_000 });
}

const RIESGO: Record<string, string> = { lectura: '', escritura: '✎', ejecucion: '⚡' };

/** Todas las herramientas de Odesk Code que el celular puede usar, por categoría y con buscador. */
export function HerramientasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const theme = useTheme();
  const lista = useHerramientas(id, listo);
  const [filtro, setFiltro] = useState('');

  const grupos = useMemo(() => {
    const f = filtro.trim().toLowerCase();
    const todas = (lista.data ?? []).filter((h) => !f || h.nombre.includes(f) || h.descripcion.toLowerCase().includes(f));
    const m = new Map<string, DefHerramienta[]>();
    for (const h of todas) m.set(categoriaDe(h.nombre), [...(m.get(categoriaDe(h.nombre)) ?? []), h]);
    return [...m.entries()];
  }, [lista.data, filtro]);

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Todas las herramientas' }} />
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <AvisoEquipo id={id} />
        <ThemedText type="small" themeColor="textSecondary">
          Las mismas acciones con las que el Asistente controla Odesk Code. ✎ cambia algo · ⚡ ejecuta o publica. Lo que borra, cierra o publica pide la contraseña del PC.
        </ThemedText>
        <TextInput
          value={filtro}
          onChangeText={setFiltro}
          placeholder="Buscar (consumo, commit, chat…)"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.buscar, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
          testID="herramientas-buscar"
        />
        {lista.error && <Alert message={mensajeError(lista.error) ?? 'Error'} />}
        {lista.isLoading && listo && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
        {grupos.map(([cat, hs]) => (
          <View key={cat} style={styles.seccion}>
            <ThemedText type="smallBold">{cat}</ThemedText>
            {hs.map((h) => (
              <Pressable key={h.nombre} onPress={() => router.push({ pathname: '/equipo/[id]/herramienta/[nombre]', params: { id, nombre: h.nombre } })} testID={`herramienta-${h.nombre}`}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                    <View style={styles.flex}>
                      <ThemedText type="smallBold">
                        {h.nombre} <ThemedText type="small">{RIESGO[h.riesgo] ?? ''}</ThemedText>
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                        {h.descripcion}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: Colors.primary }}>›</ThemedText>
                  </ThemedView>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  buscar: { borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 15 },
  seccion: { gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
});
