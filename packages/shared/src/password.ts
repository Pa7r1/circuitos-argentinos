/**
 * Reglas de contraseña, una sola vez para la API y la web.
 *
 * Diez caracteres y fuera las cuatro de siempre. Bcrypt con coste 12 hace caro el
 * crackeo offline, pero no protege de lo que de verdad pasa en una app pública sin
 * segundo factor: que alguien pruebe contraseñas conocidas.
 *
 * La web las usa para avisar antes de enviar; la API sigue siendo la que decide.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

/** Se bloquea por prefijo: "password123" y "Contraseña2024" caen, "mi-password-larga" no. */
const BLOQUEADAS = /^(password|contrasena|contraseña|12345678|qwertyui)/i;

/** El motivo por el que no sirve (en español, listo para mostrar), o `null` si sirve. */
export function problemaDePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Mínimo ${PASSWORD_MIN} caracteres.`;
  if (password.length > PASSWORD_MAX) return `Máximo ${PASSWORD_MAX} caracteres.`;
  if (BLOQUEADAS.test(password)) return 'Elegí una contraseña menos común.';
  return null;
}
