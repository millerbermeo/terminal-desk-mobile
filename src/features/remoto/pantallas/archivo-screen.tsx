import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Cargando, colores, esp, familias, Fila, Grupo, haptica, Hoja, HojaAcciones, PantallaFija, Vacio, type AccionHoja } from '@/diseno';
import type { ResultadoGuardar, ResultadoLeer } from '@/escritorio/archivos';
import { ETIQUETA_ORIGEN, type ResultadoComparar, type Version } from '@/escritorio/historial';
import type { DiffArchivo } from '@/escritorio/versiones';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { VisorTexto } from '../componentes/visor-texto';
import { notificar, pedirConfirmacion } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { fechaCorta } from './asistente-screen';

type Lectura = ResultadoLeer & { truncado?: boolean };

/** Un archivo del proyecto: lectura con números de línea, edición (guarda con control de conflictos), diff de git e historial local. */
export function ArchivoScreen() {
  const { id, proyecto, ruta } = useLocalSearchParams<{ id: string; proyecto: string; ruta: string }>();
  const { listo } = useEquipoListo(id);
  const lectura = useModulo<Lectura>(id, 'archivos', 'leer', { proyectoId: proyecto, ruta }, { activo: listo });
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [mtime, setMtime] = useState<number>();
  const [guardando, setGuardando] = useState(false);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [visor, setVisor] = useState<{ titulo: string; texto: string; diff?: boolean }>();
  const [historial, setHistorial] = useState(false);
  const l = lectura.data;
  const original = l?.ok ? l.contenido : '';
  const cambiado = editando && texto !== original;

  // Lo que llega del PC (al abrir o al releer) pasa al editor mientras no se esté editando.
  const [vista, setVista] = useState<Lectura>();
  if (l !== vista && !editando) {
    setVista(l);
    if (l?.ok) {
      setTexto(l.contenido);
      setMtime(l.mtimeMs);
    }
  }

  const lineas = useMemo(() => original.split('\n'), [original]);
  const ancho = String(lineas.length).length;

  const guardar = async (forzar = false) => {
    setGuardando(true);
    try {
      const r = await operar<ResultadoGuardar>(id, 'archivos', 'guardar', { proyectoId: proyecto, ruta, contenido: texto, ...(forzar ? {} : mtime !== undefined ? { mtime } : {}) });
      if (r.ok) {
        haptica.exito();
        notificar('Guardado en el PC.');
        setMtime(r.mtimeMs);
        setEditando(false);
        void lectura.refetch();
      } else if (r.motivo === 'conflicto') {
        const ok = await pedirConfirmacion({ titulo: 'El archivo cambió en el PC', texto: 'Alguien (o la IA) lo modificó desde que lo abriste. ¿Sobrescribir con tu versión?', aceptar: 'Sobrescribir', peligro: true });
        if (ok) await guardar(true);
      } else notificar(r.mensaje ?? (r.motivo === 'protegido' ? 'Ese archivo está protegido.' : r.motivo === 'demasiado-grande' ? 'Es demasiado grande para guardarlo.' : 'Ya no existe.'), 'error');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const verDiff = async () => {
    try {
      const d = await operar<DiffArchivo>(id, 'git', 'diff', { proyectoId: proyecto, ruta });
      setVisor({ titulo: `Cambios · ${ruta}`, texto: d.binario ? '(archivo binario)' : d.texto || '(sin cambios respecto al último commit)', diff: true });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const menu = () =>
    setHoja({
      titulo: ruta,
      acciones: [
        { titulo: 'Cambios sin confirmar (git)', icono: 'rama', alPulsar: () => void verDiff() },
        { titulo: 'Historial local', detalle: 'Versiones guardadas en el PC: comparar y restaurar', icono: 'reloj', alPulsar: () => setHistorial(true) },
        { titulo: 'Copiar contenido', icono: 'copiar', alPulsar: () => void Clipboard.setStringAsync(original).then(() => notificar('Contenido copiado.')) },
        { titulo: 'Copiar ruta', icono: 'enlace', alPulsar: () => void Clipboard.setStringAsync(ruta).then(() => notificar('Ruta copiada.')) },
      ],
    });

  const nombreArchivo = ruta.split('/').pop() ?? ruta;
  return (
    <PantallaFija
      titulo={nombreArchivo}
      subtitulo={`${ruta}${cambiado ? ' · sin guardar' : ''}`}
      acciones={
        <>
          {l?.ok && !l.truncado && (editando ? <BotonIcono icono="guardar" etiqueta="Guardar" onPress={() => void guardar()} disabled={!cambiado || guardando} color={cambiado ? colores.acento : colores.textoTenue} testID="archivo-guardar" /> : <BotonIcono icono="lapiz" etiqueta="Editar" onPress={() => setEditando(true)} testID="archivo-editar" />)}
          <BotonIcono icono="puntos" etiqueta="Más opciones" onPress={menu} />
        </>
      }
      alVolver={
        cambiado
          ? () =>
              void pedirConfirmacion({ titulo: 'Cambios sin guardar', texto: '¿Descartar lo que editaste?', aceptar: 'Descartar', peligro: true }).then((ok) => {
                if (ok) {
                  setEditando(false);
                  setTexto(original);
                }
              })
          : undefined
      }>
      <View style={estilos.avisos}>
        <AvisoEquipo id={id} />
        {!!lectura.error && <Aviso texto={mensajeError(lectura.error) ?? 'Error'} />}
        {l?.ok && l.truncado && <Aviso texto="Archivo grande: se muestra solo el principio y no se puede editar desde el celular." tono="aviso" />}
      </View>
      {lectura.isLoading ? (
        <Cargando pantalla texto="Leyendo del PC…" />
      ) : l && !l.ok ? (
        <Vacio icono="archivo" titulo={l.motivo === 'binario' ? 'Archivo binario' : l.motivo === 'demasiado-grande' ? 'Demasiado grande' : l.motivo === 'no-utf8' ? 'No es texto UTF-8' : 'No se puede abrir'} texto="Ábrelo en el PC." />
      ) : editando ? (
        <TextInput
          value={texto}
          onChangeText={setTexto}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          scrollEnabled
          selectionColor={colores.acento}
          style={estilos.editor}
          textAlignVertical="top"
          testID="archivo-editor"
        />
      ) : (
        <ScrollView horizontal style={estilos.flex} contentContainerStyle={{ minWidth: '100%' }}>
          <FlatList
            data={lineas}
            keyExtractor={(_, i) => String(i)}
            initialNumToRender={60}
            windowSize={12}
            contentContainerStyle={estilos.codigo}
            renderItem={({ item, index }) => (
              <View style={estilos.linea}>
                <Text style={[estilos.numero, { width: ancho * 8 + 10 }]}>{index + 1}</Text>
                <Text selectable style={estilos.textoLinea}>
                  {item || ' '}
                </Text>
              </View>
            )}
          />
        </ScrollView>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} diff={visor?.diff} alCerrar={() => setVisor(undefined)} />
      <HistorialArchivo equipoId={id} proyectoId={proyecto} ruta={ruta} visible={historial} alCerrar={() => setHistorial(false)} alRestaurar={() => void lectura.refetch()} />
    </PantallaFija>
  );
}

/** Historial local de un archivo (como «🕘 Historial» del editor del escritorio): versiones, comparar con el actual y restaurar. */
export function HistorialArchivo({ equipoId, proyectoId, ruta, visible, alCerrar, alRestaurar }: { equipoId: string; proyectoId: string; ruta: string; visible: boolean; alCerrar: () => void; alRestaurar?: () => void }) {
  const versiones = useModulo<Version[]>(equipoId, 'historial', 'versiones', { proyectoId, ruta }, { activo: visible });
  const [visor, setVisor] = useState<{ titulo: string; texto: string; diff?: boolean }>();
  const comparar = async (v: Version) => {
    try {
      const r = await operar<ResultadoComparar>(equipoId, 'historial', 'comparar', { proyectoId, ruta, desde: v.id, hasta: 'actual' });
      const texto = r.omitido
        ? `(archivo ${r.omitido === 'binario' ? 'binario' : 'demasiado grande'})`
        : r.diff.iguales
          ? '(igual que el archivo actual)'
          : r.diff.bloques.map((b) => [`@@ -${b.aInicio} +${b.bInicio} @@`, ...b.lineas.map((x) => `${x.tipo === 'agregada' ? '+' : x.tipo === 'quitada' ? '-' : ' '}${x.texto}`)].join('\n')).join('\n');
      setVisor({ titulo: `${fechaCorta(v.fecha)} → actual`, texto, diff: true });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const restaurar = async (v: Version) => {
    try {
      await operar(equipoId, 'historial', 'restaurar', { proyectoId, ruta, version: v.id });
      notificar('Versión restaurada (la actual quedó guardada antes).');
      void versiones.refetch();
      alRestaurar?.();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const lista = Array.isArray(versiones.data) ? versiones.data : [];
  return (
    <Hoja visible={visible} alCerrar={alCerrar} titulo={`Historial local · ${ruta.split('/').pop()}`}>
      {versiones.isLoading ? (
        <Cargando />
      ) : !lista.length ? (
        <Vacio icono="reloj" titulo="Sin versiones guardadas" texto="El PC guarda una versión cada vez que el archivo cambia (a mano, por la IA o por git)." />
      ) : (
        <Grupo>
          {lista.map((v) => (
            <Fila
              key={v.id}
              icono={v.origen === 'ia' ? 'chispa' : v.origen === 'git' || v.origen === 'base' ? 'rama' : v.origen === 'restauracion' ? 'deshacer' : 'lapiz'}
              titulo={`${ETIQUETA_ORIGEN[v.origen]} · ${new Date(v.fecha).toLocaleString()}`}
              detalle={`${v.hash === null ? 'borrado · ' : ''}+${v.mas} −${v.menos}${v.autor.usuario ? ` · ${v.autor.usuario}` : ''}${v.herramienta ? ` · ${v.herramienta}` : ''}`}
              alPulsar={() => void comparar(v)}
              derecha={<Boton titulo="Restaurar" compacto variante="fantasma" onPress={() => void restaurar(v)} disabled={v.hash === null} />}
            />
          ))}
        </Grupo>
      )}
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} diff={visor?.diff} alCerrar={() => setVisor(undefined)} />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  avisos: { paddingHorizontal: esp.e3, gap: esp.e2, paddingTop: esp.e1 },
  codigo: { paddingVertical: esp.e3, paddingLeft: esp.e3, paddingRight: esp.e4 },
  linea: { flexDirection: 'row' },
  numero: { fontFamily: familias.mono, fontSize: 12, lineHeight: 18, color: colores.textoTenue, textAlign: 'right', paddingRight: 10 },
  textoLinea: { fontFamily: familias.mono, fontSize: 12.5, lineHeight: 18, color: colores.terminalTexto },
  editor: { flex: 1, margin: esp.e2, padding: esp.e3, borderRadius: 12, backgroundColor: colores.terminalFondo, color: colores.terminalTexto, fontFamily: familias.mono, fontSize: 13.5, lineHeight: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.acentoBorde },
});
