import { kmAMetros } from '../../lib/distancia';
import { puntosAGpx, type PuntoLonLat } from '../../lib/puntos-a-gpx';

/** De dónde sale el recorrido. Las tres terminan en lo mismo para el servidor. */
export type Origen = 'enlace' | 'gpx' | 'dibujo';

/** Lo que la persona cargó en el asistente, tal como está en el estado de la página. */
export interface DatosPropuesta {
  origen: Origen | null;
  externalMapUrl: string;
  gpxFile: File | null;
  dibujo: PuntoLonLat[];
  punto: [number, number] | null;
  km: string;
  province: string;
  locality: string;
  name: string;
  discipline: string;
  difficulty: string;
  accessType: string;
  accessNotes: string;
  description: string;
  telefono: string;
}

/**
 * Arma el cuerpo del pedido `POST` de una propuesta a partir del estado del formulario.
 *
 * Es pura: no toca la red ni React, así que se puede probar sin montar el asistente.
 * Lo único que hace falta por fuera es que `punto` esté cargado cuando el origen es
 * un enlace (el paso de ubicación lo exige antes de llegar acá).
 */
export function armarPropuesta(datos: DatosPropuesta): FormData {
  const form = new FormData();

  if (datos.origen === 'gpx' && datos.gpxFile) form.append('gpx', datos.gpxFile);
  if (datos.origen === 'dibujo') {
    // el recorrido marcado a mano entra por la misma puerta que un archivo:
    // el servidor calcula el trazado, el arranque y la distancia igual que siempre
    const gpx = puntosAGpx(datos.dibujo, datos.name);
    form.append('gpx', new File([gpx], 'dibujado.gpx', { type: 'application/gpx+xml' }));
  }

  const campos: Record<string, string> = {
    name: datos.name,
    discipline: datos.discipline,
    province: datos.province,
    difficulty: datos.difficulty,
    accessType: datos.accessType,
    contactPhone: datos.telefono.trim(),
  };
  if (datos.origen === 'enlace') {
    campos.externalMapUrl = datos.externalMapUrl.trim();
    campos.startLat = String(datos.punto![1]);
    campos.startLon = String(datos.punto![0]);
    campos.distanceM = String(kmAMetros(datos.km));
  }
  if (datos.locality.trim()) campos.locality = datos.locality.trim();
  if (datos.accessNotes.trim()) campos.accessNotes = datos.accessNotes.trim();
  if (datos.description.trim()) campos.description = datos.description.trim();
  for (const [clave, valor] of Object.entries(campos)) form.append(clave, valor);

  return form;
}
