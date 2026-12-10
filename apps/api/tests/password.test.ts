import { describe, expect, it } from 'vitest';
import { PASSWORD_MAX, PASSWORD_MIN, problemaDePassword } from '@circuitos/shared';

describe('problemaDePassword', () => {
  it('los límites son 10 y 200', () => {
    expect(PASSWORD_MIN).toBe(10);
    expect(PASSWORD_MAX).toBe(200);
  });

  it('acepta una contraseña razonable y los bordes del largo', () => {
    expect(problemaDePassword('clave-de-usuario')).toBeNull();
    expect(problemaDePassword('a'.repeat(10))).toBeNull();
    expect(problemaDePassword('a'.repeat(200))).toBeNull();
  });

  it('rechaza las cortas y las larguísimas con un motivo en español', () => {
    expect(problemaDePassword('a'.repeat(9))).toBe('Mínimo 10 caracteres.');
    expect(problemaDePassword('')).toBe('Mínimo 10 caracteres.');
    expect(problemaDePassword('a'.repeat(201))).toBe('Máximo 200 caracteres.');
  });

  it.each([
    'password12345',
    'PASSWORD-largo',
    'contrasena123',
    'contraseña123',
    '12345678901',
    'qwertyuiop',
  ])('rechaza "%s" por común', (clave) => {
    expect(problemaDePassword(clave)).toBe('Elegí una contraseña menos común.');
  });

  it('solo bloquea por prefijo: contener la palabra más adelante está permitido', () => {
    expect(problemaDePassword('mi-password-larga')).toBeNull();
  });
});
