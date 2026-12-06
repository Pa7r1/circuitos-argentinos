import { useEffect } from 'react';

/**
 * Foto ampliada.
 *
 * Antes era un div suelto que solo cerraba con clic: sin Escape, sin devolver el
 * foco y sin atraparlo, así que con teclado se podía tabular por los enlaces de la
 * página que quedaba tapada abajo. Todo eso ya estaba resuelto en `Modal`; lo que
 * faltaba era que este visor lo usara en vez de reimplementarlo a medias.
 */
export function VisorFoto({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      previo?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fondo-modal fixed inset-0 z-[1000] flex items-center justify-center bg-black/92 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
    >
      <img
        src={src}
        alt=""
        className="panel-modal max-h-full max-w-full rounded-lg object-contain"
      />
      <button
        onClick={onClose}
        autoFocus
        aria-label="Cerrar la foto"
        className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white backdrop-blur transition-colors duration-[var(--duracion-rapida)] hover:bg-white/30"
      >
        ✕
      </button>
    </div>
  );
}
