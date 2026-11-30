import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, Extrapolation, type AnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BotonIcono, Texto } from './base';
import { colores, esp, medida } from './tokens';

/** Fondo de toda pantalla: el del escritorio (`body`): casi negro con dos resplandores muy tenues, índigo arriba y violeta abajo. */
export function Fondo() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colores.fondo }]} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="g1" cx="0%" cy="0%" rx="95%" ry="55%" fx="0%" fy="0%">
            <Stop offset="0" stopColor="#6366f1" stopOpacity={0.17} />
            <Stop offset="1" stopColor="#6366f1" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g2" cx="100%" cy="100%" rx="90%" ry="50%" fx="100%" fy="100%">
            <Stop offset="0" stopColor="#c084fc" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#c084fc" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#g1)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#g2)" />
      </Svg>
    </View>
  );
}

/** Volver atrás; si no hay a dónde (se entró por un enlace), a `respaldo`. */
export function volver(respaldo = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(respaldo as never);
}

type PropsCabecera = {
  titulo?: string;
  subtitulo?: string;
  /** Muestra el botón de volver (por defecto, si hay a dónde). */
  atras?: boolean;
  alVolver?: () => void;
  acciones?: ReactNode;
  /** 0..1: cuánto material lleva la barra (se anima con el desplazamiento). */
  estiloFondo?: StyleProp<AnimatedStyle<ViewStyle>>;
  estiloTitulo?: StyleProp<AnimatedStyle<ViewStyle>>;
  izquierda?: ReactNode;
};

/** Barra superior: volver, título compacto y acciones. Flota sobre el contenido; su material aparece al desplazar. */
function Cabecera({ titulo, subtitulo, atras, alVolver, acciones, estiloFondo, estiloTitulo, izquierda }: PropsCabecera) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[estilos.cabecera, { paddingTop: insets.top, height: insets.top + medida.barra }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, estilos.material, estiloFondo]} pointerEvents="none" />
      <View style={estilos.cabeceraFila} pointerEvents="box-none">
        <View style={estilos.lado}>
          {izquierda ?? (atras ? <BotonIcono icono="chevron" rot={180} etiqueta="Atrás" onPress={alVolver ?? (() => volver())} fondo={false} tam={24} testID="volver" /> : null)}
        </View>
        <Animated.View style={[estilos.centroCab, estiloTitulo]} pointerEvents="none">
          {!!titulo && (
            <Texto v="destacado" peso="seminegrita" numberOfLines={1} centro>
              {titulo}
            </Texto>
          )}
          {!!subtitulo && (
            <Texto v="nota" tono="tenue" numberOfLines={1} centro>
              {subtitulo}
            </Texto>
          )}
        </Animated.View>
        <View style={[estilos.lado, estilos.ladoDerecho]}>{acciones}</View>
      </View>
    </View>
  );
}

export type PantallaProps = {
  titulo: string;
  subtitulo?: string;
  atras?: boolean;
  alVolver?: () => void;
  acciones?: ReactNode;
  izquierda?: ReactNode;
  children: ReactNode;
  /** Pull-to-refresh. */
  refrescando?: boolean;
  alRefrescar?: () => void;
  /** Pantalla dentro de las pestañas: deja sitio a la barra de abajo. */
  conPestanas?: boolean;
  /** Algo fijo bajo el título grande que no se desplaza con él (filtros…): va dentro del contenido, arriba. */
  cabeceraExtra?: ReactNode;
  contenido?: StyleProp<ViewStyle>;
  /** Pie fijo (barra de acciones) sobre el borde inferior. */
  pie?: ReactNode;
  testID?: string;
};

/**
 * Andamio de pantalla con título grande (como el escritorio: título de página de 24 px con tracking negativo). Al desplazar, el
 * título grande pasa bajo la barra y aparece el compacto, con el material de la barra entrando a la vez (borde de desplazamiento
 * en vez de una línea dura).
 */
export function Pantalla({ titulo, subtitulo, atras = true, alVolver, acciones, izquierda, children, refrescando, alRefrescar, conPestanas, cabeceraExtra, contenido, pie, testID }: PantallaProps) {
  const insets = useSafeAreaInsets();
  const scroll = useSharedValue(0);
  const alDesplazar = useAnimatedScrollHandler((e) => {
    scroll.set(e.contentOffset.y);
  });
  const fondo = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [4, 40], [0, 1], Extrapolation.CLAMP) }));
  const compacto = useAnimatedStyle(() => ({
    opacity: interpolate(scroll.get(), [26, 48], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scroll.get(), [26, 48], [6, 0], Extrapolation.CLAMP) }],
  }));
  const grande = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [0, 36], [1, 0], Extrapolation.CLAMP) }));
  const abajo = (conPestanas ? medida.pestanas + insets.bottom : insets.bottom) + esp.e6 + (pie ? 72 : 0);

  return (
    <View style={estilos.raiz} testID={testID}>
      <Fondo />
      <KeyboardAvoidingView style={estilos.raiz} behavior="padding">
        <Animated.ScrollView
          onScroll={alDesplazar}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[estilos.contenido, { paddingTop: insets.top + medida.barra + esp.e1, paddingBottom: abajo }, contenido]}
          refreshControl={
            alRefrescar ? (
              <RefreshControl refreshing={!!refrescando} onRefresh={alRefrescar} tintColor={colores.acento} colors={[colores.acento]} progressBackgroundColor={colores.elevado} progressViewOffset={insets.top + medida.barra} />
            ) : undefined
          }>
          <Animated.View style={[estilos.tituloGrande, grande]}>
            <Texto v="pagina" accessibilityRole="header" numberOfLines={2}>
              {titulo}
            </Texto>
            {!!subtitulo && (
              <Texto v="pie" tono="suave" numberOfLines={2}>
                {subtitulo}
              </Texto>
            )}
          </Animated.View>
          {cabeceraExtra}
          {children}
        </Animated.ScrollView>
        {!!pie && <View style={[estilos.pie, { paddingBottom: (conPestanas ? medida.pestanas : 0) + Math.max(insets.bottom, esp.e3) }]}>{pie}</View>}
      </KeyboardAvoidingView>
      <Cabecera titulo={titulo} atras={atras} alVolver={alVolver} acciones={acciones} izquierda={izquierda} estiloFondo={fondo} estiloTitulo={compacto} />
    </View>
  );
}

/**
 * Pantalla sin desplazamiento propio (chat, terminal, editor): barra con material siempre visible y el contenido ocupa el resto.
 * El teclado empuja el contenido (en Android con «edge-to-edge» la ventana ya no se encoge sola).
 */
export function PantallaFija({ titulo, subtitulo, atras = true, alVolver, acciones, izquierda, children, testID }: Omit<PantallaProps, 'refrescando' | 'alRefrescar' | 'conPestanas' | 'cabeceraExtra' | 'contenido' | 'pie'> & { subtitulo?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={estilos.raiz} testID={testID}>
      <Fondo />
      <KeyboardAvoidingView style={[estilos.raiz, { paddingTop: insets.top + medida.barra }]} behavior="padding">
        {children}
      </KeyboardAvoidingView>
      <Cabecera titulo={titulo} subtitulo={subtitulo} atras={atras} alVolver={alVolver} acciones={acciones} izquierda={izquierda} estiloFondo={{ opacity: 1 }} />
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1 },
  contenido: { paddingHorizontal: esp.e4, gap: esp.e5, width: '100%', maxWidth: medida.lectura, alignSelf: 'center' },
  tituloGrande: { gap: 4, paddingHorizontal: esp.e1, marginBottom: -esp.e1 },
  cabecera: { position: 'absolute', top: 0, left: 0, right: 0 },
  material: { backgroundColor: colores.materialGrueso, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.bordeTenue },
  cabeceraFila: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: esp.e2 },
  lado: { minWidth: 84, flexDirection: 'row', alignItems: 'center' },
  ladoDerecho: { justifyContent: 'flex-end', gap: esp.e2 },
  centroCab: { flex: 1, alignItems: 'center' },
  pie: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: esp.e4, paddingTop: esp.e3, backgroundColor: colores.materialGrueso, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colores.canto },
});
