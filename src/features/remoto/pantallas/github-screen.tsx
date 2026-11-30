import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Aviso, Boton, Campo, Chip, colores, Esqueletos, esp, Fila, Grupo, Hoja, HojaAcciones, Pantalla, Pildoras, Seccion, Segmentado, Tarjeta, Texto, Vacio, type AccionHoja } from '@/diseno';
import type { ActividadGitHub, CodigoDispositivo, CuentaGitHub, EstadoGitHub, ItemActividad, OrgGitHub, RepoGitHub, RepoLocal } from '@/escritorio/github';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';
import { haceCuanto } from './equipos-screen';

const PREF = (equipoId: string) => `odesk.github.${equipoId}`;
const METODO: Record<string, string> = { oauth: 'Inicio de sesión con GitHub', 'token-clasico': 'Token clásico', 'token-fino': 'Token de acceso fino', app: 'GitHub App', desconocido: 'Token' };

/** Sección «GitHub» del escritorio: cuenta conectada en el PC, conexión, organizaciones, lo pendiente y tus repositorios (clonar). */
export function GitHubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const estado = useModulo<EstadoGitHub>(id, 'github', 'estado', {}, { activo: listo });
  const conectado = !!estado.data?.conectado;
  const cuenta = useModulo<CuentaGitHub>(id, 'github', 'cuenta', {}, { activo: listo && conectado });
  const orgs = useModulo<OrgGitHub[]>(id, 'github', 'orgs', {}, { activo: listo && conectado });
  const actividad = useModulo<ActividadGitHub>(id, 'github', 'actividad', {}, { activo: listo && conectado });
  const [vista, setVista] = useState<'pendiente' | 'repos' | 'cuenta'>('pendiente');
  const [texto, setTexto] = useState('');
  const [pagina, setPagina] = useState(1);
  const repos = useModulo<RepoGitHub[]>(id, 'github', 'repos', { ...(texto.trim() ? { texto: texto.trim() } : {}), pagina }, { activo: listo && conectado && vista === 'repos', mantener: true });
  const locales = useModulo<RepoLocal[]>(id, 'github', 'reposLocales', {}, { activo: listo && conectado && vista === 'repos' });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [codigo, setCodigo] = useState<CodigoDispositivo>();
  const [token, setToken] = useState('');
  const [prefs, setPrefs] = useState<{ carpeta: string; protocolo: 'https' | 'ssh' }>({ carpeta: '', protocolo: 'https' });

  useEffect(() => {
    void AsyncStorage.getItem(PREF(id)).then((v) => v && setPrefs(JSON.parse(v)));
  }, [id]);
  const guardarPrefs = (p: Partial<typeof prefs>) => {
    const n = { ...prefs, ...p };
    setPrefs(n);
    void AsyncStorage.setItem(PREF(id), JSON.stringify(n));
  };
  const releer = () => {
    void estado.refetch();
    void cuenta.refetch();
    void actividad.refetch();
  };
  const hacer = async <T,>(op: string, entrada: Record<string, unknown>, exito?: string, ms?: number) => {
    try {
      const r = await operar<T>(id, 'github', op, entrada, ms);
      if (exito) notificar(exito);
      releer();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };

  const iniciarDispositivo = async () => {
    const c = await hacer<CodigoDispositivo>('dispositivoIniciar', {});
    if (!c) return;
    setCodigo(c);
    void Clipboard.setStringAsync(c.codigoUsuario);
    const r = await hacer<EstadoGitHub>('dispositivoEsperar', {}, undefined, (c.expiraEn + 30) * 1000);
    setCodigo(undefined);
    if (r?.conectado) notificar(`Conectado como ${r.usuario?.usuario}.`);
  };
  const clonar = async (r: RepoGitHub) => {
    let carpeta = prefs.carpeta;
    if (!carpeta) {
      const c = await pedirTexto({ titulo: `Clonar ${r.completo}`, etiqueta: 'Carpeta del PC donde clonarlo', placeholder: '~/dev', aceptar: 'Clonar', mono: true });
      if (!c) return;
      carpeta = c;
      guardarPrefs({ carpeta: c });
    }
    notificar(`Clonando ${r.completo}…`, 'info');
    const x = await hacer<{ ruta: string }>('clonar', { repo: r.completo, carpetaPadre: carpeta, protocolo: prefs.protocolo }, undefined, 600_000);
    if (x) notificar(`Clonado en ${x.ruta} y agregado como proyecto.`);
    void locales.refetch();
  };
  const yaAqui = useMemo(() => new Set((locales.data ?? []).map((l) => l.completo)), [locales.data]);
  const p = cuenta.data?.perfil;
  const c = cuenta.data?.conexion;

  const item = (x: ItemActividad) => <Fila key={`${x.repo}#${x.numero}`} titulo={`#${x.numero} ${x.titulo}`} detalle={`${x.repo} · ${haceCuanto(x.actualizada)}${x.borrador ? ' · borrador' : ''}`} ir alPulsar={() => void Linking.openURL(x.url)} />;

  return (
    <Pantalla titulo="GitHub" subtitulo={conectado ? `@${estado.data?.usuario?.usuario}` : 'Sin conectar'} refrescando={estado.isRefetching} alRefrescar={releer}>
      <AvisoEquipo id={id} />
      {!!estado.error && <Aviso texto={mensajeError(estado.error) ?? 'Error'} />}
      {estado.isLoading && listo && <Esqueletos n={3} />}

      {estado.data && !conectado && (
        <>
          <Tarjeta>
            <Texto v="destacado">Conecta tu cuenta de GitHub en el PC</Texto>
            <Texto v="pie" tono="suave">
              Con ella el PC envía y trae de tus repositorios, abre pull requests y lee el CI. El token queda cifrado en el PC.
            </Texto>
            {estado.data.oauth ? (
              <Boton titulo="Iniciar sesión con GitHub" icono="gitHub" variante="primario" onPress={() => void iniciarDispositivo()} testID="github-oauth" />
            ) : (
              <Texto v="nota" tono="tenue">
                Para iniciar sesión con código hace falta el Client ID de una OAuth App con «Device Flow».
              </Texto>
            )}
            <Boton
              titulo={estado.data.oauth ? 'Cambiar Client ID de OAuth' : 'Configurar Client ID de OAuth'}
              compacto
              onPress={async () => {
                const clientId = await pedirTexto({ titulo: 'Client ID de OAuth', etiqueta: 'Client ID (Iv1… o Ov23…)', aceptar: 'Guardar', mono: true });
                if (clientId) await hacer('configurarOauth', { clientId }, 'Client ID guardado.');
              }}
            />
          </Tarjeta>
          <Seccion titulo="O pega un token">
            <Campo value={token} onChangeText={setToken} placeholder="ghp_… o github_pat_…" autoCapitalize="none" autoCorrect={false} mono secureTextEntry revelable />
            <Boton titulo="Conectar con el token" disabled={token.trim().length < 20} onPress={() => void hacer('conectar', { token: token.trim() }, 'Cuenta conectada.').then(() => setToken(''))} />
          </Seccion>
        </>
      )}

      {conectado && (
        <>
          {p && (
            <Tarjeta style={estilos.perfil}>
              <Image source={{ uri: p.avatar }} style={estilos.avatar} />
              <View style={{ flex: 1, gap: 2 }}>
                <Texto v="destacado">{p.nombre ?? p.usuario}</Texto>
                <Texto v="pie" tono="suave">
                  @{p.usuario} · {p.seguidores} seguidores · {p.reposPublicos} repos{p.reposPrivados !== undefined ? ` · ${p.reposPrivados} privados` : ''}
                </Texto>
                {!!p.bio && (
                  <Texto v="nota" tono="tenue" numberOfLines={2}>
                    {p.bio}
                  </Texto>
                )}
              </View>
            </Tarjeta>
          )}
          <Segmentado
            opciones={[
              { valor: 'pendiente', etiqueta: 'Pendiente' },
              { valor: 'repos', etiqueta: 'Repositorios' },
              { valor: 'cuenta', etiqueta: 'Conexión' },
            ]}
            valor={vista}
            alCambiar={setVista}
          />
          {vista === 'pendiente' &&
            (actividad.isLoading ? (
              <Esqueletos n={4} />
            ) : (
              <>
                <Seccion titulo={`Tus pull requests · ${actividad.data?.misPrs.length ?? 0}`}>
                  <Grupo>{(actividad.data?.misPrs ?? []).map(item).concat(!actividad.data?.misPrs.length ? [<Fila key="v" titulo="Ninguno abierto" />] : [])}</Grupo>
                </Seccion>
                <Seccion titulo={`Te piden revisión · ${actividad.data?.revisiones.length ?? 0}`}>
                  <Grupo>{(actividad.data?.revisiones ?? []).map(item).concat(!actividad.data?.revisiones.length ? [<Fila key="v" titulo="Nada pendiente" />] : [])}</Grupo>
                </Seccion>
                <Seccion titulo={`Incidencias asignadas · ${actividad.data?.incidencias.length ?? 0}`}>
                  <Grupo>{(actividad.data?.incidencias ?? []).map(item).concat(!actividad.data?.incidencias.length ? [<Fila key="v" titulo="Ninguna" />] : [])}</Grupo>
                </Seccion>
              </>
            ))}
          {vista === 'repos' && (
            <>
              <Campo icono="buscar" placeholder="Buscar en tus repositorios" value={texto} onChangeText={(t) => (setTexto(t), setPagina(1))} autoCapitalize="none" autoCorrect={false} />
              <Pildoras
                opciones={[
                  { valor: 'https', etiqueta: 'Clonar por https' },
                  { valor: 'ssh', etiqueta: 'Clonar por ssh' },
                ]}
                valor={prefs.protocolo}
                alCambiar={(protocolo) => guardarPrefs({ protocolo })}
              />
              <Fila
                icono="carpeta"
                titulo="Carpeta para clonar"
                detalle={prefs.carpeta || 'Preguntar cada vez'}
                mono
                alPulsar={async () => {
                  const v = await pedirTexto({ titulo: 'Carpeta para clonar', etiqueta: 'Ruta en el PC (vacío = preguntar)', inicial: prefs.carpeta, aceptar: 'Guardar', mono: true });
                  if (v !== undefined) guardarPrefs({ carpeta: v.trim() });
                }}
              />
              {repos.isLoading ? (
                <Esqueletos n={6} />
              ) : !(repos.data ?? []).length ? (
                <Vacio icono="gitHub" titulo="Sin repositorios" />
              ) : (
                <Grupo>
                  {(repos.data ?? []).map((r) => {
                    const aqui = yaAqui.has(r.completo.toLowerCase());
                    return (
                      <Fila
                        key={r.id}
                        icono="gitHub"
                        tinte={aqui ? colores.ok : colores.textoSuave}
                        titulo={r.completo}
                        detalle={[r.lenguaje, `★ ${r.estrellas}`, r.fork ? 'fork' : '', r.archivado ? 'archivado' : '', aqui ? 'ya está en este PC' : ''].filter(Boolean).join(' · ')}
                        alPulsar={() =>
                          setHoja({
                            titulo: r.completo,
                            acciones: [
                              ...(!aqui ? [{ titulo: 'Clonar en el PC', detalle: 'Y agregarlo como proyecto', icono: 'descargar' as const, alPulsar: () => void clonar(r) }] : []),
                              { titulo: 'Abrir en GitHub', icono: 'globo', alPulsar: () => void Linking.openURL(`https://github.com/${r.completo}`) },
                            ],
                          })
                        }
                      />
                    );
                  })}
                </Grupo>
              )}
              <View style={estilos.fila}>
                {pagina > 1 && <Boton titulo="Anteriores" compacto style={{ flex: 1 }} onPress={() => setPagina((x) => x - 1)} />}
                {(repos.data?.length ?? 0) >= 100 && <Boton titulo="Siguientes" compacto style={{ flex: 1 }} onPress={() => setPagina((x) => x + 1)} />}
              </View>
            </>
          )}
          {vista === 'cuenta' && (
            <>
              {c && (
                <Grupo>
                  <Fila icono="llave" titulo="Método" valor={METODO[c.metodo] ?? c.metodo} />
                  <Fila icono="escudo" titulo="Permisos" detalle={c.permisos === null ? 'GitHub no los informa (token fino)' : c.permisos.join(', ') || 'ninguno'} />
                  <Fila icono="reloj" titulo="Caduca" valor={c.expira ? new Date(c.expira).toLocaleString() : 'No caduca'} detalle={c.renovable ? `Se renueva solo${c.refrescaHasta ? ` hasta ${new Date(c.refrescaHasta).toLocaleDateString()}` : ''}` : undefined} />
                  {c.limite && <Fila icono="actividad" titulo="Peticiones restantes" valor={`${c.limite.restantes} / ${c.limite.total}`} />}
                  <Fila icono="candado" titulo="Guardado" valor={c.persistente ? 'Cifrado en el PC' : 'Solo en memoria'} />
                </Grupo>
              )}
              {(estado.data?.cuentas?.length ?? 0) > 1 && (
                <Seccion titulo="Cuentas vinculadas">
                  <Grupo>
                    {estado.data!.cuentas!.map((x) => (
                      <Fila
                        key={x.usuario}
                        icono="usuario"
                        titulo={`@${x.usuario}`}
                        valor={x.activa ? 'Activa' : undefined}
                        alPulsar={() =>
                          setHoja({
                            titulo: `@${x.usuario}`,
                            acciones: [
                              ...(!x.activa ? [{ titulo: 'Usar esta cuenta', icono: 'check' as const, alPulsar: () => void hacer('cambiarCuenta', { usuario: x.usuario }, `Ahora con @${x.usuario}.`) }] : []),
                              { titulo: 'Quitar del PC', icono: 'basura', peligro: true, alPulsar: () => void hacer('quitarCuenta', { usuario: x.usuario }, 'Cuenta quitada.') },
                            ],
                          })
                        }
                      />
                    ))}
                  </Grupo>
                </Seccion>
              )}
              {!!orgs.data?.length && (
                <Seccion titulo="Organizaciones">
                  <View style={estilos.chips}>
                    {orgs.data.map((o) => (
                      <Chip key={o.login} texto={o.login} alPulsar={() => void Linking.openURL(o.url)} />
                    ))}
                  </View>
                </Seccion>
              )}
              <Boton titulo="Añadir otra cuenta" icono="personaMas" onPress={() => (estado.data?.oauth ? void iniciarDispositivo() : notificar('Configura el Client ID de OAuth o pega un token desde el PC.', 'info'))} />
              <Boton titulo="Desconectar la cuenta activa" variante="peligroSuave" onPress={() => void hacer('desconectar', {}, 'Cuenta desconectada.')} />
            </>
          )}
        </>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={!!codigo} alCerrar={() => (setCodigo(undefined), void hacer('dispositivoCancelar', {}))} titulo="Autoriza Odesk en GitHub">
        <Texto v="pie" tono="suave">
          Abre la página de GitHub y escribe este código (ya está copiado):
        </Texto>
        <Texto v="pagina" centro selectable style={{ letterSpacing: 4 }}>
          {codigo?.codigoUsuario}
        </Texto>
        <Boton titulo="Abrir github.com/login/device" icono="globo" variante="primario" onPress={() => codigo && void Linking.openURL(codigo.urlVerificacion)} />
        <Texto v="nota" tono="tenue" centro>
          Esperando a que lo autorices… (caduca en {Math.round((codigo?.expiraEn ?? 0) / 60)} min)
        </Texto>
      </Hoja>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  perfil: { flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colores.hover },
  fila: { flexDirection: 'row', gap: esp.e2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2 },
});
