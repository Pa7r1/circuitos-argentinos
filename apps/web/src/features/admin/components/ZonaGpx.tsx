import { useState } from 'react';
import { GpxPreview } from '../GpxPreview';

/** Zona para soltar o elegir el archivo GPX, con la vista previa del recorrido. */
export function ZonaGpx({
  gpxFile,
  gpxCoords,
  onGpx,
}: {
  gpxFile: File | null;
  gpxCoords: [number, number][] | null;
  onGpx: (file: File) => Promise<void>;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <div>
      <label htmlFor="gpx" className="mb-1 block text-sm font-medium">
        Archivo GPX *
      </label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void onGpx(file);
        }}
        className={`rounded-lg border-2 border-dashed p-4 text-center text-sm ${
          dragging ? 'border-brand-400 bg-brand-400/12' : 'border-white/20'
        }`}
      >
        <p className="mb-2">{gpxFile ? gpxFile.name : 'Arrastrá el GPX acá, o'}</p>
        <input
          id="gpx"
          type="file"
          accept=".gpx"
          className="mx-auto block text-sm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onGpx(file);
          }}
        />
      </div>
      {gpxCoords && (
        <div className="mt-2">
          <GpxPreview coordinates={gpxCoords} />
        </div>
      )}
    </div>
  );
}
