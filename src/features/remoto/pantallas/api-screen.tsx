import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, Esqueletos, esp, Fila, Grupo, Hoja, HojaAcciones, Interruptor, Pantalla, Pildoras, Seccion, Segmentado, Texto, Vacio, type AccionHoja } from '@/diseno';
import { analizarCurl, nuevoId, type DatosApi, type Entorno, type MetodoHttp, type VariableEntorno } from '@/escritorio/api';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { fechaCorta } from './asistente-screen';

export const COLOR_METODO: Record<MetodoHttp, string> = { GET: colores.ok, POST: colores.aviso, PUT: colores.acento, PATCH: colores.violeta, DELETE: colores.error, HEAD: colores.textoSuave, OPTIONS: colores.textoSuave };
export const colorCodigo = (n?: number) => (!n ? colores.error : n < 300 ? colores.ok : n < 400 ? colores.acento : n < 500 ? colores.aviso : colores.error);

/** Cliente API del PC (como el del escritorio): colecciones, entornos con variables e historial. Las peticiones salen desde el PC. */
export function ApiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const datos = useModulo<DatosApi>(id, 'api', 'datos', {}, { activo: listo, mantener: true });
  const [vista, setVista] = useState<'colecciones' | 'entornos' | 'historial'>('colecciones');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [entorno, setEntorno] = useState<Entorno>();
  const d = datos.data;
  const releer = () => void datos.refetch();
  const hacer = async (op: string, entrada: Record<string, unknown>, exito?: string) => {
    try {
      const r = await operar<unknown>(id, 'api', op, entrada);
      if (exito) notificar(exito);
      releer();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };
  const abrir = (params: Record<string, string>) => router.push({ pathname: '/equipo/[id]/peticion', params: { id, ...params } });
  const importarCurl = async () => {
    const t = await pedirTexto({ titulo: 'Importar cURL', etiqueta: 'Comando cURL', placeholder: "curl -X POST https://… -H 'Content-Type: application/json' -d '{…}'", aceptar: 'Importar', multilinea: true, mono: true });
    if (!t) return;
    try {
      const p = analizarCurl(t);
      abrir({ curl: JSON.stringify(p) });
    } catch (e) {
      notificar((e as Error).message || 'No es un comando cURL válido.', 'error');
    }
  };

  return (
    <Pantalla
      titulo="Cliente API"
      subtitulo={d?.entornoActivo ? `Entorno: ${d.entornos.find((e) => e.id === d.entornoActivo)?.nombre ?? '—'}` : 'Sin entorno'}
      acciones={<BotonIcono icono="mas" etiqueta="Nueva petición" onPress={() => abrir({})} disabled={!listo} testID="api-nueva" />}
      refrescando={datos.isRefetching}
      alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Segmentado
        opciones={[
          { valor: 'colecciones', etiqueta: 'Colecciones' },
          { valor: 'entornos', etiqueta: 'Entornos' },
          { valor: 'historial', etiqueta: 'Historial' },
        ]}
        valor={vista}
        alCambiar={setVista}
      />
      {!!datos.error && <Aviso texto={mensajeError(datos.error) ?? 'Error'} />}
      {datos.isLoading && listo && <Esqueletos n={5} />}

      {d && vista === 'colecciones' && (
        <>
          <View style={estilos.botones}>
            <Boton titulo="Colección" icono="carpetaNueva" compacto style={estilos.flex} onPress={async () => {
              const nombre = await pedirTexto({ titulo: 'Nueva colección', etiqueta: 'Nombre', aceptar: 'Crear' });
              if (nombre) await hacer('guardarColeccion', { nombre }, 'Colección creada.');
            }} />
            <Boton titulo="Importar cURL" icono="terminal" compacto style={estilos.flex} onPress={() => void importarCurl()} />
          </View>
          {!d.colecciones.length && <Vacio icono="api" titulo="Sin colecciones" texto="Crea una petición y guárdala en una colección." accion="Nueva petición" alAccion={() => abrir({})} />}
          {d.colecciones.map((c) => (
            <Seccion key={c.id} titulo={`${c.nombre} · ${c.peticiones.length}`} accion="•••" alAccion={() =>
              setHoja({
                titulo: c.nombre,
                acciones: [
                  { titulo: 'Nueva petición aquí', icono: 'mas', alPulsar: () => abrir({ coleccion: c.id }) },
                  { titulo: 'Renombrar', icono: 'lapiz', alPulsar: async () => {
                    const nombre = await pedirTexto({ titulo: 'Renombrar colección', etiqueta: 'Nombre', inicial: c.nombre, aceptar: 'Guardar' });
                    if (nombre) await hacer('guardarColeccion', { id: c.id, nombre }, 'Colección renombrada.');
                  } },
                  { titulo: 'Borrar la colección', icono: 'basura', peligro: true, alPulsar: () => void hacer('eliminarColeccion', { id: c.id }, 'Colección borrada.') },
                ],
              })
            }>
              <Grupo>
                {c.peticiones.map((p) => (
                  <Fila
                    key={p.id}
                    titulo={p.nombre}
                    detalle={p.peticion.url}
                    mono
                    lineasDetalle={1}
                    derecha={<Texto v="nota" peso="seminegrita" color={COLOR_METODO[p.peticion.metodo]}>{p.peticion.metodo}</Texto>}
                    ir
                    alPulsar={() => abrir({ coleccion: c.id, peticion: p.id })}
                    alMantener={() => setHoja({ titulo: p.nombre, acciones: [{ titulo: 'Borrar la petición', icono: 'basura', peligro: true, alPulsar: () => void hacer('eliminarPeticion', { coleccionId: c.id, id: p.id }, 'Petición borrada.') }] })}
                  />
                ))}
                {!c.peticiones.length && <Fila titulo="Vacía" detalle="Guarda aquí una petición desde el editor" />}
              </Grupo>
            </Seccion>
          ))}
        </>
      )}

      {d && vista === 'entornos' && (
        <>
          <Pildoras opciones={[{ valor: '', etiqueta: 'Sin entorno' }, ...d.entornos.map((e) => ({ valor: e.id, etiqueta: e.nombre }))]} valor={d.entornoActivo ?? ''} alCambiar={(v) => void hacer('fijarEntorno', v ? { id: v } : {}, v ? 'Entorno activo cambiado.' : 'Sin entorno.')} />
          <Boton titulo="Nuevo entorno" icono="mas" onPress={() => setEntorno({ id: '', nombre: '', variables: [] })} />
          <Grupo>
            {d.entornos.map((e) => (
              <Fila key={e.id} icono="servidor" titulo={e.nombre} detalle={`${e.variables.length} variables${e.id === d.entornoActivo ? ' · activo' : ''}`} ir alPulsar={() => setEntorno(e)} />
            ))}
          </Grupo>
          <Texto v="nota" tono="tenue">
            Usa las variables en la URL, cabeceras o cuerpo como {'{{nombre}}'}.
          </Texto>
        </>
      )}

      {d && vista === 'historial' && (
        <>
          {!!d.historial.length && <Boton titulo="Vaciar historial" variante="peligroSuave" compacto onPress={() => void hacer('limpiarHistorial', {}, 'Historial vaciado.')} />}
          {!d.historial.length ? (
            <Vacio icono="reloj" titulo="Sin peticiones todavía" />
          ) : (
            <Grupo>
              {d.historial.map((h) => (
                <Fila
                  key={h.id}
                  titulo={h.url}
                  mono
                  detalle={`${fechaCorta(new Date(h.fecha).toISOString())}${h.ms !== undefined ? ` · ${h.ms} ms` : ''}${h.error ? ` · ${h.error}` : ''}`}
                  derecha={
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Texto v="nota" peso="seminegrita" color={COLOR_METODO[h.metodo]}>
                        {h.metodo}
                      </Texto>
                      {h.estado !== undefined && <Chip texto={String(h.estado)} tono={h.estado < 300 ? 'ok' : h.estado < 500 ? 'aviso' : 'error'} />}
                    </View>
                  }
                  alPulsar={() => abrir({ historial: h.id })}
                />
              ))}
            </Grupo>
          )}
        </>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <EditorEntorno equipoId={id} entorno={entorno} alCerrar={() => setEntorno(undefined)} alGuardar={releer} />
    </Pantalla>
  );
}

function EditorEntorno({ equipoId, entorno, alCerrar, alGuardar }: { equipoId: string; entorno?: Entorno; alCerrar: () => void; alGuardar: () => void }) {
  const [nombre, setNombre] = useState('');
  const [vars, setVars] = useState<VariableEntorno[]>([]);
  const [ultimo, setUltimo] = useState<Entorno>();
  if (entorno && entorno !== ultimo) {
    setUltimo(entorno);
    setNombre(entorno.nombre);
    setVars(entorno.variables.length ? entorno.variables : [{ id: nuevoId(), clave: '', valor: '', activa: true }]);
  }
  const cambiar = (i: number, c: Partial<VariableEntorno>) => setVars((l) => l.map((v, j) => (j === i ? { ...v, ...c } : v)));
  const guardar = async () => {
    try {
      await operar(equipoId, 'api', 'guardarEntorno', { ...(entorno?.id ? { id: entorno.id } : {}), nombre: nombre.trim(), variables: vars.filter((v) => v.clave.trim()) });
      notificar('Entorno guardado.');
      alGuardar();
      alCerrar();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <Hoja visible={!!entorno} alCerrar={alCerrar} titulo={entorno?.id ? 'Editar entorno' : 'Nuevo entorno'}>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder="local, staging…" />
      {vars.map((v, i) => (
        <View key={v.id} style={estilos.par}>
          <Campo value={v.clave} onChangeText={(clave) => cambiar(i, { clave })} placeholder="variable" autoCapitalize="none" mono contenedor={{ flex: 1 }} />
          <Campo value={v.valor} onChangeText={(valor) => cambiar(i, { valor })} placeholder="valor" autoCapitalize="none" mono contenedor={{ flex: 1.4 }} />
          <Interruptor valor={v.activa} alCambiar={(activa) => cambiar(i, { activa })} />
        </View>
      ))}
      <Boton titulo="Añadir variable" icono="mas" compacto onPress={() => setVars((l) => [...l, { id: nuevoId(), clave: '', valor: '', activa: true }])} />
      <Boton titulo="Guardar" variante="primario" disabled={!nombre.trim()} onPress={() => void guardar()} />
      {!!entorno?.id && (
        <Boton titulo="Borrar el entorno" variante="peligroSuave" onPress={() => void operar(equipoId, 'api', 'eliminarEntorno', { id: entorno.id }).then(() => (notificar('Entorno borrado.'), alGuardar(), alCerrar())).catch((e) => { const m = mensajeError(e); if (m) notificar(m, 'error'); })} />
      )}
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  botones: { flexDirection: 'row', gap: esp.e2 },
  par: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
});
