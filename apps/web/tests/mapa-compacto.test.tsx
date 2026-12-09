import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MapControls } from '../src/components/MapControls';
import { BotonProponer } from '../src/components/PieSitio';
import { AvisoUbicacion } from '../src/features/map/AvisosMapa';

describe('MapControls', () => {
  it('los botones de zoom se ocultan en pantallas táctiles y el resto de la columna queda', () => {
    render(
      <MapControls
        map={null}
        layer="satelite"
        onLayerChange={vi.fn()}
        onLocate={vi.fn()}
        onAyuda={vi.fn()}
      />,
    );
    // jsdom no evalúa media queries: se comprueba que el grupo lleve la variante
    expect(screen.getByRole('button', { name: 'Acercar el mapa' }).parentElement).toHaveClass(
      'pointer-coarse:hidden',
    );
    for (const nombre of [
      'Centrar el mapa en mi ubicación',
      'Ver mapa de calles',
      'Ver cómo se usa el mapa',
    ]) {
      expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument();
    }
  });
});

describe('BotonProponer', () => {
  it('conserva su nombre accesible aunque en teléfono se vea solo el "+"', () => {
    render(
      <MemoryRouter>
        <BotonProponer />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Sumá tu circuito' })).toHaveAttribute(
      'href',
      '/proponer',
    );
  });
});

describe('AvisoUbicacion', () => {
  it('es una sola línea: pregunta, "Usar" y cerrar', async () => {
    const onUsar = vi.fn();
    const onCerrar = vi.fn();
    render(<AvisoUbicacion permiso="prompt" onUsar={onUsar} onCerrar={onCerrar} />);
    expect(screen.getByText('¿Usar tu ubicación?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Usar' }));
    expect(onUsar).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar aviso de ubicación' }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('con el permiso bloqueado no ofrece "Usar", solo explica y se puede cerrar', () => {
    render(<AvisoUbicacion permiso="denied" onUsar={vi.fn()} onCerrar={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Usar' })).not.toBeInTheDocument();
    expect(screen.getByText(/Ubicación bloqueada/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar aviso de ubicación' })).toBeInTheDocument();
  });
});
