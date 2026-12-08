import { useEffect, useId, useRef, useState } from 'react';
import { DIFFICULTIES, type Difficulty } from '@circuitos/shared';
import { DIFFICULTY_LABEL } from '../../lib/format';

/** Ancho del menú (`w-56`), para decidir de qué lado abrirlo. */
const ANCHO_MENU_PX = 224;

/**
 * Chip "Dificultad" con un menú para tildar cuáles se ven.
 *
 * Funciona como los chips de disciplina pero por el lado de lo *oculto*: `ocultas`
 * es lo que se apagó, y un tilde significa "se muestra". Así el estado por defecto
 * (todo visible) es un conjunto vacío y el contador del chip dice cuántas se
 * apagaron, que es lo que explica por qué faltan pines.
 *
 * Los chips son `flotante` (backdrop-filter), o sea contextos de apilado: el menú
 * no puede confiar en el orden del DOM y el contenedor lleva z-index propio.
 */
export function FiltroDificultad({
  ocultas,
  onChange,
}: {
  ocultas: ReadonlySet<Difficulty>;
  onChange: (next: Set<Difficulty>) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [haciaIzquierda, setHaciaIzquierda] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const cantidad = ocultas.size;

  useEffect(() => {
    if (!abierto) return;
    // En captura y con preventDefault: la hoja del circuito también cierra con
    // Escape, y ese toque es para el menú, que está encima, no para los dos.
    const alApretarTecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      setAbierto(false);
      chip.current?.focus();
    };
    const alTocar = (ev: PointerEvent) => {
      if (!raiz.current?.contains(ev.target as Node)) setAbierto(false);
    };
    document.addEventListener('keydown', alApretarTecla, true);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alApretarTecla, true);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  function alternarMenu() {
    if (!abierto && chip.current) {
      // el chip va al final de la fila: en un teléfono el menú se saldría por la derecha
      const { left } = chip.current.getBoundingClientRect();
      setHaciaIzquierda(left + ANCHO_MENU_PX > window.innerWidth - 8);
    }
    setAbierto(!abierto);
  }

  function alternar(slug: Difficulty) {
    const next = new Set(ocultas);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    onChange(next);
  }

  return (
    <div ref={raiz} className={`relative ${abierto ? 'z-30' : ''}`}>
      <button
        ref={chip}
        type="button"
        onClick={alternarMenu}
        aria-expanded={abierto}
        aria-controls={abierto ? menuId : undefined}
        className={`flotante flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-white transition-[color] duration-[var(--duracion-rapida)] ease-suave ${
          cantidad > 0 ? 'ring-2 ring-brand-400' : ''
        }`}
      >
        Dificultad{cantidad > 0 && ` · ${cantidad}`}
        {cantidad > 0 && <span className="sr-only">{` (${cantidad} ocultas)`}</span>}
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 text-white/70 transition-[rotate] duration-[var(--duracion-rapida)] ${
            abierto ? 'rotate-180' : ''
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {abierto && (
        <div
          id={menuId}
          role="group"
          aria-label="Mostrar dificultades"
          className={`hoja flotante absolute top-full z-30 mt-2 w-56 rounded-xl p-1 ${
            haciaIzquierda ? 'right-0' : 'left-0'
          }`}
        >
          {DIFFICULTIES.map((slug) => (
            <label
              key={slug}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium text-white transition-colors duration-[var(--duracion-rapida)] hover:bg-white/12"
            >
              <input
                type="checkbox"
                checked={!ocultas.has(slug)}
                onChange={() => alternar(slug)}
                className="h-5 w-5 shrink-0 accent-brand-500"
              />
              {DIFFICULTY_LABEL[slug]}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
