import { describe, expect, it } from 'vitest';
import { armarPropuesta, type DatosPropuesta } from '../src/features/proponer/armar-propuesta';

const base: DatosPropuesta = {
  origen: 'enlace',
  externalMapUrl: '  https://www.relive.com/view/abc  ',
  gpxFile: null,
  dibujo: [],
  punto: [-67.5, -29.25],
  km: '8,5',
  province: 'la-rioja',
  locality: '  Chilecito ',
  name: 'Quebrada del Cóndor',
  discipline: 'enduro',
  difficulty: 'intermedio',
  accessType: 'libre',
  accessNotes: '',
  description: '   ',
  telefono: ' 3804 123456 ',
};

/** El cuerpo como lista de pares, en el orden en que viaja. */
const pares = (form: FormData) => [...form.entries()];

describe('armarPropuesta', () => {
  it('con un enlace: manda el enlace, el punto de arranque y los metros', () => {
    expect(pares(armarPropuesta(base))).toEqual([
      ['name', 'Quebrada del Cóndor'],
      ['discipline', 'enduro'],
      ['province', 'la-rioja'],
      ['difficulty', 'intermedio'],
      ['accessType', 'libre'],
      ['contactPhone', '3804 123456'],
      ['externalMapUrl', 'https://www.relive.com/view/abc'],
      ['startLat', '-29.25'],
      ['startLon', '-67.5'],
      ['distanceM', '8500'],
      ['locality', 'Chilecito'],
    ]);
  });

  it('con un archivo: lo adjunta primero y no manda enlace, punto ni distancia', () => {
    const gpxFile = new File(['<gpx/>'], 'vuelta.gpx');
    const form = armarPropuesta({ ...base, origen: 'gpx', gpxFile, locality: '' });
    expect(form.get('gpx')).toBe(gpxFile);
    expect(pares(form).map(([clave]) => clave)).toEqual([
      'gpx',
      'name',
      'discipline',
      'province',
      'difficulty',
      'accessType',
      'contactPhone',
    ]);
  });

  it('dibujado: arma un GPX en el navegador y lo adjunta como `dibujado.gpx`', () => {
    const form = armarPropuesta({
      ...base,
      origen: 'dibujo',
      dibujo: [
        [-67.5, -29.25],
        [-67.49, -29.24],
      ],
    });
    const gpx = form.get('gpx');
    expect(gpx).toBeInstanceOf(File);
    expect((gpx as File).name).toBe('dibujado.gpx');
    expect((gpx as File).type).toBe('application/gpx+xml');
    expect(form.has('externalMapUrl')).toBe(false);
    expect(form.has('distanceM')).toBe(false);
  });

  it('los textos opcionales vacíos o en blanco no viajan; los que tienen algo, recortados', () => {
    const form = armarPropuesta({ ...base, accessNotes: ' Ruta 40 ', description: 'Arena ' });
    expect(form.get('accessNotes')).toBe('Ruta 40');
    expect(form.get('description')).toBe('Arena');
    expect(armarPropuesta(base).has('description')).toBe(false);
    expect(armarPropuesta(base).has('accessNotes')).toBe(false);
  });
});
