import bcrypt from 'bcryptjs';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { Config } from '../src/config.js';
import { createDb } from '../src/db/index.js';
import type { AuthRepository } from '../src/modules/auth/repository.js';
import { authService } from '../src/modules/auth/service.js';
import { createCleanTestDb } from './helpers/test-db.js';

/*
 * Las puertas de entrada no pueden decir quién está registrado: ni por el código
 * de estado ni por lo que tardan. Va en un archivo aparte de auth.test.ts porque
 * el límite de 8 pedidos por minuto es por instancia de la app, y allá ya está
 * casi gastado.
 */

const EMAIL = 'registrada@ejemplo.com';

let app: FastifyInstance;
let client: ReturnType<typeof createDb>['client'];
const fetchReal = globalThis.fetch;

beforeAll(async () => {
  const testUrl = await createCleanTestDb();
  const config: Config = {
    NODE_ENV: 'test',
    DATABASE_URL: testUrl,
    PORT: 0,
    CORS_ORIGIN: ['http://localhost:5173'],
    ADMIN_USER: 'admin',
    ADMIN_PASSWORD_HASH: bcrypt.hashSync('clave-de-admin-123', 4),
    JWT_SECRET: 'secreto-de-test-suficientemente-largo-1234',
    EMAIL_FROM: 'Circuitos <no-responder@ejemplo.com>',
    APP_URL: 'http://localhost:5173',
    RESEND_API_KEY: 'clave-de-test',
  };
  const created = createDb(testUrl);
  client = created.client;
  app = await buildApp(config, created.db);
  await client.unsafe(
    `INSERT INTO users (name, email, password_hash) VALUES ('Registrada', '${EMAIL}', '${bcrypt.hashSync('una-clave-cualquiera', 4)}')`,
  );
});

afterEach(() => {
  globalThis.fetch = fetchReal;
});

afterAll(async () => {
  await app?.close();
  await client?.end();
});

const pedirEnlace = (email: string) =>
  app.inject({ method: 'POST', url: '/api/v1/auth/forgot-password', payload: { email } });

describe('recuperar la contraseña no delata cuentas', () => {
  it('si el proveedor de correo se cae, igual responde 204 y lo deja en el log', async () => {
    const intentos: string[] = [];
    globalThis.fetch = (async (url: string) => {
      intentos.push(url);
      throw new TypeError('fetch failed');
    }) as typeof fetch;

    const existente = await pedirEnlace(EMAIL);
    const inventado = await pedirEnlace('nadie@ejemplo.com');

    expect(existente.statusCode).toBe(204);
    expect(inventado.statusCode).toBe(204);
    expect(existente.body).toBe('');
    expect(inventado.body).toBe('');
    // el correo se intentó mandar, solo a la cuenta que existe
    await vi.waitFor(() => expect(intentos).toHaveLength(1));
  });

  it('no espera al proveedor de correo para contestar', async () => {
    let soltar = (): void => undefined;
    const colgado = new Promise<void>((resolve) => {
      soltar = resolve;
    });
    let llamado = false;
    globalThis.fetch = (async () => {
      llamado = true;
      await colgado;
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    const tope = new Promise<'colgado'>((resolve) => setTimeout(() => resolve('colgado'), 2000));
    const res = await Promise.race([pedirEnlace(EMAIL), tope]);

    expect(res).not.toBe('colgado');
    expect(res !== 'colgado' && res.statusCode).toBe(204);
    await vi.waitFor(() => expect(llamado).toBe(true));
    soltar();
  });
});

describe('el registro no delata cuentas por el tiempo', () => {
  /** Repositorio en memoria: lo que se mide es el servicio, no la base. */
  const repoFalso = (existe: boolean) =>
    ({
      findByEmail: async (email: string) =>
        existe
          ? {
              id: '00000000-0000-0000-0000-000000000001',
              name: 'Ya estaba',
              email,
              role: 'user',
              discipline: null,
              passwordHash: 'x',
            }
          : undefined,
      create: async (input: { name: string; email: string }) => ({
        id: '00000000-0000-0000-0000-000000000002',
        name: input.name,
        email: input.email,
        role: 'user',
        discipline: null,
      }),
    }) as unknown as AuthRepository;

  const cronometrar = async (fn: () => Promise<unknown>) => {
    const inicio = performance.now();
    await fn().catch(() => undefined);
    return performance.now() - inicio;
  };

  it('un email ya registrado tarda lo mismo que uno nuevo (hash de descarte)', async () => {
    const datos = {
      name: 'Alguien',
      email: EMAIL,
      password: 'una-clave-larga-9',
      discipline: 'enduro',
    };

    const rechazo = authService(repoFalso(true)).register(datos);
    await expect(rechazo).rejects.toMatchObject({ statusCode: 409, code: 'REGISTRO_RECHAZADO' });

    const nuevo = await cronometrar(() => authService(repoFalso(false)).register(datos));
    const existente = await cronometrar(() => authService(repoFalso(true)).register(datos));

    // bcrypt de coste 12 son cientos de ms; sin el hash de descarte el rechazo
    // tarda casi cero, así que la mitad deja margen de sobra para el ruido
    expect(existente).toBeGreaterThan(nuevo * 0.5);
  });
});
