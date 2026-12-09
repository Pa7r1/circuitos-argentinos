import { Button } from '../../components/Button';

/**
 * A qué altura arrancan los paneles que flotan sobre el mapa.
 *
 * En teléfono el pie legal no se dibuja sobre el mapa, así que la única cosa que
 * queda abajo a la izquierda es el botón redondo de "Sumá tu circuito": 24 px de
 * separación + 48 de botón. 5,5rem (88 px) deja 16 px de aire sobre él.
 *
 * Desde `sm` vuelve el pie y la pastilla con texto, que llegan a los 124 px contando
 * los 24 de separación, el botón de 44, el hueco de 8 y el pie. 9,5rem deja 28 px de
 * aire sobre esa columna, suficiente para que el pie se parta en dos renglones sin
 * volver a taparla. Va en una constante y no repetido en cada panel porque ya pasó:
 * se corrigió uno y los otros quedaron atrás.
 *
 * La clase se escribe entera: Tailwind escanea texto y no ve un fragmento armado en
 * tiempo de ejecución.
 */
export const PANEL_SOBRE_EL_PIE =
  'bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(9.5rem+env(safe-area-inset-bottom))]';

/**
 * Por qué pedimos la ubicación, antes de pedirla. Un permiso que salta solo y
 * sin contexto se deniega de entrada, y una vez denegado el navegador no
 * vuelve a preguntar: hay que ir a la configuración del sitio a mano.
 *
 * Es una sola línea, no una tarjeta: no tapa el mapa ni exige contestar, y se
 * puede cerrar. Con el permiso bloqueado no hay nada que pedir: solo avisa cómo
 * habilitarlo.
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
      role="group"
      aria-label="Ubicación"
      className={`hoja flotante absolute ${PANEL_SOBRE_EL_PIE} left-1/2 z-[500] flex w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-2xl py-1 pr-1 pl-3.5`}
    >
      <p className="min-w-0 flex-1 text-sm text-white/85">
        {permiso === 'denied'
          ? 'Ubicación bloqueada: habilitala desde el candado del navegador.'
          : '¿Usar tu ubicación?'}
      </p>
      {permiso !== 'denied' && (
        <Button variante="primary" tamano="sm" className="shrink-0" onClick={onUsar}>
          Usar
        </Button>
      )}
      <button
        type="button"
        onClick={onCerrar}
        aria-label="Cerrar aviso de ubicación"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-white/60 transition-colors duration-[var(--duracion-rapida)] hover:bg-white/12 hover:text-white"
      >
        ✕
      </button>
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
