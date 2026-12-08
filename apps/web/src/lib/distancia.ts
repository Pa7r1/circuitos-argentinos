/**
 * Conversión entre los kilómetros que escribe la gente y los metros que guarda la API.
 *
 * Los formularios piden "12,5" con coma, como se escribe acá, y el servidor recibe
 * metros enteros. Sin esta función cada formulario repetía la cuenta a su manera.
 */

/**
 * De lo escrito en un campo de kilómetros a metros enteros. Acepta coma o punto.
 *
 * No valida: un texto vacío da 0 y uno que no es número da `NaN`. Quien la llama
 * decide qué hacer (los formularios piden `Number.isFinite(m) && m > 0`).
 */
export function kmAMetros(km: string): number {
  return Math.round(Number(km.replace(',', '.')) * 1000);
}

/** De metros a kilómetros con un decimal y coma, listo para mostrar: 8500 → "8,5". */
export function metrosAKm(metros: number): string {
  return (metros / 1000).toFixed(1).replace('.', ',');
}
