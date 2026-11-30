import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptica, Pulsable, Texto } from './base';
import { Icono, type NombreIcono } from './iconos';
import { colores, medida } from './tokens';

/** Icono de cada pestaña por nombre de ruta (las mismas imágenes que la barra lateral del escritorio). */
const ICONOS: Record<string, NombreIcono> = { index: 'inicio', asistente: 'chispa', proyectos: 'carpeta', chat: 'chat', mas: 'rejilla' };

/**
 * Barra de pestañas: material grueso (región estructural) con canto de luz arriba, el contenido pasa por debajo. Responde al
 * apoyar el dedo; la activa en el acento de la marca. Volver a tocar la activa la lleva al principio (como en iOS).
 */
export function BarraPestanas({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[estilos.barra, { paddingBottom: insets.bottom, height: medida.pestanas + insets.bottom }]}>
      {state.routes.map((ruta, i) => {
        const { options } = descriptors[ruta.key]!;
        const activa = state.index === i;
        const etiqueta = typeof options.title === 'string' ? options.title : ruta.name;
        const insignia = options.tabBarBadge;
        const color = activa ? colores.acento : colores.textoTenue;
        return (
          <Pulsable
            key={ruta.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={etiqueta}
            testID={`pestana-${ruta.name}`}
            escala={0.92}
            style={estilos.item}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
              if (!activa && !e.defaultPrevented) {
                haptica.seleccion();
                navigateToTab(ruta.key);
              }
            }}>
            <View>
              <Icono nombre={ICONOS[ruta.name] ?? 'mas'} tam={23} color={color} grosor={activa ? 2.2 : 1.9} />
              {insignia !== undefined && insignia !== null && insignia !== 0 && (
                <View style={estilos.insignia}>
                  <Texto v="micro" color="#fff" style={{ textTransform: 'none', letterSpacing: 0 }}>
                    {String(insignia)}
                  </Texto>
                </View>
              )}
            </View>
            <Texto v="nota" peso={activa ? 'seminegrita' : 'medio'} color={color} numberOfLines={1} style={{ fontSize: 11 }}>
              {etiqueta}
            </Texto>
          </Pulsable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: colores.materialGrueso,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.canto,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingTop: 6 },
  insignia: { position: 'absolute', top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colores.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
