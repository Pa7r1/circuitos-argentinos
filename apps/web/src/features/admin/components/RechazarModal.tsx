import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { AdminCircuitListItem } from '@circuitos/shared';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { Modal } from '../../../components/Modal';
import { useToast } from '../../../components/Toast';
import { api } from '../../../lib/api';

/**
 * Rechazo de una propuesta. Pide el motivo porque sin él, dentro de un mes, no hay
 * forma de saber por qué se descartó ni de responderle a quien la mandó.
 */
export function RechazarModal({
  item,
  onClose,
  onHecho,
}: {
  item: AdminCircuitListItem;
  onClose: () => void;
  onHecho: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () =>
      api.admin.update(item.id, { status: 'rechazado', rejectionReason: motivo.trim() }),
    onSuccess: onHecho,
    onError: () => toast('No se pudo rechazar. Reintentá en un rato.'),
  });

  return (
    <Modal title="Rechazar esta propuesta" onClose={onClose}>
      <p className="mb-4 text-sm text-white/80">
        <strong className="font-semibold text-white">{item.name}</strong> no va a publicarse. Queda
        guardada con el motivo, así que si alguien la vuelve a proponer vas a saber qué pasó.
      </p>
      <Field
        label="Motivo"
        id="motivo-rechazo"
        required
        maxLength={1000}
        placeholder="Está repetido, el enlace no anda, queda en propiedad privada…"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
      />
      <div className="mt-5 flex gap-2">
        <Button variante="secondary" ancho onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variante="danger"
          ancho
          disabled={motivo.trim() === '' || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Rechazando…' : 'Rechazar'}
        </Button>
      </div>
    </Modal>
  );
}
