import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CircuitSummary } from '@circuitos/shared';
import { HojaCircuito } from '../src/features/map/HojaCircuito';
import { useArrastrarParaCerrar } from '../src/lib/use-arrastrar-para-cerrar';

const CIRCUITO: CircuitSummary = {
  slug: 'quebrada-del-condor',
  name: 'Quebrada del Cóndor',
  difficulty: 'intermedio',
  accessType: 'libre',
  distanceM: 42000,
  discipline: 'enduro',
  locality: 'Chilecito',
  startPoint: { type: 'Point', coordinates: [-67.5, -29.2] },
  coverUrl: null,
};

function Hoja({ circuito }: { circuito: CircuitSummary }) {
  const hoja = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const arrastre = useArrastrarParaCerrar(hoja, vi.fn());
  return (
    <MemoryRouter>
      <HojaCircuito
        selected={circuito}
        selectedAway={null}
        place={null}
        conSesion
        hojaRef={hoja}
        tituloRef={titulo}
        arrastre={arrastre}
        onClose={vi.fn()}
        onPedirCuenta={vi.fn()}
      />
    </MemoryRouter>
  );
}

describe('HojaCircuito: foto de portada', () => {
  it('muestra la portada con el nombre del circuito, diferida y de proporción fija', () => {
    render(<Hoja circuito={{ ...CIRCUITO, coverUrl: '/media/abc/foto.jpg?mini' }} />);
    const img = screen.getByRole('img', { name: 'Quebrada del Cóndor' });
    expect(img).toHaveAttribute('src', '/media/abc/foto.jpg?mini');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
    // miniatura cuadrada y chica al lado del título, con el lugar reservado antes de
    // que llegue la imagen: la hoja no salta ni se vuelve un banner de media pantalla
    expect(img.parentElement).toHaveClass('aspect-square', 'size-16');
  });

  it('sin portada no dibuja ninguna imagen', () => {
    render(<Hoja circuito={CIRCUITO} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver circuito' })).toHaveAttribute(
      'href',
      '/circuitos/quebrada-del-condor',
    );
  });
});
