import type { ReactNode } from 'react';
import { Paso } from './pasos';
import type { Origen } from './armar-propuesta';

/*
 * Íconos de las tres vías. Van como SVG y no como emoji: el emoji lo dibuja cada
 * sistema operativo a su manera, cambia de tamaño y de color entre teléfonos y no
 * hereda el color del texto.
 */
const ICONO: Record<Origen, ReactNode> = {
  enlace: (
    <>
      <path d="M10 13.5a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.3 1.3" />
      <path d="M14 10.5a4 4 0 0 0-5.66 0l-3 3a4 4 0 1 0 5.66 5.66l1.3-1.3" />
    </>
  ),
  gpx: (
    <>
      <path d="M14 3v5h5" />
      <path d="M19 8v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7Z" />
      <path d="M9 14.5h6M9 17.5h4" />
    </>
  ),
  dibujo: (
    <>
      <path d="M4 20.5 8 19l10.5-10.5a2.1 2.1 0 0 0-3-3L5 16l-1 4.5Z" />
      <path d="m14.5 6.5 3 3" />
    </>
  ),
};

const ORIGENES: { valor: Origen; titulo: string; detalle: string }[] = [
  {
    valor: 'enlace',
    titulo: 'Tengo el enlace',
    detalle: 'Grabé la vuelta y quedó publicada en Relive, Strava, Wikiloc, Komoot o Google Maps',
  },
  {
    valor: 'gpx',
    titulo: 'Tengo el archivo',
    detalle: 'El archivo del recorrido que descargué de esa app o del GPS (termina en .gpx)',
  },
  {
    valor: 'dibujo',
    titulo: 'No tengo ninguno',
    detalle: 'Conozco el circuito y lo marco yo sobre el mapa, tocando por dónde va',
  },
];

export function PasoOrigen({
  origen,
  onElegir,
}: {
  origen: Origen | null;
  onElegir: (origen: Origen) => void;
}) {
  return (
    <Paso
      titulo="¿Cómo nos pasás el recorrido?"
      ayuda="Tocá la que te sirva y seguimos. Con cualquiera de las tres alcanza."
    >
      <div className="grid gap-2">
        {ORIGENES.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={origen === opcion.valor}
            onClick={() => {
              // elegir ya es la respuesta: pedir además un "Siguiente" es un
              // toque de más sobre una decisión que la persona ya tomó
              onElegir(opcion.valor);
            }}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl p-3 text-left transition-[background-color,box-shadow] duration-[var(--duracion-rapida)] ease-suave ${
              origen === opcion.valor
                ? 'bg-brand-500/15 ring-2 ring-brand-400'
                : 'bg-white/6 ring-1 ring-white/12 hover:bg-white/12'
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 shrink-0 text-brand-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {ICONO[opcion.valor]}
            </svg>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-white">{opcion.titulo}</span>
              <span className="block text-sm text-white/65">{opcion.detalle}</span>
            </span>
            <span aria-hidden="true" className="shrink-0 text-white/40">
              ›
            </span>
          </button>
        ))}
      </div>
    </Paso>
  );
}
