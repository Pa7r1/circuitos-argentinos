import { useEffect, type Dispatch, type MutableRefObject } from 'react';
import type { Map as LeafletMap, Marker } from 'leaflet';
import type { CircuitSummary } from '@circuitos/shared';
import { clusterSvg, PIN_ANCHOR, PIN_SIZE, pinSvg } from '../../components/map-pin';
import { agruparPines } from '../../lib/agrupar-pines';
import { DIFFICULTY_LABEL, DISCIPLINE_COLOR, DISCIPLINE_LETTER } from '../../lib/format';
import type { useLeaflet } from '../../lib/use-leaflet';

/**
 * A partir de acá dos pines se dibujan como uno solo con la cantidad.
 *
 * El disco mide 26 px, así que 34 los junta recién cuando de verdad se tocan. En
 * el zoom de provincia equivale a alrededor de un kilómetro —el caso que motivó
 * esto— y al acercarse se separan solos, sin ningún umbral en metros que ajustar.
 */
const UMBRAL_AGRUPADO_PX = 34;

type Leaflet = NonNullable<ReturnType<typeof useLeaflet>>;

/** Dibuja los pines de `circuits` sobre el mapa y los redibuja en cada zoomend. */
export function useMapaMarcadores(
  L: Leaflet | null,
  mapRef: MutableRefObject<LeafletMap | null>,
  markersRef: MutableRefObject<Map<string, Marker>>,
  circuits: ReadonlyArray<{ circuit: CircuitSummary }>,
  setSelected: Dispatch<CircuitSummary>,
) {
  /*
   * Pines, agrupando los que se pisan.
   *
   * Se redibujan enteros en cada cambio de zoom porque el agrupamiento depende de
   * la escala: dos circuitos a 800 m son un solo punto en el zoom de provincia y
   * dos puntos separados en el de calle. Vaciar y rellenar una capa es bastante
   * menos código que ir agregando y quitando marcadores de a uno, y con las
   * decenas de circuitos que caben en pantalla no se nota.
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !L) return;

    const capa = L.layerGroup().addTo(map);
    const markers = markersRef.current;

    // el próximo dibujo es el del grupo recién separado: sus pines entran animados
    let separando = false;

    function dibujar() {
      if (!map || !L) return;
      const aparecer = separando;
      separando = false;
      capa.clearLayers();
      markers.clear();

      const grupos = agruparPines(
        circuits.map(({ circuit }) => {
          const punto = map.latLngToLayerPoint([
            circuit.startPoint.coordinates[1],
            circuit.startPoint.coordinates[0],
          ]);
          return { item: circuit, x: punto.x, y: punto.y };
        }),
        UMBRAL_AGRUPADO_PX,
      );

      for (const grupo of grupos) {
        // un solo circuito: el pin de siempre
        if (grupo.items.length === 1) {
          const circuit = grupo.items[0]!;
          const color = DISCIPLINE_COLOR[circuit.discipline] ?? '#e7e5e4';
          const letter = DISCIPLINE_LETTER[circuit.discipline] ?? '?';
          const marker = L.marker(
            [circuit.startPoint.coordinates[1], circuit.startPoint.coordinates[0]],
            {
              icon: L.divIcon({
                className: '',
                html: pinSvg(color, letter),
                iconSize: PIN_SIZE,
                iconAnchor: PIN_ANCHOR,
              }),
              keyboard: true,
              title: circuit.name,
              // Sin esto, tocar un pin MUEVE el mapa: Leaflet enfoca el marcador y
              // desplaza la vista para "traerlo a la vista", pero no sabe que la hoja
              // del circuito tapa la mitad de abajo de la pantalla, así que corría el
              // pin unos 45 px a la derecha y 93 px abajo. Está prendido por defecto
              // desde Leaflet 1.9. El pin ahora se resalta donde está y nada se mueve.
              autoPanOnFocus: false,
            },
          ).addTo(capa);
          // con divIcon Leaflet no aplica `alt`: el nombre accesible va al elemento
          const el = marker.getElement();
          el?.setAttribute('role', 'button');
          el?.setAttribute(
            'aria-label',
            `${circuit.name}, ${DIFFICULTY_LABEL[circuit.difficulty]}`,
          );
          // ancla del recorrido guiado: alcanza con que uno de los pines lo tenga
          el?.setAttribute('data-tour', 'pin');
          marker.on('click', () => setSelected(circuit));
          marker.on('keypress', () => setSelected(circuit));
          markers.set(circuit.slug, marker);
          if (aparecer) marker.getElement()?.querySelector('.pin')?.classList.add('pin-aparece');
          continue;
        }

        // varios encimados: un disco con la cantidad, en el centro del grupo
        const centro = map.layerPointToLatLng([grupo.x, grupo.y]);
        const puntos = grupo.items.map(
          (c) => [c.startPoint.coordinates[1], c.startPoint.coordinates[0]] as [number, number],
        );
        const cluster = L.marker(centro, {
          icon: L.divIcon({
            className: '',
            html: clusterSvg(grupo.items.length),
            iconSize: PIN_SIZE,
            iconAnchor: PIN_ANCHOR,
          }),
          keyboard: true,
          title: `${grupo.items.length} circuitos acá`,
          autoPanOnFocus: false,
        }).addTo(capa);
        const el = cluster.getElement();
        el?.setAttribute('role', 'button');
        el?.setAttribute('aria-label', `${grupo.items.length} circuitos juntos, tocá para separar`);

        const abrir = () => {
          /*
           * Acercar hasta que se separen. Si ya no se puede acercar más —dos
           * circuitos en la misma coordenada, o el tope del mapa— el grupo
           * quedaría clavado sin hacer nada, así que ahí se abre el primero.
           */
          if (map.getZoom() >= map.getMaxZoom()) {
            setSelected(grupo.items[0]!);
            return;
          }
          /*
           * Vuelo y no fitBounds: Leaflet solo anima un salto de hasta 4 niveles
           * (zoomAnimationThreshold), y separar un grupo suele pedir más, así que
           * el mapa cambiaba de golpe y se perdía la referencia de dónde estaban.
           * flyToBounds se aleja un poco y se acerca de forma continua.
           */
          const destino = L.latLngBounds(puntos);
          /*
           * El encuadre deja lugar a lo que flota sobre el mapa: la barra de búsqueda
           * y los chips arriba, el aviso y el botón "+" abajo. Y no pasa de 15: con
           * dos circuitos a pocos metros, encuadrarlos "justo" era meterse a nivel de
           * calle y perder la referencia de dónde quedan.
           */
          const opciones = {
            paddingTopLeft: [48, 150] as [number, number],
            paddingBottomRight: [48, 120] as [number, number],
            maxZoom: Math.min(map.getMaxZoom(), 15),
          };
          separando = true;
          if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            map.fitBounds(destino, { ...opciones, animate: false });
          } else {
            /*
             * Los nombres se apagan durante el vuelo, como en Google Maps: sus tiles
             * llegan tarde y, estirados, "La Rioja" ocupaba media pantalla.
             */
            const contenedor = map.getContainer();
            contenedor.classList.add('volando');
            map.once('moveend', () => contenedor.classList.remove('volando'));
            map.flyToBounds(destino, { ...opciones, duration: 1.5 });
          }
        };
        cluster.on('click', abrir);
        cluster.on('keypress', abrir);
      }
    }

    dibujar();
    map.on('zoomend', dibujar);
    return () => {
      map.off('zoomend', dibujar);
      capa.remove();
      markers.clear();
    };
  }, [circuits, L]);
}
