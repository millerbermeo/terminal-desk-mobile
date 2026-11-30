import { useEffect, useState, type ReactNode } from 'react';
import { Dimensions, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptica, Pulsable, Texto } from './base';
import { Icono, type NombreIcono } from './iconos';
import { colores, esp, medida, muelle, muelleHoja, radio } from './tokens';

const ALTO = Dimensions.get('window').height;

/** Dónde se detendría un lanzamiento con esa velocidad (la proyección de Apple, como el desplazamiento con inercia). */
function proyectar(velocidad: number, desaceleracion = 0.998): number {
  'worklet';
  return ((velocidad / 1000) * desaceleracion) / (1 - desaceleracion);
}

/** Resistencia progresiva al pasar el borde: cuanto más lejos, menos sigue al dedo. */
function goma(exceso: number, dimension: number, k = 0.55): number {
  'worklet';
  return (exceso * dimension * k) / (dimension + k * Math.abs(exceso));
}

/**
 * Hoja que sube desde abajo (material elevado + velo que atenúa el fondo: tarea modal). Entra y sale por el mismo camino; se
 * arrastra 1:1 desde el asa o la cabecera, con goma hacia arriba, y al soltar decide por la PROYECCIÓN del impulso (un golpe
 * corto hacia abajo la cierra aunque apenas se haya movido). Se puede agarrar a mitad de animación.
 */
export function Hoja({ visible, alCerrar, titulo, children, style, sinDesplazar, pie }: { visible: boolean; alCerrar: () => void; titulo?: string; children: ReactNode; style?: StyleProp<ViewStyle>; sinDesplazar?: boolean; pie?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reducido = useReducedMotion();
  const [montada, setMontada] = useState(visible);
  const y = useSharedValue(ALTO);
  const velo = useSharedValue(0);
  const inicio = useSharedValue(0);
  const [alto, setAlto] = useState(ALTO * 0.6);
  // Se monta en cuanto se pide (estado derivado de la prop, sin esperar a un efecto).
  if (visible && !montada) setMontada(true);

  useEffect(() => {
    if (visible) {
      y.set(reducido ? withTiming(0, { duration: 180 }) : withSpring(0, muelleHoja));
      velo.set(withTiming(1, { duration: 220 }));
    } else if (montada) {
      velo.set(withTiming(0, { duration: 200 }));
      y.set(withTiming(alto + 40, { duration: reducido ? 140 : 240 }, (fin) => fin && scheduleOnRN(setMontada, false)));
    }
    // `montada`/`alto` solo deciden el camino de salida: no deben relanzar la animación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const gesto = usePanGesture({
    activeOffsetY: [-8, 8],
    onBegin: () => {
      'worklet';
      inicio.set(y.get());
    },
    onUpdate: (e) => {
      'worklet';
      const v = inicio.get() + e.translationY;
      y.set(v < 0 ? goma(v, alto) : v);
      velo.set(Math.max(0, 1 - Math.max(0, v) / Math.max(alto, 1)));
    },
    onDeactivate: (e) => {
      'worklet';
      const destino = y.get() + proyectar(e.velocityY);
      if (destino > alto * 0.45) {
        velo.set(withTiming(0, { duration: 180 }));
        y.set(withSpring(alto + 40, { ...muelleHoja, velocity: e.velocityY }, (fin) => fin && scheduleOnRN(cerrarDesdeGesto)));
      } else {
        y.set(withSpring(0, { dampingRatio: 0.8, duration: 380, velocity: e.velocityY }));
        velo.set(withTiming(1, { duration: 160 }));
      }
    },
  });

  function cerrarDesdeGesto() {
    setMontada(false);
    haptica.toque();
    alCerrar();
  }

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const fondo = useAnimatedStyle(() => ({ opacity: velo.get() }));
  if (!montada) return null;

  const cabecera = (
    <View style={estilos.cabeceraHoja}>
      <View style={estilos.asa} />
      {!!titulo && (
        <Texto v="pie" peso="seminegrita" tono="suave" centro numberOfLines={2} style={{ paddingHorizontal: esp.e5 }}>
          {titulo}
        </Texto>
      )}
    </View>
  );

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={alCerrar}>
      <GestureHandlerRootView style={estilos.flex}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colores.velo }, fondo]}>
          <Pressable style={estilos.flex} onPress={alCerrar} accessibilityLabel="Cerrar" />
        </Animated.View>
        {/* El hueco de arriba va en el contenedor (no como `maxHeight` fijo): con el teclado abierto el espacio libre se encoge y
            la hoja con él (su contenido se desplaza) en vez de salirse por debajo de la barra de estado. */}
        <KeyboardAvoidingView behavior="padding" style={[estilos.contenedor, { paddingTop: insets.top + 24 }]} pointerEvents="box-none">
          <Animated.View
            onLayout={(e) => setAlto(e.nativeEvent.layout.height)}
            style={[estilos.hoja, { paddingBottom: Math.max(insets.bottom, esp.e3), maxHeight: '100%', flexShrink: 1 }, panel, style]}>
            <GestureDetector gesture={gesto}>{cabecera}</GestureDetector>
            {sinDesplazar ? children : (
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={estilos.cuerpo}>
                {children}
              </ScrollView>
            )}
            {pie}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export interface AccionHoja {
  titulo: string;
  detalle?: string;
  icono?: NombreIcono;
  peligro?: boolean;
  /** Marca de «elegida» (listas de opciones). */
  activa?: boolean;
  alPulsar: () => void;
}

/** Menú de acciones (sube desde abajo). `acciones` vacío o `undefined` = cerrado. Lo destructivo va en rojo y al final. */
export function HojaAcciones({ titulo, acciones, alCerrar }: { titulo?: string; acciones?: AccionHoja[]; alCerrar: () => void }) {
  // Mientras sale conserva lo último que mostró (si no, se vaciaría antes de bajar).
  const [ultimas, setUltimas] = useState(acciones);
  const [ultimoTitulo, setUltimoTitulo] = useState(titulo);
  if (acciones?.length && acciones !== ultimas) {
    setUltimas(acciones);
    setUltimoTitulo(titulo);
  }
  const lista = acciones?.length ? acciones : ultimas;
  return (
    <Hoja visible={!!acciones?.length} alCerrar={alCerrar} titulo={acciones?.length ? titulo : ultimoTitulo}>
      <View style={estilos.acciones}>
        {(lista ?? []).map((a) => (
          <Pulsable
            key={a.titulo}
            resaltar
            escala={1}
            accessibilityRole="button"
            testID={`accion-${a.titulo}`}
            onPress={() => {
              alCerrar();
              // Tras empezar a cerrarse: la acción puede abrir otra hoja o un diálogo.
              setTimeout(a.alPulsar, 60);
            }}
            style={estilos.accion}>
            {!!a.icono && <Icono nombre={a.icono} tam={19} color={a.peligro ? colores.error : colores.textoSuave} />}
            <View style={estilos.flex}>
              <Texto v="destacado" peso="medio" tono={a.peligro ? 'error' : 'texto'}>
                {a.titulo}
              </Texto>
              {!!a.detalle && (
                <Texto v="nota" tono="suave" numberOfLines={3}>
                  {a.detalle}
                </Texto>
              )}
            </View>
            {a.activa && <Icono nombre="check" tam={18} color={colores.acento} />}
          </Pulsable>
        ))}
      </View>
    </Hoja>
  );
}

/**
 * Diálogo centrado (formularios cortos, contraseña): se «materializa» (escala + opacidad juntas) sobre un velo y vuelve por el
 * mismo camino. Para lo largo, mejor `Hoja`.
 */
export function Dialogo({ visible, alCerrar, titulo, texto, children, icono }: { visible: boolean; alCerrar: () => void; titulo: string; texto?: string; children?: ReactNode; icono?: NombreIcono }) {
  const reducido = useReducedMotion();
  const [montado, setMontado] = useState(visible);
  const p = useSharedValue(0);
  if (visible && !montado) setMontado(true);
  useEffect(() => {
    if (visible) {
      p.set(reducido ? withTiming(1, { duration: 160 }) : withSpring(1, muelle));
    } else p.set(withTiming(0, { duration: 160 }, (fin) => fin && scheduleOnRN(setMontado, false)));
  }, [visible, reducido, p]);
  const caja = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: reducido ? 1 : 0.94 + 0.06 * p.get() }] }));
  const velo = useAnimatedStyle(() => ({ opacity: p.get() }));
  if (!montado) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={alCerrar}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colores.velo }, velo]}>
        <Pressable style={estilos.flex} onPress={alCerrar} accessibilityLabel="Cancelar" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={estilos.centro} pointerEvents="box-none">
        <Animated.View style={[estilos.dialogo, caja]}>
          {!!icono && (
            <View style={estilos.dialogoIcono}>
              <Icono nombre={icono} tam={22} color={colores.acento} />
            </View>
          )}
          <Texto v="titulo">{titulo}</Texto>
          {!!texto && (
            <Texto v="pie" tono="suave">
              {texto}
            </Texto>
          )}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  contenedor: { flex: 1, justifyContent: 'flex-end' },
  hoja: {
    backgroundColor: colores.popover,
    borderTopLeftRadius: radio.hoja,
    borderTopRightRadius: radio.hoja,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    borderTopColor: colores.bordeFuerte,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  cabeceraHoja: { paddingTop: 8, paddingBottom: esp.e2, gap: esp.e2, alignItems: 'center' },
  asa: { width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  cuerpo: { paddingHorizontal: esp.e4, paddingBottom: esp.e2, gap: esp.e3 },
  acciones: { marginHorizontal: -esp.e4 },
  accion: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, paddingHorizontal: esp.e5, minHeight: medida.fila, paddingVertical: 10 },
  centro: { flex: 1, justifyContent: 'center', padding: esp.e5 },
  dialogo: { backgroundColor: colores.popover, borderRadius: radio.xl, padding: esp.e5, gap: esp.e3, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeFuerte, width: '100%', maxWidth: 440, alignSelf: 'center' },
  dialogoIcono: { width: 44, height: 44, borderRadius: 13, backgroundColor: colores.acentoSuave, alignItems: 'center', justifyContent: 'center' },
});
