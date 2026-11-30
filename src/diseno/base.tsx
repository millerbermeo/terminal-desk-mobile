import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Icono, type NombreIcono } from './iconos';
import { colores, degradados, esp, familias, medida, muelleRebote, PRESION, radio, tipo, type VarianteTexto } from './tokens';

// ---------------------------------------------------------------- háptica

/** Háptica solo en momentos con sentido (Apple: causalidad y utilidad): elegir, confirmar, error. */
export const haptica = {
  seleccion: () => void Haptics.selectionAsync().catch(() => undefined),
  toque: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined),
  exito: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
  aviso: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined),
  error: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined),
};

// ---------------------------------------------------------------- texto

type Tono = 'texto' | 'suave' | 'tenue' | 'acento' | 'claro' | 'ok' | 'aviso' | 'error' | 'blanco';
const TONOS: Record<Tono, string> = {
  texto: colores.texto,
  suave: colores.textoSuave,
  tenue: colores.textoTenue,
  acento: colores.acento,
  claro: colores.acentoClaro,
  ok: colores.ok,
  aviso: colores.aviso,
  error: colores.error,
  blanco: '#ffffff',
};
type Peso = 'regular' | 'medio' | 'seminegrita' | 'negrita';

export type TextoProps = TextProps & { v?: VarianteTexto; tono?: Tono; color?: string; peso?: Peso; centro?: boolean; mayus?: boolean };

/**
 * Texto del sistema: variante (tamaño + interlineado + tracking juntos), tono (tres niveles de texto + estados) y peso. El peso
 * cambia la familia (nunca `fontWeight`: con una fuente propia Android caería a la del sistema). Respeta el tamaño de letra del
 * sistema hasta 1,35× para que la estructura no se rompa.
 */
export function Texto({ v = 'cuerpo', tono = 'texto', color, peso, centro, mayus, style, ...rest }: TextoProps) {
  const base = tipo[v];
  const mono = v === 'codigo';
  const familia = peso ? (mono ? (peso === 'regular' ? familias.mono : familias.monoMedio) : familias[peso]) : base.fontFamily;
  return (
    <Text
      maxFontSizeMultiplier={1.35}
      style={[
        base,
        { color: color ?? TONOS[tono], fontFamily: familia },
        centro && { textAlign: 'center' },
        (mayus || v === 'micro') && { textTransform: 'uppercase' },
        style,
      ]}
      {...rest}
    />
  );
}

// ---------------------------------------------------------------- pulsable

const AnimadoPressable = Animated.createAnimatedComponent(Pressable);

export type PulsableProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Escala al pulsar (1 = sin escala, para filas de una lista). */
  escala?: number;
  /** Fondo resaltado mientras se pulsa (filas). */
  resaltar?: boolean;
};

/**
 * Todo lo que se toca: responde al APOYAR el dedo (escala 0,97 al instante y resalte), no al soltar; vuelve con un muelle con un
 * poco de rebote (el dedo trae impulso). Con «reducir movimiento» solo cambia el resalte.
 */
export function Pulsable({ escala = PRESION, resaltar, style, onPressIn, onPressOut, disabled, children, ...rest }: PulsableProps) {
  const s = useSharedValue(1);
  const p = useSharedValue(0);
  const reducido = useReducedMotion();
  const animado = useAnimatedStyle(() => ({
    transform: [{ scale: s.get() }],
    // alfa con decimales fijos: al final del muelle quedan valores como 3.5e-7 y Reanimated no acepta la notación exponencial
    ...(resaltar ? { backgroundColor: `rgba(255,255,255,${(0.07 * p.get()).toFixed(3)})` } : {}),
  }));
  return (
    <AnimadoPressable
      disabled={disabled}
      onPressIn={(e) => {
        if (!reducido && escala !== 1) s.set(withTiming(escala, { duration: 90 }));
        p.set(withTiming(1, { duration: 50 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, muelleRebote));
        p.set(withTiming(0, { duration: 240 }));
        onPressOut?.(e);
      }}
      style={[style, animado, disabled && { opacity: 0.5 }]}
      {...rest}>
      {children}
    </AnimadoPressable>
  );
}

// ---------------------------------------------------------------- botón

type VarianteBoton = 'primario' | 'normal' | 'fantasma' | 'peligro' | 'peligroSuave';

export type BotonProps = Omit<PulsableProps, 'children'> & {
  titulo?: string;
  icono?: NombreIcono;
  variante?: VarianteBoton;
  compacto?: boolean;
  cargando?: boolean;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
};

/** Botón: una altura, pesos claros. Deshabilitado = plano y apagado (nunca un color turbio que parezca pulsable). */
export function Boton({ titulo, icono, variante = 'normal', compacto, cargando, ancho, disabled, style, ...rest }: BotonProps) {
  const apagado = disabled || cargando;
  const alto = compacto ? medida.controlCompacto : medida.control;
  const colorTexto = apagado
    ? colores.textoTenue
    : variante === 'primario'
      ? '#ffffff'
      : variante === 'fantasma'
        ? colores.acento
        : variante === 'peligro'
          ? '#ffffff'
          : variante === 'peligroSuave'
            ? colores.error
            : colores.texto;
  const fondo: ViewStyle =
    apagado && variante !== 'fantasma'
      ? { backgroundColor: colores.sutil, borderColor: colores.borde, borderWidth: StyleSheet.hairlineWidth }
      : variante === 'normal'
        ? { backgroundColor: colores.hover, borderColor: colores.borde, borderWidth: StyleSheet.hairlineWidth }
        : variante === 'peligroSuave'
          ? { backgroundColor: colores.errorSuave }
          : {};
  const gradiente = !apagado && (variante === 'primario' || variante === 'peligro');
  return (
    <Pulsable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!apagado, busy: !!cargando }}
      accessibilityLabel={titulo}
      disabled={apagado}
      style={[
        estilos.boton,
        { height: alto, paddingHorizontal: titulo ? (compacto ? esp.e3 : esp.e4) : 0, minWidth: alto, borderRadius: compacto ? radio.base : radio.lg },
        fondo,
        ancho && { alignSelf: 'stretch' },
        style,
      ]}
      {...rest}>
      {gradiente && (
        <LinearGradient
          colors={variante === 'peligro' ? degradados.peligro : degradados.primario}
          style={[StyleSheet.absoluteFill, { borderRadius: compacto ? radio.base : radio.lg }]}
        />
      )}
      {gradiente && <View style={[estilos.brillo, { borderRadius: compacto ? radio.base : radio.lg }]} pointerEvents="none" />}
      {cargando ? (
        <ActivityIndicator color={colorTexto} size="small" />
      ) : (
        <>
          {!!icono && <Icono nombre={icono} tam={compacto ? 16 : 18} color={colorTexto} />}
          {!!titulo && (
            <Texto v={compacto ? 'pie' : 'destacado'} peso="seminegrita" color={colorTexto} numberOfLines={1}>
              {titulo}
            </Texto>
          )}
        </>
      )}
    </Pulsable>
  );
}

/** Botón redondo solo con icono (barras, cabeceras). */
export function BotonIcono({ icono, etiqueta, color = colores.texto, tam = 20, fondo = true, rot, style, ...rest }: Omit<PulsableProps, 'children'> & { icono: NombreIcono; etiqueta: string; color?: string; tam?: number; fondo?: boolean; rot?: number }) {
  return (
    <Pulsable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={6}
      escala={0.92}
      style={[estilos.botonIcono, fondo && { backgroundColor: colores.hover, borderColor: colores.borde, borderWidth: StyleSheet.hairlineWidth }, style]}
      {...rest}>
      <Icono nombre={icono} tam={tam} color={color} rot={rot} />
    </Pulsable>
  );
}

// ---------------------------------------------------------------- campo

export type CampoProps = TextInputProps & {
  etiqueta?: string;
  ayuda?: string;
  error?: string;
  mono?: boolean;
  icono?: NombreIcono;
  /** Con `secureTextEntry`: botón para ver lo escrito. */
  revelable?: boolean;
  contenedor?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Campo de texto: fondo hundido, borde translúcido y anillo de acento al enfocarlo; error en línea (no al enviar). */
export function Campo({ etiqueta, ayuda, error, mono, icono, revelable, secureTextEntry, multiline, contenedor, style, onFocus, onBlur, editable = true, ref, ...rest }: CampoProps) {
  const [foco, setFoco] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={[estilos.campoCaja, contenedor]}>
      {!!etiqueta && (
        <Texto v="pie" peso="medio" tono="suave">
          {etiqueta}
        </Texto>
      )}
      <View
        style={[
          estilos.campo,
          multiline && estilos.campoMulti,
          { borderColor: error ? colores.error : foco ? colores.acento : colores.borde },
          !editable && { opacity: 0.6 },
        ]}>
        {!!icono && <Icono nombre={icono} tam={18} color={colores.textoTenue} />}
        <TextInput
          ref={ref}
          placeholderTextColor={colores.textoTenue}
          selectionColor={colores.acento}
          cursorColor={colores.acento}
          secureTextEntry={secureTextEntry && !visible}
          multiline={multiline}
          editable={editable}
          onFocus={(e) => {
            setFoco(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFoco(false);
            onBlur?.(e);
          }}
          maxFontSizeMultiplier={1.3}
          style={[estilos.entrada, mono && { fontFamily: familias.mono, fontSize: 14 }, multiline && { textAlignVertical: 'top', paddingTop: Platform.OS === 'ios' ? 12 : 10 }, style as StyleProp<TextStyle>]}
          {...rest}
        />
        {revelable && secureTextEntry && (
          <Pulsable onPress={() => setVisible((v) => !v)} hitSlop={10} accessibilityLabel={visible ? 'Ocultar' : 'Mostrar'} escala={0.9}>
            <Icono nombre={visible ? 'ojoNo' : 'ojo'} tam={19} color={colores.textoSuave} />
          </Pulsable>
        )}
      </View>
      {!!error && (
        <Texto v="nota" tono="error">
          {error}
        </Texto>
      )}
      {!error && !!ayuda && (
        <Texto v="nota" tono="tenue">
          {ayuda}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  boton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: esp.e2, overflow: 'hidden' },
  brillo: { ...StyleSheet.absoluteFill, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  botonIcono: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  campoCaja: { gap: 6 },
  campo: { flexDirection: 'row', alignItems: 'center', gap: esp.e2, borderWidth: 1, borderRadius: radio.lg, paddingHorizontal: esp.e3, minHeight: medida.control },
  campoMulti: { alignItems: 'flex-start', paddingTop: 0 },
  entrada: { flex: 1, color: colores.texto, fontFamily: familias.regular, fontSize: 16, paddingVertical: Platform.OS === 'ios' ? 12 : 8, minHeight: medida.control - 2 },
});
