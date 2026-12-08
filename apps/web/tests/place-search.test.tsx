import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CircuitSummary } from '@circuitos/shared';
import { PlaceSearch } from '../src/features/map/PlaceSearch';

function circuito(slug: string, name: string): CircuitSummary {
  return {
    slug,
    name,
    difficulty: 'facil',
    accessType: 'libre',
    distanceM: 1000,
    discipline: 'enduro',
    locality: 'Chilecito',
    startPoint: { type: 'Point', coordinates: [-67.5, -29.1] },
    coverUrl: null,
  };
}

const CIRCUITOS = [circuito('miranda', 'Cuesta de Miranda'), circuito('valle', 'Valle Hermoso')];

const GEOREF = {
  localidades: [
    {
      id: '1',
      nombre: 'Miranda',
      centroide: { lat: -29, lon: -67 },
      provincia: { nombre: 'La Rioja' },
      departamento: { nombre: 'Felipe Varela' },
    },
  ],
};

function montar(props: { conCircuitos?: boolean } = {}) {
  const onSelect = vi.fn();
  const onSelectCircuit = vi.fn();
  const onClear = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PlaceSearch
        selected={null}
        circuits={props.conCircuitos === false ? undefined : CIRCUITOS}
        onSelect={onSelect}
        onSelectCircuit={props.conCircuitos === false ? undefined : onSelectCircuit}
        onClear={onClear}
      />
    </QueryClientProvider>,
  );
  return { onSelect, onSelectCircuit };
}

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(GEOREF), { status: 200 }),
  );
});
afterEach(() => vi.restoreAllMocks());

describe('PlaceSearch con circuitos', () => {
  it('lista los circuitos primero, bajo "Circuitos", y los lugares debajo, bajo "Lugares"', async () => {
    montar();
    await userEvent.type(screen.getByRole('searchbox'), 'miranda');

    const lugar = await screen.findByRole('option', { name: /^Miranda/ });
    const circuitoBtn = screen.getByRole('option', { name: /Cuesta de Miranda/ });
    expect(screen.getByRole('group', { name: 'Circuitos' })).toContainElement(circuitoBtn);
    expect(screen.getByRole('group', { name: 'Lugares' })).toContainElement(lugar);
    expect(
      circuitoBtn.compareDocumentPosition(lugar) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // el que no coincide no aparece
    expect(screen.queryByText('Valle Hermoso')).not.toBeInTheDocument();
  });

  it('expone un listbox con opciones, que el campo controla', async () => {
    montar();
    const campo = screen.getByRole('searchbox');
    await userEvent.type(campo, 'miranda');
    await screen.findByRole('option', { name: /^Miranda/ });
    const lista = screen.getByRole('listbox');
    expect(campo).toHaveAttribute('aria-controls', lista.id);
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('elegir un circuito avisa con el circuito y no como un lugar, y limpia el campo', async () => {
    const { onSelect, onSelectCircuit } = montar();
    const campo = screen.getByRole('searchbox');
    await userEvent.type(campo, 'Cuesta');
    await userEvent.click(screen.getByRole('option', { name: /Cuesta de Miranda/ }));

    expect(onSelectCircuit).toHaveBeenCalledWith(CIRCUITOS[0]);
    expect(onSelect).not.toHaveBeenCalled();
    expect(campo).toHaveValue('');
    expect(screen.queryByRole('option', { name: /Cuesta/ })).not.toBeInTheDocument();
  });

  it('las flechas recorren circuitos y lugares como una sola lista, y Escape cierra', async () => {
    montar();
    const campo = screen.getByRole('searchbox');
    await userEvent.type(campo, 'miranda');
    await screen.findByRole('option', { name: /^Miranda/ });

    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: /Cuesta de Miranda/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: /^Miranda/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(campo).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('option', { name: /Cuesta/ })).not.toBeInTheDocument();
  });

  it('sin onSelectCircuit se comporta como antes: solo lugares, sin títulos', async () => {
    montar({ conCircuitos: false });
    await userEvent.type(screen.getByRole('searchbox'), 'miranda');
    await screen.findByRole('option', { name: /^Miranda/ });
    expect(screen.queryByRole('group', { name: 'Circuitos' })).not.toBeInTheDocument();
    expect(screen.queryByText('Cuesta de Miranda')).not.toBeInTheDocument();
  });
});
