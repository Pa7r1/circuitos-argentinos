import type { CircuitSummary } from '@circuitos/shared';
import { DISCIPLINES } from '@circuitos/shared';
import type { RefObject } from 'react';
import { Button, ButtonLink } from '../../components/Button';
import {
  ACCESS_LABEL,
  DIFFICULTY_LABEL,
  DIFFICULTY_TEXT,
  DISCIPLINE_COLOR,
  formatDistanceAway,
  formatKm,
} from '../../lib/format';
import { API_URL } from '../../lib/api';
import type { Place } from '../../lib/geocode';
import type { useArrastrarParaCerrar } from '../../lib/use-arrastrar-para-cerrar';

/** Bottom sheet del circuito seleccionado. */
export function HojaCircuito({
  selected,
  selectedAway,
  place,
  conSesion,
  hojaRef,
  tituloRef,
  arrastre,
  onClose,
  onPedirCuenta,
}: {
  selected: CircuitSummary;
  selectedAway: number | null;
  place: Place | null;
  conSesion: boolean;
  hojaRef: RefObject<HTMLDivElement>;
  tituloRef: RefObject<HTMLHeadingElement>;
  arrastre: ReturnType<typeof useArrastrarParaCerrar>;
  onClose: () => void;
  onPedirCuenta: (pedido: { motivo?: string; irA?: string }) => void;
}) {
  return (
    <div
      ref={hojaRef}
      role="dialog"
      aria-label={selected.name}
      className="hoja flotante absolute right-0 bottom-0 left-0 z-[600] mx-auto max-w-xl rounded-t-2xl px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sheet sm:bottom-4 sm:w-[95%] sm:rounded-2xl"
    >
      {/*
        Tirador y encabezado son el área que se agarra para arrastrar la hoja hacia
        abajo y cerrarla. El tirador dibujado mide 36x4: el área de toque es toda la
        franja, no solo la rayita.
      */}
      <div {...arrastre}>
        {/* el tirador dice "esto es una hoja que se puede cerrar" sin una palabra */}
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-9 rounded-full bg-white/25" />

        {/*
          Portada: la primera foto del circuito (su miniatura si la tiene), chica y al
          lado del título para que la hoja no sea un banner de media pantalla. El
          cuadrado está reservado desde el primer cuadro: la hoja no salta cuando la
          imagen termina de bajar. Sin foto, el título ocupa todo el ancho.
        */}
        <div className="mb-2 flex items-start gap-3">
          {selected.coverUrl !== null && (
            <div className="aspect-square size-16 shrink-0 overflow-hidden rounded-xl bg-white/5">
              <img
                src={`${API_URL}${selected.coverUrl}`}
                alt={selected.name}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            {/* la disciplina y el lugar van arriba y chicos: son el contexto, no el dato */}
            <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-white/60 uppercase">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: DISCIPLINE_COLOR[selected.discipline] }}
                aria-hidden="true"
              />
              {DISCIPLINES.find((d) => d.slug === selected.discipline)?.name}
              {selected.locality ? ` · ${selected.locality}` : ''}
            </p>
            <h2
              ref={tituloRef}
              tabIndex={-1}
              className="titulo line-clamp-2 text-lg leading-tight text-white outline-none"
            >
              {selected.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="-mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-white/60 transition-colors duration-[var(--duracion-rapida)] hover:bg-white/12 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>

      {/*
        Tres datos como datos y no como tres píldoras iguales. Cuando todo tiene
        la misma forma y el mismo peso, nada se lee primero y la tarjeta parece
        un formulario. Acá el valor va grande y la etiqueta chica debajo.
      */}
      <dl
        className={`mb-2 grid gap-2 border-y border-white/10 py-2 ${
          selectedAway !== null ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <div>
          <dd className="text-lg leading-tight font-bold text-white tabular-nums">
            {formatKm(selected.distanceM)}
          </dd>
          <dt className="text-[11px] text-white/50">Recorrido</dt>
        </div>
        <div>
          <dd className={`text-lg leading-tight font-bold ${DIFFICULTY_TEXT[selected.difficulty]}`}>
            {DIFFICULTY_LABEL[selected.difficulty]}
          </dd>
          <dt className="text-[11px] text-white/50">Dificultad</dt>
        </div>
        {/*
          La distancia hasta el circuito solo existe si sabemos desde dónde: con
          el permiso de ubicación denegado y sin búsqueda, esta columna quedaba
          con un guion y una etiqueta suelta. Un dato vacío ocupa lugar y no
          informa: mejor que la grilla pase a dos columnas.
        */}
        {selectedAway !== null && (
          <div>
            <dd className="text-lg leading-tight font-bold text-white">
              {formatDistanceAway(selectedAway).replace('a ', '')}
            </dd>
            <dt className="truncate text-[11px] text-white/50">
              {place ? `de ${place.name}` : 'De tu ubicación'}
            </dt>
          </div>
        )}
      </dl>
      {/* el acceso condiciona si el viaje se puede hacer: va antes de la acción */}
      <p
        className={`mb-2 flex items-center gap-1.5 text-sm ${
          selected.accessType === 'libre' ? 'text-white/70' : 'text-amber-300'
        }`}
      >
        <span aria-hidden="true">{selected.accessType === 'libre' ? '✓' : '⚠'}</span>
        {ACCESS_LABEL[selected.accessType]}
      </p>

      {conSesion ? (
        <ButtonLink
          to={`/circuitos/${selected.slug}`}
          variante="primary"
          tamano="lg"
          ancho
          viewTransition
        >
          Ver circuito
        </ButtonLink>
      ) : (
        <Button
          variante="primary"
          tamano="lg"
          ancho
          onClick={() =>
            onPedirCuenta({
              motivo:
                'Creá tu cuenta para ver el trazado completo, los accesos, los horarios y descargar el GPX.',
              irA: `/circuitos/${selected.slug}`,
            })
          }
        >
          Ver circuito
        </Button>
      )}
    </div>
  );
}
