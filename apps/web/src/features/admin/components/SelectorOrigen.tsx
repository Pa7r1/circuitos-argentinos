export function SelectorOrigen({
  origen,
  onChange,
}: {
  origen: 'enlace' | 'gpx';
  onChange: (origen: 'enlace' | 'gpx') => void;
}) {
  return (
    <div
      className="flex gap-1 rounded-xl bg-white/8 p-1 ring-1 ring-white/10"
      role="group"
      aria-label="De dónde sale el recorrido"
    >
      {(
        [
          ['enlace', 'Tengo el enlace'],
          ['gpx', 'Tengo el archivo GPX'],
        ] as const
      ).map(([valor, texto]) => (
        <button
          key={valor}
          type="button"
          aria-pressed={origen === valor}
          onClick={() => onChange(valor)}
          className={`min-h-11 flex-1 rounded-md text-sm font-medium transition-colors ${
            origen === valor
              ? 'bg-white/15 text-white shadow-card'
              : 'text-white/60 hover:text-white'
          }`}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}
