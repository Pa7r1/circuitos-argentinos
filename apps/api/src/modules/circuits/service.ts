import type { CircuitDetail, CircuitSummary } from '@circuitos/shared';
import { notFound } from '../../lib/errors.js';
import { tipoDeImagen } from '../../lib/imagen.js';
import { crearCacheDeFotos, type FotoServida, type MediaCache } from '../../lib/media-cache.js';
import type { CircuitListFilters, CircuitsRepository } from './repository.js';

export function circuitsService(repo: CircuitsRepository, cache: MediaCache = crearCacheDeFotos()) {
  return {
    list(filters: CircuitListFilters): Promise<CircuitSummary[]> {
      return repo.list(filters);
    },

    async detail(slug: string): Promise<CircuitDetail> {
      const circuit = await repo.detailBySlug(slug);
      if (!circuit) throw notFound('Circuito no encontrado');
      return circuit;
    },

    /**
     * Foto pública, completa o `mini`. Solo se guarda en el caché lo que la base
     * acaba de devolver como publicado: un 404 nunca se cachea, así que una foto
     * de un borrador no se sirve ni un instante.
     */
    async photo(url: string, mini: boolean): Promise<FotoServida> {
      const clave = mini ? `${url}?mini` : url;
      const guardada = cache.get(clave);
      if (guardada) return guardada;

      const foto = await repo.mediaByUrl(url, mini);
      if (!foto) throw notFound('Foto no encontrada');
      // la miniatura no tiene content-type propio en la base: se deduce de sus bytes
      const contentType = foto.esMini
        ? (tipoDeImagen(foto.data)?.mime ?? foto.contentType)
        : foto.contentType;
      const servida = { data: foto.data, contentType };
      cache.set(clave, servida);
      return servida;
    },

    async gpx(slug: string): Promise<{ fileName: string; content: Buffer }> {
      const archivo = await repo.gpxBySlug(slug);
      if (!archivo) throw notFound('Este circuito no tiene archivo GPX disponible');
      return archivo;
    },
  };
}

export type CircuitsService = ReturnType<typeof circuitsService>;
