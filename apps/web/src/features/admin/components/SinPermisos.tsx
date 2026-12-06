import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { clearSession } from '../../../lib/session';

/**
 * Sesión válida pero sin permisos. Antes esto devolvía el formulario de ingreso otra
 * vez, y parecía que la contraseña estaba mal.
 */
export function SinPermisos({ nombre }: { nombre: string }) {
  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6 text-center">
      <div className="tarjeta p-6">
        <h1 className="mb-2 titulo text-xl">No tenés acceso al panel</h1>
        <p className="mb-6 text-sm text-white/65">
          Entraste como <strong className="text-white">{nombre}</strong>, una cuenta sin permisos de
          administración.
        </p>
        <Button variante="primary" tamano="lg" ancho onClick={() => clearSession()}>
          Entrar con otra cuenta
        </Button>
      </div>
      <Link
        to="/"
        className="mt-4 block py-2 text-center text-sm font-medium text-white/65 hover:text-white"
      >
        ← Volver al mapa
      </Link>
    </main>
  );
}
