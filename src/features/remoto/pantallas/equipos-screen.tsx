import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useLogout } from '@/features/auth/hooks/use-logout';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/auth-store';

import { clienteRemoto, useRemoto, type EquipoListado } from '../cliente';
import { PuntoEstado } from '../componentes/punto-estado';
import { useVinculos } from '../vinculos-store';

const haceCuanto = (iso: string): string => {
  const ms = Date.now() - Date.parse(iso);
  if (ms < 60_000) return 'hace un momento';
  if (ms < 3_600_000) return `hace ${Math.round(ms / 60_000)} min`;
  if (ms < 86_400_000) return `hace ${Math.round(ms / 3_600_000)} h`;
  return new Date(iso).toLocaleDateString();
};

/** Inicio: los escritorios de la cuenta (con Odesk Code abierto o no) y cuáles controla este celular. */
export function EquiposScreen() {
  const theme = useTheme();
  const equipos = useRemoto((s) => s.equipos);
  const conexion = useRemoto((s) => s.conexion);
  const vinculados = useVinculos((s) => s.equipos);
  const email = useAuthStore((s) => s.session?.user.email);
  const logout = useLogout();

  const abrir = (e: EquipoListado) => {
    if (vinculados[e.id]) router.push({ pathname: '/equipo/[id]', params: { id: e.id } });
    else router.push('/vincular');
  };

  return (
    <ThemedView style={styles.root}>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <FlatList
          data={equipos}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.contenido}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => clienteRemoto.refrescarEquipos()} />}
          ListHeaderComponent={
            <View style={styles.cabecera}>
              <View style={styles.fila}>
                <View style={styles.flex}>
                  <ThemedText type="subtitle">Tus equipos</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {email}
                  </ThemedText>
                </View>
                <View style={styles.conexion} testID="estado-conexion">
                  <PuntoEstado enLinea={conexion === 'conectado'} tamano={8} />
                  <ThemedText type="small" themeColor="textSecondary">
                    {conexion === 'conectado' ? 'Conectado' : conexion === 'conectando' ? 'Conectando…' : 'Sin conexión'}
                  </ThemedText>
                </View>
              </View>
              <Button title="Vincular equipo" onPress={() => router.push('/vincular')} testID="ir-vincular" />
            </View>
          }
          ListEmptyComponent={
            <ThemedView type="backgroundElement" style={styles.vacio}>
              <ThemedText type="smallBold">Todavía no hay equipos</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Abre Odesk Code en tu PC con esta misma cuenta, ve a «Control desde el celular» y pulsa «Mostrar código QR».
              </ThemedText>
            </ThemedView>
          }
          renderItem={({ item }) => {
            const vinculado = !!vinculados[item.id];
            return (
              <Pressable onPress={() => abrir(item)} accessibilityRole="button" testID={`equipo-${item.id}`}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && styles.presionado]}>
                    <PuntoEstado enLinea={item.enLinea} />
                    <View style={styles.flex}>
                      <ThemedText type="smallBold">{item.nombre}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {item.plataforma ?? 'PC'} · {item.enLinea ? 'Odesk abierto' : `visto ${haceCuanto(item.ultimaConexion)}`}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" style={{ color: vinculado ? Colors.primary : theme.textSecondary }}>
                      {vinculado ? 'Controlar ›' : 'Vincular'}
                    </ThemedText>
                  </ThemedView>
                )}
              </Pressable>
            );
          }}
          ListFooterComponent={
            <Button title="Cerrar sesión" variant="ghost" loading={logout.isPending} onPress={() => logout.mutate()} style={styles.salir} />
          }
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  cabecera: { gap: Spacing.three, marginBottom: Spacing.two },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  conexion: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 16 },
  presionado: { opacity: 0.8 },
  vacio: { padding: Spacing.four, borderRadius: 16, gap: Spacing.two },
  salir: { marginTop: Spacing.four },
});
