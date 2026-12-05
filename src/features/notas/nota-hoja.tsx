import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, colores, esp, haptica, Hoja, Texto } from '@/diseno';
import { MAX_CONTENIDO_NOTA, MAX_TITULO_NOTA, notaVacia, type Nota } from '@/escritorio/notas';
import { notificar } from '@/features/remoto/contrasena-store';

import { useCambiosNotas } from './notas-api';

/**
 * Editor de una nota en una hoja modal (móntala con una `key` nueva en cada apertura). `nota` null = nota nueva. Al cerrar (gesto, velo o «Listo») guarda lo que cambió; si el
 * servidor falla, la hoja sigue abierta con el aviso para no perder lo escrito. Eliminar pide un segundo toque.
 */
export function NotaHoja({ visible, nota, alCerrar }: { visible: boolean; nota: Nota | null; alCerrar: () => void }) {
  const { guardar, eliminar } = useCambiosNotas();
  // El padre la monta de nuevo en cada apertura (`key`): el estado inicial sale de la nota, sin copiarlo en un efecto.
  const [titulo, setTitulo] = useState(nota?.titulo ?? '');
  const [contenido, setContenido] = useState(nota?.contenido ?? '');
  const [fijada, setFijada] = useState(nota?.fijada ?? false);
  const [error, setError] = useState<string>();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  // Id de la nota que se edita (una nueva lo recibe al guardarse por primera vez) y lo último guardado, para saber si hay cambios.
  const [id, setId] = useState(nota?.id);
  const [original, setOriginal] = useState({ titulo: nota?.titulo ?? '', contenido: nota?.contenido ?? '', fijada: nota?.fijada ?? false });

  useEffect(() => {
    if (!confirmarBorrado) return;
    const t = setTimeout(() => setConfirmarBorrado(false), 3500);
    return () => clearTimeout(t);
  }, [confirmarBorrado]);

  const cambio = titulo !== original.titulo || contenido !== original.contenido || fijada !== original.fijada;

  /** Guarda si hace falta. Devuelve si se puede cerrar. */
  const guardarSiCambio = async (): Promise<boolean> => {
    if (!cambio) return true;
    const datos = { titulo, contenido, fijada };
    if (!id && notaVacia(datos)) return true; // nueva y vacía: nada que guardar
    try {
      const n = await guardar.mutateAsync({ id, cambios: datos });
      setId(n.id);
      setOriginal({ titulo: n.titulo, contenido: n.contenido, fijada: n.fijada });
      setError(undefined);
      return true;
    } catch (e) {
      setError((e as Error).message || 'No se pudo guardar la nota.');
      haptica.error();
      return false;
    }
  };

  const cerrar = async () => {
    if (guardar.isPending || eliminar.isPending) return;
    if (await guardarSiCambio()) alCerrar();
  };

  const borrar = async () => {
    if (!id) return alCerrar(); // nueva sin guardar: se descarta
    if (!confirmarBorrado) {
      setConfirmarBorrado(true);
      haptica.toque();
      return;
    }
    try {
      await eliminar.mutateAsync(id);
      notificar('Nota eliminada.');
      alCerrar();
    } catch (e) {
      setError((e as Error).message || 'No se pudo eliminar la nota.');
    }
  };

  const ocupado = guardar.isPending || eliminar.isPending;

  return (
    <Hoja
      visible={visible}
      alCerrar={() => void cerrar()}
      titulo={nota ? 'Nota' : 'Nota nueva'}
      pie={
        <View style={estilos.pie}>
          <BotonIcono
            icono="estrella"
            etiqueta={fijada ? 'Desfijar' : 'Fijar arriba'}
            color={fijada ? colores.aviso : colores.textoSuave}
            onPress={() => setFijada((f) => !f)}
            testID="nota-fijar"
          />
          <Boton
            titulo={confirmarBorrado ? '¿Eliminar?' : undefined}
            icono="basura"
            variante={confirmarBorrado ? 'peligro' : 'peligroSuave'}
            compacto
            onPress={() => void borrar()}
            disabled={ocupado}
            accessibilityLabel={id ? 'Eliminar nota' : 'Descartar nota'}
            testID="nota-eliminar"
          />
          <View style={estilos.flex} />
          <Boton titulo={cambio ? 'Guardar' : 'Listo'} variante="primario" compacto cargando={guardar.isPending} onPress={() => void cerrar()} testID="nota-guardar" />
        </View>
      }>
      {!!error && <Aviso texto={error} tono="error" alCerrar={() => setError(undefined)} />}
      <Campo value={titulo} onChangeText={setTitulo} placeholder="Título" maxLength={MAX_TITULO_NOTA} returnKeyType="next" testID="nota-titulo" />
      <Campo
        value={contenido}
        onChangeText={setContenido}
        placeholder="Escribe aquí…"
        multiline
        maxLength={MAX_CONTENIDO_NOTA}
        autoFocus={!nota}
        style={estilos.contenido}
        textAlignVertical="top"
        testID="nota-contenido"
      />
      {contenido.length > MAX_CONTENIDO_NOTA * 0.8 && (
        <Texto v="pie" tono="suave" style={estilos.contador}>
          {contenido.length.toLocaleString('es')} / {MAX_CONTENIDO_NOTA.toLocaleString('es')}
        </Texto>
      )}
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  pie: { flexDirection: 'row', alignItems: 'center', gap: esp.e2, paddingHorizontal: esp.e4, paddingTop: esp.e3 },
  flex: { flex: 1 },
  contenido: { minHeight: 220 },
  contador: { textAlign: 'right' },
});
