import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { Config } from '../src/config.js';
import { createDb } from '../src/db/index.js';
import { authRepository } from '../src/modules/auth/repository.js';
import { createCleanTestDb } from './helpers/test-db.js';

/*
 * Cuentas bajo carrera. Va en su propio archivo (y por lo tanto con su propia app y
 * su propio contador de rate limit) porque las puertas de entrada admiten 8 pedidos
 * por minuto y la suite de auth.test.ts ya gasta casi todos.
 */

let app: FastifyInstance;
let client: ReturnType<typeof createDb>['client'];
let repo: ReturnType<typeof authRepository>;

beforeAll(async () => {
  const testUrl = await createCleanTestDb();
  const config: Config = {
    NODE_ENV: 'test',
    DATABASE_URL: testUrl,
    PORT: 0,
    CORS_ORIGIN: ['http://localhost:5173'],
    ADMIN_USER: 'admin',
    ADMIN_PASSWORD_HASH: bcrypt.hashSync('clave-de-test-123', 4),
    JWT_SECRET: 'secreto-de-test-suficientemente-largo-1234',
    EMAIL_FROM: 'Circuitos <no-responder@ejemplo.com>',
    APP_URL: 'http://localhost:5173',
  };
  const created = createDb(testUrl);
  client = created.client;
  repo = authRepository(created.db);
  app = await buildApp(config, created.db);
});

afterAll(async () => {
  await app?.close();
  await client?.end();
});

const post = (url: string, payload: Record<string, unknown>) =>
  app.inject({ method: 'POST', url: `/api/v1/auth/${url}`, payload });

describe('S4 · el token de recuperación se gasta una sola vez, aun en paralelo', () => {
  it('dos pedidos simultáneos con el mismo token: uno entra y el otro no', async () => {
    const token = 'token-de-la-carrera';
    const hash = createHash('sha256').update(token).digest('hex');
    await client.unsafe(`
      INSERT INTO users (name, email, password_hash, reset_token_hash, reset_expires_at)
      VALUES ('Carrera', 'carrera@ejemplo.com', 'x', '${hash}', now() + interval '1 hour')`);

    const [a, b] = await Promise.all([
      post('reset-password', { token, password: 'primera-clave-nueva' }),
      post('reset-password', { token, password: 'segunda-clave-nueva' }),
    ]);

    expect([a.statusCode, b.statusCode].sort()).toEqual([204, 400]);
    const rechazado = a.statusCode === 400 ? a : b;
    expect(rechazado.json<{ code: string }>().code).toBe('TOKEN_INVALIDO');

    // quedó la contraseña del pedido que ganó, y el token ya no está
    const filas = (await client.unsafe(
      `SELECT password_hash, reset_token_hash FROM users WHERE email = 'carrera@ejemplo.com'`,
    )) as unknown as { password_hash: string; reset_token_hash: string | null }[];
    expect(filas[0]?.reset_token_hash).toBeNull();
    const ganadora = a.statusCode === 204 ? 'primera-clave-nueva' : 'segunda-clave-nueva';
    expect(bcrypt.compareSync(ganadora, filas[0]!.password_hash)).toBe(true);
  });
});

describe('S5 · registrar el mismo email en paralelo', () => {
  it('el repositorio avisa con null cuando el email ya existe (sin lanzar)', async () => {
    const datos = { name: 'Doble', email: 'doble@ejemplo.com', passwordHash: 'hash' };
    expect(await repo.create(datos)).not.toBeNull();
    expect(await repo.create(datos)).toBeNull();
  });

  it('dos registros simultáneos: un 201 y un 409 REGISTRO_RECHAZADO, nunca un 500', async () => {
    const cuerpo = { name: 'Gemela', email: 'gemela@ejemplo.com', password: 'clave-de-usuario' };
    const [a, b] = await Promise.all([post('register', cuerpo), post('register', cuerpo)]);

    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409]);
    const rechazado = a.statusCode === 409 ? a : b;
    expect(rechazado.json<{ code: string }>().code).toBe('REGISTRO_RECHAZADO');
  });
});

describe('S2 · el servidor nombra la contraseña cuando la rechaza', () => {
  it('registro con una contraseña de las de siempre: VALIDACION con el campo y el motivo', async () => {
    const res = await post('register', {
      name: 'Ana',
      email: 'ana@ejemplo.com',
      password: 'Password12345',
    });
    expect(res.statusCode).toBe(400);
    const body = res.json<{
      code: string;
      message: string;
      fields?: { field: string; message: string }[];
    }>();
    expect(body.code).toBe('VALIDACION');
    expect(body.fields).toEqual([
      { field: 'password', message: 'Elegí una contraseña menos común.' },
    ]);
    // sigue siendo compatible: el `message` de siempre
    expect(body.message).toMatch(/^Entrada inválida: /);
  });

  it('restablecer con una contraseña corta devuelve el mismo motivo que la web muestra', async () => {
    const res = await post('reset-password', { token: 'cualquiera', password: 'corta' });
    expect(res.statusCode).toBe(400);
    expect(res.json<{ fields: { field: string; message: string }[] }>().fields).toEqual([
      { field: 'password', message: 'Mínimo 10 caracteres.' },
    ]);
  });
});
