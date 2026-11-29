import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function PuntoEstado({ enLinea, tamano = 10 }: { enLinea: boolean; tamano?: number }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={enLinea ? 'En línea' : 'Desconectado'}
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: enLinea ? '#34C759' : theme.textSecondary }}
    />
  );
}
