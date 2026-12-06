import { describe, expect, it } from 'vitest';
import { medidasEscaladas } from '../src/lib/image';

// jsdom no implementa canvas ni createImageBitmap, así que `prepararFoto` no se puede
// ejecutar acá: se prueba la cuenta de las medidas, que es donde se decide el tamaño.
describe('medidasEscaladas', () => {
  it('la miniatura de una foto apaisada queda con 480 px de lado mayor', () => {
    expect(medidasEscaladas(4000, 3000, 480)).toEqual({ ancho: 480, alto: 360, escala: 0.12 });
  });

  it('en una foto vertical el lado mayor es el alto', () => {
    expect(medidasEscaladas(3000, 4000, 1600)).toMatchObject({ ancho: 1200, alto: 1600 });
  });

  it('nunca agranda una imagen más chica que el tope', () => {
    expect(medidasEscaladas(300, 200, 480)).toEqual({ ancho: 300, alto: 200, escala: 1 });
  });
});
