import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { BloqueTurno, PasoPlan, TurnoRemoto } from '../turnos';
import { Markdown } from './markdown';

export type AccionTurno = 'copiar' | 'deshacer' | 'reenviar' | 'sugerencia';

/** Herramientas que cambian archivos (las que «Deshacer cambios» puede devolver). */
const EDITAN = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit']);

const ESTADO: Record<string, string> = {
  cancelado: 'Detenido',
  error: 'Terminó con error',
  limite_pasos: 'Llegó al límite de pasos',
  rechazado: 'Rechazado',
  fallido: 'Falló',
};

function Bloque({ b, alSugerencia }: { b: BloqueTurno; alSugerencia?: (mensaje: string) => void }) {
  const theme = useTheme();
  switch (b.t) {
    case 'texto':
      return <Markdown texto={b.texto} alAccion={alSugerencia} />;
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

function Plan({ plan }: { plan: PasoPlan[] }) {
  const theme = useTheme();
  return (
    <View style={[styles.plan, { borderColor: theme.border }]}>
      <ThemedText type="smallBold">Plan</ThemedText>
      {plan.map((p, i) => (
        <View key={i} style={styles.paso}>
          <ThemedText style={{ color: p.estado === 'hecho' ? '#34C759' : p.estado === 'en_curso' ? Colors.primary : theme.textSecondary }}>
            {p.estado === 'hecho' ? '✓' : p.estado === 'en_curso' ? '▸' : '○'}
          </ThemedText>
          <ThemedText type="small" style={[styles.flex, p.estado === 'hecho' && { color: theme.textSecondary, textDecorationLine: 'line-through' }]}>
            {p.texto}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/** Un intercambio del chat: lo que se pidió y lo que hizo/respondió el Asistente. `alAccion` debe ser estable (va memoizado). */
export const TurnoVista = memo(function TurnoVista({ turno, alAccion }: { turno: TurnoRemoto; alAccion?: (accion: AccionTurno, turno: TurnoRemoto, mensaje?: string) => void }) {
  const theme = useTheme();
  const enCurso = turno.estado === 'en_curso';
  const editoArchivos = turno.bloques.some((b) => b.t === 'herramienta' && b.estado === 'ok' && EDITAN.has(b.nombre));
  const acciones: { a: AccionTurno; etiqueta: string }[] = enCurso || !alAccion
    ? []
    : [
        ...(turno.bloques.some((b) => b.t === 'texto') ? [{ a: 'copiar' as const, etiqueta: 'Copiar' }] : []),
        ...(turno.mensajeId && editoArchivos ? [{ a: 'deshacer' as const, etiqueta: 'Deshacer cambios' }] : []),
        ...(turno.prompt && !turno.lateral ? [{ a: 'reenviar' as const, etiqueta: 'Volver a enviar' }] : []),
      ];
  return (
    <View style={styles.turno}>
      {!!turno.prompt && (
        <View style={[styles.burbuja, { backgroundColor: turno.lateral ? '#5E5CE6' : Colors.primary }]}>
          {turno.lateral && <ThemedText style={styles.etiquetaLateral}>Pregunta sobre la tarea</ThemedText>}
          <ThemedText selectable style={styles.textoUsuario}>
            {turno.prompt}
          </ThemedText>
        </View>
      )}
      <ThemedView type="backgroundElement" style={styles.respuesta}>
        {!!turno.plan?.length && <Plan plan={turno.plan} />}
        {turno.bloques.map((b, i) => (
          <Bloque key={i} b={b} alSugerencia={enCurso || !alAccion ? undefined : (m) => alAccion('sugerencia', turno, m)} />
        ))}
        {!!turno.parcial && <Markdown texto={`${turno.parcial}▍`} />}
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
      {acciones.length > 0 && (
        <View style={styles.acciones}>
          {acciones.map((x) => (
            <Pressable key={x.a} onPress={() => alAccion?.(x.a, turno)} hitSlop={6} testID={`turno-${x.a}`}>
              <ThemedText type="small" style={{ color: x.a === 'deshacer' ? theme.danger : Colors.primary }}>
                {x.etiqueta}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      )}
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
  plan: { borderWidth: 1, borderRadius: 10, padding: Spacing.two, gap: 4 },
  paso: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  acciones: { flexDirection: 'row', gap: Spacing.four, paddingHorizontal: Spacing.two },
  etiquetaLateral: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginBottom: 2 },
});
