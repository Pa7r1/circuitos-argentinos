import type { AdminCircuitListItem } from '@circuitos/shared';
import { Button } from '../../../components/Button';
import { Modal } from '../../../components/Modal';

/** Archivar se deshace, así que alcanza con una confirmación simple. */
export function ArchivarModal({
  item,
  onClose,
  onConfirmar,
}: {
  item: AdminCircuitListItem;
  onClose: () => void;
  /** Quien la monta cambia el estado; el cierre lo hace este modal. */
  onConfirmar: () => void;
}) {
  return (
    <Modal title="¿Archivar este circuito?" onClose={onClose}>
      <p className="mb-1 text-white/80">
        <strong className="font-semibold text-white">{item.name}</strong> va a dejar de verse en el
        mapa.
      </p>
      <p className="mb-5 text-sm text-white/55">
        No se borra nada: podés volver a publicarlo cuando quieras desde el filtro «Archivado».
      </p>
      <div className="flex gap-2">
        <Button variante="secondary" ancho onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variante="primary"
          ancho
          onClick={() => {
            onConfirmar();
            onClose();
          }}
        >
          Archivar
        </Button>
      </div>
    </Modal>
  );
}
