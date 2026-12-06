import type { AdminCircuitDetail, ScheduleInput } from '@circuitos/shared';

/** Lo que el formulario tiene cargado, tal como lo escribió la persona. */
export interface EstadoCircuito {
  name: string;
  description: string;
  discipline: string;
  province: string;
  locality: string;
  difficulty: string;
  accessType: string;
  accessNotes: string;
  schedules: ScheduleInput[];
  origen: 'enlace' | 'gpx';
  externalMapUrl: string;
  /** `[lon, lat]`, el orden de GeoJSON. */
  punto: [number, number] | null;
  /** La distancia ya en metros. */
  metros: number;
  /** El desnivel como texto: vacío = sin dato. */
  desnivel: string;
}

/**
 * El cuerpo del alta (como campos de un multipart) y de la edición (como JSON).
 * Los campos vacíos opcionales quedan `undefined`; los que aporta el enlace y que
 * el GPX calcularía solo van únicamente cuando el recorrido viene por enlace.
 */
export function armarCuerpoCircuito(e: EstadoCircuito) {
  const fields = {
    name: e.name,
    description: e.description || undefined,
    discipline: e.discipline,
    province: e.province,
    locality: e.locality || undefined,
    difficulty: e.difficulty as AdminCircuitDetail['difficulty'],
    accessType: e.accessType as AdminCircuitDetail['accessType'],
    accessNotes: e.accessNotes || undefined,
    schedules: e.schedules,
  };
  // datos que aporta el enlace y que el GPX calcularía solo
  const porEnlace =
    e.origen === 'enlace'
      ? {
          externalMapUrl: e.externalMapUrl.trim(),
          startLat: e.punto![1],
          startLon: e.punto![0],
          distanceM: e.metros,
          ...(e.desnivel ? { elevationGainM: Number(e.desnivel) } : {}),
        }
      : {};
  return { ...fields, ...porEnlace };
}
