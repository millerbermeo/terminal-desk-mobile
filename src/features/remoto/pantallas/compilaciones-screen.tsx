import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Aviso, Boton, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Pantalla, Pildoras, Progreso, Seccion, Segmentado, Texto, Vacio, type AccionHoja } from '@/diseno';
import {
  duracionTexto,
  esActiva,
  formatosDe,
  NOMBRE_FASE,
  NOMBRE_FORMATO,
  NOMBRE_MOTOR,
  progreso,
  tamanoTexto,
  type Compilacion,
  type ConfigCompilacion,
  type Formato,
  type IdMotor,
  type OpcionesProyecto,
  type Plataforma,
  type ResultadoIniciar,
} from '@/escritorio/compilaciones';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar } from '../contrasena-store';
import { mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { bajar, operar, useModulo, type Descarga } from '../modulos';

type ProyectoPC = { id: string; nombre: string };

const ESTADO: Record<Compilacion['estado'], { texto: string; color: string }> = {
  'en-cola': { texto: 'En cola', color: colores.aviso },
  preparando: { texto: 'Preparando', color: colores.acento },
  compilando: { texto: 'Compilando', color: colores.acento },
  exito: { texto: 'Lista', color: colores.ok },
  error: { texto: 'Error', color: colores.error },
  cancelada: { texto: 'Cancelada', color: colores.textoTenue },
};

const detalle = (c: Compilacion): string =>
  [c.config.plataforma === 'android' ? 'Android' : 'iOS', NOMBRE_MOTOR[c.config.motor], c.config.entorno, NOMBRE_FORMATO[c.config.formato], c.version?.version ? `v${c.version.version}` : '', c.duracionMs ? duracionTexto(c.duracionMs) : '']
    .filter(Boolean)
    .join(' · ');

/**
 * Compilaciones del PC desde el celular: seguir la cola y el progreso, lanzar una compilación (proyecto, plataforma, entorno y formato),
 * cancelarla, ver el final del log, recompilar, bajar el APK al teléfono (con el tope de Ajustes del PC) y borrar artefactos. Lanzar y
 * cancelar piden el desbloqueo; borrar, la contraseña del PC cada vez.
 */
export function CompilacionesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const resumen = useHerramienta<{ proyectos: ProyectoPC[] }>(id, 'odesk_proyectos', {}, { activo: listo });
  const proyectos = typeof resumen.data === 'object' ? resumen.data.proyectos : [];
  const [elegido, setElegido] = useState<string>();
  const proyecto = elegido ?? proyectos[0]?.id;
  const opciones = useModulo<OpcionesProyecto>(id, 'compilaciones', 'opciones', { proyectoId: proyecto }, { activo: listo && !!proyecto, ms: 60_000 });
  const activas = useModulo<Compilacion[]>(id, 'compilaciones', 'estado', {}, { activo: listo, cada: 3_000, mantener: true });
  const historial = useModulo<Compilacion[]>(id, 'compilaciones', 'historial', { proyectoId: proyecto, limite: 25 }, { activo: listo && !!proyecto, cada: 10_000, mantener: true });

  const o = opciones.data;
  const [plataforma, setPlataforma] = useState<Plataforma>('android');
  const [entorno, setEntorno] = useState('local');
  const [formato, setFormato] = useState<Formato>('apk');
  const [motorElegido, setMotor] = useState<IdMotor>();
  const motores = useMemo(() => (o?.motores ?? []).filter((m) => m.plataforma === plataforma && m.disponible), [o, plataforma]);
  const motor = motores.some((m) => m.motor === motorElegido) ? motorElegido : motores[0]?.motor;
  const formatos = motor ? formatosDe(plataforma, motor) : [];
  const formatoValido = formatos.includes(formato) ? formato : formatos[0];
  const [lanzando, setLanzando] = useState(false);
  const [acciones, setAcciones] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [log, setLog] = useState<{ titulo: string; texto: string }>();
  const [bajando, setBajando] = useState<{ id: string; fraccion: number }>();
  // Reloj para el progreso por tiempo estimado (fuera del render: React lo pide puro).
  const [ahora, setAhora] = useState(0);
  useEffect(() => {
    const tic = () => setAhora(Date.now());
    tic();
    const t = setInterval(tic, 3_000);
    return () => clearInterval(t);
  }, []);

  const releer = () => {
    void activas.refetch();
    void historial.refetch();
  };

  const iniciar = async (ignorarAvisos = false) => {
    if (!o?.app || !motor || !formatoValido || !proyecto) return;
    const config: ConfigCompilacion = { proyectoId: proyecto, app: o.app.ruta, plataforma, motor, entorno, formato: formatoValido, ...(o.ipElegida ? { ip: o.ipElegida } : {}) };
    setLanzando(true);
    try {
      const r = await operar<ResultadoIniciar>(id, 'compilaciones', 'iniciar', { config, ignorarAvisos }, 90_000);
      if (r.ok) {
        notificar('Compilación en cola');
        releer();
      } else if (r.avisos?.length && r.avisos.every((a) => !a.bloquea)) {
        Alert.alert('Avisos antes de compilar', r.avisos.map((a) => `• ${a.texto}`).join('\n\n'), [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Compilar igual', onPress: () => void iniciar(true) },
        ]);
      } else notificar(r.motivo, 'error');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    } finally {
      setLanzando(false);
    }
  };

  const hacer = async (op: string, entrada: Record<string, unknown>, exito?: string) => {
    try {
      const r = await operar(id, 'compilaciones', op, entrada, 90_000);
      if (exito) notificar(exito);
      releer();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };

  const verLog = async (c: Compilacion) => {
    const r = (await hacer('log', { id: c.id, lineas: 80 })) as { texto: string } | undefined;
    if (r) setLog({ titulo: `${c.appNombre} · ${ESTADO[c.estado].texto}`, texto: r.texto || '(sin salida)' });
  };

  /** Baja el artefacto al teléfono por trozos y abre «Compartir» (en Android, el instalador de paquetes aparece ahí). */
  const descargar = async (c: Compilacion) => {
    try {
      const r = await operar<{ descarga: Descarga; nombre: string; tipo: string }>(id, 'compilaciones', 'descargar', { id: c.id }, 120_000);
      setBajando({ id: c.id, fraccion: 0 });
      const uri = await bajar(id, r.descarga, r.nombre, (fraccion) => setBajando({ id: c.id, fraccion }));
      setBajando(undefined);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: r.tipo, dialogTitle: r.nombre });
      else notificar(`Guardado en ${uri}`);
    } catch (e) {
      setBajando(undefined);
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const menu = (c: Compilacion) => {
    const lista: AccionHoja[] = [{ titulo: 'Ver el final del log', icono: 'terminal', alPulsar: () => void verLog(c) }];
    if (esActiva(c.estado)) lista.push({ titulo: 'Cancelar', icono: 'detener', peligro: true, alPulsar: () => void hacer('cancelar', { id: c.id }, 'Cancelando…') });
    else lista.push({ titulo: 'Recompilar', detalle: 'Con la misma configuración', icono: 'reiniciar', alPulsar: () => void hacer('recompilar', { id: c.id }, 'Compilación en cola') });
    if (c.estado === 'exito' && c.artefacto && !c.artefacto.borrado) {
      lista.push({ titulo: `Bajar al celular (${tamanoTexto(c.artefacto.tamano)})`, detalle: c.artefacto.nombre, icono: 'descargar', alPulsar: () => void descargar(c) });
      lista.push({ titulo: c.fijada ? 'Quitar la fijación' : 'Fijar', detalle: 'Las fijadas no las borra la limpieza', icono: 'estrella', alPulsar: () => void hacer('fijar', { id: c.id, fijada: !c.fijada }) });
      lista.push({ titulo: 'Borrar el artefacto', icono: 'basura', peligro: true, alPulsar: () => void hacer('borrar', { ids: [c.id], modo: 'papelera' }, 'Artefacto a la papelera del PC') });
    }
    setAcciones({ titulo: `${c.appNombre} · ${detalle(c)}`, acciones: lista });
  };

  const enMarcha = Array.isArray(activas.data) ? activas.data : [];
  const lista = (Array.isArray(historial.data) ? historial.data : []).filter((c) => !esActiva(c.estado));

  return (
    <Pantalla titulo="Compilaciones" subtitulo="Expo y React Native · Android e iOS" refrescando={historial.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      {proyectos.length > 1 && (
        <Seccion titulo="Proyecto">
          <Pildoras opciones={proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))} valor={proyecto ?? ''} alCambiar={setElegido} />
        </Seccion>
      )}

      <Seccion titulo={`En curso${enMarcha.length ? ` (${enMarcha.length})` : ''}`}>
        {activas.isLoading ? (
          <Esqueletos n={2} />
        ) : enMarcha.length ? (
          <Grupo>
            {enMarcha.map((c) => (
              <View key={c.id}>
                <Fila titulo={`${c.appNombre} · ${ESTADO[c.estado].texto}`} detalle={c.motivoCola ?? `${detalle(c)}${c.fase ? ` · ${NOMBRE_FASE[c.fase]}` : ''}`} icono="martillo" tinte={ESTADO[c.estado].color} alPulsar={() => menu(c)} ir />
                <View style={estilos.barra}>
                  <Progreso valor={progreso(c, ahora)} />
                </View>
              </View>
            ))}
          </Grupo>
        ) : (
          <Texto tono="tenue">No hay nada compilando en el PC.</Texto>
        )}
      </Seccion>

      <Seccion titulo="Nueva compilación">
        {opciones.isLoading ? (
          <Esqueletos n={3} />
        ) : !o?.app ? (
          <Vacio icono="celular" titulo="Sin app móvil" texto="No encontré ninguna app Expo o React Native en este proyecto." />
        ) : (
          <View style={estilos.form}>
            <Texto v="nota" tono="suave">
              {o.app.nombre}
              {o.version?.version ? ` · v${o.version.version}` : ''}
            </Texto>
            <Segmentado
              opciones={[
                { valor: 'android', etiqueta: 'Android' },
                { valor: 'ios', etiqueta: 'iOS' },
              ]}
              valor={plataforma}
              alCambiar={(p) => {
                setPlataforma(p);
                setFormato(p === 'android' ? 'apk' : 'ios-simulador');
              }}
            />
            {motores.length ? (
              <>
                <Pildoras opciones={motores.map((m) => ({ valor: m.motor, etiqueta: NOMBRE_MOTOR[m.motor] }))} valor={motor ?? ''} alCambiar={(m) => setMotor(m as IdMotor)} />
                <Pildoras opciones={o.entornos.map((e) => ({ valor: e.id, etiqueta: e.nombre }))} valor={entorno} alCambiar={setEntorno} />
                <Pildoras opciones={formatos.map((f) => ({ valor: f, etiqueta: NOMBRE_FORMATO[f] }))} valor={formatoValido ?? ''} alCambiar={(f) => setFormato(f as Formato)} />
                {motor === 'eas-nube' && <Aviso tono="aviso" texto="EAS nube gasta créditos de la cuenta de Expo." />}
                <Boton titulo="Compilar" icono="martillo" variante="primario" ancho cargando={lanzando} onPress={() => void iniciar()} />
              </>
            ) : (
              <Aviso tono="aviso" texto={(o.motores.find((m) => m.plataforma === plataforma)?.motivo ?? 'No hay motores disponibles para esta plataforma en el PC.') as string} />
            )}
          </View>
        )}
      </Seccion>

      <Seccion titulo="Historial">
        {historial.isLoading ? (
          <Esqueletos n={4} />
        ) : lista.length ? (
          <Grupo>
            {lista.map((c) => (
              <Fila
                key={c.id}
                titulo={`${c.appNombre} · ${ESTADO[c.estado].texto}`}
                detalle={`${detalle(c)}${bajando?.id === c.id ? ` · bajando ${Math.round(bajando.fraccion * 100)} %` : ''}`}
                icono={c.config.plataforma === 'android' ? 'celular' : 'monitor'}
                tinte={ESTADO[c.estado].color}
                valor={c.artefacto && !c.artefacto.borrado ? tamanoTexto(c.artefacto.tamano) : undefined}
                alPulsar={() => menu(c)}
                ir
              />
            ))}
          </Grupo>
        ) : (
          <Vacio icono="reloj" titulo="Sin compilaciones" texto="Lanza una desde aquí o desde el PC." />
        )}
      </Seccion>

      <HojaAcciones titulo={acciones?.titulo} acciones={acciones?.acciones} alCerrar={() => setAcciones(undefined)} />
      <Hoja visible={!!log} alCerrar={() => setLog(undefined)} titulo={log?.titulo}>
        <Texto v="codigo" style={estilos.log} selectable>
          {log?.texto}
        </Texto>
      </Hoja>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  form: { gap: esp.e3 },
  barra: { paddingHorizontal: esp.e4, paddingBottom: esp.e3 },
  log: { fontSize: 11, lineHeight: 15 },
});
