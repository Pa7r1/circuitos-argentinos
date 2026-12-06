import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { CircuitDetail, GeoJsonLineString } from '@circuitos/shared';
import { DISCIPLINES } from '@circuitos/shared';
import {
  ACCESS_LABEL,
  DAY_LABEL,
  DIFFICULTY_BADGE,
  DIFFICULTY_LABEL,
  DISCIPLINE_COLOR,
  formatKm,
} from '../../lib/format';
import { api, API_URL, RequestError } from '../../lib/api';
import { Button, ButtonLink } from '../../components/Button';
import { CompartirModal } from '../../components/CompartirModal';
import { textoCompartir } from '../../lib/compartir';
import { ExternalMapEmbed } from '../../components/ExternalMapEmbed';
import { MapLayerToggle } from '../../components/MapLayerToggle';
import { IconoCompartir, IconoDescargar } from '../../components/map-icons';
import { PieSitio } from '../../components/PieSitio';
import { TRACK_CASING, TRACK_COLOR, type MapLayer } from '../../lib/map-style';
import { useCircuitDetail } from '../../lib/queries';
import { createBaseLayers, MAP_OPTIONS, useLeaflet } from '../../lib/use-leaflet';
import { useSession } from '../../lib/use-session';
import { useSlowRequest } from '../../lib/use-slow-request';
import { useToast } from '../../components/Toast';
import { AuthModal } from '../auth/AuthModal';
import { Tour } from '../../components/Tour';
import { marcarTourVisto, tourPendiente } from '../../lib/tour-visto';
import { PASOS_FICHA } from './pasos-tour';

function TrackMap({ circuit, track }: { circuit: CircuitDetail; track: GeoJsonLineString }) {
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

/**
 * Foto ampliada.
 *
 * Antes era un div suelto que solo cerraba con clic: sin Escape, sin devolver el
 * foco y sin atraparlo, así que con teclado se podía tabular por los enlaces de la
 * página que quedaba tapada abajo. Todo eso ya estaba resuelto en `Modal`; lo que
 * faltaba era que este visor lo usara en vez de reimplementarlo a medias.
 */
function VisorFoto({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      previo?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fondo-modal fixed inset-0 z-[1000] flex items-center justify-center bg-black/92 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
    >
      <img
        src={src}
        alt=""
        className="panel-modal max-h-full max-w-full rounded-lg object-contain"
      />
      <button
        onClick={onClose}
        autoFocus
        aria-label="Cerrar la foto"
        className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white backdrop-blur transition-colors duration-[var(--duracion-rapida)] hover:bg-white/30"
      >
        ✕
      </button>
    </div>
  );
}

/** Esqueleto con la misma forma que la ficha, para que al cargar nada se mueva. */
function DetailSkeleton({ despertando }: { despertando: boolean }) {
  return (
    <div className="min-h-full" aria-busy="true" aria-label="Cargando circuito">
      <div className="skeleton h-72 w-full rounded-none sm:h-96 lg:h-[30rem]" />
      <div className="mx-auto max-w-6xl px-4 pt-5 lg:pt-8">
        <div className="skeleton mb-2 h-4 w-24" />
        <div className="skeleton mb-2 h-9 w-2/3" />
        <div className="skeleton h-4 w-40" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
        <div className="skeleton h-40 w-full rounded-xl" />
        <div className="skeleton order-first h-56 w-full rounded-xl lg:order-none" />
      </div>
      {despertando && (
        <p className="px-4 text-center text-sm text-white/65">
          Despertando el servidor, puede tardar un minuto…
        </p>
      )}
    </div>
  );
}

/** Invitación a registrarse cuando alguien abre el enlace sin cuenta. */
function Peaje({ onEntrar }: { onEntrar: () => void }) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
      <div className="tarjeta p-6 text-center">
        <h1 className="mb-2 titulo text-2xl">Creá tu cuenta para ver este circuito</h1>
        <p className="mb-5 text-white/70">El mapa es libre. Con tu cuenta, además, vas a poder:</p>
        {/* qué gana la persona, en concreto: el registro se justifica solo */}
        <ul className="mb-6 space-y-2 text-left text-sm text-white/80">
          {[
            'Ver el trazado completo sobre la foto satelital',
            'Saber cómo se entra y en qué horarios',
            'Descargar el GPX para tu GPS, Strava o Wikiloc',
          ].map((texto) => (
            <li key={texto} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-brand-400">
                ✓
              </span>
              {texto}
            </li>
          ))}
        </ul>
        <Button variante="primary" tamano="lg" ancho onClick={onEntrar}>
          Crear cuenta o ingresar
        </Button>
      </div>
      <Link
        to="/"
        className="mt-4 py-2 text-center text-sm font-medium text-white/65 hover:text-white"
      >
        ← Volver al mapa
      </Link>
      {/* acá se le pide a alguien que se registre: los términos que va a aceptar
          tienen que estar a un toque */}
      <PieSitio className="mt-6 justify-center text-xs text-white/50" />
    </main>
  );
}

export function CircuitPage() {
  const { slug } = useParams<{ slug: string }>();
  const session = useSession();
  const toast = useToast();
  const [pedirCuenta, setPedirCuenta] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [verTour, setVerTour] = useState(false);
  const { data: circuit, isPending, isError, error } = useCircuitDetail(slug!);
  const despertando = useSlowRequest(isPending);

  /*
   * Quien llega desde un enlace compartido no ve el recorrido guiado.
   *
   * Su primer contacto con el sitio es este circuito, que es justo lo que vino a
   * mirar: un tutorial encima es lo que hace cerrar la pestaña. Al que llega desde
   * el mapa sí se le muestra, porque ahí ya está recorriendo la app.
   *
   * `key === 'default'` es como react-router marca la primera entrada del
   * historial; si se navegó desde el mapa, la key es otra.
   */
  const entradaDirecta = useLocation().key === 'default';

  /*
   * El recorrido de la ficha espera a que el circuito esté cargado: antes de eso no
   * existen ni el trazado ni los botones que explica. El hook va antes de cualquier
   * `return` condicional, que es la regla de los hooks.
   */
  useEffect(() => {
    if (!circuit || !tourPendiente('ficha') || entradaDirecta) return;
    const id = setTimeout(() => setVerTour(true), 700);
    return () => clearTimeout(id);
  }, [circuit, entradaDirecta]);

  const sinSesion = !session || (error instanceof RequestError && error.statusCode === 401);
  if (sinSesion) {
    return (
      <>
        <Peaje onEntrar={() => setPedirCuenta(true)} />
        {pedirCuenta && (
          <AuthModal
            motivo="Con tu cuenta vas a poder ver el trazado completo y descargar el GPX."
            onClose={() => setPedirCuenta(false)}
            onListo={() => setPedirCuenta(false)}
          />
        )}
      </>
    );
  }

  if (isPending) return <DetailSkeleton despertando={despertando} />;
  if (isError || !circuit) {
    return (
      <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
        <div className="tarjeta p-6 text-center">
          <h1 className="titulo mb-2 text-xl">Circuito no encontrado</h1>
          <p className="mb-5 text-white/70">
            Puede que ya no esté publicado o que el enlace esté mal escrito.
          </p>
          <ButtonLink to="/" variante="primary" tamano="lg" ancho>
            Volver al mapa
          </ButtonLink>
        </div>
      </main>
    );
  }

  const [lon, lat] = circuit.startPoint.coordinates;
  // geo: abre la app de mapas nativa en el teléfono; en desktop, Google Maps
  const isTouch = 'ontouchstart' in window;
  const directionsUrl = isTouch
    ? `geo:${lat},${lon}?q=${lat},${lon}(${encodeURIComponent(circuit.name)})`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  /*
   * El color lo decide el tipo de acceso y nada más.
   *
   * Antes cualquier nota lo teñía de ámbar, así que un circuito de entrada libre
   * con una aclaración buena ("tranquera abierta todo el año") se mostraba con el
   * color y el signo de advertencia de uno que pide permiso. El acceso es el dato
   * que define si el viaje se puede hacer: teñirlo de alarma sin motivo es
   * desaconsejar un circuito al que se puede ir.
   */
  const accesoRestringido = circuit.accessType !== 'libre';

  const descargarGpx = async () => {
    try {
      const blob = await api.downloadGpx(circuit.slug);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${circuit.slug}.gpx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Este circuito todavía no tiene archivo GPX para descargar.');
    }
  };

  /*
   * Antes esto llamaba directo a `navigator.share`, y en escritorio —donde esa API
   * no existe— se limitaba a copiar el enlace: la persona apretaba compartir y no
   * pasaba nada visible. Ahora abre un menú con las apps a la vista, que en el
   * teléfono sigue ofreciendo la hoja nativa del sistema.
   */
  const compartir = () => setCompartiendo(true);

  return (
    /*
      pb-28 en teléfono deja lugar para la barra de acciones fija; sin eso, el
      último bloque de contenido queda debajo de la barra y no se puede leer.
    */
    <main className="min-h-full pb-28 lg:pb-12">
      {/* trazado propio si vino de un GPX; si no, el recorrido publicado en otra app */}
      <div className="relative">
        {circuit.track ? (
          <TrackMap circuit={circuit} track={circuit.track} />
        ) : (
          circuit.externalMapUrl && (
            <div className="mx-auto max-w-5xl px-4 pt-4">
              <ExternalMapEmbed url={circuit.externalMapUrl} />
            </div>
          )
        )}

        {/*
          El volver flota sobre el mapa, igual que los controles del mapa principal:
          encadena con la pantalla de la que venís y recupera el alto que ocupaba una
          barra blanca que no hacía nada más que eso.
        */}
        <Link
          to="/"
          className="flotante absolute top-3 left-3 z-[500] inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors duration-[var(--duracion-rapida)] ease-suave hover:bg-white/12 motion-safe:active:scale-[0.97]"
        >
          <span aria-hidden="true">←</span> Volver al mapa
        </Link>
      </div>

      {/*
        Dos columnas en escritorio y una en teléfono. Antes era una columna de 672 px
        centrada en un monitor de 1440: media pantalla vacía a los lados, el mapa chico
        y las acciones perdiéndose apenas se bajaba.
      */}
      {/*
        El encabezado va FUERA de la grilla. Adentro, con el aside en `order-first`
        para que en teléfono los datos quedaran antes del contenido, terminaba
        apareciendo la tabla de kilómetros ANTES del nombre del circuito: primero hay
        que saber qué estás mirando y después cuánto mide.
      */}
      <header className="mx-auto max-w-6xl px-4 pt-5 lg:pt-8">
        <p className="mb-1 flex items-center gap-2 text-sm font-semibold tracking-[0.06em] text-white/60 uppercase">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: DISCIPLINE_COLOR[circuit.discipline] }}
          />
          {DISCIPLINES.find((d) => d.slug === circuit.discipline)?.name}
        </p>
        <h1 className="titulo text-3xl lg:text-4xl">{circuit.name}</h1>
        <p className="mt-1.5 text-white/65">
          {circuit.locality ? `${circuit.locality}, ` : ''}
          {circuit.provinceName}
        </p>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8 lg:py-6">
        <div className="min-w-0">
          {/* si el circuito tiene trazado propio y además enlace, van los dos */}
          {circuit.track && circuit.externalMapUrl && (
            <section className="mb-8">
              <h2 className="titulo mb-3 text-lg">Recorrido en video</h2>
              <ExternalMapEmbed url={circuit.externalMapUrl} />
            </section>
          )}

          {circuit.description && (
            <section className="tarjeta mb-6 p-5">
              <h2 className="titulo mb-2 text-lg">Sobre el circuito</h2>
              <p className="whitespace-pre-line text-white/80">{circuit.description}</p>
            </section>
          )}

          {circuit.schedules.length > 0 && (
            <section className="tarjeta mb-6 p-5">
              <h2 className="titulo mb-3 text-lg">Horarios</h2>
              <table className="w-full text-sm">
                <thead className="sr-only">
                  <tr>
                    <th>Día</th>
                    <th>Horario</th>
                    <th>Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {circuit.schedules.map((s, i) => (
                    <tr key={i} className="border-b border-white/8 last:border-0">
                      <td className="py-2.5 font-medium text-white/90">{DAY_LABEL[s.dayOfWeek]}</td>
                      <td className="py-2.5 text-right tabular-nums sm:text-left">
                        {s.opens && s.closes ? `${s.opens} a ${s.closes}` : 'Consultar'}
                      </td>
                      <td className="py-2.5 text-right text-white/55">{s.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {circuit.media.length > 0 && (
            <section>
              <h2 className="titulo mb-1 text-lg">Fotos del lugar</h2>
              <p className="mb-3 text-sm text-white/60">
                La entrada, el estado del terreno y las referencias para llegar.
              </p>
              {/* dos columnas en teléfono y tres en escritorio: con el ancho nuevo,
                  dos fotos quedarían enormes y con menos detalle útil por pantalla */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                {circuit.media.map((m) => (
                  <button
                    key={m.url}
                    onClick={() => setFoto(`${API_URL}${m.url}`)}
                    className="group aspect-[4/3] overflow-hidden rounded-xl bg-white/6 ring-1 ring-white/10 transition-shadow duration-[var(--duracion-media)] hover:shadow-card"
                    aria-label="Ver la foto en grande"
                  >
                    <img
                      src={`${API_URL}${m.thumbUrl ?? m.url}`}
                      alt={`Foto del circuito ${circuit.name}`}
                      loading="lazy"
                      decoding="async"
                      /*
                        Aparece fundida en vez de saltar de golpe sobre el hueco
                        gris. Se quita la clase en el DOM y no con estado: son
                        varias fotos, cada una llega cuando llega, y montar un
                        componente con `useState` por miniatura es más máquina de
                        la que el efecto necesita. `onError` también la muestra,
                        para que una foto rota no quede invisible para siempre.
                      */
                      onLoad={(e) => e.currentTarget.classList.remove('opacity-0')}
                      onError={(e) => e.currentTarget.classList.remove('opacity-0')}
                      className="h-full w-full object-cover opacity-0 transition-[opacity,transform] duration-[var(--duracion-media)] ease-suave motion-safe:group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/*
          Los datos y las acciones, juntos y pegajosos en escritorio: acompañan la
          lectura en vez de quedar arriba de todo. En teléfono es una tarjeta más,
          antes del contenido, y las acciones se repiten en la barra fija de abajo.
        */}
        <aside className="order-first lg:order-none lg:col-start-2 lg:row-start-1">
          <div data-tour="datos" className="tarjeta overflow-hidden lg:sticky lg:top-6">
            <dl className="grid grid-cols-2 divide-x divide-white/10 border-b border-white/10">
              <Dato etiqueta="Recorrido" valor={formatKm(circuit.distanceM)} />
              <Dato
                etiqueta="Desnivel"
                valor={circuit.elevationGainM !== null ? `${circuit.elevationGainM} m` : '—'}
              />
            </dl>

            <dl className="divide-y divide-white/8 px-5 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-white/55">Dificultad</dt>
                <dd
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${DIFFICULTY_BADGE[circuit.difficulty]}`}
                >
                  {DIFFICULTY_LABEL[circuit.difficulty]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-white/55">Acceso</dt>
                <dd
                  className={`text-right font-semibold ${accesoRestringido ? 'text-amber-300' : 'text-green-300'}`}
                >
                  {ACCESS_LABEL[circuit.accessType]}
                </dd>
              </div>
            </dl>

            {/* la aclaración del acceso es lo que puede arruinar el viaje: va entera.
                En ámbar solo si además el acceso está restringido; en un circuito
                libre es una indicación práctica, no una advertencia. */}
            {circuit.accessNotes && (
              <p
                className={`mx-5 mb-4 flex gap-2 rounded-xl border p-3 text-sm ${
                  accesoRestringido
                    ? 'border-amber-400/30 bg-amber-500/12 text-amber-200'
                    : 'border-white/10 bg-white/6 text-white/75'
                }`}
              >
                <span aria-hidden="true">{accesoRestringido ? '⚠' : 'ℹ'}</span>
                {circuit.accessNotes}
              </p>
            )}

            {/* en escritorio las acciones viven acá; en teléfono, en la barra fija */}
            <div className="hidden px-5 pb-5 lg:block">
              <Acciones
                directionsUrl={directionsUrl}
                hasGpx={circuit.hasGpx}
                onDescargar={descargarGpx}
                onCompartir={compartir}
              />
            </div>
          </div>
        </aside>
      </div>

      {/*
        Barra de acciones fija en teléfono. Quien está mirando las fotos y decide ir
        tenía que volver a subir hasta los botones; acá quedan siempre al alcance del
        pulgar. El padding inferior respeta el área segura del teléfono.
      */}
      <div className="flotante fixed right-0 bottom-0 left-0 z-[600] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <Acciones
          directionsUrl={directionsUrl}
          hasGpx={circuit.hasGpx}
          onDescargar={descargarGpx}
          onCompartir={compartir}
          oscuro
        />
      </div>

      {/* la barra de acciones es fija abajo: el pie necesita su propio hueco para
          no quedar debajo */}
      <PieSitio className="justify-center px-4 pt-8 pb-28 text-xs text-white/50" />

      {verTour && (
        <Tour
          etiqueta="Cómo se usa la ficha del circuito"
          pasos={PASOS_FICHA}
          onCerrar={() => {
            marcarTourVisto('ficha');
            setVerTour(false);
          }}
        />
      )}

      {foto && <VisorFoto src={foto} onClose={() => setFoto(null)} />}

      {compartiendo && (
        <CompartirModal
          nombre={circuit.name}
          texto={textoCompartir(circuit.name, circuit.locality)}
          url={window.location.href}
          onClose={() => setCompartiendo(false)}
        />
      )}
    </main>
  );
}

/** Una cifra grande con su etiqueta. */
function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs font-medium tracking-wide text-white/55 uppercase">{etiqueta}</dt>
      <dd className="titulo text-2xl tabular-nums">{valor}</dd>
    </div>
  );
}

/**
 * Las dos acciones de la ficha. Se usan en dos lugares —la tarjeta lateral en
 * escritorio y la barra fija en teléfono— y por eso viven en un componente: eran la
 * misma botonera copiada, y una copia siempre se termina desviando de la otra.
 *
 * Los tres botones no entran en un renglón en ninguno de los dos lugares. En
 * escritorio la columna deja 280 px menos el `px-5` de la tarjeta, o sea 136 px por
 * mitad; en un teléfono de 360 px, la barra fija deja 328 px. La botonera con los
 * tres textos pedía ~338 px, así que el que cedía era el que tiene el ancho
 * completo: "Cómo llegar" se partía en dos renglones.
 *
 * La salida es distinta en cada lado, porque el problema es distinto:
 * - Escritorio: dos filas. "Cómo llegar" arriba y a todo el ancho —es la acción
 *   principal, gana en jerarquía— y las dos secundarias abajo al 50/50. Sin GPX,
 *   "Compartir" se queda con la fila entera en vez de dejar un hueco.
 * - Teléfono: un solo renglón, para no engordar la barra fija, y las secundarias se
 *   quedan sin texto. Con ícono ocupan ~60 px cada una y "Cómo llegar" recupera el
 *   ancho que necesita.
 *
 * El texto de las secundarias no se dibuja en teléfono, así que el nombre accesible
 * lo tiene que dar el `aria-label`: sin él, un lector de pantalla anuncia un botón
 * sin nombre. Por eso el de GPX ahora también lo lleva, con el mismo texto que su
 * `title`.
 */
export function Acciones({
  directionsUrl,
  hasGpx,
  onDescargar,
  onCompartir,
  oscuro = false,
}: {
  directionsUrl: string;
  hasGpx: boolean;
  onDescargar: () => void;
  onCompartir: () => void;
  oscuro?: boolean;
}) {
  // clases completas y no interpoladas: Tailwind escanea texto, un fragmento armado
  // en tiempo de ejecución no genera CSS
  const secundario = oscuro ? 'text-white hover:bg-white/15' : '';

  return (
    <div data-tour="acciones" className="flex gap-2 lg:grid lg:grid-cols-2">
      <ButtonLink
        to={directionsUrl}
        variante="primary"
        tamano="lg"
        className="flex-1 lg:col-span-2"
      >
        Cómo llegar
      </ButtonLink>
      <Button
        variante={oscuro ? 'ghost' : 'secondary'}
        tamano="lg"
        onClick={onCompartir}
        className={`shrink-0 ${hasGpx ? '' : 'lg:col-span-2'} ${secundario}`}
        title="Compartir este circuito"
        aria-label="Compartir este circuito"
      >
        <span className="lg:hidden">
          <IconoCompartir />
        </span>
        <span className="hidden lg:inline">Compartir</span>
      </Button>
      {/* sin archivo no se ofrece la descarga: sería un botón que da error */}
      {hasGpx && (
        <Button
          variante={oscuro ? 'ghost' : 'secondary'}
          tamano="lg"
          onClick={onDescargar}
          className={`shrink-0 ${secundario}`}
          title="Descargar el GPX para el GPS, Strava o Wikiloc"
          aria-label="Descargar el GPX para el GPS, Strava o Wikiloc"
        >
          <span className="lg:hidden">
            <IconoDescargar />
          </span>
          <span className="hidden lg:inline">GPX</span>
        </Button>
      )}
    </div>
  );
}
