import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CircuitSummary } from '@circuitos/shared';
import { DISCIPLINES, type Difficulty } from '@circuitos/shared';
import { Button } from '../../components/Button';
import { DisciplineChip } from '../../components/DisciplineChip';
import { MapControls } from '../../components/MapControls';
import { BotonProponer, PieSitio } from '../../components/PieSitio';
import { setPinSelected } from '../../components/map-pin';
import { useToast } from '../../components/Toast';
import { useArrastrarParaCerrar } from '../../lib/use-arrastrar-para-cerrar';
import { DISCIPLINE_COLOR } from '../../lib/format';
import { distanceM, latLngBoundsAround } from '../../lib/geo';
import type { Place } from '../../lib/geocode';
import { LA_RIOJA, LA_RIOJA_BOUNDS, type MapLayer } from '../../lib/map-style';
import { cargarFicha } from '../../lib/pantallas';
import { useCircuits } from '../../lib/queries';
import { createBaseLayers, MAP_OPTIONS, useLeaflet } from '../../lib/use-leaflet';
import { useSession } from '../../lib/use-session';
import { useSlowRequest } from '../../lib/use-slow-request';
import { Tour } from '../../components/Tour';
import { tourPendiente, marcarTourVisto, reabrirTour } from '../../lib/tour-visto';
import { PASOS_MAPA } from './pasos-tour';
import { AccountButton } from '../auth/AccountButton';
import { AuthModal } from '../auth/AuthModal';
import { FiltroDificultad } from './FiltroDificultad';
import { PlaceSearch } from './PlaceSearch';
import { AvisoUbicacion, ErrorCircuitos, PANEL_SOBRE_EL_PIE, SinCircuitos } from './AvisosMapa';
import { HojaCircuito } from './HojaCircuito';
import { useMapaMarcadores } from './use-mapa-marcadores';

/** Radio de una búsqueda por lugar: amplio a propósito, el circuito puede estar
 * lejos del pueblo pero se llega desde ahí. */
const SEARCH_RADIUS_M = 80_000;
const WIDE_RADIUS_M = 200_000;

/**
 * Deja aire para que ningún pin quede debajo de la interfaz: arriba el panel de
 * búsqueda y filtros, a la derecha la columna de controles, abajo la hoja del
 * circuito elegido.
 */
const FIT_OPTIONS = {
  paddingTopLeft: [24, 150] as [number, number],
  paddingBottomRight: [72, 130] as [number, number],
};

/** Radio que se encuadra al elegir un circuito del buscador: lo ve entero con su zona. */
const CIRCUIT_FOCUS_RADIUS_M = 4_000;
/** Con la hoja abierta tapando la parte de abajo (~250 px), el pin se centra en lo que queda libre. */
const FIT_CIRCUIT_OPTIONS = {
  ...FIT_OPTIONS,
  paddingBottomRight: [72, 270] as [number, number],
  maxZoom: 14,
};

/** Altura que ocupa el panel de arriba (buscador + chips): un pin no debe quedar debajo. */
const BARRA_SUPERIOR_PX = 130;
/** Aire entre un pin (44 px de lado) y el borde superior de la hoja. */
const AIRE_SOBRE_HOJA_PX = 36;

export function MapPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Map<string, Marker>>(new Map());
  const meMarkerRef = useRef<Marker | null>(null);
  const applyLayerRef = useRef<((layer: MapLayer) => void) | null>(null);

  // el mapa también como estado, no solo como ref: los controles de zoom tienen
  // que volver a pintarse cuando cambia el nivel para deshabilitarse en los topes
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [myPosition, setMyPosition] = useState<[number, number] | null>(null);
  // 'desconocido' mientras no se sabe, o si el navegador no expone permissions
  const [permiso, setPermiso] = useState<PermissionState | 'desconocido'>('desconocido');
  const [avisoUbicacionCerrado, setAvisoUbicacionCerrado] = useState(false);
  const [layer, setLayer] = useState<MapLayer>('satelite');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hiddenDifficulty, setHiddenDifficulty] = useState<Set<Difficulty>>(new Set());
  const [place, setPlace] = useState<Place | null>(null);
  const [radiusM, setRadiusM] = useState(SEARCH_RADIUS_M);
  const [selected, setSelected] = useState<CircuitSummary | null>(null);
  const hojaRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const ultimoAbierto = useRef<string | null>(null);
  // el buscador ya encuadra con su propio padding: ese caso no necesita el desplazamiento de abajo
  const yaEncuadrado = useRef(false);
  const arrastre = useArrastrarParaCerrar(hojaRef, () => setSelected(null));

  // tocar un pin es el paso previo a abrir la ficha: se adelanta su descarga
  // para que "Ver ficha" no espere al chunk
  useEffect(() => {
    if (selected) void cargarFicha();
  }, [selected]);
  const [pedirCuenta, setPedirCuenta] = useState<{ motivo?: string; irA?: string } | null>(null);
  const [verTour, setVerTour] = useState(false);
  const slugAbierto = selected?.slug ?? null;
  const toast = useToast();
  const L = useLeaflet();
  const session = useSession();
  const navigate = useNavigate();

  // ponytail: una sola consulta con todos los publicados (tope 200 del server) y
  // el filtrado en memoria. Cuando haya más circuitos que ese tope, pasar a
  // consultar por el bbox del viewport (el ST_DWithin de la API ya está listo).
  const { data: allCircuits, isPending, isError, refetch } = useCircuits({});
  const despertando = useSlowRequest(isPending);

  const origin = place?.lonLat ?? myPosition;

  const circuits = useMemo(() => {
    if (!allCircuits) return [];
    const list = allCircuits
      .filter((c) => !hidden.has(c.discipline) && !hiddenDifficulty.has(c.difficulty))
      .map((c) => ({
        circuit: c,
        away: origin
          ? distanceM(origin, [c.startPoint.coordinates[0], c.startPoint.coordinates[1]])
          : null,
      }));
    const inRange = place ? list.filter((i) => i.away !== null && i.away <= radiusM) : list;
    return inRange.sort((a, b) => (a.away ?? 0) - (b.away ?? 0));
  }, [allCircuits, hidden, hiddenDifficulty, origin, place, radiusM]);

  // mapa, recién cuando Leaflet terminó de cargar
  useEffect(() => {
    if (!L) return;
    const map = L.map(containerRef.current!, MAP_OPTIONS);
    // Encuadre inicial fijo sobre la zona donde están los circuitos, sin esperar
    // a la API: así los tiles empiezan a bajar en el primer instante. Si después
    // resulta que algún circuito queda afuera, el efecto de abajo reencuadra.
    map.setView(LA_RIOJA, 9);
    applyLayerRef.current = createBaseLayers(L, map, layer);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    setMap(map);
    return () => {
      map.remove();
      mapRef.current = null;
      setMap(null);
      markersRef.current.clear();
      meMarkerRef.current = null;
      applyLayerRef.current = null;
    };
  }, [L]);

  useEffect(() => {
    applyLayerRef.current?.(layer);
  }, [layer, L]);

  /**
   * Reencuadre solo si hace falta: si con el encuadre inicial ya se ven todos los
   * circuitos, no se toca nada y los tiles que se están bajando siguen sirviendo.
   * Corre una vez; después manda lo que haga la persona (buscar, ubicarse).
   */
  const encuadrado = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !L || encuadrado.current || myPosition || place) return;
    if (!allCircuits || allCircuits.length === 0) return;
    encuadrado.current = true;
    const puntos = allCircuits.map(
      (c) => [c.startPoint.coordinates[1], c.startPoint.coordinates[0]] as [number, number],
    );
    const bounds = L.latLngBounds(puntos);
    if (map.getBounds().contains(bounds)) return;
    // maxZoom: con un solo circuito, ajustar a su punto dejaría el mapa pegado
    // al suelo y sin contexto de dónde queda eso
    map.fitBounds(bounds, { ...FIT_OPTIONS, maxZoom: 11, animate: false });
  }, [allCircuits, L, myPosition, place]);

  function locateMe(fromButton = false) {
    if (!navigator.geolocation) {
      if (fromButton) toast('Tu navegador no permite compartir la ubicación.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lonLat: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        setMyPosition(lonLat);
        // si llegó una posición, el permiso está dado: el aviso ya no hace falta
        setPermiso('granted');
        setPlace(null);
        const map = mapRef.current;
        if (!map || !L) return;
        map.setView([lonLat[1], lonLat[0]], 11);
        if (meMarkerRef.current) {
          meMarkerRef.current.setLatLng([lonLat[1], lonLat[0]]);
        } else {
          meMarkerRef.current = L.marker([lonLat[1], lonLat[0]], {
            icon: L.divIcon({
              className: '',
              // el punto de "acá estoy" usa el color de acción: es la única marca
              // del mapa que habla de la persona y no de un circuito
              html: '<div class="h-4 w-4 rounded-full border-2 border-white bg-brand-500 shadow-md"></div>',
              iconSize: [16, 16],
              iconAnchor: [8, 8],
            }),
            // ver el comentario del punto de partida en CircuitPage: sin
            // `keyboard: false` Leaflet deja un botón sin nombre tabulable
            interactive: false,
            keyboard: false,
          }).addTo(map);
        }
      },
      (err) => {
        // PERMISSION_DENIED: no es un fallo pasajero, no tiene sentido reintentar
        if (err.code === err.PERMISSION_DENIED) setPermiso('denied');
        else if (fromButton) {
          toast('No pudimos obtener tu ubicación. Probá de nuevo en un rato.');
        }
      },
      // alta precisión: usa el GPS del teléfono, que es donde importa
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  /*
   * Preguntar por el permiso antes de pedirlo.
   *
   * Antes se llamaba a getCurrentPosition apenas cargaba el mapa: si la persona
   * denegaba, o dejaba el cartel del navegador sin contestar hasta que vencía el
   * timeout de 15 s, no aparecía absolutamente nada. El mapa se quedaba en La Rioja
   * y el "cerca mío" no andaba, sin ninguna explicación.
   *
   * `navigator.permissions` no existe en Safari viejo: ahí se pide como siempre.
   */
  useEffect(() => {
    if (!L) return;
    if (!navigator.permissions) {
      locateMe();
      return;
    }
    let vigente = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((estado) => {
        if (!vigente) return;
        setPermiso(estado.state);
        if (estado.state === 'granted') locateMe();
      })
      .catch(() => {
        if (vigente) locateMe();
      });
    return () => {
      vigente = false;
    };
  }, [L]);

  useMapaMarcadores(L, mapRef, markersRef, circuits, setSelected);

  /*
   * Con la hoja abierta, el pin tiene que quedar a la vista por encima de ella. Un
   * toque en un pin no mueve el mapa (`autoPanOnFocus: false`), así que un pin en la
   * mitad de abajo quedaba tapado justo al tocarlo. Se mide con la hoja ya dibujada
   * y se corre el mapa solo lo necesario, sin animar si se pidió menos movimiento.
   */
  useEffect(() => {
    if (!selected) return;
    if (yaEncuadrado.current) {
      yaEncuadrado.current = false;
      return;
    }
    const map = mapRef.current;
    const hoja = hojaRef.current;
    if (!map || !hoja) return;
    const [lon, lat] = selected.startPoint.coordinates;
    const y = map.latLngToContainerPoint([lat, lon]).y;
    const piso = Math.max(
      BARRA_SUPERIOR_PX,
      map.getSize().y - hoja.offsetHeight - AIRE_SOBRE_HOJA_PX,
    );
    const dy = Math.min(Math.max(y, BARRA_SUPERIOR_PX), piso) - y;
    if (dy === 0) return;
    const sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // panBy desplaza la vista: para bajar el pin `dy` px hay que correrla `-dy`
    map.panBy([0, -dy], { animate: !sinMovimiento });
  }, [slugAbierto]);

  // resaltar el pin del circuito abierto
  useEffect(() => {
    for (const [slug, marker] of markersRef.current) {
      const el = marker.getElement();
      if (el) setPinSelected(el, slug === selected?.slug);
    }
  }, [selected, circuits]);

  /*
   * Foco de la hoja: al abrir va al título, así un lector de pantalla anuncia el
   * circuito y Escape funciona sin tener que tabular hasta la hoja; al cerrar vuelve
   * al pin que la abrió. Solo si el foco quedó "en ningún lado" (la hoja se llevó el
   * que tenía): si la persona ya estaba escribiendo en el buscador, no se le roba.
   * Y solo si el pin sigue en el DOM: al ocultar su disciplina se redibuja sin él.
   */
  useEffect(() => {
    const anterior = ultimoAbierto.current;
    ultimoAbierto.current = slugAbierto;
    if (slugAbierto) {
      tituloRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!anterior) return;
    const pin = markersRef.current.get(anterior)?.getElement();
    const sinFoco = !document.activeElement || document.activeElement === document.body;
    if (pin?.isConnected && sinFoco) pin.focus({ preventScroll: true });
  }, [slugAbierto]);

  // Escape cierra la hoja, salvo que haya un modal o el recorrido encima: ellos
  // también escuchan Escape y ese toque es para cerrar el de arriba, no los dos
  useEffect(() => {
    if (!slugAbierto || pedirCuenta || verTour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setSelected(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [slugAbierto, pedirCuenta, verTour]);

  useEffect(() => {
    if (isError) toast('No se pudieron cargar los circuitos. Reintentá en un momento.');
  }, [isError, toast]);

  /*
   * El recorrido espera a que los pines estén dibujados. Si arrancara antes, el
   * paso que señala un pin no encontraría su elemento y se saltearía justo el que
   * explica lo más importante del mapa.
   */
  useEffect(() => {
    if (isPending || !tourPendiente('mapa')) return;
    const id = setTimeout(() => setVerTour(true), 600);
    return () => clearTimeout(id);
  }, [isPending, circuits.length]);

  function selectPlace(next: Place) {
    setPlace(next);
    setRadiusM(SEARCH_RADIUS_M);
    setSelected(null);
    mapRef.current?.fitBounds(latLngBoundsAround(next.lonLat, SEARCH_RADIUS_M), FIT_OPTIONS);
  }

  /**
   * Elegir un circuito en el buscador: lo centra y abre su hoja. A diferencia de
   * elegir un lugar, no filtra por radio. Si algo lo estaba escondiendo (su
   * disciplina o su dificultad apagadas, o un lugar buscado que lo deja afuera del
   * radio) se levanta ese filtro: abrir la hoja de un circuito sin pin en el mapa
   * no tiene sentido.
   */
  function selectCircuit(circuit: CircuitSummary) {
    if (hidden.has(circuit.discipline)) {
      const next = new Set(hidden);
      next.delete(circuit.discipline);
      setHidden(next);
    }
    if (hiddenDifficulty.has(circuit.difficulty)) {
      const next = new Set(hiddenDifficulty);
      next.delete(circuit.difficulty);
      setHiddenDifficulty(next);
    }
    const [lon, lat] = circuit.startPoint.coordinates;
    if (place && distanceM(place.lonLat, [lon, lat]) > radiusM) {
      setPlace(null);
      setRadiusM(SEARCH_RADIUS_M);
    }
    // si ya estaba abierta, la hoja no cambia y el efecto de arriba no corre
    yaEncuadrado.current = selected?.slug !== circuit.slug;
    setSelected(circuit);
    mapRef.current?.fitBounds(
      latLngBoundsAround([lon, lat], CIRCUIT_FOCUS_RADIUS_M),
      FIT_CIRCUIT_OPTIONS,
    );
  }

  function clearPlace() {
    setPlace(null);
    setRadiusM(SEARCH_RADIUS_M);
    mapRef.current?.fitBounds(LA_RIOJA_BOUNDS, FIT_OPTIONS);
  }

  const selectedAway = circuits.find((i) => i.circuit.slug === selected?.slug)?.away ?? null;

  return (
    <main className="relative h-full">
      <h1 className="sr-only">Circuitos Argentinos — mapa de circuitos off-road</h1>
      <div
        ref={containerRef}
        className="h-full w-full bg-stone-800"
        aria-label="Mapa de circuitos"
      />

      {/* z-[600], por encima de los controles (z-[500]): el backdrop-filter encierra el
          z-index del menú de dificultad y del desplegable del buscador dentro de este panel */}
      {/* panel flotante: buscador y cuenta arriba, filtros y resultado debajo */}
      <div className="absolute top-3 left-1/2 z-[600] flex w-[95%] max-w-xl -translate-x-1/2 flex-col gap-2">
        {/*
          El z-index va explícito acá y en la fila de chips de abajo, y no se puede
          sacar: `flotante` usa `backdrop-blur`, y `backdrop-filter` CREA UN CONTEXTO
          DE APILADO. Eso encierra el z-index del desplegable de resultados dentro de
          esta cápsula, así que dejaba de competir con los chips; como los chips vienen
          después en el DOM y también tienen backdrop-filter, se pintaban encima y
          tapaban la lista. Con z-index propio, el orden deja de depender del DOM.
        */}
        <div
          data-tour="buscador"
          className="flotante relative z-20 flex items-center gap-2 rounded-2xl p-1.5 sm:p-2"
        >
          <PlaceSearch
            selected={place}
            circuits={allCircuits ?? []}
            onSelect={selectPlace}
            onSelectCircuit={selectCircuit}
            onClear={clearPlace}
          />
          {/*
            El resultado del filtro vive dentro de la barra y no en una píldora aparte:
            es la respuesta a "¿hizo algo lo que toqué?", y como dato depende del
            buscador y de los chips, no es un elemento más que compita con ellos.
          */}
          {!isPending && (
            <span
              aria-live="polite"
              className="shrink-0 border-l border-white/15 py-0.5 pl-2.5 text-[11px] leading-[1.15] font-semibold text-white/75"
            >
              <span className="block text-sm text-white tabular-nums">{circuits.length}</span>
              {circuits.length === 1 ? 'circuito' : 'circuitos'}
              {place && (
                <span className="sr-only">{` a ${Math.round(radiusM / 1000)} km de ${place.name}`}</span>
              )}
            </span>
          )}
          <AccountButton onPedirCuenta={() => setPedirCuenta({})} />
        </div>

        {/*
          Una sola fila. Las tres disciplinas se desplazan hacia el costado cuando no
          entran; "Dificultad" queda fija a la derecha, fuera del contenedor con
          scroll, porque un `overflow-x` recorta también por arriba y por abajo y le
          cortaría el menú, que se abre hacia abajo con posición absoluta. El `py-1`
          con `-my-1` deja lugar al aro y a la sombra de los chips sin sumar altura.
        */}
        <div className="relative z-10 flex items-center gap-1.5">
          <div
            data-tour="chips"
            className="-my-1 flex min-w-0 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
            role="group"
            aria-label="Filtrar por disciplina"
          >
            {DISCIPLINES.map((d) => (
              <DisciplineChip
                key={d.slug}
                nombre={d.name}
                color={DISCIPLINE_COLOR[d.slug]!}
                activo={!hidden.has(d.slug)}
                onToggle={() => {
                  const next = new Set(hidden);
                  if (next.has(d.slug)) next.delete(d.slug);
                  else next.add(d.slug);
                  setHidden(next);
                  // la hoja de un circuito que acaba de desaparecer del mapa no tiene
                  // a qué referirse
                  if (selected?.discipline === d.slug && next.has(d.slug)) setSelected(null);
                }}
              />
            ))}
          </div>
          <FiltroDificultad
            ocultas={hiddenDifficulty}
            onChange={(next) => {
              setHiddenDifficulty(next);
              // igual que con las disciplinas: la hoja de un circuito que acaba de
              // desaparecer del mapa no tiene a qué referirse
              if (selected && next.has(selected.difficulty)) setSelected(null);
            }}
          />
        </div>
      </div>

      <MapControls
        map={map}
        layer={layer}
        onLayerChange={setLayer}
        onLocate={() => locateMe(true)}
        ubicacionBloqueada={permiso === 'denied'}
        onAyuda={() => {
          reabrirTour('mapa');
          setVerTour(true);
        }}
      />

      {/*
        Por qué pedimos la ubicación, antes de pedirla. Un permiso que salta solo y
        sin contexto se deniega de entrada, y una vez denegado el navegador no
        vuelve a preguntar: hay que ir a la configuración del sitio a mano.

        No tapa el mapa ni exige contestar: se puede ignorar y seguir usando todo.
      */}
      {!isPending &&
        !isError &&
        !avisoUbicacionCerrado &&
        permiso !== 'granted' &&
        permiso !== 'desconocido' && (
          <AvisoUbicacion
            permiso={permiso}
            onUsar={() => locateMe(true)}
            onCerrar={() => setAvisoUbicacionCerrado(true)}
          />
        )}

      {/*
        El mapa ocupa la pantalla entera, así que no hay "abajo de todo" donde poner
        un pie: va en la esquina opuesta a la atribución de Leaflet y en su mismo
        z-400, para que se lea como cromo del mapa y no como interfaz.

        Va en cápsula `flotante` y no como texto suelto por lo mismo que la
        atribución: sobre el arenal claro de Chilecito, un texto blanco al 40 % es
        directamente ilegible. El z-400 explícito convive con el z-600 de la hoja
        del circuito, que es lo que exige el contexto de apilado del backdrop-blur.

        Va levantado 1,5rem porque en teléfono la atribución ocupa todo el ancho de
        la última franja, y taparla no es una opción: es la licencia de los tiles.

        Desde que "Sumá tu circuito" dejó de ser un enlace más de la fila, la
        esquina es una columna: la pastilla arriba, la letra chica debajo. El
        `max-w-[58%]` pasó a este contenedor —sigue siendo el ancho que deja libre
        la atribución— y el z-400 también, así que las dos cosas se apilan igual que
        antes respecto de la hoja del circuito.
      */}
      <div className="absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-2 z-[400] flex max-w-[58%] flex-col items-start gap-2">
        <BotonProponer />
        {/*
          En teléfono el pie no se dibuja sobre el mapa: Términos, Privacidad y
          Contacto se alcanzan desde el menú de cuenta, el registro y la ficha.
        */}
        <div className="max-sm:hidden">
          <PieSitio
            accion={false}
            className="flotante rounded-lg px-2.5 py-1.5 text-[10px] text-white/70"
          />
        </div>
      </div>

      {isPending && (
        <p className="hoja flotante absolute top-1/2 left-1/2 z-[500] max-w-[85%] -translate-x-1/2 rounded-full px-4 py-2.5 text-center text-sm font-medium">
          {despertando ? 'Despertando el servidor, puede tardar un minuto…' : 'Cargando circuitos…'}
        </p>
      )}

      {/*
        Los dos casos que antes dejaban un mapa mudo: la API no responde, o todavía
        no hay nada cargado. El toast de error se iba a los cuatro segundos y quien
        llegaba después quedaba mirando un mapa vacío sin saber si buscó mal o si el
        sitio está roto.
      */}
      {isError && <ErrorCircuitos onReintentar={() => refetch()} />}

      {!isPending && !isError && (allCircuits?.length ?? 0) === 0 && <SinCircuitos />}

      {/* sin resultados dentro del radio buscado */}
      {place && !isPending && !isError && circuits.length === 0 && (
        <div
          className={`hoja flotante absolute ${PANEL_SOBRE_EL_PIE} left-1/2 z-[500] w-[90%] max-w-sm -translate-x-1/2 rounded-2xl p-4 text-center`}
        >
          <p className="mb-3 text-sm text-white/80">
            No hay circuitos a menos de {Math.round(radiusM / 1000)} km de{' '}
            <strong className="font-semibold text-white">{place.name}</strong>.
          </p>
          {radiusM < WIDE_RADIUS_M ? (
            <Button
              variante="primary"
              ancho
              onClick={() => {
                setRadiusM(WIDE_RADIUS_M);
                mapRef.current?.fitBounds(
                  latLngBoundsAround(place.lonLat, WIDE_RADIUS_M),
                  FIT_OPTIONS,
                );
              }}
            >
              Ampliar a {WIDE_RADIUS_M / 1000} km
            </Button>
          ) : (
            <Button variante="primary" ancho onClick={clearPlace}>
              Ver todos los circuitos
            </Button>
          )}
        </div>
      )}

      {/* bottom sheet del circuito seleccionado */}
      {selected && (
        <HojaCircuito
          selected={selected}
          selectedAway={selectedAway}
          place={place}
          conSesion={!!session}
          hojaRef={hojaRef}
          tituloRef={tituloRef}
          arrastre={arrastre}
          onClose={() => setSelected(null)}
          onPedirCuenta={setPedirCuenta}
        />
      )}

      {verTour && (
        <Tour
          etiqueta="Cómo se usa el mapa"
          pasos={PASOS_MAPA}
          onCerrar={() => {
            marcarTourVisto('mapa');
            setVerTour(false);
          }}
        />
      )}

      {pedirCuenta && (
        <AuthModal
          motivo={pedirCuenta.motivo}
          onClose={() => setPedirCuenta(null)}
          onListo={() => {
            const destino = pedirCuenta.irA;
            setPedirCuenta(null);
            if (destino) navigate(destino);
          }}
        />
      )}
    </main>
  );
}
