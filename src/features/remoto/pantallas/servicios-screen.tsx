import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, TextField, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { mensajeError, useAccion, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Proyecto = { id: string; nombre: string; servicios_en_marcha: number };
type Servicio = { id: string; nombre: string; comando: string; carpeta?: string; puerto?: number; estado: string; mensaje?: string; terminal?: string };

const ESTADOS: Record<string, { texto: string; color: string }> = {
  listo: { texto: 'En marcha', color: '#30D158' },
  arrancando: { texto: 'Arrancando…', color: '#FF9F0A' },
  pendiente: { texto: 'En cola…', color: '#FF9F0A' },
  error: { texto: 'Error', color: '#FF453A' },
  omitido: { texto: 'Omitido', color: '#8E8E93' },
  detenido: { texto: 'Detenido', color: '#8E8E93' },
};

/** Servicios de arranque de cada proyecto del PC: estado en vivo, arrancar/detener/reiniciar, ver su salida y configurarlos. */
export function ServiciosScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const theme = useTheme();
  const proyectos = useHerramienta<{ proyectos: Proyecto[] }>(id, 'odesk_proyectos', {}, { activo: listo });
  const lista = useMemo(() => (typeof proyectos.data === 'object' ? proyectos.data.proyectos : []), [proyectos.data]);
  const [elegido, setProyecto] = useState<string | undefined>(inicial);
  // Sin elegir: el primero con servicios en marcha, o el primero.
  const proyecto = elegido ?? (lista.find((p) => p.servicios_en_marcha > 0) ?? lista[0])?.id;

  const servicios = useHerramienta<Servicio[]>(id, 'servicios_listar', { proyecto_id: proyecto }, { activo: listo && !!proyecto, cada: 2_500 });
  const accion = useAccion(id);
  const [aviso, setAviso] = useState<{ texto: string; tono: 'error' | 'info' }>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [editando, setEditando] = useState<Partial<Servicio> | undefined>();

  const hacer = async (nombre: string, args: Record<string, unknown>, exito: string) => {
    setAviso(undefined);
    try {
      const r = await accion.mutateAsync({ nombre, args: { proyecto_id: proyecto, ...args }, ms: 60_000 });
      const motivo = typeof r === 'object' && r && 'motivo' in r ? String((r as { motivo: string }).motivo) : undefined;
      setAviso(motivo ? { texto: motivo, tono: 'error' } : { texto: exito, tono: 'info' });
    } catch (e) {
      const m = mensajeError(e);
      if (m) setAviso({ texto: m, tono: 'error' });
    }
  };

  const lst = Array.isArray(servicios.data) ? servicios.data : [];
  const sinComandos = typeof servicios.data === 'string' ? servicios.data : undefined;
  const enMarcha = lst.filter((s) => s.estado === 'listo' || s.estado === 'arrancando' || s.estado === 'pendiente').length;

  const verSalida = (s: Servicio) => s.terminal && router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: s.terminal, titulo: s.nombre } });

  const accionesServicio = (s: Servicio): AccionHoja[] => {
    const vivo = s.estado === 'listo' || s.estado === 'arrancando' || s.estado === 'pendiente';
    return [
      ...(vivo && s.terminal ? [{ titulo: 'Ver salida y escribir', alPulsar: () => verSalida(s) }] : []),
      vivo
        ? { titulo: 'Reiniciar', alPulsar: () => void hacer('servicios_reiniciar', { ids: [s.id] }, `«${s.nombre}» reiniciado.`) }
        : { titulo: 'Arrancar', alPulsar: () => void hacer('servicios_arrancar', { ids: [s.id], esperar: false }, `Arrancando «${s.nombre}»…`) },
      ...(vivo ? [{ titulo: 'Detener', peligro: true, alPulsar: () => void hacer('servicios_detener', { ids: [s.id] }, `«${s.nombre}» detenido.`) }] : []),
      { titulo: 'Editar', alPulsar: () => setEditando(s) },
      { titulo: 'Eliminar comando', detalle: 'Se borra de la cuenta (todos los equipos)', peligro: true, alPulsar: () => void hacer('servicio_eliminar', { id: s.id }, `«${s.nombre}» eliminado.`) },
    ];
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Servicios' }} />
      <ScrollView
        contentContainerStyle={styles.contenido}
        refreshControl={<RefreshControl refreshing={servicios.isFetching && !servicios.isLoading && !servicios.isRefetching} onRefresh={() => void servicios.refetch()} />}>
        <AvisoEquipo id={id} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {lista.map((p) => {
            const sel = p.id === proyecto;
            return (
              <Pressable
                key={p.id}
                onPress={() => setProyecto(p.id)}
                style={[styles.chip, { borderColor: sel ? Colors.primary : theme.border, backgroundColor: sel ? Colors.primary : 'transparent' }]}
                testID={`servicios-proyecto-${p.id}`}>
                <ThemedText type="small" style={{ color: sel ? '#fff' : theme.text }}>
                  {p.nombre}
                  {p.servicios_en_marcha ? ` · ${p.servicios_en_marcha}` : ''}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
        {!!aviso && <Alert message={aviso.texto} tone={aviso.tono} />}
        {servicios.error && <Alert message={mensajeError(servicios.error) ?? 'Error'} />}

        {!!proyecto && (
          <View style={styles.botones}>
            <Button
              title={enMarcha ? 'Detener todos' : 'Arrancar todos'}
              variant={enMarcha ? 'secondary' : 'primary'}
              style={styles.flex}
              disabled={!listo || !lst.length || accion.isPending}
              onPress={() => void (enMarcha ? hacer('servicios_detener', {}, 'Servicios detenidos.') : hacer('servicios_arrancar', { esperar: false }, 'Arrancando servicios…'))}
              testID="servicios-todos"
            />
            <Button title="+ Comando" variant="secondary" style={styles.flex} disabled={!listo} onPress={() => setEditando({})} testID="servicio-nuevo" />
          </View>
        )}

        {servicios.isLoading && !!proyecto && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
        {!!sinComandos && <ThemedText themeColor="textSecondary">{sinComandos}</ThemedText>}

        {lst.map((s) => {
          const e = ESTADOS[s.estado] ?? { texto: s.estado, color: '#8E8E93' };
          return (
            <Pressable key={s.id} onPress={() => setHoja({ titulo: `${s.nombre} · ${s.comando}`, acciones: accionesServicio(s) })} testID={`servicio-${s.id}`}>
              {({ pressed }) => (
                <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                  <View style={[styles.punto, { backgroundColor: e.color }]} />
                  <View style={styles.flex}>
                    <ThemedText type="smallBold">
                      {s.nombre}
                      {s.puerto ? <ThemedText type="small" themeColor="textSecondary">{`  :${s.puerto}`}</ThemedText> : null}
                    </ThemedText>
                    <ThemedText type="code" themeColor="textSecondary" numberOfLines={1}>
                      {s.comando}
                    </ThemedText>
                    <ThemedText type="small" style={{ color: e.color }}>
                      {e.texto}
                      {s.mensaje && s.mensaje !== e.texto ? ` · ${s.mensaje}` : ''}
                    </ThemedText>
                  </View>
                  {s.terminal ? (
                    <Pressable onPress={() => verSalida(s)} hitSlop={10} accessibilityLabel={`Ver salida de ${s.nombre}`}>
                      <ThemedText style={{ color: Colors.primary }}>Salida ›</ThemedText>
                    </Pressable>
                  ) : (
                    <ThemedText style={{ color: Colors.primary }}>•••</ThemedText>
                  )}
                </ThemedView>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      {editando && (
        <FormServicio
          inicial={editando}
          alCerrar={() => setEditando(undefined)}
          alGuardar={async (v) => {
            setEditando(undefined);
            await hacer('servicio_guardar', { ...(editando.id ? { id: editando.id } : {}), ...v }, editando.id ? `«${v.nombre}» guardado.` : `«${v.nombre}» creado.`);
          }}
        />
      )}
    </ThemedView>
  );
}

function FormServicio({ inicial, alCerrar, alGuardar }: { inicial: Partial<Servicio>; alCerrar: () => void; alGuardar: (v: Record<string, unknown>) => void }) {
  const [nombre, setNombre] = useState(inicial.nombre ?? '');
  const [comando, setComando] = useState(inicial.comando ?? '');
  const [cwd, setCwd] = useState(inicial.carpeta ?? '');
  const [puerto, setPuerto] = useState(inicial.puerto ? String(inicial.puerto) : '');
  const puertoN = puerto.trim() ? Number(puerto) : undefined;
  const valido = !!nombre.trim() && !!comando.trim() && (puertoN === undefined || (Number.isInteger(puertoN) && puertoN > 0 && puertoN < 65536));
  return (
    <Modal transparent animationType="fade" visible onRequestClose={alCerrar}>
      <KeyboardAvoidingView behavior="padding" style={styles.fondo}>
        <ThemedView style={styles.caja}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <ThemedText type="subtitle">{inicial.id ? 'Editar comando' : 'Nuevo comando de arranque'}</ThemedText>
            <TextField label="Nombre" value={nombre} onChangeText={setNombre} placeholder="api, web…" autoCapitalize="none" testID="form-nombre" />
            <TextField label="Comando" value={comando} onChangeText={setComando} placeholder="pnpm dev" autoCapitalize="none" autoCorrect={false} testID="form-comando" />
            <TextField label="Subcarpeta (opcional)" value={cwd} onChangeText={setCwd} placeholder="vacío = raíz del proyecto" autoCapitalize="none" autoCorrect={false} />
            <TextField label="Puerto (opcional)" value={puerto} onChangeText={setPuerto} placeholder="3000" keyboardType="number-pad" />
            <View style={styles.botones}>
              <Button title="Cancelar" variant="secondary" style={styles.flex} onPress={alCerrar} />
              <Button
                title="Guardar"
                style={styles.flex}
                disabled={!valido}
                onPress={() => alGuardar({ nombre: nombre.trim(), comando: comando.trim(), cwd: cwd.trim(), ...(puertoN ? { puerto: puertoN, esperar: 'puerto' } : {}) })}
                testID="form-guardar"
              />
            </View>
          </ScrollView>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  chips: { gap: Spacing.two, paddingVertical: Spacing.one },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  botones: { flexDirection: 'row', gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  punto: { width: 10, height: 10, borderRadius: 5 },
  fondo: { flex: 1, justifyContent: 'center', padding: Spacing.four, backgroundColor: 'rgba(0,0,0,0.45)' },
  caja: { borderRadius: 20, width: '100%', maxWidth: 480, alignSelf: 'center', maxHeight: '90%' },
  form: { padding: Spacing.four, gap: Spacing.three },
});
