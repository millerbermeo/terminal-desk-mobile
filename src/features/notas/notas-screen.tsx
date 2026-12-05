import { useMemo, useState } from 'react';

import { Aviso, BotonIcono, Campo, colores, Esqueletos, Fila, Grupo, Pantalla, Seccion, Vacio } from '@/diseno';
import { fechaNota, filtrarNotas, resumenNota, tituloNota, type Nota } from '@/escritorio/notas';

import { NotaHoja } from './nota-hoja';
import { useNotas } from './notas-api';

/** Notas de la cuenta (las mismas que en Odesk Code del PC). Tocar una abre el editor en una hoja; «+» crea otra. */
export function NotasScreen() {
  const notas = useNotas();
  const [busqueda, setBusqueda] = useState('');
  // undefined = hoja cerrada · null = nota nueva · Nota = editar esa.
  const [editando, setEditandoEstado] = useState<Nota | null | undefined>(undefined);
  // Cada apertura monta el editor de nuevo (su estado inicial sale de la nota abierta).
  const [apertura, setApertura] = useState(0);
  const setEditando = (n: Nota | null | undefined) => {
    if (n !== undefined) setApertura((a) => a + 1);
    setEditandoEstado(n);
  };
  const visibles = useMemo(() => filtrarNotas(notas.data ?? [], busqueda), [notas.data, busqueda]);
  const fijadas = visibles.filter((n) => n.fijada);
  const resto = visibles.filter((n) => !n.fijada);

  const fila = (n: Nota) => (
    <Fila
      key={n.id}
      titulo={tituloNota(n)}
      detalle={resumenNota(n) || undefined}
      icono={n.fijada ? 'estrella' : 'nota'}
      tinte={n.fijada ? colores.aviso : colores.acento}
      valor={fechaNota(n.actualizada)}
      lineasDetalle={2}
      alPulsar={() => setEditando(n)}
      testID={`nota-${n.id}`}
    />
  );

  return (
    <Pantalla
      titulo="Notas"
      subtitulo="Las mismas en el PC y en el celular"
      refrescando={notas.isRefetching}
      alRefrescar={() => void notas.refetch()}
      acciones={<BotonIcono icono="mas" etiqueta="Nueva nota" onPress={() => setEditando(null)} testID="nota-nueva" />}
      cabeceraExtra={
        (notas.data?.length ?? 0) > 0 ? (
          <Campo value={busqueda} onChangeText={setBusqueda} placeholder="Buscar en las notas" icono="buscar" autoCorrect={false} clearButtonMode="while-editing" testID="notas-buscar" />
        ) : undefined
      }>
      {notas.isError && <Aviso texto={notas.error.message || 'No se pudieron cargar las notas.'} accion="Reintentar" alAccion={() => void notas.refetch()} />}
      {notas.isPending ? (
        <Esqueletos n={5} />
      ) : !notas.data?.length ? (
        !notas.isError && <Vacio icono="nota" titulo="Aún no tienes notas" texto="Apuntes rápidos de tu cuenta: los ves aquí y en Odesk Code de cualquier PC." accion="Nueva nota" alAccion={() => setEditando(null)} />
      ) : visibles.length === 0 ? (
        <Vacio icono="buscar" titulo="Ninguna nota coincide" texto={`No hay notas con «${busqueda.trim()}».`} />
      ) : (
        <>
          {fijadas.length > 0 && (
            <Seccion titulo="Fijadas">
              <Grupo>{fijadas.map(fila)}</Grupo>
            </Seccion>
          )}
          {resto.length > 0 && (
            <Seccion titulo={fijadas.length ? 'Otras' : undefined}>
              <Grupo>{resto.map(fila)}</Grupo>
            </Seccion>
          )}
        </>
      )}
      <NotaHoja key={apertura} visible={editando !== undefined} nota={editando ?? null} alCerrar={() => setEditando(undefined)} />
    </Pantalla>
  );
}
