import { LinearGradient } from 'expo-linear-gradient';
import { memo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { colores, degradados, esp, familias, Icono, Pulsable, radio, Texto, type NombreIcono } from '@/diseno';

import type { BloqueTurno, PasoPlan, TurnoRemoto } from '../turnos';
import { Markdown } from './markdown';

export type AccionTurno = 'copiar' | 'deshacer' | 'reenviar' | 'editar' | 'sugerencia' | 'ejecutar';

/** Herramientas que cambian archivos (las que «Deshacer cambios» puede devolver). */
const EDITAN = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit']);

const ESTADO: Record<string, string> = {
  cancelado: 'Detenido',
  error: 'Terminó con error',
  limite_pasos: 'Llegó al límite de pasos',
  rechazado: 'Rechazado',
  fallido: 'Falló',
};

/** Icono de cada herramienta (lo mismo que reconoce la vista de actividad del escritorio). */
function iconoHerramienta(nombre: string): NombreIcono {
  if (/^(Read|NotebookRead)$/.test(nombre)) return 'archivo';
  if (EDITAN.has(nombre)) return 'lapiz';
  if (/^(Bash|BashOutput|KillShell)$/.test(nombre)) return 'terminal';
  if (/^(Grep|Glob|LS|ToolSearch)$/.test(nombre)) return 'buscar';
  if (/^(Agent|Task)$/.test(nombre)) return 'agente';
  if (/^Web/.test(nombre)) return 'globo';
  if (/^TodoWrite$/.test(nombre)) return 'lista';
  if (/navegador|chrome/i.test(nombre)) return 'globo';
  if (/git|github/i.test(nombre)) return 'rama';
  if (/tarea/i.test(nombre)) return 'tareas';
  return 'rayo';
}
const nombreCorto = (n: string) => n.replace(/^mcp__[^_]+__/, '');

function Herramienta({ b }: { b: Extract<BloqueTurno, { t: 'herramienta' }> }) {
  const [abierta, setAbierta] = useState(false);
  const color = b.estado === 'error' ? colores.error : b.estado === 'ok' ? colores.textoSuave : colores.acento;
  return (
    <Pulsable onPress={() => b.resultado && setAbierta((v) => !v)} escala={0.99} style={[estilos.herramienta, { marginLeft: b.profundidad * esp.e4 }]} accessibilityRole="button">
      <View style={estilos.herrFila}>
        {b.estado === 'en_curso' ? <ActivityIndicator size="small" color={colores.acento} /> : <Icono nombre={iconoHerramienta(b.nombre)} tam={15} color={color} />}
        <Texto v="pie" peso="medio" color={b.estado === 'error' ? colores.error : colores.texto}>
          {nombreCorto(b.nombre)}
        </Texto>
        <Texto v="codigo" tono="suave" numberOfLines={abierta ? undefined : 1} style={estilos.flex}>
          {b.resumen}
        </Texto>
        {b.estado === 'ok' && <Icono nombre="check" tam={14} color={colores.ok} />}
        {b.estado === 'error' && <Icono nombre="cerrar" tam={14} color={colores.error} />}
      </View>
      {abierta && !!b.resultado && (
        <Text selectable style={estilos.resultado}>
          {b.resultado}
        </Text>
      )}
    </Pulsable>
  );
}

function Bloque({ b, alSugerencia, alEjecutar }: { b: BloqueTurno; alSugerencia?: (mensaje: string) => void; alEjecutar?: (comando: string) => void }) {
  switch (b.t) {
    case 'texto':
      return <Markdown texto={b.texto} alAccion={alSugerencia} alEjecutar={alEjecutar} />;
    case 'herramienta':
      return <Herramienta b={b} />;
    case 'aviso':
      return (
        <View style={estilos.aviso}>
          <Icono nombre="info" tam={13} color={colores.textoTenue} />
          <Texto v="nota" tono="tenue" style={estilos.flex}>
            {b.texto}
          </Texto>
        </View>
      );
    case 'solicitud':
      return (
        <View style={[estilos.aviso, { opacity: b.resuelta ? 0.7 : 1 }]}>
          <Icono nombre={b.resuelta ? 'check' : 'campana'} tam={14} color={b.resuelta ? colores.ok : colores.aviso} />
          <Texto v="nota" color={b.resuelta ? colores.textoSuave : colores.aviso} style={estilos.flex}>
            {b.resuelta ? 'Aprobación respondida' : 'Esperando tu aprobación'}: {b.contenido}
          </Texto>
        </View>
      );
  }
}

/** El plan del turno (`TodoWrite`) como lista de etapas, como `PlanVista` del escritorio. */
function Plan({ plan }: { plan: PasoPlan[] }) {
  const hechos = plan.filter((p) => p.estado === 'hecho').length;
  return (
    <View style={estilos.plan}>
      <View style={estilos.herrFila}>
        <Icono nombre="lista" tam={15} color={colores.acento} />
        <Texto v="pie" peso="seminegrita" style={estilos.flex}>
          Plan
        </Texto>
        <Texto v="nota" tono="tenue">
          {hechos}/{plan.length}
        </Texto>
      </View>
      {plan.map((p, i) => (
        <View key={i} style={estilos.paso}>
          <Icono nombre={p.estado === 'hecho' ? 'check' : p.estado === 'en_curso' ? 'chevron' : 'commit'} tam={14} color={p.estado === 'hecho' ? colores.ok : p.estado === 'en_curso' ? colores.acento : colores.textoTenue} />
          <Texto v="pie" color={p.estado === 'hecho' ? colores.textoTenue : colores.texto} style={[estilos.flex, p.estado === 'hecho' && { textDecorationLine: 'line-through' }]}>
            {p.texto}
          </Texto>
        </View>
      ))}
    </View>
  );
}

/**
 * Un intercambio del chat: lo que se pidió (burbuja con el degradado de la marca) y lo que hizo/respondió el Asistente (sin burbuja,
 * como en el escritorio). `alAccion` debe ser estable (va memoizado).
 */
export const TurnoVista = memo(function TurnoVista({ turno, alAccion, ultimo }: { turno: TurnoRemoto; alAccion?: (accion: AccionTurno, turno: TurnoRemoto, mensaje?: string) => void; ultimo?: boolean }) {
  const enCurso = turno.estado === 'en_curso';
  const editoArchivos = turno.bloques.some((b) => b.t === 'herramienta' && b.estado === 'ok' && EDITAN.has(b.nombre));
  const acciones: { a: AccionTurno; etiqueta: string; icono: NombreIcono }[] =
    enCurso || !alAccion
      ? []
      : [
          ...(turno.bloques.some((b) => b.t === 'texto') ? [{ a: 'copiar' as const, etiqueta: 'Copiar', icono: 'copiar' as const }] : []),
          ...(turno.mensajeId && editoArchivos ? [{ a: 'deshacer' as const, etiqueta: 'Deshacer cambios', icono: 'deshacer' as const }] : []),
          ...(turno.prompt && !turno.lateral && ultimo ? [{ a: 'reenviar' as const, etiqueta: 'Reenviar', icono: 'reiniciar' as const }] : []),
          ...(turno.prompt && !turno.lateral ? [{ a: 'editar' as const, etiqueta: 'Editar', icono: 'lapiz' as const }] : []),
        ];
  return (
    <Animated.View entering={FadeIn.duration(220)} style={estilos.turno}>
      {!!turno.prompt && (
        <View style={estilos.burbuja}>
          <LinearGradient colors={turno.lateral ? ['#8b5cf6', '#6d28d9'] : degradados.primario} style={StyleSheet.absoluteFill} />
          {turno.lateral && (
            <Texto v="micro" color="rgba(255,255,255,0.8)" style={{ marginBottom: 3 }}>
              Pregunta sobre la tarea
            </Texto>
          )}
          <Text selectable style={estilos.textoUsuario}>
            {turno.prompt}
          </Text>
        </View>
      )}
      <View style={estilos.respuesta}>
        {!!turno.plan?.length && <Plan plan={turno.plan} />}
        {turno.bloques.map((b, i) => (
          <Bloque key={i} b={b} alSugerencia={enCurso || !alAccion ? undefined : (m) => alAccion('sugerencia', turno, m)} alEjecutar={alAccion ? (c) => alAccion('ejecutar', turno, c) : undefined} />
        ))}
        {!!turno.parcial && <Markdown texto={`${turno.parcial}▍`} />}
        {enCurso && !turno.parcial && (
          <View style={estilos.pensando}>
            <ActivityIndicator size="small" color={colores.acento} />
            <Texto v="pie" tono="suave">
              Trabajando…
            </Texto>
          </View>
        )}
        {!enCurso && turno.estado !== 'completado' && (
          <View style={estilos.error}>
            <Icono nombre="alerta" tam={15} color={colores.error} />
            <Texto v="pie" tono="error" style={estilos.flex} selectable>
              {ESTADO[turno.estado] ?? turno.estado}
              {turno.error ? `: ${turno.error}` : ''}
            </Texto>
          </View>
        )}
        {!enCurso && turno.estado === 'completado' && turno.bloques.length === 0 && (
          <Texto v="pie" tono="tenue">
            (sin respuesta de texto)
          </Texto>
        )}
      </View>
      {acciones.length > 0 && (
        <View style={estilos.acciones}>
          {acciones.map((x) => (
            <Pulsable key={x.a} onPress={() => alAccion?.(x.a, turno)} hitSlop={8} style={estilos.accion} testID={`turno-${x.a}`} escala={0.94}>
              <Icono nombre={x.icono} tam={14} color={x.a === 'deshacer' ? colores.error : colores.textoTenue} />
              <Texto v="nota" color={x.a === 'deshacer' ? colores.error : colores.textoSuave}>
                {x.etiqueta}
              </Texto>
            </Pulsable>
          ))}
        </View>
      )}
    </Animated.View>
  );
});

const estilos = StyleSheet.create({
  turno: { gap: esp.e3 },
  flex: { flex: 1 },
  burbuja: { alignSelf: 'flex-end', maxWidth: '86%', borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 15, paddingVertical: 11, overflow: 'hidden' },
  textoUsuario: { color: '#ffffff', fontFamily: familias.regular, fontSize: 15.5, lineHeight: 22 },
  respuesta: { gap: esp.e3, paddingHorizontal: 2 },
  herramienta: { borderRadius: radio.base, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde, backgroundColor: colores.sutil, paddingHorizontal: esp.e3, paddingVertical: 9, gap: 6 },
  herrFila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  resultado: { fontFamily: familias.mono, fontSize: 11.5, lineHeight: 16.5, color: colores.textoSuave, backgroundColor: colores.terminalFondo, borderRadius: radio.sm, padding: esp.e2 },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  pensando: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  plan: { borderWidth: StyleSheet.hairlineWidth, borderColor: colores.acentoBorde, backgroundColor: colores.acentoSuave, borderRadius: radio.lg, padding: esp.e3, gap: 7 },
  paso: { flexDirection: 'row', gap: esp.e2, alignItems: 'flex-start' },
  error: { flexDirection: 'row', gap: esp.e2, alignItems: 'flex-start', backgroundColor: colores.errorSuave, borderRadius: radio.base, padding: esp.e3 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e4, paddingHorizontal: 2 },
  accion: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28 },
});
