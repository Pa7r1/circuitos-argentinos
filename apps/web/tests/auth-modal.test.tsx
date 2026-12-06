import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from '../src/features/auth/AuthModal';

/** Lo que tarda Modal en terminar su animación de salida antes de avisar con onClose. */
const SALIDA_MODAL_MS = 300;

function montar() {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AuthModal onClose={onClose} onListo={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onClose;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AuthModal', () => {
  it('un toque en el fondo no descarta el formulario', () => {
    const onClose = montar();
    // el fondo es el padre directo del diálogo
    const fondo = screen.getByRole('dialog').parentElement!;

    fireEvent.click(fondo);
    act(() => {
      vi.advanceTimersByTime(SALIDA_MODAL_MS);
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('la ✕ sigue cerrándolo', () => {
    const onClose = montar();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    act(() => {
      vi.advanceTimersByTime(SALIDA_MODAL_MS);
    });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Escape tampoco lo cierra', () => {
    const onClose = montar();

    fireEvent.keyDown(document, { key: 'Escape' });
    act(() => {
      vi.advanceTimersByTime(SALIDA_MODAL_MS);
    });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('en la pantalla de recuperar contraseña tampoco se cierra con un toque fuera', () => {
    const onClose = montar();
    fireEvent.click(screen.getByRole('tab', { name: 'Ya tengo cuenta' }));
    fireEvent.click(screen.getByRole('button', { name: /olvidaste/i }));

    fireEvent.click(screen.getByRole('dialog').parentElement!);
    act(() => {
      vi.advanceTimersByTime(SALIDA_MODAL_MS);
    });

    expect(onClose).not.toHaveBeenCalled();
  });
});
