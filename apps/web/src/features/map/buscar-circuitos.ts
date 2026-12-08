/** Cuántos circuitos como máximo se ofrecen en el desplegable del buscador. */
export const MAX_CIRCUITOS_BUSCADOR = 5;

/** Minúsculas y sin acentos, para comparar "Cóndores" con "condores". */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Circuitos cuyo nombre contiene lo escrito, sin distinguir mayúsculas ni acentos.
 *
 * Los que *empiezan* con el texto van primero: quien escribe "cha" busca "Chamical"
 * antes que "Los Chañares". Dentro de cada grupo se respeta el orden de entrada, que
 * en el mapa es el de cercanía. Sin texto no devuelve nada: una lista de cinco
 * circuitos al azar no responde a ninguna pregunta.
 */
export function buscarCircuitos<T extends { name: string }>(
  circuitos: readonly T[],
  consulta: string,
  limite: number = MAX_CIRCUITOS_BUSCADOR,
): T[] {
  const q = normalizar(consulta);
  if (q === '') return [];
  const empiezan: T[] = [];
  const contienen: T[] = [];
  for (const c of circuitos) {
    const nombre = normalizar(c.name);
    if (nombre.startsWith(q)) empiezan.push(c);
    else if (nombre.includes(q)) contienen.push(c);
  }
  return [...empiezan, ...contienen].slice(0, limite);
}
