import type { AdminStats } from '@circuitos/shared';

/**
 * Contadores del panel. Antes faltaban propuestos y rechazados, así que la suma
 * del resumen nunca daba la cantidad de filas de la lista y parecía un error.
 */
export function Resumen({ data }: { data?: AdminStats }) {
  const items = [
    ['Publicados', data?.published, false],
    ['Propuestas', data?.propuesto, true],
    ['Borradores', data?.draft, false],
    ['Archivados', data?.archived, false],
    ['Rechazados', data?.rechazado, false],
    ['Usuarios', data?.users, false],
  ] as const;

  return (
    <dl className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map(([label, valor, destacado]) => (
        <div key={label} className="tarjeta px-4 py-3">
          <dt className="text-xs font-medium tracking-wide text-white/55 uppercase">{label}</dt>
          {/* lo propuesto es lo único que pide una decisión: se pinta con el
              color de acción cuando hay algo esperando, y no cuando está en cero */}
          <dd
            className={`mt-0.5 text-3xl font-bold tabular-nums ${
              destacado && (valor ?? 0) > 0 ? 'text-brand-200' : ''
            }`}
          >
            {valor ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}
