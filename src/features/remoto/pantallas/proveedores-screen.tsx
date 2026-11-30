import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Interruptor, Opcion, Pantalla, Pildoras, Punto, Seccion, Segmentado, Tarjeta, Texto, type AccionHoja } from '@/diseno';
import type { EstadoCuenta } from '@/escritorio/core/cuenta';
import type { Proveedor } from '@/escritorio/modelos';
import { plural } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useAhora, useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';

type Apartado = 'cuentas' | 'clis' | 'mcp' | 'externos' | 'chrome';
type ServidorMcp = { nombre: string; estado: string; herramientas: number; error?: string };
type McpExterno = { json: string; clientes: { id: string; nombre: string; instalado: boolean; disponible: boolean; ruta?: string }[] };
type EstadoChrome = { activo: boolean; puerto: number | null; conectado: boolean; navegador?: string; version?: string; pausado: boolean; emparejadas: { id: string; nombre: string; creada: number }[]; codigo?: { codigo: string; expira: number }; sitios: string[]; carpetaExtension: string; error?: string };
const TAPADO = '••••••';

/** «Proveedores de IA» del escritorio: cuentas de Claude (suscripción o API), CLIs de las terminales, servidores MCP, otros asistentes y Chrome. */
export function ProveedoresScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const ahora = useAhora(30_000);
  const [seccion, setSeccion] = useState<Apartado>('cuentas');
  const cuenta = useModulo<EstadoCuenta>(id, 'ia', 'cuentaEstado', {}, { activo: listo && seccion === 'cuentas', cada: 20_000 });
  const proveedores = useModulo<(Proveedor & { disponible?: boolean })[]>(id, 'proveedores', 'listar', {}, { activo: listo && seccion === 'clis' });
  const mcp = useModulo<ServidorMcp[]>(id, 'ia', 'mcpEstado', {}, { activo: listo && seccion === 'mcp', cada: 10_000 });
  const externos = useModulo<McpExterno>(id, 'mcpExterno', 'estado', {}, { activo: listo && seccion === 'externos' });
  const chrome = useModulo<EstadoChrome>(id, 'chrome', 'estado', {}, { activo: listo && seccion === 'chrome', cada: 5_000 });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [editando, setEditando] = useState<Partial<Proveedor>>();

  const hacer = async (modulo: string, op: string, entrada: Record<string, unknown>, exito: string, releer: () => unknown) => {
    try {
      await operar(id, modulo, op, entrada, 120_000);
      notificar(exito);
      releer();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const c = cuenta.data;

  return (
    <Pantalla titulo="Proveedores de IA" refrescando={false} alRefrescar={() => (void cuenta.refetch(), void proveedores.refetch(), void mcp.refetch())}>
      <AvisoEquipo id={id} />
      <Pildoras
        opciones={[
          { valor: 'cuentas' as const, etiqueta: 'Cuenta de Claude', icono: 'chispa' as const },
          { valor: 'clis' as const, etiqueta: 'CLIs', icono: 'terminal' as const },
          { valor: 'mcp' as const, etiqueta: 'MCP', icono: 'servidor' as const },
          { valor: 'externos' as const, etiqueta: 'Otros asistentes', icono: 'rejilla' as const },
          { valor: 'chrome' as const, etiqueta: 'Chrome', icono: 'globo' as const },
        ]}
        valor={seccion}
        alCambiar={setSeccion}
      />

      {seccion === 'cuentas' &&
        (!c ? (
          <Esqueletos n={3} />
        ) : (
          <>
            <Tarjeta>
              <Texto v="pie" peso="medio" tono="suave">
                El Asistente usa
              </Texto>
              <Segmentado
                opciones={[
                  { valor: 'suscripcion', etiqueta: 'Suscripción' },
                  { valor: 'api', etiqueta: 'Clave de la API' },
                ]}
                valor={c.proveedor}
                alCambiar={(proveedor) => void hacer('ia', 'cuentaProveedor', { proveedor }, 'Proveedor cambiado.', () => void cuenta.refetch())}
              />
              {!!c.aviso && <Aviso tono="aviso" texto={c.aviso} />}
              <Texto v="nota" tono="tenue">
                {c.cli ? 'CLI de Claude instalado' : 'Falta el CLI de Claude'} · {c.claveApi ? 'hay ANTHROPIC_API_KEY' : 'sin clave de la API'}
                {c.metodo ? ` · sesión ${c.metodo}` : ''}
              </Texto>
            </Tarjeta>
            <Seccion titulo="Cuentas de suscripción" accion="Añadir" alAccion={async () => {
              const nombre = await pedirTexto({ titulo: 'Nueva cuenta', etiqueta: 'Nombre para reconocerla', placeholder: 'Trabajo', aceptar: 'Añadir' });
              if (nombre) await hacer('ia', 'cuentaAgregar', { nombre }, 'Cuenta añadida: inicia su sesión.', () => void cuenta.refetch());
            }}>
              <Grupo>
                {c.cuentas.map((x) => (
                  <Fila
                    key={x.id}
                    icono="usuario"
                    tinte={x.id === c.cuentaActivaId ? colores.ok : colores.textoSuave}
                    titulo={`${x.nombre}${x.principal ? ' (principal)' : ''}`}
                    detalle={[x.email, x.sesion ? 'con sesión' : 'sin sesión', x.limiteHasta && x.limiteHasta > ahora ? `en el límite hasta ${new Date(x.limiteHasta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '', x.aviso].filter(Boolean).join(' · ')}
                    derecha={x.id === c.cuentaActivaId ? <Chip texto="Activa" tono="ok" /> : undefined}
                    alPulsar={() =>
                      setHoja({
                        titulo: x.nombre,
                        acciones: [
                          ...(x.id !== c.cuentaActivaId ? [{ titulo: 'Usar esta cuenta', icono: 'check' as const, alPulsar: () => void hacer('ia', 'cuentaActivar', { id: x.id }, `Ahora con «${x.nombre}».`, () => void cuenta.refetch()) }] : []),
                          x.sesion
                            ? { titulo: 'Cerrar su sesión', icono: 'salir' as const, peligro: true, alPulsar: () => void hacer('ia', 'cuentaCerrar', { id: x.id }, 'Sesión cerrada.', () => void cuenta.refetch()) }
                            : { titulo: 'Iniciar sesión (en el PC)', detalle: 'Se abre el navegador del PC para entrar en claude.ai', icono: 'globo' as const, alPulsar: () => void hacer('ia', 'cuentaIniciar', { id: x.id }, 'Sigue el inicio de sesión en el navegador del PC.', () => void cuenta.refetch()) },
                          ...(!x.principal ? [{ titulo: 'Quitar la cuenta', icono: 'basura' as const, peligro: true, alPulsar: () => void hacer('ia', 'cuentaQuitar', { id: x.id }, 'Cuenta quitada.', () => void cuenta.refetch()) }] : []),
                        ],
                      })
                    }
                  />
                ))}
              </Grupo>
              <Opcion titulo="Cambiar sola al llegar al límite" detalle="Si la activa agota su cupo, sigue con otra que tenga sesión" valor={c.cambioAutomatico} alCambiar={(activo) => void hacer('ia', 'cuentaAuto', { activo }, activo ? 'Cambio automático activado.' : 'Cambio automático apagado.', () => void cuenta.refetch())} />
            </Seccion>
            <Boton titulo="Ver consumo y plan" icono="chispa" onPress={() => router.push({ pathname: '/equipo/[id]/consumo', params: { id } })} />
          </>
        ))}

      {seccion === 'clis' && (
        <>
          <Texto v="pie" tono="suave">
            Programas de IA que se lanzan dentro de una terminal (✦ en el PC). Las variables de entorno no salen del PC: aquí se ven tapadas y se conservan si no las cambias.
          </Texto>
          {proveedores.isLoading ? (
            <Esqueletos n={3} />
          ) : (
            <Grupo>
              {(proveedores.data ?? []).map((p) => (
                <Fila key={p.id} icono="terminal" tinte={p.disponible === false ? colores.error : colores.acento} titulo={p.nombre} detalle={`${p.comando}${p.disponible === false ? ' · no se encuentra en el PATH' : ''}${Object.keys(p.env).length ? ` · ${Object.keys(p.env).length} variables` : ''}`} mono ir alPulsar={() => setEditando(p)} />
              ))}
              <Fila icono="mas" titulo="Nuevo proveedor" alPulsar={() => setEditando({ nombre: '', comando: '', env: {} })} />
            </Grupo>
          )}
        </>
      )}

      {seccion === 'mcp' && (
        <>
          <Grupo>
            {(mcp.data ?? []).map((s) => (
              <Fila key={s.nombre} icono="servidor" titulo={s.nombre} detalle={`${s.estado} · ${plural(s.herramientas, 'herramienta')}${s.error ? ` · ${s.error}` : ''}`} derecha={<Punto color={s.estado === 'conectado' || s.estado === 'listo' ? colores.ok : s.error ? colores.error : colores.aviso} />} />
            ))}
            {!mcp.data?.length && <Fila titulo={mcp.isLoading ? 'Leyendo…' : 'Sin servidores MCP configurados'} />}
          </Grupo>
          <Boton titulo="Reiniciar los servidores MCP" icono="reiniciar" onPress={() => void hacer('ia', 'mcpReiniciar', {}, 'Reiniciando MCP…', () => void mcp.refetch())} />
        </>
      )}

      {seccion === 'externos' && (
        <>
          <Texto v="pie" tono="suave">
            Deja que otros asistentes del PC (Claude Code fuera de Odesk, Claude Desktop, Cursor, VS Code) controlen Odesk con el MCP «odesk».
          </Texto>
          <Grupo>
            {(externos.data?.clientes ?? []).map((x) => (
              <Fila
                key={x.id}
                icono="rejilla"
                titulo={x.nombre}
                detalle={!x.disponible ? 'No está instalado en el PC' : x.instalado ? 'Conectado a Odesk' : 'Sin conectar'}
                derecha={<Interruptor valor={x.instalado} deshabilitado={!x.disponible} alCambiar={(v) => void hacer('mcpExterno', v ? 'instalar' : 'quitar', { cliente: x.id }, v ? `${x.nombre} conectado.` : `${x.nombre} desconectado.`, () => void externos.refetch())} />}
              />
            ))}
          </Grupo>
        </>
      )}

      {seccion === 'chrome' &&
        (!chrome.data ? (
          <Esqueletos n={3} />
        ) : (
          <>
            <Tarjeta>
              <Opcion titulo="Dejar que la IA use tu Chrome" detalle={chrome.data.conectado ? `Conectado: ${chrome.data.navegador ?? 'Chrome'} ${chrome.data.version ?? ''}${chrome.data.pausado ? ' · en pausa' : ''}` : 'La extensión no está conectada'} valor={chrome.data.activo} alCambiar={(activo) => void hacer('chrome', 'activar', { activo }, activo ? 'Chrome activado.' : 'Chrome apagado.', () => void chrome.refetch())} />
              {!!chrome.data.error && <Aviso texto={chrome.data.error} />}
              {chrome.data.codigo ? (
                <View style={{ alignItems: 'center', gap: esp.e2 }}>
                  <Texto v="pie" tono="suave">
                    Escribe este código en la extensión «Odesk Code · Chrome»:
                  </Texto>
                  <Texto v="pagina" style={{ letterSpacing: 6 }} selectable>
                    {chrome.data.codigo.codigo}
                  </Texto>
                  <Boton titulo="Cancelar" compacto onPress={() => void hacer('chrome', 'cancelarEmparejar', {}, 'Emparejamiento cancelado.', () => void chrome.refetch())} />
                </View>
              ) : (
                <Boton titulo="Emparejar la extensión" icono="enlace" onPress={() => void hacer('chrome', 'emparejar', {}, 'Código generado.', () => void chrome.refetch())} />
              )}
            </Tarjeta>
            {!!chrome.data.emparejadas.length && (
              <Seccion titulo="Extensiones emparejadas">
                <Grupo>
                  {chrome.data.emparejadas.map((x) => (
                    <Fila key={x.id} icono="globo" titulo={x.nombre} detalle={`desde ${new Date(x.creada).toLocaleDateString()}`} derecha={<Boton titulo="Olvidar" compacto variante="peligroSuave" onPress={() => void hacer('chrome', 'olvidar', { id: x.id }, 'Extensión olvidada.', () => void chrome.refetch())} />} />
                  ))}
                </Grupo>
              </Seccion>
            )}
            {!!chrome.data.sitios.length && (
              <Seccion titulo="Sitios autorizados siempre">
                <Grupo>
                  {chrome.data.sitios.map((s) => (
                    <Fila key={s} titulo={s} mono derecha={<BotonIcono icono="cerrar" etiqueta={`Quitar ${s}`} fondo={false} onPress={() => void hacer('chrome', 'quitarSitio', { origen: s }, 'Sitio quitado.', () => void chrome.refetch())} />} />
                  ))}
                </Grupo>
              </Seccion>
            )}
            <Texto v="nota" tono="tenue">
              La extensión se instala una vez en el PC: chrome://extensions → «Cargar descomprimida» → {chrome.data.carpetaExtension}
            </Texto>
          </>
        ))}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <EditorProveedor equipoId={id} proveedor={editando} alCerrar={() => setEditando(undefined)} alGuardar={() => void proveedores.refetch()} />
    </Pantalla>
  );
}

function EditorProveedor({ equipoId, proveedor, alCerrar, alGuardar }: { equipoId: string; proveedor?: Partial<Proveedor>; alCerrar: () => void; alGuardar: () => void }) {
  const [p, setP] = useState<Partial<Proveedor>>({});
  const [vars, setVars] = useState<[string, string][]>([]);
  const [ultimo, setUltimo] = useState<Partial<Proveedor>>();
  if (proveedor && proveedor !== ultimo) {
    setUltimo(proveedor);
    setP(proveedor);
    setVars(Object.entries(proveedor.env ?? {}));
  }
  const guardar = async () => {
    try {
      await operar(equipoId, 'proveedores', 'guardar', { proveedor: { id: p.id ?? '', nombre: p.nombre!.trim(), comando: p.comando!.trim(), env: Object.fromEntries(vars.filter(([k]) => k.trim())) } });
      notificar('Proveedor guardado.');
      alGuardar();
      alCerrar();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <Hoja visible={!!proveedor} alCerrar={alCerrar} titulo={p.id ? `Editar ${p.nombre}` : 'Nuevo proveedor'}>
      <Campo etiqueta="Nombre" value={p.nombre ?? ''} onChangeText={(nombre) => setP((x) => ({ ...x, nombre }))} />
      <Campo etiqueta="Comando" value={p.comando ?? ''} onChangeText={(comando) => setP((x) => ({ ...x, comando }))} placeholder="claude --model sonnet" autoCapitalize="none" mono />
      <Texto v="pie" peso="medio" tono="suave">
        Variables de entorno
      </Texto>
      {vars.map(([k, v], i) => (
        <View key={i} style={{ flexDirection: 'row', gap: esp.e2 }}>
          <Campo value={k} onChangeText={(t) => setVars((l) => l.map((x, j) => (j === i ? [t, x[1]] : x)))} placeholder="NOMBRE" autoCapitalize="characters" mono contenedor={{ flex: 1 }} />
          <Campo value={v} onChangeText={(t) => setVars((l) => l.map((x, j) => (j === i ? [x[0], t] : x)))} placeholder="valor" autoCapitalize="none" mono secureTextEntry={v === TAPADO} contenedor={{ flex: 1.3 }} />
        </View>
      ))}
      <Boton titulo="Añadir variable" icono="mas" compacto onPress={() => setVars((l) => [...l, ['', '']])} />
      <Boton titulo="Guardar" variante="primario" disabled={!p.nombre?.trim() || !p.comando?.trim()} onPress={() => void guardar()} />
      {!!p.id && <Boton titulo="Borrar el proveedor" variante="peligroSuave" onPress={() => void operar(equipoId, 'proveedores', 'eliminar', { id: p.id }).then(() => (notificar('Proveedor borrado.'), alGuardar(), alCerrar())).catch((e) => { const m = mensajeError(e); if (m) notificar(m, 'error'); })} />}
    </Hoja>
  );
}
