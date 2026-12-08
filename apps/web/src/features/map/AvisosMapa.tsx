import { Button } from '../../components/Button';

/**
 * A qué altura arrancan los paneles que flotan sobre el mapa.
 *
 * Todos ocupan el 90 % del ancho, así que cualquiera de ellos le pasa por encima a
 * la esquina inferior izquierda —la pastilla de "Sumá tu circuito" y el pie legal—,
 * que llega a los 124 px contando los 24 de separación, el botón de 44, el hueco de
 * 8 y el pie. A los 96 px que tenían antes la tapaban, y se veía en la primera
 * visita de cualquier teléfono, que es justo cuando el aviso aparece y cuando la
 * acción más importa.
 *
 * 9,5rem deja 28 px de aire sobre esa columna, suficiente para que el pie se parta
 * en dos renglones sin volver a taparla. Va en una constante y no repetido en cada
 * panel porque ya pasó: se corrigió uno y los otros tres quedaron atrás.
 *
 * La clase se escribe entera: Tailwind escanea texto y no ve un fragmento armado en
 * tiempo de ejecución.
 */
export const PANEL_SOBRE_EL_PIE = 'bottom-[calc(9.5rem+env(safe-area-inset-bottom))]';

/**
 * Por qué pedimos la ubicación, antes de pedirla. Un permiso que salta solo y
 * sin contexto se deniega de entrada, y una vez denegado el navegador no
 * vuelve a preguntar: hay que ir a la configuración del sitio a mano.
 *
 * No tapa el mapa ni exige contestar: se puede ignorar y seguir usando todo.
 */
export function AvisoUbicacion({
  permiso,
  onUsar,
  onCerrar,
}: {
  permiso: PermissionState;
  onUsar: () => void;
  onCerrar: () => void;
}) {
  return (
    <div
      className={`hoja flotante absolute ${PANEL_SOBRE_EL_PIE} left-1/2 z-[500] w-[90%] max-w-sm -translate-x-1/2 rounded-2xl p-4`}
    >
      <p className="mb-3 text-sm text-white/80">
        {permiso === 'denied'
          ? 'Tenés la ubicación bloqueada para este sitio. Se habilita desde el candado de la barra de direcciones, y sirve para ordenar los circuitos por cercanía.'
          : 'Si compartís tu ubicación, ordenamos los circuitos por los que te quedan más cerca.'}
      </p>
      <div className="flex gap-2">
        {permiso !== 'denied' && (
          <Button variante="primary" className="flex-1" onClick={onUsar}>
            Usar mi ubicación
          </Button>
        )}
        <Button
          variante="secondary"
          ancho={permiso === 'denied'}
          className={permiso === 'denied' ? '' : 'shrink-0'}
          onClick={onCerrar}
        >
          {permiso === 'denied' ? 'Entendido' : 'Ahora no'}
        </Button>
      </div>
    </div>
  );
}

/*
 * Los dos casos que antes dejaban un mapa mudo: la API no responde, o todavía
 * no hay nada cargado. El toast de error se iba a los cuatro segundos y quien
 * llegaba después quedaba mirando un mapa vacío sin saber si buscó mal o si el
 * sitio está roto.
 */
export function ErrorCircuitos({ onReintentar }: { onReintentar: () => void }) {
  return (
    <div
      className={`hoja flotante absolute ${PANEL_SOBRE_EL_PIE} left-1/2 z-[500] w-[90%] max-w-sm -translate-x-1/2 rounded-2xl p-4 text-center`}
    >
      <p className="mb-1 text-sm font-semibold text-white">No pudimos traer los circuitos</p>
      <p className="mb-3 text-sm text-white/70">
        Puede ser tu conexión, o que el servidor se esté despertando.
      </p>
      <Button variante="primary" ancho onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  );
}

export function SinCircuitos() {
  return (
    <div
      className={`hoja flotante absolute ${PANEL_SOBRE_EL_PIE} left-1/2 z-[500] w-[90%] max-w-sm -translate-x-1/2 rounded-2xl p-4 text-center`}
    >
      <p className="mb-1 text-sm font-semibold text-white">Todavía no hay circuitos</p>
      <p className="text-sm text-white/70">
        Estamos cargando los primeros. Volvé en unos días y va a haber dónde andar.
      </p>
    </div>
  );
}
