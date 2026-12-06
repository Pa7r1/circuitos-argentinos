import { GpxPreview } from '../admin/GpxPreview';
import { BOTON_ARCHIVO, Paso } from './pasos';

export function PasoGpx({
  gpxFile,
  gpxCoords,
  onElegir,
}: {
  gpxFile: File | null;
  gpxCoords: [number, number][] | null;
  onElegir: (file: File) => void;
}) {
  return (
    <Paso
      titulo="Elegí el archivo del recorrido"
      ayuda="Es el archivo que descargaste de la app con la que grabaste, o del GPS. Su nombre termina en .gpx"
    >
      <div>
        <label htmlFor="gpx" className="mb-1.5 block text-sm font-medium text-white/80">
          Archivo del recorrido *
        </label>
        <input
          id="gpx"
          type="file"
          accept=".gpx,application/gpx+xml"
          aria-describedby="gpx-ayuda"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onElegir(file);
          }}
          className="peer sr-only"
        />
        <label htmlFor="gpx" className={BOTON_ARCHIVO}>
          {gpxFile ? 'Elegir otro archivo' : 'Buscar el archivo'}
        </label>
        <p id="gpx-ayuda" className="mt-2 text-xs text-white/55">
          Está en las descargas del teléfono. Si no lo encontrás, entrá a tu vuelta en Strava o
          Wikiloc y buscá la opción de exportar o descargar el recorrido.
        </p>
      </div>

      {gpxFile && (
        <p className="truncate text-sm text-white/70">
          Elegiste <strong className="font-semibold text-white">{gpxFile.name}</strong>
        </p>
      )}

      {gpxCoords && gpxCoords.length > 1 && (
        <div>
          <p className="mb-1.5 text-sm font-medium text-white/80">Así quedó el recorrido</p>
          <GpxPreview coordinates={gpxCoords} />
          <p className="mt-2 text-xs text-white/55">
            Los kilómetros y el punto de arranque salen del archivo: no hace falta cargarlos.
          </p>
        </div>
      )}
      {gpxCoords?.length === 0 && (
        <p role="alert" className="text-sm font-medium text-red-300">
          No pudimos leer ese archivo. Fijate que sea el del recorrido, el que termina en .gpx, y no
          una foto ni un pantallazo.
        </p>
      )}
    </Paso>
  );
}
