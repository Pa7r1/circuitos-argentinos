import { useState } from 'react';
import { Button } from '../../../components/Button';
import { Modal } from '../../../components/Modal';
import { textareaClass } from './textarea-class';

/** Caja para volcar el mensaje con la planilla llena. */
export function PegarDatosModal({
  onAplicar,
  onClose,
}: {
  onAplicar: (texto: string) => void;
  onClose: () => void;
}) {
  const [texto, setTexto] = useState('');

  return (
    <Modal title="Pegar datos de un mensaje" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-white/70">
          Pegá la respuesta completa, tal como te llegó. Se completa lo que se entienda y el resto
          queda como está. El punto de partida se marca después en el mapa.
        </p>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={10}
          autoFocus
          placeholder={'Nombre: Quebrada del Cóndor\nDisciplina: Enduro\nProvincia: La Rioja\n…'}
          className={textareaClass}
          aria-label="Mensaje con los datos del circuito"
        />
        <Button
          type="button"
          variante="primary"
          tamano="lg"
          ancho
          disabled={texto.trim() === ''}
          onClick={() => onAplicar(texto)}
        >
          Completar el formulario
        </Button>
      </div>
    </Modal>
  );
}
