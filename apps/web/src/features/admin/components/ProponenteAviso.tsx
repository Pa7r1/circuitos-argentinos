import type { Proponente } from '@circuitos/shared';

/** Quién mandó la propuesta y cómo ubicarlo. */
export function ProponenteAviso({ proponente }: { proponente: Proponente }) {
  return (
    <div className="rounded-xl bg-brand-500/10 p-3 ring-1 ring-brand-400/25">
      <p className="mb-1 text-xs font-semibold tracking-wide text-brand-200 uppercase">
        Lo propuso
      </p>
      <p className="text-sm font-medium text-white">{proponente.name}</p>
      <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-white/70">
        <a
          href={`mailto:${proponente.email}`}
          className="underline-offset-4 hover:text-white hover:underline"
        >
          {proponente.email}
        </a>
        {proponente.phone && (
          <a
            href={`https://wa.me/${proponente.phone.replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:text-white hover:underline"
          >
            {proponente.phone}
          </a>
        )}
      </p>
    </div>
  );
}
