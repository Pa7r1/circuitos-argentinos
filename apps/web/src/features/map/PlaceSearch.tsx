import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { CircuitSummary } from '@circuitos/shared';
import { usePlaceSearch, type Place } from '../../lib/geocode';
import { buscarCircuitos } from './buscar-circuitos';

/** Mínimo de letras para buscar un circuito: con una sola, casi todo coincide. */
const MIN_LETRAS_CIRCUITO = 2;

const TITULO_GRUPO =
  'px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-white/65 uppercase';
const OPCION =
  'block min-h-11 w-full px-3 py-2 text-left transition-colors duration-[var(--duracion-rapida)] hover:bg-white/12';

/**
 * Buscador "Buscar en…": primero los circuitos cuyo nombre coincide (se buscan en la
 * lista que el mapa ya tiene cargada, sin pedir nada) y debajo las localidades y
 * departamentos de Argentina.
 */
export function PlaceSearch({
  selected,
  circuits = [],
  onSelect,
  onSelectCircuit,
  onClear,
}: {
  selected: Place | null;
  /** Sin circuitos (el selector de ubicación del panel y de /proponer) busca solo lugares. */
  circuits?: readonly CircuitSummary[];
  onSelect: (place: Place) => void;
  onSelectCircuit?: (circuit: CircuitSummary) => void;
  onClear: () => void;
}) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);

  // debounce: no dispara una consulta por tecla
  useEffect(() => {
    const id = setTimeout(() => setTerm(text), 300);
    return () => clearTimeout(id);
  }, [text]);

  const { data: placeList, isFetching, isError } = usePlaceSearch(term);
  const conCircuitos = onSelectCircuit !== undefined;
  const raiz = useRef<HTMLDivElement>(null);
  const idCircuitos = useId();
  const idLugares = useId();
  const idLista = useId();

  // los circuitos se buscan con lo que se escribe, sin el debounce: es memoria, no red
  const circuitHits = useMemo(
    () =>
      onSelectCircuit && text.trim().length >= MIN_LETRAS_CIRCUITO
        ? buscarCircuitos(circuits, text)
        : [],
    [circuits, onSelectCircuit, text],
  );
  const searchPlaces = term.trim().length >= 3;
  const places = placeList ?? [];
  const hayLugares = searchPlaces && places.length > 0;
  const showResults = open && (circuitHits.length > 0 || searchPlaces);
  // con circuitos en la lista hacen falta los títulos para saber qué es cada cosa
  const conTitulos = circuitHits.length > 0;

  function reset() {
    setText('');
    setTerm('');
    setOpen(false);
  }

  function choose(place: Place) {
    onSelect(place);
    reset();
  }

  function chooseCircuit(circuit: CircuitSummary) {
    onSelectCircuit?.(circuit);
    reset();
  }

  /*
   * Teclado. Los resultados son botones y se recorren con Tab, pero acá se suman las
   * flechas: bajan por la lista entera, circuitos y lugares como una sola, y subir
   * desde el primero vuelve al campo. Escape cierra el desplegable y, como el de la
   * hoja del circuito escucha el mismo Escape, se marca como atendido.
   */
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!showResults) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(raiz.current?.querySelectorAll<HTMLElement>('[data-resultado]') ?? []);
    if (items.length === 0) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') items[Math.min(i + 1, items.length - 1)]!.focus();
    else if (i <= 0) document.getElementById('place-search')?.focus();
    else items[i - 1]!.focus();
  }

  return (
    <div ref={raiz} onKeyDown={onKeyDown} className="relative flex-1">
      <label htmlFor="place-search" className="sr-only">
        {conCircuitos ? 'Buscar un circuito o una localidad' : 'Buscar en una localidad o región'}
      </label>
      <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 ring-1 ring-white/10 transition-colors duration-[var(--duracion-rapida)] focus-within:bg-white/15">
        <svg
          aria-hidden="true"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="shrink-0 text-white/60"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 4 4" />
        </svg>
        <input
          id="place-search"
          type="search"
          value={text}
          placeholder={
            selected
              ? `Buscar en ${selected.name}`
              : conCircuitos
                ? 'Circuito o lugar…'
                : 'Buscar en…'
          }
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          autoComplete="off"
          aria-controls={showResults ? idLista : undefined}
          className="min-h-11 w-full bg-transparent text-base text-white outline-none placeholder:text-white/55"
        />
        {selected && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setText('');
            }}
            aria-label={`Quitar el filtro de ${selected.name}`}
            className="min-h-11 px-1 text-white/60 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>

      {showResults && (
        <div
          className="hoja flotante absolute top-full right-0 left-0 z-20 mt-2 overflow-hidden rounded-xl"
          // fondo opaco: anidado dentro de la cápsula, que ya tiene backdrop-filter, su
          // propio desenfoque no se aplica y los chips de abajo se leían a través
          style={{ backgroundColor: 'var(--color-fondo)' }}
        >
          {/*
            Un solo listbox para circuitos y lugares: las flechas los recorren como una
            lista y cada grupo se anuncia con su título. Los avisos (buscando, error,
            sin resultados) quedan afuera: un listbox solo admite opciones adentro.
          */}
          <div id={idLista} role="listbox" aria-label="Resultados de la búsqueda">
            {conTitulos && (
              <div role="group" aria-labelledby={idCircuitos}>
                <div id={idCircuitos} className={TITULO_GRUPO}>
                  Circuitos
                </div>
                {circuitHits.map((circuit) => (
                  <button
                    key={circuit.slug}
                    type="button"
                    role="option"
                    aria-selected={false}
                    tabIndex={-1}
                    data-resultado
                    onClick={() => chooseCircuit(circuit)}
                    className={OPCION}
                  >
                    <span className="block font-medium text-white">{circuit.name}</span>
                    {circuit.locality && (
                      <span className="block text-xs text-white/60">{circuit.locality}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {hayLugares && (
              <div
                role="group"
                aria-labelledby={conTitulos ? idLugares : undefined}
                aria-label={conTitulos ? undefined : 'Lugares'}
                className={conTitulos ? 'border-t border-white/10' : undefined}
              >
                {conTitulos && (
                  <div id={idLugares} className={TITULO_GRUPO}>
                    Lugares
                  </div>
                )}
                {places.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    tabIndex={-1}
                    data-resultado
                    onClick={() => choose(place)}
                    className={OPCION}
                  >
                    <span className="block font-medium text-white">{place.name}</span>
                    <span className="block text-xs text-white/60">{place.detail}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {searchPlaces && isFetching && (
            <p className="px-3 py-3 text-sm text-white/60">Buscando…</p>
          )}
          {searchPlaces && isError && (
            <p className="px-3 py-3 text-sm text-red-300">
              No se pudo buscar la localidad. Revisá tu conexión.
            </p>
          )}
          {searchPlaces && !isFetching && !isError && placeList?.length === 0 && (
            <p className="px-3 py-3 text-sm text-white/70">
              No encontramos «{term}». Probá con otra localidad o departamento.
            </p>
          )}
          {hayLugares && (
            <p className="border-t border-white/10 px-3 py-1.5 text-[11px] text-white/55">
              Localidades: Georef · datos.gob.ar
            </p>
          )}
        </div>
      )}
    </div>
  );
}
