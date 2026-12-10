import { Button, ButtonLink } from '../../components/Button';
import { IconoCompartir, IconoDescargar } from '../../components/map-icons';

/**
 * Las dos acciones de la ficha. Se usan en dos lugares —la tarjeta lateral en
 * escritorio y la barra fija en teléfono— y por eso viven en un componente: eran la
 * misma botonera copiada, y una copia siempre se termina desviando de la otra.
 *
 * Los tres botones no entran en un renglón en ninguno de los dos lugares. En
 * escritorio la columna deja 280 px menos el `px-5` de la tarjeta, o sea 136 px por
 * mitad; en un teléfono de 360 px, la barra fija deja 328 px. La botonera con los
 * tres textos pedía ~338 px, así que el que cedía era el que tiene el ancho
 * completo: "Cómo llegar" se partía en dos renglones.
 *
 * La salida es distinta en cada lado, porque el problema es distinto:
 * - Escritorio: dos filas. "Cómo llegar" arriba y a todo el ancho —es la acción
 *   principal, gana en jerarquía— y las dos secundarias abajo al 50/50. Sin GPX,
 *   "Compartir" se queda con la fila entera en vez de dejar un hueco.
 * - Teléfono: un solo renglón, para no engordar la barra fija, y las secundarias se
 *   quedan sin texto. Con ícono ocupan ~60 px cada una y "Cómo llegar" recupera el
 *   ancho que necesita.
 *
 * El texto de las secundarias no se dibuja en teléfono, así que el nombre accesible
 * lo tiene que dar el `aria-label`: sin él, un lector de pantalla anuncia un botón
 * sin nombre. Por eso el de GPX ahora también lo lleva, con el mismo texto que su
 * `title`.
 */
export function Acciones({
  directionsUrl,
  hasGpx,
  onDescargar,
  onCompartir,
  oscuro = false,
}: {
  directionsUrl: string;
  hasGpx: boolean;
  onDescargar: () => void;
  onCompartir: () => void;
  oscuro?: boolean;
}) {
  // clases completas y no interpoladas: Tailwind escanea texto, un fragmento armado
  // en tiempo de ejecución no genera CSS
  const secundario = oscuro ? 'text-white hover:bg-white/15' : '';

  return (
    <div data-tour="acciones" className="flex gap-2 lg:grid lg:grid-cols-2">
      <ButtonLink
        to={directionsUrl}
        variante="primary"
        tamano="lg"
        className="flex-1 lg:col-span-2"
        // en otra pestaña: en la computadora, Google Maps no reemplaza a la ficha;
        // en el teléfono el enlace lo toma la app de Google Maps igual
        target="_blank"
        rel="noopener noreferrer"
      >
        Cómo llegar
      </ButtonLink>
      <Button
        variante={oscuro ? 'ghost' : 'secondary'}
        tamano="lg"
        onClick={onCompartir}
        className={`shrink-0 ${hasGpx ? '' : 'lg:col-span-2'} ${secundario}`}
        title="Compartir este circuito"
        aria-label="Compartir este circuito"
      >
        <span className="lg:hidden">
          <IconoCompartir />
        </span>
        <span className="hidden lg:inline">Compartir</span>
      </Button>
      {/* sin archivo no se ofrece la descarga: sería un botón que da error */}
      {hasGpx && (
        <Button
          variante={oscuro ? 'ghost' : 'secondary'}
          tamano="lg"
          onClick={onDescargar}
          className={`shrink-0 ${secundario}`}
          title="Descargar el GPX para el GPS, Strava o Wikiloc"
          aria-label="Descargar el GPX para el GPS, Strava o Wikiloc"
        >
          <span className="lg:hidden">
            <IconoDescargar />
          </span>
          <span className="hidden lg:inline">GPX</span>
        </Button>
      )}
    </div>
  );
}
