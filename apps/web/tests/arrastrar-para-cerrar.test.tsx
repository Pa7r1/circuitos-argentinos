import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useArrastrarParaCerrar } from '../src/lib/use-arrastrar-para-cerrar';

function Hoja({ onClose }: { onClose: () => void }) {
  const hoja = useRef<HTMLDivElement>(null);
  const arrastre = useArrastrarParaCerrar(hoja, onClose);
  return (
    <div ref={hoja} data-testid="hoja">
      <div data-testid="tirador" {...arrastre}>
        <button>Cerrar</button>
      </div>
      <p>contenido</p>
    </div>
  );
}

/** Reloj controlado: otros consumidores de performance.now no deben comerse los valores. */
function relojEn(ms: () => number) {
  vi.spyOn(performance, 'now').mockImplementation(ms);
}

function arrastrar(el: Element, desde: number, hasta: number, id = 1) {
  fireEvent.pointerDown(el, { pointerId: id, clientY: desde, button: 0 });
  fireEvent.pointerMove(el, { pointerId: id, clientY: hasta });
  fireEvent.pointerUp(el, { pointerId: id, clientY: hasta });
}

describe('useArrastrarParaCerrar', () => {
  it('un arrastre largo hacia abajo cierra', () => {
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    arrastrar(screen.getByTestId('tirador'), 100, 260);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('un arrastre corto y lento no cierra y devuelve la hoja a su lugar', () => {
    let t = 0;
    relojEn(() => t);
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    const hoja = screen.getByTestId('hoja');
    const tirador = screen.getByTestId('tirador');

    fireEvent.pointerDown(tirador, { pointerId: 1, clientY: 100, button: 0 });
    t = 1000;
    fireEvent.pointerMove(tirador, { pointerId: 1, clientY: 140 });
    // mientras se arrastra, la hoja acompaña al dedo con translate
    expect(hoja.style.translate).toBe('0 40px');
    fireEvent.pointerUp(tirador, { pointerId: 1, clientY: 140 });

    expect(onClose).not.toHaveBeenCalled();
    expect(hoja.style.translate).toBe('0 0px');
  });

  it('un gesto rápido de pocos píxeles (flick) cierra', () => {
    let t = 0;
    relojEn(() => t);
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    const tirador = screen.getByTestId('tirador');
    fireEvent.pointerDown(tirador, { pointerId: 1, clientY: 100, button: 0 });
    t = 50;
    fireEvent.pointerMove(tirador, { pointerId: 1, clientY: 145 });
    fireEvent.pointerUp(tirador, { pointerId: 1, clientY: 145 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('arrastrar hacia arriba no mueve la hoja ni cierra', () => {
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    const hoja = screen.getByTestId('hoja');
    const tirador = screen.getByTestId('tirador');
    fireEvent.pointerDown(tirador, { pointerId: 1, clientY: 300, button: 0 });
    fireEvent.pointerMove(tirador, { pointerId: 1, clientY: 100 });
    expect(hoja.style.translate).toBe('0 0px');
    fireEvent.pointerUp(tirador, { pointerId: 1, clientY: 100 });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('no arranca un arrastre desde un botón: el clic de "Cerrar" tiene que llegar', () => {
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    arrastrar(screen.getByRole('button', { name: 'Cerrar' }), 100, 400);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignora otro dedo mientras hay un arrastre en curso', () => {
    const onClose = vi.fn();
    render(<Hoja onClose={onClose} />);
    const tirador = screen.getByTestId('tirador');
    fireEvent.pointerDown(tirador, { pointerId: 1, clientY: 100, button: 0 });
    fireEvent.pointerMove(tirador, { pointerId: 2, clientY: 400 });
    fireEvent.pointerUp(tirador, { pointerId: 2, clientY: 400 });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('con prefers-reduced-motion la vuelta es instantánea, sin transición', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    try {
      let t = 0;
      relojEn(() => t);
      render(<Hoja onClose={vi.fn()} />);
      const hoja = screen.getByTestId('hoja');
      const tirador = screen.getByTestId('tirador');
      fireEvent.pointerDown(tirador, { pointerId: 1, clientY: 100, button: 0 });
      t = 1000;
      fireEvent.pointerMove(tirador, { pointerId: 1, clientY: 140 });
      fireEvent.pointerUp(tirador, { pointerId: 1, clientY: 140 });
      expect(hoja.style.transition).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
