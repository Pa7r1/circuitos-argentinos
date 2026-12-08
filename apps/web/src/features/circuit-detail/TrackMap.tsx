import { useEffect, useRef, useState } from 'react';
import type { CircuitDetail, GeoJsonLineString } from '@circuitos/shared';
import { MapLayerToggle } from '../../components/MapLayerToggle';
import { TRACK_CASING, TRACK_COLOR, type MapLayer } from '../../lib/map-style';
import { createBaseLayers, MAP_OPTIONS, useLeaflet } from '../../lib/use-leaflet';

export function TrackMap({ circuit, track }: { circuit: CircuitDetail; track: GeoJsonLineString }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const applyLayerRef = useRef<((layer: MapLayer) => void) | null>(null);
  const [layer, setLayer] = useState<MapLayer>('satelite');
  const L = useLeaflet();

  useEffect(() => {
    applyLayerRef.current?.(layer);
  }, [layer, L]);

  useEffect(() => {
    if (!L) return;
    const latLngs = track.coordinates.map((c) => [c[1], c[0]] as [number, number]);
    const map = L.map(containerRef.current!, MAP_OPTIONS);
    applyLayerRef.current = createBaseLayers(L, map, layer);

    // trazado: línea blanca de base para que se lea sobre cualquier terreno
    L.polyline(latLngs, { color: TRACK_CASING, weight: 7 }).addTo(map);
    L.polyline(latLngs, { color: TRACK_COLOR, weight: 4 }).addTo(map);
    map.fitBounds(L.latLngBounds(latLngs), { padding: [30, 30] });

    /*
     * El punto de partida es una marca, no un control: no se toca ni lleva a
     * ningún lado. Por eso `keyboard: false` además de `interactive: false` —
     * Leaflet le pone `role="button"` y `tabindex="0"` a todo marcador salvo que
     * se le diga que no, y quedaba un botón sin nombre en el orden de tabulación.
     * (`alt` no sirve acá: Leaflet solo lo escribe en los iconos de imagen.)
     */
    L.marker([circuit.startPoint.coordinates[1], circuit.startPoint.coordinates[0]], {
      icon: L.divIcon({
        className: '',
        html: '<div class="h-4 w-4 rounded-full border-2 border-white bg-green-600 shadow"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(map);

    return () => {
      map.remove();
      applyLayerRef.current = null;
    };
  }, [circuit, track, L]);

  return (
    <div className="relative">
      {/* el trazado es lo que responde "¿esto es para mí?": crece con la pantalla
          en vez de quedar en una franja del mismo alto en un monitor de 27" */}
      <div
        ref={containerRef}
        className="h-72 w-full bg-stone-800 sm:h-96 lg:h-[30rem]"
        aria-label={`Trazado del circuito ${circuit.name}`}
        data-tour="trazado"
      />
      <MapLayerToggle
        layer={layer}
        onChange={setLayer}
        className="absolute bottom-3 left-3 z-[500]"
      />
    </div>
  );
}
