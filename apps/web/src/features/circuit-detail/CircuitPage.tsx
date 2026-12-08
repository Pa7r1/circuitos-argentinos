import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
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
import { ButtonLink } from '../../components/Button';
import { CompartirModal } from '../../components/CompartirModal';
import { textoCompartir } from '../../lib/compartir';
import { ExternalMapEmbed } from '../../components/ExternalMapEmbed';
import { PieSitio } from '../../components/PieSitio';
import { useCircuitDetail } from '../../lib/queries';
import { useSession } from '../../lib/use-session';
import { useSlowRequest } from '../../lib/use-slow-request';
import { useToast } from '../../components/Toast';
import { AuthModal } from '../auth/AuthModal';
import { Tour } from '../../components/Tour';
import { marcarTourVisto, tourPendiente } from '../../lib/tour-visto';
import { PASOS_FICHA } from './pasos-tour';
import { Acciones } from './Acciones';
import { Dato } from './Dato';
import { DetailSkeleton } from './DetailSkeleton';
import { Peaje } from './Peaje';
import { TrackMap } from './TrackMap';
import { VisorFoto } from './VisorFoto';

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
          viewTransition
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
