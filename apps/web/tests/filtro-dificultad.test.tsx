import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Difficulty } from '@circuitos/shared';
import { FiltroDificultad } from '../src/features/map/FiltroDificultad';

const chip = () => screen.getByRole('button', { name: /Dificultad/ });

function montar(ocultas: Difficulty[] = [], onChange = vi.fn()) {
  render(
    <div>
      <p>afuera</p>
      <FiltroDificultad ocultas={new Set(ocultas)} onChange={onChange} />
    </div>,
  );
  return onChange;
}

describe('FiltroDificultad', () => {
  it('arranca cerrado y el chip abre el menú con las cuatro dificultades', async () => {
    montar();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(chip()).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(chip());
    expect(chip()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual([
      'Fácil',
      'Intermedio',
      'Difícil',
      'Extremo',
    ]);
  });

  it('las ocultas aparecen destildadas y el chip cuenta cuántas son', async () => {
    montar(['dificil', 'extremo']);
    expect(chip()).toHaveTextContent('Dificultad · 2');
    await userEvent.click(chip());
    expect(screen.getByRole('checkbox', { name: 'Fácil' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Difícil' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Extremo' })).not.toBeChecked();
  });

  it('sin nada oculto el chip no lleva contador', () => {
    montar();
    expect(chip()).toHaveTextContent(/^Dificultad$/);
  });

  it('destildar una la pide oculta, sin tocar las demás', async () => {
    const onChange = montar(['extremo']);
    await userEvent.click(chip());
    await userEvent.click(screen.getByRole('checkbox', { name: 'Intermedio' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0]).toEqual(new Set(['extremo', 'intermedio']));
  });

  it('tildar una oculta la vuelve a mostrar', async () => {
    const onChange = montar(['facil', 'extremo']);
    await userEvent.click(chip());
    await userEvent.click(screen.getByRole('checkbox', { name: 'Extremo' }));
    expect(onChange.mock.calls[0]![0]).toEqual(new Set(['facil']));
  });

  it('Escape cierra el menú y devuelve el foco al chip', async () => {
    montar();
    await userEvent.click(chip());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(chip()).toHaveFocus();
  });

  it('Escape no se propaga como si fuera para otra cosa (la hoja del circuito)', async () => {
    montar();
    const visto = vi.fn();
    document.addEventListener('keydown', (e) => visto(e.defaultPrevented));
    await userEvent.click(chip());
    await userEvent.keyboard('{Escape}');
    expect(visto).toHaveBeenCalledWith(true);
  });

  it('un toque afuera lo cierra, uno adentro no', async () => {
    montar();
    await userEvent.click(chip());
    await userEvent.click(screen.getByRole('checkbox', { name: 'Fácil' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);

    await userEvent.click(screen.getByText('afuera'));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('cada opción y el chip mantienen el objetivo táctil de 44 px', async () => {
    montar();
    expect(chip()).toHaveClass('min-h-11');
    await userEvent.click(chip());
    for (const c of screen.getAllByRole('checkbox')) {
      expect(c.closest('label')).toHaveClass('min-h-11');
    }
  });
});
