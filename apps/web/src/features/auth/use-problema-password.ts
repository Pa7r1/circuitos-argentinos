import { useState } from 'react';
import { problemaDePassword } from '@circuitos/shared';

/**
 * Aviso de contraseña antes de enviar, con las mismas reglas que la API.
 *
 * No habla mientras se escribe: el aviso aparece al salir del campo o al intentar
 * enviar, y desde ahí se actualiza en vivo para que desaparezca apenas se corrige.
 * `activo` apaga todo (el ingreso no valida reglas: la contraseña ya existe).
 */
export function useProblemaDePassword(password: string, activo: boolean) {
  const [tocado, setTocado] = useState(false);
  const problema = activo ? problemaDePassword(password) : null;
  return {
    /** Lo que se muestra bajo el campo. */
    problema: tocado ? problema : null,
    alSalir: () => setTocado(true),
    /** Para el envío: marca el campo como tocado y dice si se puede seguir. */
    puedeEnviar: () => {
      setTocado(true);
      return problema === null;
    },
  };
}
