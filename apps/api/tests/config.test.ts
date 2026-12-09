import { describe, expect, it } from 'vitest';
import { avisosDeArranque, loadConfig } from '../src/config.js';

const BASE = {
  DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
  ADMIN_USER: 'admin',
  ADMIN_PASSWORD_HASH: '$2b$12$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  JWT_SECRET: 'secreto-de-test-suficientemente-largo-1234',
} satisfies NodeJS.ProcessEnv;

describe('loadConfig · CORS_ORIGIN', () => {
  it('parte la lista por coma', () => {
    const config = loadConfig({ ...BASE, CORS_ORIGIN: 'https://a.com,https://b.com' });
    expect(config.CORS_ORIGIN).toEqual(['https://a.com', 'https://b.com']);
  });

  it('recorta los espacios alrededor de cada origen', () => {
    const config = loadConfig({ ...BASE, CORS_ORIGIN: 'https://a.com, https://b.com ' });
    expect(config.CORS_ORIGIN).toEqual(['https://a.com', 'https://b.com']);
  });

  it('descarta los vacíos que deja una coma sobrante', () => {
    const config = loadConfig({ ...BASE, CORS_ORIGIN: 'https://a.com,,' });
    expect(config.CORS_ORIGIN).toEqual(['https://a.com']);
  });

  it('falla si no queda ningún origen', () => {
    expect(() => loadConfig({ ...BASE, CORS_ORIGIN: ' , ' })).toThrow(/al menos un origen/);
  });

  it('falla si CORS_ORIGIN no está definida', () => {
    expect(() => loadConfig(BASE)).toThrow(/CORS_ORIGIN/);
  });
});

/*
 * El caso que tiró la API en producción: en el panel de Render se dejó
 * `RESEND_API_KEY` en blanco, el panel guardó una cadena vacía, y como la
 * variable existía se validó y falló. El despliegue quedó sin arrancar con un
 * "Too small" que no explicaba nada. Dejar un campo en blanco tiene que valer lo
 * mismo que no ponerlo.
 */
describe('loadConfig · variables opcionales en blanco', () => {
  const CON_CORS = { ...BASE, CORS_ORIGIN: 'https://a.com' };

  it('sin PROPUESTAS_EMAIL no hay destinatario por defecto', () => {
    expect(loadConfig(CON_CORS).PROPUESTAS_EMAIL).toBeUndefined();
    expect(loadConfig({ ...CON_CORS, PROPUESTAS_EMAIL: '' }).PROPUESTAS_EMAIL).toBeUndefined();
  });

  it('PROPUESTAS_EMAIL con valor se conserva', () => {
    const config = loadConfig({ ...CON_CORS, PROPUESTAS_EMAIL: 'avisos@ejemplo.com' });
    expect(config.PROPUESTAS_EMAIL).toBe('avisos@ejemplo.com');
  });

  it('una clave de correo vacía no impide arrancar', () => {
    const config = loadConfig({ ...CON_CORS, RESEND_API_KEY: '' });
    expect(config.RESEND_API_KEY).toBeUndefined();
  });

  it('lo mismo si es solo espacios', () => {
    expect(loadConfig({ ...CON_CORS, RESEND_API_KEY: '   ' }).RESEND_API_KEY).toBeUndefined();
  });

  it('con valor real, se conserva', () => {
    expect(loadConfig({ ...CON_CORS, RESEND_API_KEY: 're_abc123' }).RESEND_API_KEY).toBe(
      're_abc123',
    );
  });

  it('EMAIL_FROM vacía cae a su valor por defecto', () => {
    expect(loadConfig({ ...CON_CORS, EMAIL_FROM: '' }).EMAIL_FROM).toContain('no-responder@');
  });

  it('APP_URL con un valor que no es una dirección sigue fallando', () => {
    expect(() => loadConfig({ ...CON_CORS, APP_URL: 'no-es-una-url' })).toThrow(/APP_URL/);
  });

  it('PORT y NODE_ENV en blanco también caen a su valor por defecto', () => {
    const config = loadConfig({ ...CON_CORS, PORT: '', NODE_ENV: '' });
    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
  });

  it('una variable obligatoria en blanco SÍ tiene que impedir el arranque', () => {
    expect(() => loadConfig({ ...CON_CORS, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
  });
});

/*
 * El enlace del correo se arma con APP_URL. Si en producción nadie la define, tiene
 * que caer al sitio real (el primer origen permitido), no a localhost: un correo
 * que lleva a http://localhost:5173 no se puede usar.
 */
describe('loadConfig · APP_URL', () => {
  it('sin APP_URL usa el primer CORS_ORIGIN', () => {
    const config = loadConfig({ ...BASE, CORS_ORIGIN: 'https://sitio.com, https://respaldo.com' });
    expect(config.APP_URL).toBe('https://sitio.com');
  });

  it('en blanco vale lo mismo que ausente', () => {
    expect(loadConfig({ ...BASE, CORS_ORIGIN: 'https://sitio.com', APP_URL: '' }).APP_URL).toBe(
      'https://sitio.com',
    );
  });

  it('en desarrollo, con el CORS_ORIGIN de siempre, sigue siendo localhost:5173', () => {
    expect(loadConfig({ ...BASE, CORS_ORIGIN: 'http://localhost:5173' }).APP_URL).toBe(
      'http://localhost:5173',
    );
  });

  it('un APP_URL explícito gana sobre CORS_ORIGIN', () => {
    const config = loadConfig({
      ...BASE,
      CORS_ORIGIN: 'https://sitio.com',
      APP_URL: 'https://app.sitio.com',
    });
    expect(config.APP_URL).toBe('https://app.sitio.com');
  });
});

describe('avisosDeArranque', () => {
  const CON_CORS = { ...BASE, CORS_ORIGIN: 'https://a.com' };

  it('en producción sin RESEND_API_KEY avisa que los correos solo van al log', () => {
    const avisos = avisosDeArranque(loadConfig({ ...CON_CORS, NODE_ENV: 'production' }));
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/RESEND_API_KEY/);
  });

  it('en producción con la clave no avisa nada', () => {
    const config = loadConfig({ ...CON_CORS, NODE_ENV: 'production', RESEND_API_KEY: 're_x' });
    expect(avisosDeArranque(config)).toEqual([]);
  });

  it('en desarrollo y en test no molesta', () => {
    expect(avisosDeArranque(loadConfig({ ...CON_CORS, NODE_ENV: 'development' }))).toEqual([]);
    expect(avisosDeArranque(loadConfig({ ...CON_CORS, NODE_ENV: 'test' }))).toEqual([]);
  });
});
