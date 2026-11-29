import { z } from 'zod';

/** Mismas reglas que `CredencialesDto` de la API. */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Escribe tu correo.').pipe(z.email('El correo no es válido.')),
  password: z
    .string()
    .min(1, 'Escribe tu contraseña.')
    .min(8, 'La contraseña tiene al menos 8 caracteres.')
    .max(128, 'La contraseña no puede pasar de 128 caracteres.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
