import { QueryClient } from '@tanstack/react-query';

/** Errores del PC que no se arreglan repitiendo (y repetirlos volvería a pedir la contraseña). */
const SIN_REINTENTO = new Set(['cancelado', 'confirmar', 'contrasena', 'bloqueado', 'metodo', 'entrada', 'no-encontrado', 'sin-vinculo', 'interno']);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (fallos, error) => fallos < 1 && !SIN_REINTENTO.has(String((error as { codigo?: unknown })?.codigo ?? '')),
      refetchOnWindowFocus: false,
    },
  },
});
