import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMediaCache } from '../src/lib/media-cache.js';

const foto = (bytes: number) => ({ data: Buffer.alloc(bytes), contentType: 'image/jpeg' });

describe('createMediaCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('devuelve lo guardado y undefined si no está', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(10));
    expect(cache.get('a')?.data.length).toBe(10);
    expect(cache.get('b')).toBeUndefined();
  });

  it('vence pasado el tiempo de vida', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(10));
    vi.advanceTimersByTime(999);
    expect(cache.get('a')).toBeDefined();
    vi.advanceTimersByTime(2);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.bytes).toBe(0);
  });

  it('al pasarse de bytes expulsa la que hace más que no se usa', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(40));
    cache.set('b', foto(40));
    cache.get('a'); // 'a' pasa a ser la más reciente
    cache.set('c', foto(40)); // 120 > 100: sale 'b'

    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBeDefined();
    expect(cache.get('c')).toBeDefined();
    expect(cache.bytes).toBe(80);
  });

  it('no guarda una foto más grande que todo el caché', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(40));
    cache.set('grande', foto(101));
    expect(cache.get('grande')).toBeUndefined();
    expect(cache.get('a')).toBeDefined();
  });

  it('reemplazar una clave no suma dos veces sus bytes', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(60));
    cache.set('a', foto(70));
    expect(cache.bytes).toBe(70);
  });

  it('clear() lo vacía', () => {
    const cache = createMediaCache({ maxBytes: 100, ttlMs: 1000 });
    cache.set('a', foto(10));
    cache.clear();
    expect(cache.get('a')).toBeUndefined();
    expect(cache.bytes).toBe(0);
  });
});
