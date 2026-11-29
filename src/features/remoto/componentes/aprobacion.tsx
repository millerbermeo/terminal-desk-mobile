import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, TextField, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { clienteRemoto, ErrorRemoto } from '../cliente';
import type { SolicitudPendiente } from '../protocolo';

type Props = { equipoId: string; nombreEquipo: string; solicitud: SolicitudPendiente };

/**
 * Aprobación pedida por el Asistente. Aprobar exige la contraseña del usuario del PC (se verifica en el PC, no en el servidor);
 * rechazar no. Las preguntas con opciones se contestan aquí mismo.
 */
export function Aprobacion({ equipoId, nombreEquipo, solicitud }: Props) {
  const theme = useTheme();
  const [password, setPassword] = useState('');
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<'aprobar' | 'rechazar' | null>(null);
  const [error, setError] = useState('');

  const preguntas = solicitud.preguntas ?? [];
  const faltaRespuesta = preguntas.some((p) => !respuestas[p.pregunta]);

  const responder = async (aprobado: boolean) => {
    setError('');
    if (aprobado && !password) return setError(`Escribe la contraseña de ${nombreEquipo}.`);
    setOcupado(aprobado ? 'aprobar' : 'rechazar');
    try {
      await clienteRemoto.pedir(equipoId, 'responder', {
        solicitudId: solicitud.solicitudId,
        aprobado,
        ...(aprobado ? { password } : {}),
        ...(preguntas.length ? { respuestas } : {}),
      });
      setPassword('');
    } catch (e) {
      setError(e instanceof ErrorRemoto || e instanceof Error ? e.message : 'No se pudo responder.');
    } finally {
      setOcupado(null);
    }
  };

  const titulo = solicitud.sudo
    ? 'Comando con sudo'
    : solicitud.credenciales
      ? 'Acceso a credenciales'
      : solicitud.clase === 'pregunta'
        ? 'El Asistente pregunta'
        : solicitud.destructivo
          ? 'Acción destructiva'
          : 'Aprobación pendiente';

  return (
    <ThemedView type="backgroundElement" style={[styles.tarjeta, { borderColor: solicitud.destructivo ? theme.danger : '#FF9F0A' }]} testID="aprobacion">
      <ThemedText type="smallBold" style={{ color: solicitud.destructivo ? theme.danger : '#FF9F0A' }}>
        {titulo}
        {solicitud.herramienta ? ` · ${solicitud.herramienta}` : ''}
      </ThemedText>
      <ThemedText selectable>{solicitud.contenido}</ThemedText>
      {!!solicitud.detalle && (
        <ScrollView style={[styles.detalle, { borderColor: theme.border }]} nestedScrollEnabled>
          <ThemedText selectable type="small" style={{ fontFamily: Fonts.mono }}>
            {solicitud.detalle}
          </ThemedText>
        </ScrollView>
      )}
      {preguntas.map((p) => (
        <View key={p.pregunta} style={styles.pregunta}>
          <ThemedText type="smallBold">{p.pregunta}</ThemedText>
          {p.opciones.map((o) => {
            const elegida = respuestas[p.pregunta] === o.etiqueta;
            return (
              <Pressable
                key={o.etiqueta}
                accessibilityRole="radio"
                accessibilityState={{ selected: elegida }}
                onPress={() => setRespuestas((r) => ({ ...r, [p.pregunta]: o.etiqueta }))}
                style={[styles.opcion, { borderColor: elegida ? Colors.primary : theme.border }]}>
                <ThemedText type="smallBold" style={elegida ? { color: Colors.primary } : undefined}>
                  {o.etiqueta}
                </ThemedText>
                {!!o.descripcion && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {o.descripcion}
                  </ThemedText>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
      <TextField
        label={`Contraseña de ${nombreEquipo}`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        revealable
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Contraseña del usuario del PC"
        editable={!ocupado}
        testID="aprobacion-password"
      />
      {!!error && <Alert message={error} />}
      <View style={styles.acciones}>
        <Button title="Rechazar" variant="secondary" style={styles.flex} onPress={() => responder(false)} loading={ocupado === 'rechazar'} disabled={!!ocupado} />
        <Button title="Aprobar" style={styles.flex} onPress={() => responder(true)} loading={ocupado === 'aprobar'} disabled={!!ocupado || faltaRespuesta} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  tarjeta: { borderWidth: 1.5, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  detalle: { maxHeight: 140, borderWidth: 1, borderRadius: 8, padding: Spacing.two },
  pregunta: { gap: Spacing.one },
  opcion: { borderWidth: 1, borderRadius: 10, padding: Spacing.two },
  acciones: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
