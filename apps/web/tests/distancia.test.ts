import { describe, expect, it } from 'vitest';
import { kmAMetros, metrosAKm } from '../src/lib/distancia';

describe('kmAMetros', () => {
  it('acepta la coma decimal, como se escribe en Argentina', () => {
    expect(kmAMetros('8,5')).toBe(8500);
  });

  it('acepta el punto decimal', () => {
    expect(kmAMetros('8.5')).toBe(8500);
  });

  it('acepta enteros y redondea al metro', () => {
    expect(kmAMetros('12')).toBe(12000);
    expect(kmAMetros('0,0004')).toBe(0);
    expect(kmAMetros('1,2345')).toBe(1235);
  });

  it('un campo vacío o con solo espacios da 0 (Number("") es 0)', () => {
    expect(kmAMetros('')).toBe(0);
    expect(kmAMetros('   ')).toBe(0);
  });

  it('lo que no es un número da NaN: el formulario lo rechaza con Number.isFinite', () => {
    expect(kmAMetros('abc')).toBeNaN();
    expect(kmAMetros('1,2,3')).toBeNaN();
  });

  it('un valor negativo se conserva: el formulario lo rechaza con `> 0`', () => {
    expect(kmAMetros('-3')).toBe(-3000);
  });
});

describe('metrosAKm', () => {
  it('un decimal y coma', () => {
    expect(metrosAKm(8500)).toBe('8,5');
    expect(metrosAKm(12000)).toBe('12,0');
    expect(metrosAKm(0)).toBe('0,0');
  });

  it('redondea al decimal', () => {
    expect(metrosAKm(1234)).toBe('1,2');
    expect(metrosAKm(1960)).toBe('2,0');
  });
});
