import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { Aviso, Campo, colores, Esqueletos, Fila, Grupo, Pantalla, Seccion } from '@/diseno';

import { clienteRemoto } from '../cliente';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';

export type EsquemaPropiedad = { type?: string | string[]; description?: string; enum?: string[]; items?: { type?: string } };
export type DefHerramienta = { nombre: string; descripcion: string; riesgo: string; esquema?: { properties?: Record<string, EsquemaPropiedad>; required?: string[] } };

/** Categoría de una herramienta por su nombre (para agruparlas). */
export function categoriaDe(nombre: string): string {
  const reglas: [RegExp, string][] = [
    [/^(odesk_proyectos|proyecto_|grupo_|listar_proyectos)/, 'Proyectos y grupos'],
    [/^servicio/, 'Servicios'],
    [/^terminal_/, 'Terminales'],
    [/^asistente_/, 'Asistente'],
    [/tarea/, 'Tareas'],
    [/^git_/, 'Git'],
    [/^github_/, 'GitHub'],
    [/^historial_/, 'Historial local'],
    [/^memoria_/, 'Memoria del Asistente'],
    [/^(ajustes_|cuenta_|consumo)/, 'Ajustes, cuenta y consumo'],
    [/^comando/, 'Comandos «/»'],
    [/^agente/, 'Agentes y skills'],
    [/^equipos_/, 'Mis equipos'],
    [/^api_/, 'Cliente API'],
    [/^chat_/, 'Chat entre cuentas'],
    [/^navegador_/, 'Navegador integrado'],
    [/^notificar/, 'Avisos'],
  ];
  return reglas.find(([re]) => re.test(nombre))?.[1] ?? 'Otras';
}

export function useHerramientas(equipoId: string, activo: boolean) {
  return useQuery({ queryKey: ['remoto', equipoId, 'lista-herramientas'], queryFn: () => clienteRemoto.pedir<DefHerramienta[]>(equipoId, 'herramientas'), enabled: activo, staleTime: 5 * 60_000 });
}

/** Todas las herramientas de Odesk Code que el celular puede usar, por categoría y con buscador (cada una con su formulario). */
export function HerramientasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const lista = useHerramientas(id, listo);
  const [buscar, setBuscar] = useState('');
  const grupos = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const m = new Map<string, DefHerramienta[]>();
    for (const h of lista.data ?? []) {
      if (q && !`${h.nombre} ${h.descripcion}`.toLowerCase().includes(q)) continue;
      const c = categoriaDe(h.nombre);
      m.set(c, [...(m.get(c) ?? []), h]);
    }
    return [...m.entries()];
  }, [lista.data, buscar]);
  return (
    <Pantalla titulo="Todas las herramientas" subtitulo="Las mismas con las que la IA maneja Odesk">
      <AvisoEquipo id={id} />
      <Campo icono="buscar" placeholder="Buscar herramienta" value={buscar} onChangeText={setBuscar} autoCapitalize="none" autoCorrect={false} testID="buscar-herramienta" />
      {!!lista.error && <Aviso texto={mensajeError(lista.error) ?? 'Error'} />}
      {lista.isLoading && listo && <Esqueletos n={8} alto={44} />}
      {grupos.map(([c, hs]) => (
        <Seccion key={c} titulo={`${c} · ${hs.length}`}>
          <Grupo>
            {hs.map((h) => (
              <Fila
                key={h.nombre}
                icono={h.riesgo === 'ejecucion' ? 'rayo' : h.riesgo === 'escritura' ? 'lapiz' : 'info'}
                tinte={h.riesgo === 'ejecucion' ? colores.aviso : h.riesgo === 'escritura' ? colores.acento : colores.textoSuave}
                titulo={h.nombre}
                detalle={h.descripcion}
                lineasDetalle={2}
                ir
                alPulsar={() => router.push({ pathname: '/equipo/[id]/herramienta/[nombre]', params: { id, nombre: h.nombre } })}
                testID={`herramienta-${h.nombre}`}
              />
            ))}
          </Grupo>
        </Seccion>
      ))}
    </Pantalla>
  );
}
