import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PASSWORD_MIN } from '@circuitos/shared';
import { Button, ButtonLink } from '../../components/Button';
import { Field, VerPassword } from '../../components/Field';
import { api, mensajeParaPersona, RequestError } from '../../lib/api';
import { AuthModal } from './AuthModal';
import { useProblemaDePassword } from './use-problema-password';

/**
 * Pantalla a la que lleva el enlace del correo. El token viaja en el query string
 * y se usa una sola vez.
 *
 * No inicia sesión al terminar a propósito: quien cambió la contraseña la acaba de
 * elegir y el gestor del navegador solo la guarda si se usa para entrar. Además, si
 * el enlace lo abrió otra persona, no le regala una sesión.
 *
 * Un enlace que no sirve (falta, venció o ya se usó) nunca es un callejón: siempre
 * hay un botón que abre el formulario para pedir otro, sin pasar por el mapa.
 */
export function RestablecerPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pidiendoEnlace, setPidiendoEnlace] = useState(false);
  const passwordNueva = useProblemaDePassword(password, true);

  const mutation = useMutation({
    mutationFn: () => api.resetPassword(token, password),
    onError: (e) => setError(mensajeParaPersona(e)),
  });

  const tokenInvalido =
    mutation.error instanceof RequestError && mutation.error.code === 'TOKEN_INVALIDO';

  const pedirEnlace = (
    <Button
      type="button"
      variante="primary"
      tamano="lg"
      ancho
      onClick={() => setPidiendoEnlace(true)}
    >
      Pedir un enlace nuevo
    </Button>
  );

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
      <div className="tarjeta p-6">
        {token === '' ? (
          <>
            <h1 className="titulo mb-2 text-xl">Falta el enlace</h1>
            <p className="mb-5 text-white/70">
              Esta página se abre desde el correo que te mandamos. Copiá el enlace completo o pedí
              uno nuevo.
            </p>
            <div className="space-y-2">
              {pedirEnlace}
              <ButtonLink to="/" variante="ghost" tamano="lg" ancho>
                Ir al mapa
              </ButtonLink>
            </div>
          </>
        ) : mutation.isSuccess ? (
          <>
            <h1 className="titulo mb-2 text-xl">Listo, ya tenés contraseña nueva</h1>
            <p className="mb-5 text-white/70">Entrá con ella desde el mapa.</p>
            <ButtonLink to="/" variante="primary" tamano="lg" ancho>
              Ir al mapa
            </ButtonLink>
          </>
        ) : tokenInvalido ? (
          <>
            <h1 className="titulo mb-2 text-xl">Este enlace ya no sirve</h1>
            <p className="mb-5 text-white/70">
              Los enlaces valen una hora y una sola vez. Pedí uno nuevo y te lo mandamos por correo.
            </p>
            <div className="space-y-2">
              {pedirEnlace}
              <ButtonLink to="/" variante="ghost" tamano="lg" ancho>
                Ir al mapa
              </ButtonLink>
            </div>
          </>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              if (!passwordNueva.puedeEnviar()) return;
              mutation.mutate();
            }}
          >
            <h1 className="titulo mb-1 text-xl">Elegí una contraseña nueva</h1>
            <p className="mb-4 text-sm text-white/70">
              El enlace sirve una sola vez y vence a la hora de pedirlo.
            </p>
            <Field
              label="Contraseña nueva"
              id="reset-password"
              type={verPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={passwordNueva.alSalir}
              ayuda={`Mínimo ${PASSWORD_MIN} caracteres. Evitá las de siempre.`}
              error={passwordNueva.problema ?? error ?? undefined}
              adorno={
                <VerPassword visible={verPassword} onToggle={() => setVerPassword((v) => !v)} />
              }
            />
            <Button
              type="submit"
              variante="primary"
              tamano="lg"
              ancho
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Un momento…' : 'Cambiar la contraseña'}
            </Button>
          </form>
        )}
      </div>

      {pidiendoEnlace && (
        <AuthModal
          modoInicial="olvide"
          onClose={() => setPidiendoEnlace(false)}
          // entró desde el modal con su cuenta: ya no tiene nada que hacer acá
          onListo={() => navigate('/')}
        />
      )}
    </main>
  );
}
