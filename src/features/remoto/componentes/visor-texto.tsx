import * as Clipboard from 'expo-clipboard';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonIcono, colores, esp, familias, Fondo, haptica, medida, Texto } from '@/diseno';

/** Color de cada línea de un diff unificado. */
export function colorLineaDiff(l: string): string {
  if (l.startsWith('+') && !l.startsWith('+++')) return colores.ok;
  if (l.startsWith('-') && !l.startsWith('---')) return colores.error;
  if (l.startsWith('@@')) return colores.acento;
  if (l.startsWith('diff ') || l.startsWith('index ') || l.startsWith('+++') || l.startsWith('---')) return colores.textoTenue;
  return colores.terminalTexto;
}

/** Texto largo (diff, detalle, resultado) a pantalla completa, con copiar. Los diffs colorean + y −. */
export function VisorTexto({ titulo, texto, alCerrar, diff }: { titulo: string; texto?: string; alCerrar: () => void; diff?: boolean }) {
  const insets = useSafeAreaInsets();
  if (texto === undefined) return null;
  return (
    <Modal animationType="slide" visible onRequestClose={alCerrar} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.raiz, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Fondo />
        <View style={styles.cabecera}>
          <BotonIcono icono="cerrar" etiqueta="Cerrar" onPress={alCerrar} testID="visor-cerrar" />
          <Texto v="destacado" numberOfLines={1} centro style={styles.titulo}>
            {titulo}
          </Texto>
          <BotonIcono
            icono="copiar"
            etiqueta="Copiar"
            onPress={() => {
              void Clipboard.setStringAsync(texto);
              haptica.exito();
            }}
          />
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.contenido}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text selectable style={styles.mono}>
              {diff
                ? texto.split('\n').map((l, i) => (
                    <Text key={i} style={{ color: colorLineaDiff(l) }}>
                      {l + '\n'}
                    </Text>
                  ))
                : texto}
            </Text>
          </ScrollView>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colores.fondo },
  flex: { flex: 1 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, paddingHorizontal: esp.e3, height: medida.barra, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.borde },
  titulo: { flex: 1 },
  contenido: { padding: esp.e4 },
  mono: { fontFamily: familias.mono, fontSize: 12.5, lineHeight: 18.5, color: colores.terminalTexto },
});
