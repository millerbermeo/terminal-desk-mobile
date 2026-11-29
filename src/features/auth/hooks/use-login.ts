import { useMutation } from '@tanstack/react-query';

import { isSecureServer } from '@/features/server/server-url';
import { getServerUrl } from '@/features/server/server-store';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

import { authApi } from '../auth-api';
import type { LoginInput } from '../auth-schemas';

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation<void, ApiError, LoginInput>({
    mutationFn: async (input) => {
      const serverUrl = getServerUrl();
      if (!serverUrl) throw new ApiError('Elige o escribe la dirección del servidor.');
      if (!isSecureServer(serverUrl)) {
        throw new ApiError('Este servidor no usa https y no está en tu red local: no se enviará tu contraseña.');
      }
      const { token, usuario } = await authApi.login(input, serverUrl);
      setSession({ token, user: usuario, serverUrl });
    },
  });
}
