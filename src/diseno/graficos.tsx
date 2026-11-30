import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colores } from './tokens';

/** Anillo de progreso (consumo del plan, progreso de tareas), como `Anillo` del Inicio del escritorio. */
export function Anillo({ valor, tam = 84, trazo = 9, color = colores.acento, children }: { valor: number; tam?: number; trazo?: number; color?: string; children?: ReactNode }) {
  const r = (tam - trazo) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(Math.max(valor, 0), 100) / 100;
  return (
    <View style={{ width: tam, height: tam }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}>
      <Svg width={tam} height={tam} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={tam / 2} cy={tam / 2} r={r} stroke={colores.borde} strokeWidth={trazo} fill="none" />
        {v > 0 && <Circle cx={tam / 2} cy={tam / 2} r={r} stroke={color} strokeWidth={trazo} fill="none" strokeDasharray={`${c * v} ${c}`} strokeLinecap="round" />}
      </Svg>
      <View style={[StyleSheet.absoluteFill, estilos.centro]}>{children}</View>
    </View>
  );
}

/** Barras verticales (actividad por día). */
export function Barras({ valores, alto = 56, color = colores.acento }: { valores: number[]; alto?: number; color?: string }) {
  const max = Math.max(1, ...valores);
  return (
    <View style={[estilos.barras, { height: alto }]} accessibilityRole="image">
      {valores.map((n, i) => (
        <View key={i} style={estilos.col}>
          <View style={{ height: `${Math.max((n / max) * 100, n ? 8 : 3)}%`, backgroundColor: color, opacity: n ? 1 : 0.3, borderRadius: 3 }} />
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { alignItems: 'center', justifyContent: 'center' },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  col: { flex: 1, justifyContent: 'flex-end', height: '100%' },
});
