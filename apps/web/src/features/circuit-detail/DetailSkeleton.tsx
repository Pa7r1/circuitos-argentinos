/** Esqueleto con la misma forma que la ficha, para que al cargar nada se mueva. */
export function DetailSkeleton({ despertando }: { despertando: boolean }) {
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
