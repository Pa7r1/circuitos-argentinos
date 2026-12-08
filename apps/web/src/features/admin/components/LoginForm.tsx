import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { Field, VerPassword } from '../../../components/Field';
import { useToast } from '../../../components/Toast';
import { api, RequestError } from '../../../lib/api';
import { setSession } from '../../../lib/session';

/**
 * Ingreso al panel con la misma credencial que el resto de la app: una sola cuenta
 * para todo. El permiso lo da el rol de administrador de la cuenta, no una puerta
 * aparte.
 */
export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      const { token, user } = await api.login({ email, password });
      setSession({ token, user });
    },
    onError: (e) => {
      // el error va en el formulario, donde está mirando la persona, y también
      // en el toast para quien use lector de pantalla
      const mensaje = e instanceof RequestError ? e.message : 'No se pudo iniciar sesión';
      setError(mensaje);
      toast(mensaje);
    },
  });

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6">
      <div className="tarjeta p-6">
        <h1 className="titulo text-xl">Panel de administración</h1>
        <p className="mt-1 mb-5 text-sm text-white/65">
          Entrá con la misma cuenta que usás en el mapa.
        </p>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            mutation.mutate();
          }}
        >
          <Field
            label="Email"
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field
            label="Contraseña"
            id="password"
            type={verPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
            adorno={
              <VerPassword visible={verPassword} onToggle={() => setVerPassword((v) => !v)} />
            }
          />
          <Button type="submit" variante="primary" tamano="lg" ancho disabled={mutation.isPending}>
            {mutation.isPending ? 'Ingresando…' : 'Ingresar'}
          </Button>
        </form>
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
