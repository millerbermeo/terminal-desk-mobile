import { router } from 'expo-router';

import { colores, Fila, Grupo, Pantalla, Seccion, type NombreIcono } from '@/diseno';
import { useAuthStore } from '@/stores/auth-store';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useEquipoListo } from '../hooks';
import { useIdEquipo } from '../equipo-actual';

type Item = { ruta: string; icono: NombreIcono; titulo: string; detalle: string; tinte?: string; global?: boolean };

/** Mismo orden y nombres que la barra lateral del escritorio (Herramientas · Ajustes), más lo propio del Asistente y la cuenta. */
const SECCIONES: { titulo: string; items: Item[] }[] = [
  {
    titulo: 'Herramientas',
    items: [
      { ruta: '/equipo/[id]/servicios', icono: 'rayo', titulo: 'Servicios', detalle: 'Comandos de arranque en marcha: arrancar, detener, salida', tinte: colores.ok },
      { ruta: '/equipo/[id]/terminales', icono: 'terminal', titulo: 'Terminales', detalle: 'Ver y escribir en las terminales del PC' },
      { ruta: '/equipo/[id]/tareas', icono: 'tareas', titulo: 'Tareas', detalle: 'Tablero, detalle, criterios y comentarios', tinte: colores.violeta },
      { ruta: '/equipo/[id]/versiones', icono: 'rama', titulo: 'Versiones', detalle: 'Git: cambios, commits, ramas, stash, etiquetas, GitHub', tinte: colores.aviso },
      { ruta: '/equipo/[id]/archivos', icono: 'carpetaAbierta', titulo: 'Archivos', detalle: 'Explorar y editar los archivos de un proyecto' },
      { ruta: '/equipo/[id]/compilaciones', icono: 'martillo', titulo: 'Compilaciones', detalle: 'Compilar la app móvil en el PC, seguirla y bajar el APK', tinte: colores.acento },
      { ruta: '/equipo/[id]/api', icono: 'api', titulo: 'Cliente API', detalle: 'Colecciones, entornos y peticiones desde el PC' },
      { ruta: '/equipo/[id]/navegador', icono: 'globo', titulo: 'Navegador', detalle: 'El navegador integrado del PC y sus servidores locales' },
      { ruta: '/equipo/[id]/herramientas', icono: 'rejilla', titulo: 'Todas las herramientas', detalle: 'Cualquier herramienta de Odesk con su formulario' },
    ],
  },
  {
    titulo: 'Asistente',
    items: [
      { ruta: '/equipo/[id]/memoria', icono: 'cerebro', titulo: 'Memoria', detalle: 'Lo que el Asistente recuerda por proyecto', tinte: colores.violeta },
      { ruta: '/equipo/[id]/programadas', icono: 'reloj', titulo: 'Tareas programadas', detalle: 'Prompts que se ejecutan solos a una hora' },
      { ruta: '/equipo/[id]/comandos', icono: 'terminal', titulo: 'Comandos «/»', detalle: 'Tus comandos globales y por proyecto' },
      { ruta: '/equipo/[id]/permisos', icono: 'escudo', titulo: 'Permisos', detalle: 'Reglas guardadas de lo que puede hacer sin preguntar', tinte: colores.ok },
      { ruta: '/equipo/[id]/credenciales', icono: 'llave', titulo: 'Credenciales de prueba', detalle: 'Usuarios y contraseñas de tus apps en desarrollo', tinte: colores.aviso },
      { ruta: '/equipo/[id]/ramas', icono: 'fusion', titulo: 'Ramas aisladas', detalle: 'Trabajo del Asistente en git worktrees' },
      { ruta: '/equipo/[id]/trazas', icono: 'actividad', titulo: 'Trazas', detalle: 'Qué hizo cada ejecución, paso a paso' },
      { ruta: '/equipo/[id]/evals', icono: 'evals', titulo: 'Evals', detalle: 'Suites de evaluación e informes' },
      { ruta: '/equipo/[id]/consumo', icono: 'chispa', titulo: 'Consumo de IA', detalle: 'Tokens, plan de suscripción y cuentas' },
    ],
  },
  {
    titulo: 'Ajustes',
    items: [
      { ruta: '/equipo/[id]/github', icono: 'gitHub', titulo: 'GitHub', detalle: 'Tu cuenta, repositorios y lo pendiente' },
      { ruta: '/equipo/[id]/remoto', icono: 'celular', titulo: 'Control desde el celular', detalle: 'Celulares vinculados y su actividad' },
      { ruta: '/equipo/[id]/agentes', icono: 'agente', titulo: 'Agentes y skills', detalle: 'Biblioteca de Claude Code y su activación' },
      { ruta: '/equipo/[id]/proveedores', icono: 'chispa', titulo: 'Proveedores de IA', detalle: 'CLIs, cuentas de suscripción, MCP y Chrome' },
      { ruta: '/equipo/[id]/configurar', icono: 'engranaje', titulo: 'Configurar proyectos', detalle: 'Grupos, carpetas, modo local o de la cuenta' },
      { ruta: '/guia', icono: 'libro', titulo: 'Guía de la app', detalle: 'Qué trae Odesk Code y cómo se usa', global: true },
      { ruta: '/atajos', icono: 'teclado', titulo: 'Atajos de teclado', detalle: 'Todos los atajos del PC (F1)', global: true },
    ],
  },
];

/** «Más»: todos los módulos del escritorio que no tienen pestaña propia. */
export function MasScreen() {
  const id = useIdEquipo();
  const { nombre } = useEquipoListo(id);
  const email = useAuthStore((s) => s.session?.user.email);
  return (
    <Pantalla titulo="Más" subtitulo={nombre} conPestanas atras={false} testID="pantalla-mas">
      <AvisoEquipo id={id} />
      {SECCIONES.map((s) => (
        <Seccion key={s.titulo} titulo={s.titulo}>
          <Grupo>
            {s.items.map((i) => (
              <Fila
                key={i.ruta}
                icono={i.icono}
                tinte={i.tinte}
                titulo={i.titulo}
                detalle={i.detalle}
                ir
                testID={`mas-${i.ruta.split('/').pop()}`}
                alPulsar={() => (i.global ? router.push(i.ruta as never) : router.push({ pathname: i.ruta as never, params: { id } }))}
              />
            ))}
          </Grupo>
        </Seccion>
      ))}
      <Seccion titulo="Cuenta">
        <Grupo>
          <Fila icono="usuario" titulo="Cuenta" detalle={email} ir alPulsar={() => router.push('/cuenta')} testID="mas-cuenta" />
          <Fila icono="monitor" titulo="Cambiar de equipo" detalle="Tus PCs con Odesk Code" ir alPulsar={() => router.navigate('/')} />
        </Grupo>
      </Seccion>
    </Pantalla>
  );
}
