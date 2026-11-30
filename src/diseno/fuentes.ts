import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { useFonts } from 'expo-font';

/**
 * Inter (interfaz) y JetBrains Mono (código y terminales): las mismas letras que el escritorio (`diseno/fuentes.ts`). Solo los pesos
 * que se usan, cada uno como familia propia (Android no deriva pesos de una fuente cargada).
 */
export function useFuentes(): boolean {
  const [listas, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    // JetBrains Mono sin la función `calt` (sus ligaduras): la terminal muestra «=>», «!=», «->» tal cual, como xterm en el
    // escritorio. Hace falta una copia de la fuente porque Fabric descarta `fontVariant: ['no-contextual']`. Se genera con
    // fontTools a partir de la de @expo-google-fonts (licencia OFL, sin nombre reservado); ver `assets/fonts/LEEME.md`.
    JetBrainsMonoNL_400Regular: require('../../assets/fonts/JetBrainsMonoNL-Regular.ttf') as number,
  });
  // Si no cargan (sin red en web, archivo dañado) se sigue con la del sistema: mejor eso que una pantalla en blanco.
  return listas || !!error;
}
