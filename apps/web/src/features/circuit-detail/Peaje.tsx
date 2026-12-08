import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { PieSitio } from '../../components/PieSitio';

/** Invitación a registrarse cuando alguien abre el enlace sin cuenta. */
export function Peaje({ onEntrar }: { onEntrar: () => void }) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
      <div className="tarjeta p-6 text-center">
        <h1 className="mb-2 titulo text-2xl">Creá tu cuenta para ver este circuito</h1>
        <p className="mb-5 text-white/70">El mapa es libre. Con tu cuenta, además, vas a poder:</p>
        {/* qué gana la persona, en concreto: el registro se justifica solo */}
        <ul className="mb-6 space-y-2 text-left text-sm text-white/80">
          {[
            'Ver el trazado completo sobre la foto satelital',
            'Saber cómo se entra y en qué horarios',
            'Descargar el GPX para tu GPS, Strava o Wikiloc',
          ].map((texto) => (
            <li key={texto} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-brand-400">
                ✓
              </span>
              {texto}
            </li>
          ))}
        </ul>
        <Button variante="primary" tamano="lg" ancho onClick={onEntrar}>
          Crear cuenta o ingresar
        </Button>
      </div>
      <Link
        to="/"
        className="mt-4 py-2 text-center text-sm font-medium text-white/65 hover:text-white"
      >
        ← Volver al mapa
      </Link>
      {/* acá se le pide a alguien que se registre: los términos que va a aceptar
          tienen que estar a un toque */}
      <PieSitio className="mt-6 justify-center text-xs text-white/50" />
    </main>
  );
}
