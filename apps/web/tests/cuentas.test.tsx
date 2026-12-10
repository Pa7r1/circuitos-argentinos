import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from '../src/features/auth/AuthModal';
import { RestablecerPage } from '../src/features/auth/RestablecerPage';
import { api, mensajeParaPersona } from '../src/lib/api';
import { clearSession, getSession, setSession } from '../src/lib/session';

/** Contesta con JSON como lo hace la API, y deja el mock para mirar qué se pidió. */
function responder(status: number, cuerpo?: unknown) {
  const fetchFalso = vi.fn(
    async () =>
      new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
        status,
        headers: cuerpo === undefined ? {} : { 'content-type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

const capturar = async (promesa: Promise<unknown>) => {
  try {
    await promesa;
  } catch (e) {
    return e;
  }
  throw new Error('tenía que fallar');
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('S1 · el 401 del ingreso no es una sesión vencida', () => {
  it('contraseña incorrecta: muestra el mensaje del servidor', async () => {
    responder(401, {
      statusCode: 401,
      code: 'NO_AUTORIZADO',
      message: 'Email o contraseña incorrectos',
    });
    const e = await capturar(api.login({ email: 'a@b.com', password: 'mala' }));
    expect(mensajeParaPersona(e)).toBe('Email o contraseña incorrectos');
  });

  it('un 401 en un pedido con sesión sigue diciendo que se venció', async () => {
    responder(401, { statusCode: 401, code: 'NO_AUTORIZADO', message: 'No autorizado' });
    const e = await capturar(api.circuitDetail('algun-circuito'));
    expect(mensajeParaPersona(e)).toBe('Se venció tu sesión. Ingresá de nuevo y reintentá.');
  });

  const SESION = {
    token: 't',
    user: { id: '1', name: 'A', email: 'a@b.com', role: 'user' as const, discipline: null },
  };

  it('un 401 del ingreso no borra la sesión guardada', async () => {
    setSession(SESION);
    responder(401, {
      statusCode: 401,
      code: 'NO_AUTORIZADO',
      message: 'Email o contraseña incorrectos',
    });
    await capturar(api.login({ email: 'a@b.com', password: 'mala' }));
    expect(getSession()).not.toBeNull();
    clearSession();
  });

  it('un 401 con sesión la borra', async () => {
    setSession(SESION);
    responder(401, { statusCode: 401, code: 'NO_AUTORIZADO', message: 'No autorizado' });
    await capturar(api.circuitDetail('algun-circuito'));
    expect(getSession()).toBeNull();
  });
});

describe('S2 · el motivo de la contraseña llega hasta la pantalla', () => {
  it('un VALIDACION sobre password muestra el motivo, no "Revisá los datos"', async () => {
    responder(400, {
      statusCode: 400,
      code: 'VALIDACION',
      message: 'Entrada inválida: /password: Elegí una contraseña menos común.',
      fields: [{ field: 'password', message: 'Elegí una contraseña menos común.' }],
    });
    const e = await capturar(api.register({ name: 'Ana', email: 'a@b.com', password: 'x' }));
    expect(mensajeParaPersona(e)).toBe('Elegí una contraseña menos común.');
  });

  it('un VALIDACION de otro campo sigue con el mensaje general', async () => {
    responder(400, {
      statusCode: 400,
      code: 'VALIDACION',
      message: 'Entrada inválida: /email: x',
      fields: [{ field: 'email', message: 'x' }],
    });
    const e = await capturar(api.register({ name: 'Ana', email: 'a@b.com', password: 'x' }));
    expect(mensajeParaPersona(e)).toBe('Revisá los datos: alguno quedó incompleto o mal cargado.');
  });
});

function montarModal(props: Partial<Parameters<typeof AuthModal>[0]> = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <MemoryRouter>
        <AuthModal onClose={() => {}} onListo={() => {}} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const llenarRegistro = (password: string) => {
  fireEvent.change(screen.getByLabelText('Nombre y apellido'), { target: { value: 'Ana Pérez' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@ejemplo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: password } });
  fireEvent.click(screen.getByRole('checkbox'));
};

describe('S2 · registro: la contraseña se valida antes de enviar', () => {
  it('al salir del campo con una de las de siempre, el motivo aparece bajo el campo', () => {
    const pedido = responder(201, {});
    montarModal();
    const campo = screen.getByLabelText('Contraseña');

    fireEvent.change(campo, { target: { value: 'Password12345' } });
    // todavía no salió del campo: no se le grita mientras escribe
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.blur(campo);
    expect(screen.getByRole('alert')).toHaveTextContent('Elegí una contraseña menos común.');
    expect(pedido).not.toHaveBeenCalled();
  });

  it('enviar con una contraseña bloqueada no hace ningún pedido', () => {
    const pedido = responder(201, {});
    montarModal();
    llenarRegistro('contrasena-larga-1');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Elegí una contraseña menos común.');
    expect(pedido).not.toHaveBeenCalled();
  });

  it('una contraseña corta dice cuánto falta, y corregirla borra el aviso', () => {
    responder(201, {});
    montarModal();
    const campo = screen.getByLabelText('Contraseña');
    fireEvent.change(campo, { target: { value: 'corta' } });
    fireEvent.blur(campo);
    expect(screen.getByRole('alert')).toHaveTextContent('Mínimo 10 caracteres.');

    fireEvent.change(campo, { target: { value: 'una-clave-bastante-larga' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('S6 · el 409 del registro es un error del formulario', () => {
  it('no cuelga bajo el campo de la contraseña', async () => {
    const mensaje = 'No pudimos crear la cuenta con esos datos. Si ya tenés una, ingresá.';
    responder(409, { statusCode: 409, code: 'REGISTRO_RECHAZADO', message: mensaje });
    montarModal();
    llenarRegistro('clave-de-usuario');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    const aviso = await screen.findByText(mensaje);
    expect(aviso).toHaveAttribute('role', 'alert');
    const campo = screen.getByLabelText('Contraseña');
    expect(campo).not.toHaveAttribute('aria-invalid');
    expect(campo.getAttribute('aria-describedby') ?? '').not.toContain(aviso.id || 'sin-id');
    // el aviso no está dentro de la envoltura del campo (relative → Envoltura)
    expect(campo.closest('div')!.parentElement!.contains(aviso)).toBe(false);
  });

  it('un 401 del ingreso sí queda bajo la contraseña, con el mensaje del servidor', async () => {
    responder(401, {
      statusCode: 401,
      code: 'NO_AUTORIZADO',
      message: 'Email o contraseña incorrectos',
    });
    montarModal();
    fireEvent.click(screen.getByRole('tab', { name: 'Ya tengo cuenta' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'incorrecta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('Email o contraseña incorrectos')).toBeInTheDocument();
    expect(screen.queryByText(/se venció tu sesión/i)).not.toBeInTheDocument();
  });
});

describe('S3 · AuthModal puede abrirse directo en recuperar contraseña', () => {
  it('con modoInicial="olvide" arranca en esa pantalla', () => {
    montarModal({ modoInicial: 'olvide' });
    expect(screen.getByRole('heading', { name: 'Recuperar tu contraseña' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });
});

function montarRestablecer(entrada: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[entrada]}>
        <RestablecerPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('S3 · RestablecerPage sin callejones', () => {
  it('con un token vencido o usado: estado propio y botón para pedir otro enlace', async () => {
    responder(400, {
      statusCode: 400,
      code: 'TOKEN_INVALIDO',
      message: 'El enlace no sirve o venció. Pedí uno nuevo.',
    });
    montarRestablecer('/restablecer?token=viejo');
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), {
      target: { value: 'una-clave-bastante-larga' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));

    expect(await screen.findByRole('heading', { name: /ya no sirve/i })).toBeInTheDocument();
    // el formulario de contraseña desaparece: no hay nada que reintentar con ese token
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /pedir un enlace nuevo/i }));
    expect(screen.getByRole('heading', { name: 'Recuperar tu contraseña' })).toBeInTheDocument();
  });

  it('sin token: conserva su mensaje y también ofrece pedir un enlace', () => {
    montarRestablecer('/restablecer');
    expect(screen.getByRole('heading', { name: 'Falta el enlace' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /pedir un enlace nuevo/i }));
    expect(screen.getByRole('heading', { name: 'Recuperar tu contraseña' })).toBeInTheDocument();
  });

  it('una contraseña bloqueada se avisa antes de enviar', () => {
    const pedido = responder(204);
    montarRestablecer('/restablecer?token=bueno');
    const campo = screen.getByLabelText('Contraseña nueva');
    fireEvent.change(campo, { target: { value: 'Password12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Elegí una contraseña menos común.');
    expect(pedido).not.toHaveBeenCalled();
  });

  it('con un token bueno cambia la contraseña y confirma', async () => {
    const pedido = responder(204);
    montarRestablecer('/restablecer?token=bueno');
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), {
      target: { value: 'una-clave-bastante-larga' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: /ya tenés contraseña nueva/i }),
      ).toBeInTheDocument(),
    );
    expect(pedido).toHaveBeenCalledOnce();
  });
});
