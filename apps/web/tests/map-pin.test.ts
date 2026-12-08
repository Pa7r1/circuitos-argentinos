import { describe, expect, it } from 'vitest';
import {
  clusterSvg,
  PIN_ANCHOR,
  PIN_DISC,
  PIN_SIZE,
  pinSvg,
  setPinSelected,
} from '../src/components/map-pin';

/** Lo que Leaflet haría: un contenedor del tamaño del icono con el html adentro. */
function icono(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

describe('área táctil del pin', () => {
  it('el icono mide 44 px y el ancla cae en su centro', () => {
    expect(PIN_SIZE).toEqual([44, 44]);
    expect(PIN_ANCHOR).toEqual([22, 22]);
  });

  it('el disco visible sigue midiendo 26 px', () => {
    expect(PIN_DISC).toBe(26);
    for (const html of [pinSvg('#22d3ee', 'E'), clusterSvg(3)]) {
      const disco = icono(html).querySelector<HTMLElement>('.pin')!;
      expect(disco.style.width).toBe('26px');
      expect(disco.style.height).toBe('26px');
    }
  });

  it('el disco queda centrado en el icono, o sea sobre la coordenada', () => {
    for (const html of [pinSvg('#22d3ee', 'E'), clusterSvg(3)]) {
      const disco = icono(html).querySelector<HTMLElement>('.pin')!;
      const margen = (PIN_SIZE[0] - PIN_DISC) / 2;
      expect(disco.style.margin).toBe(`${margen}px`);
      // el centro del disco coincide con el ancla
      expect(margen + PIN_DISC / 2).toBe(PIN_ANCHOR[0]);
      expect(margen + PIN_DISC / 2).toBe(PIN_ANCHOR[1]);
    }
  });
});

describe('setPinSelected', () => {
  it('escala solo el disco de adentro; el elemento de Leaflet no recibe ni scale ni transform', () => {
    const root = icono(pinSvg('#22d3ee', 'E'));
    setPinSelected(root, true);
    const disco = root.querySelector<HTMLElement>('.pin')!;
    expect(disco.style.scale).toBe('1.35');
    expect(root.style.scale).toBe('');
    expect(root.style.transform).toBe('');
    expect(root.style.zIndex).toBe('1000');

    setPinSelected(root, false);
    expect(disco.style.scale).toBe('1');
    expect(root.style.zIndex).toBe('');
  });
});
