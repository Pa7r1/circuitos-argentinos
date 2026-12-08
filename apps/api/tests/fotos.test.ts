import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { CircuitDetail, CircuitStatus, CircuitSummary } from '@circuitos/shared';
import { buildApp } from '../src/app.js';
import type { Config } from '../src/config.js';
import { createDb } from '../src/db/index.js';
import { runSeed } from '../src/db/seed.js';
import { createCleanTestDb } from './helpers/test-db.js';

const ADMIN_PASSWORD = 'clave-de-test-123';

/** La foto completa es un PNG y la miniatura un JPEG: así se ve cuál de las dos se sirvió. */
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);
const JPEG_MINI = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);

type Parte = { name: string; data: Buffer | string; filename?: string };

function multipart(parts: Parte[]) {
  const boundary = '----test-boundary-fotos';
  const chunks: Buffer[] = [];
  for (const part of parts) {
    const disposition = part.filename
      ? `Content-Disposition: form-data; name="${part.name}"; filename="${part.filename}"\r\nContent-Type: application/octet-stream\r\n`
      : `Content-Disposition: form-data; name="${part.name}"\r\n`;
    chunks.push(Buffer.from(`--${boundary}\r\n${disposition}\r\n`));
    chunks.push(Buffer.isBuffer(part.data) ? part.data : Buffer.from(part.data));
    chunks.push(Buffer.from('\r\n'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    payload: Buffer.concat(chunks),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

let app: FastifyInstance;
let client: ReturnType<typeof createDb>['client'];
let db: ReturnType<typeof createDb>['db'];
let adminAuth: { authorization: string };
let userAuth: { authorization: string };

async function crearCircuito(name: string, status: CircuitStatus = 'published') {
  const cuerpo = multipart(
    Object.entries({
      name,
      discipline: 'enduro',
      province: 'la-rioja',
      difficulty: 'facil',
      accessType: 'libre',
      startLat: '-29.4',
      startLon: '-66.8',
      distanceM: '5000',
      externalMapUrl: 'https://www.relive.com/view/vQvykNrjW46',
    }).map(([n, data]) => ({ name: n, data })),
  );
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/circuits',
    headers: { ...cuerpo.headers, ...adminAuth },
    payload: cuerpo.payload,
  });
  expect(res.statusCode).toBe(201);
  const { id, slug } = res.json<{ id: string; slug: string }>();
  await cambiarEstado(id, status);
  return { id, slug };
}

async function cambiarEstado(id: string, status: CircuitStatus) {
  const res = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/circuits/${id}`,
    headers: adminAuth,
    payload: { status },
  });
  expect(res.statusCode).toBe(204);
}

function subir(id: string, partes: Parte[]) {
  const cuerpo = multipart(partes);
  return app.inject({
    method: 'POST',
    url: `/api/v1/admin/circuits/${id}/media`,
    headers: { ...cuerpo.headers, ...adminAuth },
    payload: cuerpo.payload,
  });
}

const FOTO: Parte = { name: 'file', data: PNG, filename: 'foto.png' };
const MINI: Parte = { name: 'mini', data: JPEG_MINI, filename: 'mini.jpg' };

async function totalFotos(id: string): Promise<number> {
  const rows = (await db.execute(
    sql`SELECT count(*)::int AS total FROM circuit_media WHERE circuit_id = ${id}`,
  )) as unknown as { total: number }[];
  return rows[0]!.total;
}

beforeAll(async () => {
  const testUrl = await createCleanTestDb();
  await runSeed(testUrl);

  const config: Config = {
    NODE_ENV: 'test',
    DATABASE_URL: testUrl,
    PORT: 0,
    CORS_ORIGIN: ['http://localhost:5173'],
    ADMIN_USER: 'admin',
    ADMIN_PASSWORD_HASH: bcrypt.hashSync(ADMIN_PASSWORD, 4),
    JWT_SECRET: 'secreto-de-test-suficientemente-largo-1234',
    EMAIL_FROM: 'Circuitos <no-responder@ejemplo.com>',
    APP_URL: 'http://localhost:5173',
    PROPUESTAS_EMAIL: 'admin@test.local',
  };
  const created = createDb(testUrl);
  client = created.client;
  db = created.db;
  app = await buildApp(config, created.db);

  const login = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/admin/login',
    payload: { user: 'admin', password: ADMIN_PASSWORD },
  });
  adminAuth = { authorization: `Bearer ${login.json<{ token: string }>().token}` };

  const registro = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: { name: 'Lector', email: 'lector-fotos@ejemplo.com', password: 'clave-de-prueba' },
  });
  userAuth = { authorization: `Bearer ${registro.json<{ token: string }>().token}` };
});

afterAll(async () => {
  await app?.close();
  await client?.end();
});

describe('miniaturas', () => {
  it('la miniatura subida junto a la foto se sirve con ?mini y la foto completa sin él', async () => {
    const { id } = await crearCircuito('Con miniatura');
    const res = await subir(id, [FOTO, MINI]);
    expect(res.statusCode).toBe(201);
    const { url } = res.json<{ url: string }>();

    const mini = await app.inject({ method: 'GET', url: `${url}?mini` });
    expect(mini.statusCode).toBe(200);
    expect(mini.headers['content-type']).toBe('image/jpeg');
    expect(mini.headers['cache-control']).toContain('immutable');
    expect(mini.rawPayload.equals(JPEG_MINI)).toBe(true);

    const completa = await app.inject({ method: 'GET', url });
    expect(completa.headers['content-type']).toBe('image/png');
    expect(completa.rawPayload.equals(PNG)).toBe(true);
  });

  it('?mini sobre una foto sin miniatura sirve la foto completa', async () => {
    const { id } = await crearCircuito('Sin miniatura');
    const { url } = (await subir(id, [FOTO])).json<{ url: string }>();

    const res = await app.inject({ method: 'GET', url: `${url}?mini` });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.rawPayload.equals(PNG)).toBe(true);
  });

  it('una miniatura que no es imagen se rechaza igual que una foto inválida y no guarda nada', async () => {
    const { id } = await crearCircuito('Miniatura inválida');
    const conMiniMala = await subir(id, [
      FOTO,
      { name: 'mini', data: Buffer.from('no soy imagen'), filename: 'mini.jpg' },
    ]);
    const fotoMala = await subir(id, [
      { name: 'file', data: Buffer.from('no soy imagen'), filename: 'foto.png' },
    ]);

    expect(conMiniMala.statusCode).toBe(400);
    expect(conMiniMala.json<{ code: string }>().code).toBe('IMAGEN_INVALIDA');
    expect(conMiniMala.json()).toEqual(fotoMala.json());
    expect(await totalFotos(id)).toBe(0);
  });

  it('la miniatura sola, sin la foto, es un pedido incompleto', async () => {
    const { id } = await crearCircuito('Solo miniatura');
    const res = await subir(id, [MINI]);
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe('IMAGEN_FALTANTE');
    expect(await totalFotos(id)).toBe(0);
  });

  it('la ficha trae thumbUrl en las fotos con miniatura y null en las viejas', async () => {
    const { id, slug } = await crearCircuito('Ficha con miniaturas');
    const vieja = (await subir(id, [FOTO])).json<{ url: string }>().url;
    const nueva = (await subir(id, [FOTO, MINI])).json<{ url: string }>().url;

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/circuits/${slug}`,
      headers: userAuth,
    });
    expect(res.json<CircuitDetail>().media).toEqual([
      { url: vieja, kind: 'photo', position: 0, thumbUrl: null },
      { url: nueva, kind: 'photo', position: 1, thumbUrl: `${nueva}?mini` },
    ]);
  });

  it('subir una foto con miniatura a una propuesta propia también la guarda', async () => {
    const registro = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      headers: { 'x-forwarded-for': '10.9.0.1' },
      payload: { name: 'Vecino', email: 'vecino-fotos@ejemplo.com', password: 'clave-de-prueba' },
    });
    const vecino = { authorization: `Bearer ${registro.json<{ token: string }>().token}` };
    const alta = multipart(
      Object.entries({
        name: 'Propuesta con miniatura',
        discipline: 'enduro',
        province: 'la-rioja',
        difficulty: 'facil',
        accessType: 'libre',
        contactPhone: '3804-123456',
        externalMapUrl: 'https://www.relive.com/view/vQvykNrjW46',
        startLat: '-29.16',
        startLon: '-67.5',
        distanceM: '12500',
      }).map(([n, data]) => ({ name: n, data })),
    );
    const creada = await app.inject({
      method: 'POST',
      url: '/api/v1/circuits/propuestas',
      headers: { ...alta.headers, ...vecino, 'x-forwarded-for': '10.9.0.1' },
      payload: alta.payload,
    });
    const { id } = creada.json<{ id: string }>();

    const foto = multipart([FOTO, MINI]);
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/circuits/propuestas/${id}/media`,
      headers: { ...foto.headers, ...vecino, 'x-forwarded-for': '10.9.0.1' },
      payload: foto.payload,
    });
    expect(res.statusCode).toBe(201);

    await cambiarEstado(id, 'published');
    const { url } = res.json<{ url: string }>();
    const mini = await app.inject({ method: 'GET', url: `${url}?mini` });
    expect(mini.rawPayload.equals(JPEG_MINI)).toBe(true);
  });
});

describe('caché de /media', () => {
  it('la segunda pedida de la misma foto no vuelve a la base', async () => {
    const { id } = await crearCircuito('Foto cacheada');
    const { url } = (await subir(id, [FOTO, MINI])).json<{ url: string }>();

    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: `${url}?mini` })).statusCode).toBe(200);

    // se borra la fila a espaldas de la API: solo una respuesta cacheada puede seguir sirviéndose
    await db.execute(sql`DELETE FROM circuit_media WHERE circuit_id = ${id}`);

    const completa = await app.inject({ method: 'GET', url });
    expect(completa.statusCode).toBe(200);
    expect(completa.rawPayload.equals(PNG)).toBe(true);
    const mini = await app.inject({ method: 'GET', url: `${url}?mini` });
    expect(mini.rawPayload.equals(JPEG_MINI)).toBe(true);
  });

  it('la foto de un circuito sin publicar nunca se sirve ni queda cacheada', async () => {
    const { id } = await crearCircuito('Borrador con foto', 'draft');
    const { url } = (await subir(id, [FOTO])).json<{ url: string }>();

    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(404);
    // publicarlo recién ahora la deja ver: el 404 anterior no se cacheó
    await cambiarEstado(id, 'published');
    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(200);
  });

  it('archivar el circuito o borrar la foto corta la foto de inmediato, sin esperar al vencimiento', async () => {
    const archivado = await crearCircuito('Se archiva');
    const urlA = (await subir(archivado.id, [FOTO])).json<{ url: string }>().url;
    expect((await app.inject({ method: 'GET', url: urlA })).statusCode).toBe(200);
    await cambiarEstado(archivado.id, 'archived');
    expect((await app.inject({ method: 'GET', url: urlA })).statusCode).toBe(404);

    const borrada = await crearCircuito('Se borra la foto');
    const urlB = (await subir(borrada.id, [FOTO])).json<{ url: string }>().url;
    expect((await app.inject({ method: 'GET', url: urlB })).statusCode).toBe(200);
    const del = await app.inject({
      method: 'DELETE',
      url: `/api/v1/admin/circuits/${borrada.id}/media`,
      headers: adminAuth,
      payload: { url: urlB },
    });
    expect(del.statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: urlB })).statusCode).toBe(404);
  });
});

describe('límites multipart', () => {
  it('un tercer archivo se rechaza y no guarda nada', async () => {
    const { id } = await crearCircuito('Tres archivos');
    const res = await subir(id, [FOTO, MINI, { name: 'otro', data: PNG, filename: 'o.png' }]);
    expect(res.statusCode).toBe(413);
    expect(await totalFotos(id)).toBe(0);
  });

  it('una miniatura de más de 5 MB se rechaza', async () => {
    const { id } = await crearCircuito('Mini enorme');
    const enorme = Buffer.concat([JPEG_MINI, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const res = await subir(id, [FOTO, { name: 'mini', data: enorme, filename: 'm.jpg' }]);
    expect(res.statusCode).toBe(413);
    expect(await totalFotos(id)).toBe(0);
  });

  it('la ruta del GPX no acepta un segundo archivo', async () => {
    const { id } = await crearCircuito('GPX con polizón');
    const cuerpo = multipart([
      { name: 'gpx', data: PNG, filename: 'r.gpx' },
      { name: 'otro', data: PNG, filename: 'o.png' },
    ]);
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/circuits/${id}/gpx`,
      headers: { ...cuerpo.headers, ...adminAuth },
      payload: cuerpo.payload,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe('ARCHIVO_INESPERADO');
  });

  it('volver a borrador corta la miniatura cacheada', async () => {
    const { id } = await crearCircuito('Mini a borrador');
    const { url } = (await subir(id, [FOTO, MINI])).json<{ url: string }>();
    expect((await app.inject({ method: 'GET', url: `${url}?mini` })).statusCode).toBe(200);
    await cambiarEstado(id, 'draft');
    expect((await app.inject({ method: 'GET', url: `${url}?mini` })).statusCode).toBe(404);
  });
});

describe('portada en el listado', () => {
  async function portadaDe(slug: string): Promise<string | null | undefined> {
    const res = await app.inject({ method: 'GET', url: '/api/v1/circuits' });
    expect(res.statusCode).toBe(200);
    return res.json<CircuitSummary[]>().find((c) => c.slug === slug)?.coverUrl;
  }

  it('es la miniatura de la primera foto cuando la tiene', async () => {
    const { id, slug } = await crearCircuito('Portada con miniatura');
    const primera = (await subir(id, [FOTO, MINI])).json<{ url: string }>().url;
    await subir(id, [FOTO, MINI]);
    expect(await portadaDe(slug)).toBe(`${primera}?mini`);
  });

  it('es la foto completa si la primera es vieja y no tiene miniatura', async () => {
    const { id, slug } = await crearCircuito('Portada sin miniatura');
    const primera = (await subir(id, [FOTO])).json<{ url: string }>().url;
    await subir(id, [FOTO, MINI]);
    expect(await portadaDe(slug)).toBe(primera);
  });

  it('es null cuando el circuito no tiene fotos', async () => {
    const { slug } = await crearCircuito('Portada sin fotos');
    expect(await portadaDe(slug)).toBeNull();
  });
});
