import type { AdminCircuitListItem, CircuitStatus } from '@circuitos/shared';
import { DISCIPLINES, PROVINCES } from '@circuitos/shared';
import { Button, ButtonLink } from '../../../components/Button';
import { STATUS_LABEL } from '../../../lib/format';

const STATUS_STYLE: Record<CircuitStatus, string> = {
  draft: 'bg-white/12 text-white/75',
  published: 'bg-green-500/15 text-green-300',
  archived: 'bg-red-500/15 text-red-300',
  // el cian es el color de acción del sitio: lo propuesto es lo único que pide algo de vos
  propuesto: 'bg-brand-500/20 text-brand-200',
  rechazado: 'bg-white/8 text-white/50',
};

/** Tacho: la única acción del panel que no se puede deshacer lleva su propia marca. */
function IconoTacho() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

/** El listado guarda slugs; en pantalla van los nombres de siempre. */
const nombreDisciplina = (slug: string) => DISCIPLINES.find((d) => d.slug === slug)?.name ?? slug;
const nombreProvincia = (slug: string) => PROVINCES.find((p) => p.slug === slug)?.name ?? slug;

export function FilaCircuito({
  item,
  ocupada,
  onCambiarEstado,
  onEditar,
  onRechazar,
  onBorrar,
  onArchivar,
}: {
  item: AdminCircuitListItem;
  /** Hay un cambio de estado en curso sobre esta fila. */
  ocupada: boolean;
  onCambiarEstado: (status: CircuitStatus) => void;
  onEditar: () => void;
  onRechazar: () => void;
  onBorrar: () => void;
  onArchivar: () => void;
}) {
  return (
    <li key={item.id} className="tarjeta p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-white">{item.name}</p>
          <p className="mt-0.5 text-sm text-white/55">
            {nombreDisciplina(item.discipline)} · {nombreProvincia(item.province)} ·{' '}
            {(item.distanceM / 1000).toFixed(1).replace('.', ',')} km
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[item.status]}`}
        >
          {STATUS_LABEL[item.status]}
        </span>
      </div>
      {/*
                Dos grupos y no una fila que se desborda: con `flex-wrap` y un
                `ml-auto` en la acción destructiva, al angostarse la pantalla
                "Archivar" caía a un renglón propio pegado a la derecha y parecía
                un error de maquetado. Agrupadas, la fila se parte de forma
                previsible y lo destructivo queda siempre separado de lo demás.
              */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* la mutación es una sola para toda la lista, así que se mira
                      también de qué fila es: sin esto, un doble clic mandaba dos
                      PATCH del mismo circuito, y deshabilitar por `isPending` a
                      secas apagaba los botones de todas las filas a la vez */}
          {item.status !== 'published' ? (
            <Button
              variante="success"
              tamano="sm"
              disabled={ocupada}
              onClick={() => onCambiarEstado('published')}
            >
              Publicar
            </Button>
          ) : (
            <Button
              variante="secondary"
              tamano="sm"
              disabled={ocupada}
              onClick={() => onCambiarEstado('draft')}
            >
              Despublicar
            </Button>
          )}
          <Button variante="secondary" tamano="sm" onClick={onEditar}>
            Editar
          </Button>
          {item.status === 'published' && (
            <ButtonLink to={`/circuitos/${item.slug}`} variante="ghost" tamano="sm">
              Ver ficha
            </ButtonLink>
          )}
        </div>
        {/*
                  El borrado definitivo solo existe donde la API lo acepta
                  —rechazado y archivado—: en cualquier otro estado responde 409,
                  así que ofrecerlo sería prometer algo que no va a pasar. Lleva
                  icono además de texto, para que no se confunda de un vistazo con
                  «Archivar», que sí se deshace.
                */}
        {item.status === 'propuesto' ? (
          <Button variante="danger" tamano="sm" className="shrink-0" onClick={onRechazar}>
            Rechazar
          </Button>
        ) : item.status === 'archived' || item.status === 'rechazado' ? (
          <Button variante="danger" tamano="sm" className="shrink-0" onClick={onBorrar}>
            <IconoTacho />
            Borrar
          </Button>
        ) : (
          <Button variante="danger" tamano="sm" className="shrink-0" onClick={onArchivar}>
            Archivar
          </Button>
        )}
      </div>
    </li>
  );
}
