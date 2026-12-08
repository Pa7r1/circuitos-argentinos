export interface FotoServida {
  data: Buffer;
  contentType: string;
}

interface Entrada {
  foto: FotoServida;
  venceEn: number;
}

/**
 * Caché en memoria de los bytes de las fotos públicas, acotado por bytes y por
 * tiempo. Sin dependencias: un `Map` recuerda el orden de inserción, y reinsertar
 * en cada lectura deja primero a la que hace más que no se usa (LRU).
 *
 * Existe porque cada foto es una consulta que trae un `bytea` de otra región, y el
 * plan gratuito de Render tiene 512 MB: por eso el tope es chico y no se cachea
 * nada que no se haya servido antes.
 */
export function createMediaCache({ maxBytes, ttlMs }: { maxBytes: number; ttlMs: number }) {
  const entradas = new Map<string, Entrada>();
  let bytes = 0;

  function quitar(clave: string): void {
    const entrada = entradas.get(clave);
    if (!entrada) return;
    bytes -= entrada.foto.data.length;
    entradas.delete(clave);
  }

  return {
    get(clave: string): FotoServida | undefined {
      const entrada = entradas.get(clave);
      if (!entrada) return undefined;
      if (entrada.venceEn <= Date.now()) {
        quitar(clave);
        return undefined;
      }
      entradas.delete(clave);
      entradas.set(clave, entrada);
      return entrada.foto;
    },

    set(clave: string, foto: FotoServida): void {
      quitar(clave);
      // una foto que sola no entra expulsaría todo lo demás para nada
      if (foto.data.length > maxBytes) return;
      entradas.set(clave, { foto, venceEn: Date.now() + ttlMs });
      bytes += foto.data.length;
      for (const [vieja] of entradas) {
        if (bytes <= maxBytes) break;
        quitar(vieja);
      }
    },

    /** Para cuando algo cambia en el panel: una foto retirada no puede seguir sirviéndose. */
    clear(): void {
      entradas.clear();
      bytes = 0;
    },

    get bytes(): number {
      return bytes;
    },
  };
}

export type MediaCache = ReturnType<typeof createMediaCache>;

/** Tope y vida del caché de `/media` en producción. */
export const crearCacheDeFotos = (): MediaCache =>
  createMediaCache({ maxBytes: 32 * 1024 * 1024, ttlMs: 10 * 60 * 1000 });
