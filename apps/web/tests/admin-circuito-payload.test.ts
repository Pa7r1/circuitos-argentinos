import { describe, expect, it } from 'vitest';
import { armarCuerpoCircuito, type EstadoCircuito } from '../src/features/admin/circuito-payload';

const BASE: EstadoCircuito = {
  name: 'Quebrada del Cóndor',
  description: 'Arena floja y piedra suelta.',
  discipline: 'enduro',
  province: 'la-rioja',
  locality: 'Chilecito',
  difficulty: 'intermedio',
  accessType: 'libre',
  accessNotes: 'Tranquera abierta todo el año',
  schedules: [{ dayOfWeek: 6, opens: '09:00', closes: '18:00' }],
  origen: 'enlace',
  externalMapUrl: '  https://www.relive.com/view/abc  ',
  punto: [-67.5, -29.2],
  metros: 12500,
  desnivel: '340',
};

describe('armarCuerpoCircuito', () => {
  it('por enlace suma enlace recortado, punto, distancia y desnivel', () => {
    expect(armarCuerpoCircuito(BASE)).toEqual({
      name: 'Quebrada del Cóndor',
      description: 'Arena floja y piedra suelta.',
      discipline: 'enduro',
      province: 'la-rioja',
      locality: 'Chilecito',
      difficulty: 'intermedio',
      accessType: 'libre',
      accessNotes: 'Tranquera abierta todo el año',
      schedules: [{ dayOfWeek: 6, opens: '09:00', closes: '18:00' }],
      externalMapUrl: 'https://www.relive.com/view/abc',
      startLat: -29.2,
      startLon: -67.5,
      distanceM: 12500,
      elevationGainM: 340,
    });
  });

  it('sin desnivel no manda elevationGainM', () => {
    expect(armarCuerpoCircuito({ ...BASE, desnivel: '' })).not.toHaveProperty('elevationGainM');
  });

  it('con GPX no manda nada de lo que calcula el servidor', () => {
    const cuerpo = armarCuerpoCircuito({ ...BASE, origen: 'gpx', punto: null });
    for (const clave of ['externalMapUrl', 'startLat', 'startLon', 'distanceM', 'elevationGainM']) {
      expect(cuerpo).not.toHaveProperty(clave);
    }
  });

  it('los textos opcionales vacíos quedan undefined, no cadena vacía', () => {
    const cuerpo = armarCuerpoCircuito({
      ...BASE,
      description: '',
      locality: '',
      accessNotes: '',
    });
    expect(cuerpo.description).toBeUndefined();
    expect(cuerpo.locality).toBeUndefined();
    expect(cuerpo.accessNotes).toBeUndefined();
    expect(cuerpo.name).toBe('Quebrada del Cóndor');
  });
});
