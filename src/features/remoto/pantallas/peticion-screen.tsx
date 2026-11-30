import * as Clipboard from 'expo-clipboard';
import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, esp, familias, Fila, Grupo, Hoja, HojaAcciones, Interruptor, Pantalla, Pildoras, Seccion, Segmentado, Tarjeta, Texto, type AccionHoja } from '@/diseno';
import { analizarJson, formatearTamano, METODOS, par, peticionVacia, variablesDe, variablesSinResolver, type Autenticacion, type CuerpoPeticion, type DatosApi, type ParClave, type PeticionApi, type RespuestaApi } from '@/escritorio/api';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { colorCodigo } from './api-screen';

type Pestana = 'consulta' | 'cabeceras' | 'cuerpo' | 'auth' | 'opciones';

function Pares({ lista, alCambiar, claveEj, valorEj }: { lista: ParClave[]; alCambiar: (l: ParClave[]) => void; claveEj: string; valorEj: string }) {
  const cambiar = (i: number, c: Partial<ParClave>) => alCambiar(lista.map((p, j) => (j === i ? { ...p, ...c } : p)));
  return (
    <View style={{ gap: esp.e2 }}>
      {lista.map((p, i) => (
        <View key={p.id} style={estilos.par}>
          <Campo value={p.clave} onChangeText={(clave) => cambiar(i, { clave })} placeholder={claveEj} autoCapitalize="none" autoCorrect={false} mono contenedor={{ flex: 1 }} />
          <Campo value={p.valor} onChangeText={(valor) => cambiar(i, { valor })} placeholder={valorEj} autoCapitalize="none" autoCorrect={false} mono contenedor={{ flex: 1.3 }} />
          <Interruptor valor={p.activo} alCambiar={(activo) => cambiar(i, { activo })} />
        </View>
      ))}
      <View style={estilos.par}>
        <Boton titulo="Añadir" icono="mas" compacto onPress={() => alCambiar([...lista, par()])} />
        {lista.length > 0 && <Boton titulo="Quitar la última" compacto variante="fantasma" onPress={() => alCambiar(lista.slice(0, -1))} />}
      </View>
    </View>
  );
}

/** Editor de una petición HTTP (se envía desde el PC: alcanza los servidores locales del PC) y su respuesta. */
export function PeticionScreen() {
  const { id, coleccion, peticion: peticionId, historial, curl } = useLocalSearchParams<{ id: string; coleccion?: string; peticion?: string; historial?: string; curl?: string }>();
  const { listo } = useEquipoListo(id);
  const datos = useModulo<DatosApi>(id, 'api', 'datos', {}, { activo: listo });
  const guardada = datos.data?.colecciones.find((c) => c.id === coleccion)?.peticiones.find((p) => p.id === peticionId);
  const deHistorial = datos.data?.historial.find((h) => h.id === historial);
  const [p, setP] = useState<PeticionApi>();
  const [inicial, setInicial] = useState<PeticionApi>();
  const base = guardada?.peticion ?? deHistorial?.peticion ?? (curl ? (JSON.parse(curl) as PeticionApi) : undefined);
  if (base && base !== inicial) {
    setInicial(base);
    setP(base);
  }
  const pet = p ?? peticionVacia();
  const [pestana, setPestana] = useState<Pestana>('consulta');
  const [respuesta, setRespuesta] = useState<RespuestaApi>();
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState<string>();
  const [vistaResp, setVistaResp] = useState<'cuerpo' | 'cabeceras'>('cuerpo');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [guardar, setGuardar] = useState(false);
  const cambiar = (c: Partial<PeticionApi>) => setP({ ...pet, ...c });
  const entorno = datos.data?.entornos.find((e) => e.id === datos.data?.entornoActivo);
  const faltan = useMemo(() => variablesSinResolver(pet, variablesDe(entorno)), [pet, entorno]);

  const enviar = async () => {
    setError('');
    setRespuesta(undefined);
    const envioId = randomUUID();
    setEnviando(envioId);
    try {
      setRespuesta(await operar<RespuestaApi>(id, 'api', 'enviar', { peticion: pet, envioId }, Math.max(pet.opciones.tiempoMs + 10_000, 40_000)));
      void datos.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    } finally {
      setEnviando(undefined);
    }
  };
  const cancelar = () => enviando && void operar(id, 'api', 'cancelar', { envioId: enviando }).catch(() => undefined);
  const copiarCurl = async () => {
    try {
      await Clipboard.setStringAsync(await operar<string>(id, 'api', 'curl', { peticion: pet }));
      notificar('cURL copiado.');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  const cuerpoTexto = respuesta?.cuerpo.texto ?? '';
  const json = useMemo(() => (respuesta?.tipoContenido.includes('json') ? analizarJson(cuerpoTexto) : undefined), [respuesta, cuerpoTexto]);
  const bonito = json ? JSON.stringify(json.valor, null, 2) : cuerpoTexto;
  const cuerpo = pet.cuerpo;
  const auth = pet.auth;

  return (
    <Pantalla
      titulo={guardada?.nombre ?? 'Petición'}
      subtitulo={entorno ? `Entorno: ${entorno.nombre}` : undefined}
      acciones={<BotonIcono icono="puntos" etiqueta="Más opciones" onPress={() => setHoja({ titulo: 'Petición', acciones: [{ titulo: 'Guardar en una colección', icono: 'guardar', alPulsar: () => setGuardar(true) }, { titulo: 'Copiar como cURL', icono: 'copiar', alPulsar: () => void copiarCurl() }] })} />}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={METODOS.map((m) => ({ valor: m, etiqueta: m }))} valor={pet.metodo} alCambiar={(metodo) => cambiar({ metodo })} />
      <Campo value={pet.url} onChangeText={(url) => cambiar({ url })} placeholder="http://localhost:3000/api/… o {{base}}/ruta" autoCapitalize="none" autoCorrect={false} keyboardType="url" mono icono="globo" testID="api-url" />
      {faltan.length > 0 && <Aviso tono="aviso" texto={`Variables sin valor en el entorno: ${faltan.join(', ')}`} />}
      <View style={estilos.par}>
        <Boton titulo={enviando ? 'Enviando…' : 'Enviar'} icono="enviarCaja" variante="primario" style={{ flex: 1 }} onPress={() => void enviar()} cargando={!!enviando} disabled={!pet.url.trim() || !listo} testID="api-enviar" />
        {!!enviando && <Boton titulo="Cancelar" onPress={cancelar} />}
      </View>

      <Pildoras
        opciones={[
          { valor: 'consulta' as const, etiqueta: 'Consulta', ...(pet.consulta.length ? { insignia: pet.consulta.length } : {}) },
          { valor: 'cabeceras' as const, etiqueta: 'Cabeceras', ...(pet.cabeceras.length ? { insignia: pet.cabeceras.length } : {}) },
          { valor: 'cuerpo' as const, etiqueta: 'Cuerpo' },
          { valor: 'auth' as const, etiqueta: 'Auth' },
          { valor: 'opciones' as const, etiqueta: 'Opciones' },
        ]}
        valor={pestana}
        alCambiar={setPestana}
      />
      {pestana === 'consulta' && <Pares lista={pet.consulta} alCambiar={(consulta) => cambiar({ consulta })} claveEj="parámetro" valorEj="valor" />}
      {pestana === 'cabeceras' && <Pares lista={pet.cabeceras} alCambiar={(cabeceras) => cambiar({ cabeceras })} claveEj="Content-Type" valorEj="application/json" />}
      {pestana === 'cuerpo' && (
        <View style={{ gap: esp.e3 }}>
          <Segmentado
            opciones={[
              { valor: 'ninguno', etiqueta: 'Ninguno' },
              { valor: 'json', etiqueta: 'JSON' },
              { valor: 'texto', etiqueta: 'Texto' },
              { valor: 'formulario', etiqueta: 'Formulario' },
            ]}
            valor={cuerpo.tipo}
            alCambiar={(tipo) => cambiar({ cuerpo: (tipo === 'formulario' ? { tipo, campos: [] } : tipo === 'ninguno' ? { tipo } : { tipo, texto: 'texto' in cuerpo ? cuerpo.texto : '' }) as CuerpoPeticion })}
          />
          {(cuerpo.tipo === 'json' || cuerpo.tipo === 'texto') && (
            <Campo value={cuerpo.texto} onChangeText={(texto) => cambiar({ cuerpo: { ...cuerpo, texto } })} multiline mono placeholder={cuerpo.tipo === 'json' ? '{ "nombre": "Ana" }' : ''} style={{ minHeight: 140 }} autoCapitalize="none" autoCorrect={false} error={cuerpo.tipo === 'json' && cuerpo.texto.trim() && !analizarJson(cuerpo.texto) ? 'No es JSON válido.' : undefined} />
          )}
          {cuerpo.tipo === 'formulario' && <Pares lista={cuerpo.campos} alCambiar={(campos) => cambiar({ cuerpo: { tipo: 'formulario', campos } })} claveEj="campo" valorEj="valor" />}
        </View>
      )}
      {pestana === 'auth' && (
        <View style={{ gap: esp.e3 }}>
          <Pildoras
            opciones={[
              { valor: 'ninguna', etiqueta: 'Ninguna' },
              { valor: 'bearer', etiqueta: 'Bearer' },
              { valor: 'basica', etiqueta: 'Básica' },
              { valor: 'clave-api', etiqueta: 'Clave API' },
            ]}
            valor={auth.tipo}
            alCambiar={(tipo) => cambiar({ auth: ({ ninguna: { tipo }, bearer: { tipo, token: '' }, basica: { tipo, usuario: '', clave: '' }, 'clave-api': { tipo, nombre: 'X-API-Key', valor: '', en: 'cabecera' } } as Record<string, Autenticacion>)[tipo]! })}
          />
          {auth.tipo === 'bearer' && <Campo etiqueta="Token" value={auth.token} onChangeText={(token) => cambiar({ auth: { ...auth, token } })} autoCapitalize="none" mono secureTextEntry revelable />}
          {auth.tipo === 'basica' && (
            <>
              <Campo etiqueta="Usuario" value={auth.usuario} onChangeText={(usuario) => cambiar({ auth: { ...auth, usuario } })} autoCapitalize="none" />
              <Campo etiqueta="Contraseña" value={auth.clave} onChangeText={(clave) => cambiar({ auth: { ...auth, clave } })} autoCapitalize="none" secureTextEntry revelable />
            </>
          )}
          {auth.tipo === 'clave-api' && (
            <>
              <Campo etiqueta="Nombre" value={auth.nombre} onChangeText={(nombre) => cambiar({ auth: { ...auth, nombre } })} autoCapitalize="none" mono />
              <Campo etiqueta="Valor" value={auth.valor} onChangeText={(valor) => cambiar({ auth: { ...auth, valor } })} autoCapitalize="none" mono secureTextEntry revelable />
              <Segmentado
                opciones={[
                  { valor: 'cabecera', etiqueta: 'En cabecera' },
                  { valor: 'consulta', etiqueta: 'En la URL' },
                ]}
                valor={auth.en}
                alCambiar={(en) => cambiar({ auth: { ...auth, en } })}
              />
            </>
          )}
        </View>
      )}
      {pestana === 'opciones' && (
        <Grupo>
          <Fila titulo="Seguir redirecciones" derecha={<Interruptor valor={pet.opciones.seguirRedirecciones} alCambiar={(v) => cambiar({ opciones: { ...pet.opciones, seguirRedirecciones: v } })} />} />
          <Fila titulo="Aceptar certificados no confiables" detalle="Servidores locales con https autofirmado" derecha={<Interruptor valor={pet.opciones.ignorarCertificado} alCambiar={(v) => cambiar({ opciones: { ...pet.opciones, ignorarCertificado: v } })} />} />
          <Fila
            titulo="Tiempo máximo"
            valor={`${Math.round(pet.opciones.tiempoMs / 1000)} s`}
            alPulsar={async () => {
              const v = await pedirTexto({ titulo: 'Tiempo máximo', etiqueta: 'Segundos', inicial: String(Math.round(pet.opciones.tiempoMs / 1000)), aceptar: 'Guardar' });
              if (v) cambiar({ opciones: { ...pet.opciones, tiempoMs: Math.min(Math.max(Number(v) || 30, 1), 300) * 1000 } });
            }}
          />
        </Grupo>
      )}

      {!!error && <Aviso texto={error} />}
      {respuesta && (
        <Seccion titulo="Respuesta">
          <Tarjeta>
            <View style={estilos.par}>
              <Texto v="titulo" color={colorCodigo(respuesta.estado)}>
                {respuesta.estado}
              </Texto>
              <Texto v="pie" tono="suave" style={{ flex: 1 }}>
                {respuesta.texto}
              </Texto>
              <Chip texto={`${respuesta.ms} ms`} />
              <Chip texto={formatearTamano(respuesta.bytes)} />
            </View>
            {respuesta.redirecciones.length > 0 && (
              <Texto v="nota" tono="tenue">
                {respuesta.redirecciones.length} redirecciones → {respuesta.urlFinal}
              </Texto>
            )}
            <Segmentado
              opciones={[
                { valor: 'cuerpo', etiqueta: 'Cuerpo' },
                { valor: 'cabeceras', etiqueta: `Cabeceras (${respuesta.cabeceras.length})` },
              ]}
              valor={vistaResp}
              alCambiar={setVistaResp}
            />
            {vistaResp === 'cabeceras' ? (
              respuesta.cabeceras.map(([k, v], i) => (
                <View key={i} style={estilos.cabecera}>
                  <Text style={[estilos.mono, { color: colores.acentoClaro }]}>{k}</Text>
                  <Text selectable style={estilos.mono}>
                    {v}
                  </Text>
                </View>
              ))
            ) : respuesta.cuerpo.tipo === 'imagen' && respuesta.cuerpo.base64 ? (
              <Image source={{ uri: `data:${respuesta.tipoContenido};base64,${respuesta.cuerpo.base64}` }} style={estilos.imagen} contentFit="contain" />
            ) : respuesta.cuerpo.tipo === 'binario' ? (
              <Texto v="pie" tono="suave">
                Respuesta binaria ({respuesta.tipoContenido}).
              </Texto>
            ) : (
              <ScrollView horizontal style={estilos.cuerpo}>
                <Text selectable style={estilos.mono}>
                  {bonito || '(vacío)'}
                </Text>
              </ScrollView>
            )}
            {respuesta.cuerpo.truncado && <Aviso tono="info" texto="El cuerpo es más grande de lo que se muestra." />}
            <Boton titulo="Copiar cuerpo" icono="copiar" compacto onPress={() => void Clipboard.setStringAsync(bonito).then(() => notificar('Cuerpo copiado.'))} />
          </Tarjeta>
        </Seccion>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <GuardarPeticion equipoId={id} visible={guardar} datos={datos.data} inicial={{ coleccion, nombre: guardada?.nombre, id: guardada?.id }} peticion={pet} alCerrar={() => setGuardar(false)} alGuardar={() => void datos.refetch()} />
    </Pantalla>
  );
}

function GuardarPeticion({ equipoId, visible, datos, inicial, peticion, alCerrar, alGuardar }: { equipoId: string; visible: boolean; datos?: DatosApi; inicial: { coleccion?: string; nombre?: string; id?: string }; peticion: PeticionApi; alCerrar: () => void; alGuardar: () => void }) {
  const [nombre, setNombre] = useState(inicial.nombre ?? '');
  const [col, setCol] = useState(inicial.coleccion ?? datos?.colecciones[0]?.id ?? '');
  const guardar = async () => {
    try {
      let coleccionId = col;
      if (!coleccionId) {
        const r = await operar<{ id: string }>(equipoId, 'api', 'guardarColeccion', { nombre: 'Mi colección' });
        coleccionId = r.id;
      }
      await operar(equipoId, 'api', 'guardarPeticion', { coleccionId, ...(inicial.id && coleccionId === inicial.coleccion ? { id: inicial.id } : {}), nombre: nombre.trim() || peticion.url, peticion });
      notificar('Petición guardada.');
      alGuardar();
      alCerrar();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <Hoja visible={visible} alCerrar={alCerrar} titulo="Guardar petición">
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder={peticion.url} />
      <Texto v="pie" peso="medio" tono="suave">
        Colección
      </Texto>
      <Pildoras opciones={(datos?.colecciones ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre }))} valor={col} alCambiar={setCol} />
      {!datos?.colecciones.length && (
        <Texto v="nota" tono="tenue">
          Se creará «Mi colección».
        </Texto>
      )}
      <Boton titulo="Guardar" variante="primario" onPress={() => void guardar()} />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  par: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  mono: { fontFamily: familias.mono, fontSize: 12.5, lineHeight: 18, color: colores.terminalTexto },
  cuerpo: { maxHeight: 420, backgroundColor: colores.terminalFondo, borderRadius: 10, padding: esp.e3 },
  cabecera: { gap: 2, paddingVertical: 4 },
  imagen: { width: '100%', height: 260 },
});
