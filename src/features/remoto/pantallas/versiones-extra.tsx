import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Aviso, Boton, Campo, Chip, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Opcion, Pildoras, Punto, Seccion, Segmentado, Tarjeta, Texto, Vacio, type AccionHoja } from '@/diseno';
import { situacionDe, trabajandoAhora, type EquipoProyecto } from '@/escritorio/equipos';
import type { EstadoGitHub, Issue, MetodoFusion, PullRequest, ResumenCI } from '@/escritorio/github';
import type { ArchivoHistorial, EstadoHistorial } from '@/escritorio/historial';
import type { Etiqueta, Identidad, Remoto, ResultadoCambioConflicto, Stash } from '@/escritorio/versiones';
import { plural } from '@/utils';

import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { operar, useModulo } from '../modulos';
import { haceCuanto } from './equipos-screen';
import { HistorialArchivo } from './archivo-screen';
import type { usarGit } from './versiones-screen';

type Git = ReturnType<typeof usarGit>;
const fecha = (iso: string) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export function StashGit({ equipoId, proyectoId, git }: { equipoId: string; proyectoId: string; git: Git }) {
  const lista = useModulo<Stash[]>(equipoId, 'git', 'stashes', { proyectoId });
  const [incluir, setIncluir] = useState(false);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const releer = () => void lista.refetch();
  const s = Array.isArray(lista.data) ? lista.data : [];
  return (
    <>
      <Tarjeta>
        <Texto v="pie" tono="suave">
          Guarda aparte los cambios sin confirmar para dejar el proyecto limpio y recuperarlos después.
        </Texto>
        <Opcion titulo="Incluir archivos sin seguimiento" valor={incluir} alCambiar={setIncluir} />
        <Boton
          titulo="Guardar cambios (stash)"
          icono="archivar"
          variante="primario"
          onPress={async () => {
            const mensaje = await pedirTexto({ titulo: 'Guardar cambios', etiqueta: 'Mensaje (opcional)', placeholder: 'wip: …', aceptar: 'Guardar' });
            if (mensaje !== undefined) await git('guardarStash', { mensaje, ...(incluir ? { incluirNoSeguidos: true } : {}) }, 'Cambios guardados.').then(releer);
          }}
        />
      </Tarjeta>
      {lista.isLoading ? (
        <Esqueletos n={3} />
      ) : !s.length ? (
        <Vacio icono="archivar" titulo="Sin cambios guardados" />
      ) : (
        <Grupo>
          {s.map((x) => (
            <Fila
              key={x.indice}
              icono="archivar"
              titulo={x.mensaje}
              detalle={`stash@{${x.indice}} · ${fecha(x.fecha)}`}
              alPulsar={() =>
                setHoja({
                  titulo: x.mensaje,
                  acciones: [
                    { titulo: 'Aplicar y quitar', icono: 'deshacer', alPulsar: () => void git<ResultadoCambioConflicto>('aplicarStash', { indice: x.indice, quitar: true }, (r) => r.mensaje || 'Aplicado.').then(releer) },
                    { titulo: 'Aplicar (conservarlo)', icono: 'copiar', alPulsar: () => void git<ResultadoCambioConflicto>('aplicarStash', { indice: x.indice }, (r) => r.mensaje || 'Aplicado.').then(releer) },
                    { titulo: 'Borrar', icono: 'basura', peligro: true, alPulsar: () => void git('eliminarStash', { indice: x.indice }, 'Borrado.').then(releer) },
                  ],
                })
              }
            />
          ))}
        </Grupo>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </>
  );
}

export function EtiquetasGit({ equipoId, proyectoId, git }: { equipoId: string; proyectoId: string; git: Git }) {
  const datos = useModulo<{ etiquetas: Etiqueta[]; desdeUltima: number | null }>(equipoId, 'git', 'etiquetas', { proyectoId });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const releer = () => void datos.refetch();
  const l = datos.data?.etiquetas ?? [];
  return (
    <>
      {datos.data?.desdeUltima !== null && datos.data?.desdeUltima !== undefined && <Aviso tono="info" texto={`${plural(datos.data.desdeUltima, 'commit')} desde la última etiqueta.`} />}
      <Boton
        titulo="Nueva etiqueta"
        icono="etiqueta"
        variante="primario"
        onPress={async () => {
          const nombre = await pedirTexto({ titulo: 'Nueva etiqueta', etiqueta: 'Nombre', placeholder: 'v1.2.0', aceptar: 'Siguiente', mono: true });
          if (!nombre) return;
          const mensaje = await pedirTexto({ titulo: `Etiqueta ${nombre}`, etiqueta: 'Mensaje (vacío = ligera)', aceptar: 'Crear' });
          if (mensaje !== undefined) await git('crearEtiqueta', { nombre, ...(mensaje ? { mensaje } : {}) }, `Etiqueta ${nombre} creada.`).then(releer);
        }}
      />
      {datos.isLoading ? (
        <Esqueletos n={3} />
      ) : !l.length ? (
        <Vacio icono="etiqueta" titulo="Sin etiquetas" />
      ) : (
        <Grupo>
          {l.map((t) => (
            <Fila
              key={t.nombre}
              icono="etiqueta"
              titulo={t.nombre}
              detalle={`${t.commit.slice(0, 7)} · ${fecha(t.fecha)}${t.mensaje ? ` · ${t.mensaje}` : ''}${t.anotada ? '' : ' · ligera'}`}
              alPulsar={() =>
                setHoja({
                  titulo: t.nombre,
                  acciones: [
                    { titulo: 'Publicar en el remoto', icono: 'flechaArriba', alPulsar: () => void git('enviarEtiqueta', { nombre: t.nombre }, 'Etiqueta publicada.') },
                    { titulo: 'Borrar', icono: 'basura', peligro: true, alPulsar: () => void git('eliminarEtiqueta', { nombre: t.nombre }, 'Etiqueta borrada.').then(releer) },
                  ],
                })
              }
            />
          ))}
        </Grupo>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </>
  );
}

/** «Dile a git quién eres», como el aviso de Versiones del escritorio: sale en Cambios mientras falte el nombre o el correo. */
export function AvisoIdentidad({ equipoId, proyectoId, git }: { equipoId: string; proyectoId: string; git: Git }) {
  const identidad = useModulo<Identidad>(equipoId, 'git', 'identidad', { proyectoId });
  // `undefined` = sin tocar: se muestra lo que ya tenga git (por si solo falta uno de los dos)
  const [nombre, setNombre] = useState<string>();
  const [correo, setCorreo] = useState<string>();
  const [global, setGlobal] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const i = identidad.data;
  if (!i || (i.nombre && i.correo)) return null;
  const n = (nombre ?? i.nombre ?? '').trim();
  const c = (correo ?? i.correo ?? '').trim();
  const guardar = async () => {
    setGuardando(true);
    const r = await git('fijarIdentidad', { nombre: n, correo: c, global }, global ? 'Identidad guardada para todos tus proyectos.' : 'Identidad guardada en este repositorio.');
    setGuardando(false);
    if (r) void identidad.refetch();
  };
  return (
    <Tarjeta>
      <Texto v="destacado">Dile a git quién eres</Texto>
      <Texto v="nota" tono="suave">
        Hace falta para confirmar cambios.
      </Texto>
      <Campo value={nombre ?? i.nombre ?? ''} onChangeText={setNombre} placeholder="Tu nombre" autoCapitalize="words" testID="git-identidad-nombre" />
      <Campo value={correo ?? i.correo ?? ''} onChangeText={setCorreo} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} testID="git-identidad-correo" />
      <Opcion titulo="En todos mis proyectos" valor={global} alCambiar={setGlobal} />
      <Boton titulo="Guardar" variante="primario" onPress={() => void guardar()} cargando={guardando} disabled={!n || !c} testID="git-identidad-guardar" />
    </Tarjeta>
  );
}

export function RemotosGit({ equipoId, proyectoId, git }: { equipoId: string; proyectoId: string; git: Git }) {
  const remotos = useModulo<Remoto[]>(equipoId, 'git', 'remotos', { proyectoId });
  const identidad = useModulo<Identidad>(equipoId, 'git', 'identidad', { proyectoId });
  const l = Array.isArray(remotos.data) ? remotos.data : [];
  const i = identidad.data;
  return (
    <>
      <Seccion titulo="Remotos" accion="Añadir" alAccion={async () => {
        const nombre = await pedirTexto({ titulo: 'Añadir remoto', etiqueta: 'Nombre', inicial: l.length ? '' : 'origin', aceptar: 'Siguiente', mono: true });
        if (!nombre) return;
        const url = await pedirTexto({ titulo: `Remoto ${nombre}`, etiqueta: 'URL', placeholder: 'git@github.com:yo/repo.git', aceptar: 'Añadir', mono: true });
        if (url) await git('agregarRemoto', { nombre, url }, 'Remoto añadido.').then(() => void remotos.refetch());
      }}>
        {l.length ? (
          <Grupo>
            {l.map((r) => (
              <Fila key={r.nombre} icono="nube" titulo={r.nombre} detalle={r.url} mono alPulsar={() => void git('obtener', { remoto: r.nombre }, `Obtenido de ${r.nombre}.`)} />
            ))}
          </Grupo>
        ) : (
          <Texto v="nota" tono="tenue">
            Sin remotos: añade uno o crea el repositorio en GitHub (pestaña GitHub).
          </Texto>
        )}
      </Seccion>
      <Seccion titulo="Identidad de los commits" accion="Cambiar" alAccion={async () => {
        const nombre = await pedirTexto({ titulo: 'Nombre del autor', etiqueta: 'Nombre', inicial: i?.nombre ?? '', aceptar: 'Siguiente' });
        if (!nombre) return;
        const correo = await pedirTexto({ titulo: 'Correo del autor', etiqueta: 'Correo', inicial: i?.correo ?? '', aceptar: 'Guardar' });
        if (correo) await git('fijarIdentidad', { nombre, correo }, 'Identidad guardada (en este repositorio).').then(() => void identidad.refetch());
      }}>
        <Grupo>
          <Fila icono="usuario" titulo={i?.nombre ?? 'Sin nombre'} detalle={`${i?.correo ?? 'sin correo'}${i?.origen ? ` · ${i.origen === 'local' ? 'de este repositorio' : 'global'}` : ''}`} />
        </Grupo>
      </Seccion>
    </>
  );
}

const ICONO_CI: Record<string, string> = { exito: colores.ok, fallo: colores.error, pendiente: colores.aviso, ninguno: colores.textoTenue, omitido: colores.textoTenue };

/** GitHub del proyecto (como Versiones → GitHub del escritorio): PR de la rama, PRs, incidencias y CI. */
export function GitHubProyecto({ equipoId, proyectoId, rama }: { equipoId: string; proyectoId: string; rama?: string }) {
  const estado = useModulo<EstadoGitHub>(equipoId, 'github', 'estado', { proyectoId });
  const conectado = !!estado.data?.conectado && !!estado.data?.remoto;
  const [que, setQue] = useState<'prs' | 'issues'>('prs');
  const [filtro, setFiltro] = useState<'open' | 'closed' | 'all'>('open');
  const actual = useModulo<{ pr: PullRequest | null; ci?: ResumenCI }>(equipoId, 'github', 'prActual', { proyectoId }, { activo: conectado });
  const prs = useModulo<PullRequest[]>(equipoId, 'github', 'prs', { proyectoId, estado: filtro }, { activo: conectado && que === 'prs' });
  const issues = useModulo<Issue[]>(equipoId, 'github', 'issues', { proyectoId, estado: filtro }, { activo: conectado && que === 'issues' });
  const ci = useModulo<ResumenCI>(equipoId, 'github', 'ci', { proyectoId }, { activo: conectado });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [nuevo, setNuevo] = useState<'pr' | 'issue'>();
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [borrador, setBorrador] = useState(false);

  const hacer = async <T,>(op: string, entrada: Record<string, unknown>, exito: string | ((r: T) => string)) => {
    try {
      const r = await operar<T>(equipoId, 'github', op, { proyectoId, ...entrada }, 120_000);
      notificar(typeof exito === 'function' ? exito(r) : exito);
      void prs.refetch();
      void issues.refetch();
      void actual.refetch();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };
  if (estado.isLoading) return <Esqueletos n={4} />;
  if (!estado.data?.conectado) return <Vacio icono="gitHub" titulo="GitHub no está conectado en el PC" texto="Conéctalo desde Más → GitHub." accion="Ir a GitHub" alAccion={() => router.push({ pathname: '/equipo/[id]/github', params: { id: equipoId } })} />;
  if (!estado.data.remoto)
    return (
      <>
        <Vacio icono="gitHub" titulo="Este proyecto no tiene un remoto en GitHub" texto="Crea el repositorio en tu cuenta: se enlaza como origin y se envía la rama actual." />
        <Boton
          titulo="Crear repositorio en GitHub"
          variante="primario"
          onPress={async () => {
            const nombre = await pedirTexto({ titulo: 'Repositorio nuevo', etiqueta: 'Nombre', aceptar: 'Crear (privado)', mono: true });
            if (nombre) await hacer('crearRepo', { nombre, privado: true }, 'Repositorio creado y enlazado.').then(() => void estado.refetch());
          }}
        />
      </>
    );
  const pr = actual.data?.pr;
  const lista = que === 'prs' ? (Array.isArray(prs.data) ? prs.data : []) : Array.isArray(issues.data) ? issues.data : [];
  return (
    <>
      {!!estado.data.errorRepo && <Aviso texto={estado.data.errorRepo} />}
      <Tarjeta>
        <Texto v="destacado">{estado.data.repo?.completo ?? 'Repositorio'}</Texto>
        <View style={estilos.fila}>
          <Punto color={ICONO_CI[ci.data?.estado ?? 'ninguno']} />
          <Texto v="nota" tono="suave" style={estilos.flex}>
            CI de {rama ?? 'la rama'}: {ci.data ? { exito: 'todo bien', fallo: 'falla', pendiente: 'en marcha', ninguno: 'sin comprobaciones' }[ci.data.estado] : '…'}
          </Texto>
        </View>
        {(ci.data?.checks ?? []).slice(0, 6).map((c) => (
          <Fila key={c.nombre} titulo={c.nombre} derecha={<Punto color={ICONO_CI[c.estado]} />} alPulsar={c.url ? () => void Linking.openURL(c.url!) : undefined} />
        ))}
        {pr ? (
          <Fila icono="fusion" titulo={`#${pr.numero} ${pr.titulo}`} detalle={`PR de esta rama · ${pr.estado}${pr.borrador ? ' · borrador' : ''}`} alPulsar={() => void Linking.openURL(pr.url)} />
        ) : (
          rama && <Boton titulo="Abrir pull request de esta rama" icono="fusion" compacto onPress={() => { setTitulo(rama); setNuevo('pr'); }} />
        )}
      </Tarjeta>
      <Segmentado
        opciones={[
          { valor: 'prs', etiqueta: 'Pull requests' },
          { valor: 'issues', etiqueta: 'Incidencias' },
        ]}
        valor={que}
        alCambiar={setQue}
      />
      <Pildoras
        opciones={[
          { valor: 'open', etiqueta: 'Abiertas' },
          { valor: 'closed', etiqueta: 'Cerradas' },
          { valor: 'all', etiqueta: 'Todas' },
        ]}
        valor={filtro}
        alCambiar={setFiltro}
      />
      <Boton titulo={que === 'prs' ? 'Nuevo pull request' : 'Nueva incidencia'} icono="mas" onPress={() => { setTitulo(''); setCuerpo(''); setNuevo(que === 'prs' ? 'pr' : 'issue'); }} />
      {(que === 'prs' ? prs : issues).isLoading ? (
        <Esqueletos n={4} />
      ) : !lista.length ? (
        <Vacio icono="gitHub" titulo="Nada por aquí" />
      ) : (
        <Grupo>
          {lista.map((x) => (
            <Fila
              key={x.numero}
              icono={que === 'prs' ? 'fusion' : 'alerta'}
              tinte={x.estado === 'abierta' ? colores.ok : x.estado === 'fusionada' ? colores.violeta : colores.textoTenue}
              titulo={`#${x.numero} ${x.titulo}`}
              detalle={`${x.autor} · ${haceCuanto(x.actualizada)}${'rama' in x ? ` · ${x.rama} → ${x.base}${x.borrador ? ' · borrador' : ''}` : x.etiquetas.length ? ` · ${x.etiquetas.join(', ')}` : ''}`}
              alPulsar={() =>
                setHoja({
                  titulo: `#${x.numero} ${x.titulo}`,
                  acciones: [
                    { titulo: 'Abrir en GitHub', icono: 'globo', alPulsar: () => void Linking.openURL(x.url) },
                    {
                      titulo: 'Comentar',
                      icono: 'chat',
                      alPulsar: async () => {
                        const texto = await pedirTexto({ titulo: `Comentar #${x.numero}`, etiqueta: 'Comentario', aceptar: 'Publicar', multilinea: true });
                        if (texto) await hacer('comentar', { numero: x.numero, texto }, 'Comentario publicado.');
                      },
                    },
                    ...('rama' in x && x.estado === 'abierta'
                      ? [
                          { titulo: 'Traer su rama y cambiar a ella', icono: 'rama' as const, alPulsar: () => void hacer<{ rama: string }>('traerPr', { numero: x.numero }, (r) => `Ahora en «${r.rama}».`) },
                          ...(['squash', 'merge', 'rebase'] as MetodoFusion[]).map((m) => ({ titulo: `Fusionar (${m})`, icono: 'fusion' as const, peligro: true, alPulsar: () => void hacer<{ mensaje: string }>('fusionarPr', { numero: x.numero, metodo: m }, (r) => r.mensaje || 'Fusionado.') })),
                        ]
                      : []),
                  ],
                })
              }
            />
          ))}
        </Grupo>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={!!nuevo} alCerrar={() => setNuevo(undefined)} titulo={nuevo === 'pr' ? `Pull request desde ${rama ?? 'la rama actual'}` : 'Nueva incidencia'}>
        <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} />
        <Campo etiqueta="Descripción" value={cuerpo} onChangeText={setCuerpo} multiline style={{ minHeight: 100 }} />
        {nuevo === 'pr' && <Opcion titulo="Borrador" valor={borrador} alCambiar={setBorrador} />}
        <Boton
          titulo={nuevo === 'pr' ? 'Abrir pull request' : 'Abrir incidencia'}
          variante="primario"
          disabled={!titulo.trim()}
          onPress={async () => {
            const tipo = nuevo;
            setNuevo(undefined);
            if (tipo === 'pr') await hacer<PullRequest>('crearPr', { titulo: titulo.trim(), ...(cuerpo.trim() ? { cuerpo: cuerpo.trim() } : {}), ...(borrador ? { borrador: true } : {}) }, (r) => `PR #${r.numero} abierto.`);
            else await hacer<Issue>('crearIssue', { titulo: titulo.trim(), ...(cuerpo.trim() ? { cuerpo: cuerpo.trim() } : {}) }, (r) => `Incidencia #${r.numero} abierta.`);
          }}
        />
      </Hoja>
    </>
  );
}

const SITUACION: Record<string, { texto: string; color: string }> = {
  'al-dia': { texto: 'Al día', color: colores.ok },
  adelantado: { texto: 'Commits sin enviar', color: colores.acento },
  atrasado: { texto: 'Le faltan commits', color: colores.aviso },
  divergido: { texto: 'Divergido', color: colores.error },
  'sin-remoto': { texto: 'Sin remoto', color: colores.textoTenue },
};

/** «Mis equipos» de un proyecto: qué rama y qué cambios tiene cada PC de la cuenta (nunca el contenido). */
export function EquiposProyecto({ equipoId, proyectoId }: { equipoId: string; proyectoId: string }) {
  const datos = useModulo<{ equipos: EquipoProyecto[]; equipo: { id: string; nombre: string } }>(equipoId, 'equipos', 'listar', { proyectoId }, { cada: 30_000 });
  const [abierto, setAbierto] = useState<EquipoProyecto>();
  const l = datos.data?.equipos ?? [];
  return (
    <>
      {datos.isLoading ? (
        <Esqueletos n={3} alto={70} />
      ) : !l.length ? (
        <Vacio icono="monitor" titulo="Ningún equipo informó todavía" />
      ) : (
        <Grupo>
          {l.map((e) => {
            const s = SITUACION[situacionDe(e)]!;
            const vivo = trabajandoAhora(e);
            return (
              <Fila
                key={e.idEquipo}
                icono="monitor"
                tinte={e.esteEquipo ? colores.acento : colores.textoSuave}
                titulo={`${e.nombre}${e.esteEquipo ? ' (este PC)' : ''}`}
                detalle={`${e.rama ?? 'cabeza suelta'} · ${s.texto}${e.cambios ? ` · ${e.cambios} sin guardar (+${e.lineasMas} −${e.lineasMenos})` : ''} · informó ${haceCuanto(e.actualizado)}`}
                lineasDetalle={3}
                derecha={vivo ? <Chip tono="ok" texto="trabajando" /> : <Punto color={s.color} />}
                alPulsar={() => setAbierto(e)}
              />
            );
          })}
        </Grupo>
      )}
      <Hoja visible={!!abierto} alCerrar={() => setAbierto(undefined)} titulo={abierto?.nombre}>
        {abierto && (
          <>
            <Texto v="pie" tono="suave">
              {abierto.asunto ? `Último commit: ${abierto.asunto}${abierto.fechaCommit ? ` (${haceCuanto(abierto.fechaCommit)})` : ''}` : 'Sin commits'}
            </Texto>
            {abierto.archivos.length ? (
              <Grupo>
                {abierto.archivos.map((a) => (
                  <Fila key={a.ruta} titulo={a.ruta} mono valor={`+${a.mas} −${a.menos}`} derecha={<Texto v="pie" peso="seminegrita" color={colores.aviso}>{a.estado}</Texto>} />
                ))}
              </Grupo>
            ) : (
              <Texto v="nota" tono="tenue">
                Sin cambios sin guardar.
              </Texto>
            )}
            {!abierto.esteEquipo && (
              <Boton
                titulo="Olvidar este equipo"
                variante="peligroSuave"
                onPress={async () => {
                  const e = abierto;
                  setAbierto(undefined);
                  try {
                    await operar(equipoId, 'equipos', 'olvidar', { proyectoId, idEquipo: e.idEquipo });
                    notificar('Equipo olvidado.');
                    void datos.refetch();
                  } catch (err) {
                    const m = mensajeError(err);
                    if (m) notificar(m, 'error');
                  }
                }}
              />
            )}
          </>
        )}
      </Hoja>
    </>
  );
}

/** Historial local del proyecto (independiente de git): archivos con versiones guardadas, encender/apagar y borrar. */
export function HistorialLocalProyecto({ equipoId, proyectoId }: { equipoId: string; proyectoId: string }) {
  const estado = useModulo<EstadoHistorial>(equipoId, 'historial', 'estado', { proyectoId });
  const [texto, setTexto] = useState('');
  const archivos = useModulo<{ archivos: ArchivoHistorial[]; hayMas: boolean }>(equipoId, 'historial', 'archivos', { proyectoId, limite: 100, ...(texto.trim() ? { filtro: { texto: texto.trim() } } : {}) }, { mantener: true });
  const [ruta, setRuta] = useState<string>();
  const e = estado.data;
  const ajustar = async (activo: boolean) => {
    try {
      await operar(equipoId, 'historial', 'ajustar', { proyectoId, activo });
      void estado.refetch();
    } catch (err) {
      const m = mensajeError(err);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <>
      {e && (
        <Tarjeta>
          <Opcion titulo="Guardar versiones de este proyecto" detalle={`${plural(e.archivos, 'archivo')} · ${e.versiones} versiones · ${(e.bytes / 1024 / 1024).toFixed(1)} de ${(e.limiteBytes / 1024 / 1024).toFixed(0)} MB${e.vigilancia === 'limitada' ? ' · vigilancia limitada (proyecto grande)' : ''}`} valor={e.activo} alCambiar={(v) => void ajustar(v)} />
        </Tarjeta>
      )}
      <Campo icono="buscar" placeholder="Buscar archivo" value={texto} onChangeText={setTexto} autoCapitalize="none" autoCorrect={false} />
      {archivos.isLoading ? (
        <Esqueletos n={5} />
      ) : !(archivos.data?.archivos.length ?? 0) ? (
        <Vacio icono="reloj" titulo="Sin versiones guardadas" texto="Cada cambio de un archivo de texto (tuyo, de la IA o de git) queda guardado en el PC durante 30 días." />
      ) : (
        <Grupo>
          {archivos.data!.archivos.map((a) => (
            <Fila key={a.ruta} icono={a.eliminado ? 'basura' : 'archivo'} tinte={a.eliminado ? colores.error : colores.textoSuave} titulo={a.ruta.split('/').pop() ?? a.ruta} detalle={`${a.ruta} · ${a.versiones} versiones · ${haceCuanto(a.ultima.fecha)}`} lineasDetalle={2} ir alPulsar={() => setRuta(a.ruta)} />
          ))}
        </Grupo>
      )}
      {ruta && <HistorialArchivo equipoId={equipoId} proyectoId={proyectoId} ruta={ruta} visible={!!ruta} alCerrar={() => setRuta(undefined)} alRestaurar={() => void archivos.refetch()} />}
    </>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
});
