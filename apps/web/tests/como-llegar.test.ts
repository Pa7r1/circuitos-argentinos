import { describe, expect, it } from 'vitest';
import { urlComoLlegar } from '../src/lib/como-llegar';

describe('urlComoLlegar', () => {
  it('arma el enlace de direcciones de Google Maps hasta el punto de partida', () => {
    expect(urlComoLlegar({ type: 'Point', coordinates: [-66.85, -29.41] })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-29.41%2C-66.85',
    );
  });

  it('pone primero la latitud: GeoJSON viene en orden [lon, lat]', () => {
    const url = new URL(urlComoLlegar({ type: 'Point', coordinates: [-67.5, -29.1] }));
    expect(url.searchParams.get('destination')).toBe('-29.1,-67.5');
  });

  it('es un enlace https y nunca geo:, que el iPhone no sabe abrir', () => {
    const url = urlComoLlegar({ type: 'Point', coordinates: [-66.85, -29.41] });
    expect(url.startsWith('https://')).toBe(true);
    expect(url).not.toContain('geo:');
  });
});
