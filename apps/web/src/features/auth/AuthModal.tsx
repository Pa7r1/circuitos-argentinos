import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DISCIPLINES, PASSWORD_MIN } from '@circuitos/shared';
import { Button } from '../../components/Button';
import { Field, SelectField, VerPassword } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { api, mensajeParaPersona, RequestError } from '../../lib/api';
import { setSession } from '../../lib/session';
import { useProblemaDePassword } from './use-problema-password';

type Solapa = 'registro' | 'ingreso';
/** "olvide" no es una solapa: se llega desde el ingreso y se vuelve con un enlace. */
type Modo = Solapa | 'olvide';

/**
 * Registro e ingreso de usuarios. El registro es el peaje para ver la ficha de
 * un circuito: sin cuenta se ve el mapa, con cuenta se ve el detalle.
 *
 * ponytail: acá va el botón "Continuar con Google" cuando se agregue OAuth; el
 * esquema de la base ya lo soporta (users.oauth_provider / oauth_subject).
 */
export function AuthModal({
  motivo,
  modoInicial = 'registro',
  onClose,
  onListo,
}: {
  /** Texto que explica por qué apareció el modal */
  motivo?: string;
  /** Pantalla con la que abre. "olvide" sirve para llegar directo a recuperar la contraseña. */
  modoInicial?: Modo;
  onClose: () => void;
  onListo: () => void;
}) {
  const [solapa, setSolapa] = useState<Modo>(modoInicial);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [discipline, setDiscipline] = useState<string>('enduro');
  // bajo el campo de la contraseña: credenciales incorrectas, contraseña rechazada
  const [error, setError] = useState<string | null>(null);
  // del formulario entero: no tiene nada que ver con un campo en particular
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [verPassword, setVerPassword] = useState(false);

  const [enviado, setEnviado] = useState(false);

  const passwordNueva = useProblemaDePassword(password, solapa === 'registro');

  const alFallar = (e: unknown) => {
    const mensaje = mensajeParaPersona(e);
    // el 409 del registro ("no pudimos crear la cuenta con esos datos") no es culpa de
    // la contraseña: colgarlo del campo manda a corregir lo que está bien
    if (e instanceof RequestError && e.statusCode === 409) setErrorForm(mensaje);
    else setError(mensaje);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const res =
        solapa === 'registro'
          ? await api.register({ name, email, password, discipline })
          : await api.login({ email, password });
      setSession({ token: res.token, user: res.user });
    },
    onSuccess: () => onListo(),
    onError: alFallar,
  });

  const olvide = useMutation({
    mutationFn: () => api.forgotPassword(email),
    onSuccess: () => setEnviado(true),
    onError: alFallar,
  });

  const esRegistro = solapa === 'registro';
  const esOlvide = solapa === 'olvide';

  const titulo = esOlvide
    ? 'Recuperar tu contraseña'
    : esRegistro
      ? 'Creá tu cuenta'
      : 'Ingresá a tu cuenta';

  if (esOlvide) {
    return (
      <Modal title={titulo} onClose={onClose} cierreExterno={false}>
        {enviado ? (
          <div className="space-y-4">
            <p className="text-sm text-white/80">
              Si <strong className="text-white">{email}</strong> tiene una cuenta, le mandamos un
              correo con un enlace para elegir una contraseña nueva. Sirve por una hora.
            </p>
            <p className="text-xs text-white/50">
              Revisá el correo no deseado. Si no llega nada, puede que esa dirección no esté
              registrada.
            </p>
            <Button
              type="button"
              variante="primary"
              tamano="lg"
              ancho
              onClick={() => {
                setSolapa('ingreso');
                setEnviado(false);
              }}
            >
              Volver a ingresar
            </Button>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              olvide.mutate();
            }}
          >
            <p className="text-sm text-white/70">
              Poné tu email y te mandamos un enlace para elegir una contraseña nueva.
            </p>
            <Field
              label="Email"
              id="auth-email-olvide"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error ?? undefined}
            />
            <Button type="submit" variante="primary" tamano="lg" ancho disabled={olvide.isPending}>
              {olvide.isPending ? 'Un momento…' : 'Mandame el enlace'}
            </Button>
            <button
              type="button"
              className="min-h-11 w-full text-sm text-white/60 underline-offset-4 hover:text-white hover:underline"
              onClick={() => {
                setSolapa('ingreso');
                setError(null);
              }}
            >
              Volver
            </button>
          </form>
        )}
      </Modal>
    );
  }

  return (
    <Modal title={titulo} onClose={onClose} cierreExterno={false}>
      {motivo && (
        <p className="mb-4 rounded-xl border border-brand-400/25 bg-brand-400/12 p-3 text-sm text-brand-100">
          {motivo}
        </p>
      )}

      <div
        className="mb-5 flex gap-1 rounded-xl bg-white/8 p-1 ring-1 ring-white/10"
        role="tablist"
        aria-label="Crear cuenta o ingresar"
      >
        {(
          [
            ['registro', 'Crear cuenta'],
            ['ingreso', 'Ya tengo cuenta'],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={solapa === valor}
            onClick={() => {
              setSolapa(valor);
              setError(null);
              setErrorForm(null);
            }}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold transition-[color,background-color,box-shadow] duration-[var(--duracion-rapida)] ease-suave ${
              solapa === valor
                ? 'bg-white/15 text-white shadow-card'
                : 'text-white/55 hover:text-white/85'
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setErrorForm(null);
          if (!passwordNueva.puedeEnviar()) return;
          mutation.mutate();
        }}
      >
        {esRegistro && (
          <Field
            label="Nombre y apellido"
            id="auth-name"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}

        <Field
          label="Email"
          id="auth-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Field
          label="Contraseña"
          id="auth-password"
          type={verPassword ? 'text' : 'password'}
          required
          autoComplete={esRegistro ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={passwordNueva.alSalir}
          ayuda={
            esRegistro ? `Mínimo ${PASSWORD_MIN} caracteres. Evitá las de siempre.` : undefined
          }
          // el error del servidor es casi siempre de credenciales: va acá
          error={passwordNueva.problema ?? error ?? undefined}
          adorno={<VerPassword visible={verPassword} onToggle={() => setVerPassword((v) => !v)} />}
        />

        {esRegistro && (
          <SelectField
            label="¿Qué practicás?"
            id="auth-discipline"
            value={discipline}
            onChange={(e) => setDiscipline(e.target.value)}
          >
            {DISCIPLINES.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </SelectField>
        )}

        {esRegistro && (
          /*
           * `required` nativo: la validación la hace el navegador y no hay estado
           * ni JavaScript de por medio. El servidor guarda la fecha de aceptación
           * al crear la cuenta (users.terms_accepted_at).
           */
          <label className="flex cursor-pointer items-start gap-2.5 py-1 text-sm text-white/70">
            <input
              type="checkbox"
              required
              name="terminos"
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brand-600"
            />
            <span>
              Leí y acepto los{' '}
              <Link
                to="/terminos"
                target="_blank"
                className="text-brand-200 underline underline-offset-4"
              >
                términos y condiciones
              </Link>{' '}
              y la{' '}
              <Link
                to="/privacidad"
                target="_blank"
                className="text-brand-200 underline underline-offset-4"
              >
                política de privacidad
              </Link>
              , incluido el descargo por el riesgo de la actividad.
            </span>
          </label>
        )}

        {errorForm && (
          <p role="alert" className="text-sm font-medium text-red-300">
            {errorForm}
          </p>
        )}

        <Button type="submit" variante="primary" tamano="lg" ancho disabled={mutation.isPending}>
          {mutation.isPending ? 'Un momento…' : esRegistro ? 'Crear cuenta' : 'Ingresar'}
        </Button>

        {esRegistro ? (
          <p className="text-center text-xs text-white/50">
            Usamos tu email solo para tu cuenta. No lo compartimos con nadie.
          </p>
        ) : (
          <button
            type="button"
            className="min-h-11 w-full text-sm text-white/60 underline-offset-4 hover:text-white hover:underline"
            onClick={() => {
              setSolapa('olvide');
              setError(null);
            }}
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}
      </form>
    </Modal>
  );
}
