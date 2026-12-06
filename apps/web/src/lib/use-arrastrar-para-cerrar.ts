import {
  useRef,
  type CSSProperties,
  type PointerEvent as PointerReact,
  type RefObject,
} from 'react';

/** Cuánto hay que bajar la hoja para que se cierre al soltarla. */
const UMBRAL_PX = 90;
/** Un gesto rápido cierra aunque sea corto, pero no un temblor del dedo. */
const FLICK_MIN_PX = 24;
const FLICK_PX_POR_MS = 0.5;

interface Gesto {
  id: number;
  y0: number;
  t0: number;
  dy: number;
}

/**
 * Arrastrar una hoja inferior hacia abajo para cerrarla.
 *
 * Se mueve con `translate` y directo sobre el elemento, sin pasar por el estado de
 * React: un re-render por cada `pointermove` es justo lo que hace que un gesto se
 * sienta pesado. Solo se anima `translate`, que lo resuelve el compositor.
 *
 * Devuelve las props para el área que se agarra (el tirador y el encabezado, no
 * todo el contenido: así el scroll vertical de adentro no se pisa). `touch-action:
 * none` ahí es lo que le deja el gesto a este código y no al navegador.
 * Un botón o un enlace no inicia el arrastre: con la captura del puntero, el clic
 * se le entregaría al contenedor y "Cerrar" dejaría de andar.
 */
export function useArrastrarParaCerrar(hoja: RefObject<HTMLElement | null>, onClose: () => void) {
  const gesto = useRef<Gesto | null>(null);

  function mover(dy: number) {
    if (hoja.current) hoja.current.style.translate = `0 ${dy}px`;
  }

  function volver() {
    const el = hoja.current;
    if (!el) return;
    const sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.style.transition = sinMovimiento ? '' : 'translate var(--duracion-media) var(--ease-salida)';
    mover(0);
  }

  return {
    style: { touchAction: 'none' } satisfies CSSProperties,
    onPointerDown(e: PointerReact<HTMLElement>) {
      if (gesto.current || e.button !== 0) return;
      if ((e.target as HTMLElement).closest('button, a')) return;
      gesto.current = { id: e.pointerId, y0: e.clientY, t0: performance.now(), dy: 0 };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      if (hoja.current) hoja.current.style.transition = '';
    },
    onPointerMove(e: PointerReact<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      // hacia arriba no hay nada que mostrar: la hoja ya está en su lugar
      g.dy = Math.max(0, e.clientY - g.y0);
      mover(g.dy);
    },
    onPointerUp(e: PointerReact<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      gesto.current = null;
      const velocidad = g.dy / Math.max(performance.now() - g.t0, 1);
      if (g.dy > UMBRAL_PX || (g.dy > FLICK_MIN_PX && velocidad > FLICK_PX_POR_MS)) {
        onClose();
      } else {
        volver();
      }
    },
    onPointerCancel(e: PointerReact<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      gesto.current = null;
      volver();
    },
  };
}
