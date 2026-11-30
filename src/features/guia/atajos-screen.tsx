import { useMemo, useState } from 'react';

import { Campo, Fila, Grupo, Pantalla, Segmentado, Seccion, Texto } from '@/diseno';
import { ATAJOS_DEF, teclasParaMostrar, type CategoriaAtajo } from '@/escritorio/atajos';

/** «Atajos de teclado» del escritorio (F1): los mismos que existen de verdad en el PC, por categoría. */
export function AtajosScreen() {
  const [mac, setMac] = useState<'pc' | 'mac'>('pc');
  const [texto, setTexto] = useState('');
  const grupos = useMemo(() => {
    const q = texto.trim().toLowerCase();
    const m = new Map<CategoriaAtajo, typeof ATAJOS_DEF[number][]>();
    for (const a of ATAJOS_DEF) {
      if (q && !`${a.accion} ${a.combos.join(' ')} ${a.donde ?? ''}`.toLowerCase().includes(q)) continue;
      m.set(a.categoria, [...(m.get(a.categoria) ?? []), a]);
    }
    return [...m.entries()];
  }, [texto]);
  return (
    <Pantalla titulo="Atajos de teclado" subtitulo="Para usar Odesk Code en el PC">
      <Segmentado
        opciones={[
          { valor: 'pc', etiqueta: 'Windows / Linux' },
          { valor: 'mac', etiqueta: 'macOS' },
        ]}
        valor={mac}
        alCambiar={setMac}
      />
      <Campo icono="buscar" placeholder="Buscar atajo" value={texto} onChangeText={setTexto} autoCorrect={false} />
      {grupos.map(([c, l]) => (
        <Seccion key={c} titulo={c}>
          <Grupo>
            {l.map((a) => (
              <Fila key={a.id} titulo={a.accion} detalle={a.donde} valor={teclasParaMostrar(a, mac === 'mac').join('  ·  ')} />
            ))}
          </Grupo>
        </Seccion>
      ))}
      {!grupos.length && (
        <Texto tono="suave" centro>
          Nada coincide.
        </Texto>
      )}
    </Pantalla>
  );
}
