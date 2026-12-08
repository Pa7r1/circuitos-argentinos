import { describe, expect, it } from 'vitest';
import { buscarCircuitos, normalizar } from '../src/features/map/buscar-circuitos';

const circuitos = [
  { name: 'Cuesta de Miranda' },
  { name: 'Circuito Chilecito' },
  { name: 'Quebrada de los Cóndores' },
  { name: 'Autódromo Chamical' },
  { name: 'Valle Hermoso' },
];

describe('normalizar', () => {
  it('pasa a minúsculas y quita acentos', () => {
    expect(normalizar('  CÓNDORES ')).toBe('condores');
    expect(normalizar('Ñandú')).toBe('nandu');
  });
});

describe('buscarCircuitos', () => {
  it('no distingue mayúsculas ni acentos', () => {
    expect(buscarCircuitos(circuitos, 'condores')).toEqual([{ name: 'Quebrada de los Cóndores' }]);
    expect(buscarCircuitos(circuitos, 'AUTODROMO')).toEqual([{ name: 'Autódromo Chamical' }]);
    // y al revés: la consulta con acento encuentra el nombre sin él
    expect(buscarCircuitos([{ name: 'Rio Seco' }], 'Río')).toEqual([{ name: 'Rio Seco' }]);
  });

  it('busca por subcadena, en cualquier parte del nombre', () => {
    expect(buscarCircuitos(circuitos, 'miranda')).toEqual([{ name: 'Cuesta de Miranda' }]);
  });

  it('sin texto, o solo con espacios, no devuelve nada', () => {
    expect(buscarCircuitos(circuitos, '')).toEqual([]);
    expect(buscarCircuitos(circuitos, '   ')).toEqual([]);
  });

  it('pone primero los nombres que empiezan con lo escrito', () => {
    const lista = [{ name: 'Los Chañares' }, { name: 'Valle Chamical' }, { name: 'Cha-Cha' }];
    expect(buscarCircuitos(lista, 'cha').map((c) => c.name)).toEqual([
      'Cha-Cha',
      'Los Chañares',
      'Valle Chamical',
    ]);
  });

  it('respeta el límite, 5 por defecto', () => {
    const muchos = Array.from({ length: 12 }, (_, i) => ({ name: `Circuito ${i}` }));
    expect(buscarCircuitos(muchos, 'circuito')).toHaveLength(5);
    expect(buscarCircuitos(muchos, 'circuito', 3)).toHaveLength(3);
  });

  it('devuelve los mismos objetos, no copias', () => {
    const [primero] = buscarCircuitos(circuitos, 'valle');
    expect(primero).toBe(circuitos[4]);
  });
});
