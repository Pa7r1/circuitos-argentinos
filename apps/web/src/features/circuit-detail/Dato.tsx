/** Una cifra grande con su etiqueta. */
export function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs font-medium tracking-wide text-white/55 uppercase">{etiqueta}</dt>
      <dd className="titulo text-2xl tabular-nums">{valor}</dd>
    </div>
  );
}
