import { memo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { BloqueTurno, TurnoRemoto } from '../turnos';

const ESTADO: Record<string, string> = {
  cancelado: 'Detenido',
  error: 'Terminó con error',
  limite_pasos: 'Llegó al límite de pasos',
  rechazado: 'Rechazado',
  fallido: 'Falló',
};

function Bloque({ b }: { b: BloqueTurno }) {
  const theme = useTheme();
  switch (b.t) {
    case 'texto':
      return (
        <ThemedText selectable style={styles.texto}>
          {b.texto}
        </ThemedText>
      );
    case 'herramienta':
      return (
        <View style={[styles.herramienta, { borderColor: theme.border, marginLeft: b.profundidad * Spacing.three }]}>
          {b.estado === 'en_curso' ? (
            <ActivityIndicator size="small" />
          ) : (
            <ThemedText style={{ color: b.estado === 'ok' ? '#34C759' : theme.danger }}>{b.estado === 'ok' ? '✓' : '✕'}</ThemedText>
          )}
          <View style={styles.flex}>
            <ThemedText type="smallBold">{b.nombre}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2} style={{ fontFamily: Fonts.mono }}>
              {b.resumen}
            </ThemedText>
          </View>
        </View>
      );
    case 'aviso':
      return (
        <ThemedText type="small" themeColor="textSecondary">
          · {b.texto}
        </ThemedText>
      );
    case 'solicitud':
      return (
        <ThemedText type="small" style={{ color: b.resuelta ? theme.textSecondary : '#FF9F0A' }}>
          {b.resuelta ? '✓ Aprobación respondida' : '⏳ Esperando tu aprobación'}: {b.contenido}
        </ThemedText>
      );
  }
}

/** Un intercambio del chat: lo que se pidió y lo que hizo/respondió el Asistente. */
export const TurnoVista = memo(function TurnoVista({ turno }: { turno: TurnoRemoto }) {
  const theme = useTheme();
  const enCurso = turno.estado === 'en_curso';
  return (
    <View style={styles.turno}>
      {!!turno.prompt && (
        <View style={[styles.burbuja, { backgroundColor: Colors.primary }]}>
          <ThemedText selectable style={styles.textoUsuario}>
            {turno.prompt}
          </ThemedText>
        </View>
      )}
      <ThemedView type="backgroundElement" style={styles.respuesta}>
        {turno.bloques.map((b, i) => (
          <Bloque key={i} b={b} />
        ))}
        {!!turno.parcial && (
          <ThemedText selectable style={styles.texto}>
            {turno.parcial}▍
          </ThemedText>
        )}
        {enCurso && !turno.parcial && (
          <View style={styles.pensando}>
            <ActivityIndicator size="small" />
            <ThemedText type="small" themeColor="textSecondary">
              Trabajando…
            </ThemedText>
          </View>
        )}
        {!enCurso && turno.estado !== 'completado' && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {ESTADO[turno.estado] ?? turno.estado}
            {turno.error ? `: ${turno.error}` : ''}
          </ThemedText>
        )}
        {!enCurso && turno.estado === 'completado' && turno.bloques.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            (sin respuesta de texto)
          </ThemedText>
        )}
      </ThemedView>
    </View>
  );
});

const styles = StyleSheet.create({
  turno: { gap: Spacing.two },
  flex: { flex: 1 },
  burbuja: { alignSelf: 'flex-end', maxWidth: '88%', borderRadius: 16, borderBottomRightRadius: 4, padding: Spacing.three },
  textoUsuario: { color: '#ffffff' },
  respuesta: { borderRadius: 16, borderBottomLeftRadius: 4, padding: Spacing.three, gap: Spacing.two },
  texto: { fontSize: 15, lineHeight: 22 },
  herramienta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: 10, padding: Spacing.two },
  pensando: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
