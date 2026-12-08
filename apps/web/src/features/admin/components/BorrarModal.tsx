import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { AdminCircuitListItem } from '@circuitos/shared';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { Modal } from '../../../components/Modal';
import { useToast } from '../../../components/Toast';
import { api, mensajeParaPersona } from '../../../lib/api';

/**
 * Borrado definitivo. Es la única acción del panel que no se puede deshacer: no
 * cambia un estado, saca la fila de la base y se lleva con ella las fotos y el
 * archivo del recorrido.
 *
 * Por eso no alcanza con un «¿seguro?»: hay que escribir el nombre del circuito.
 * Un botón de confirmar a un clic de distancia se aprieta por inercia, sobre todo
 * cuando el modal de al lado —«Archivar»— se confirma igual y no borra nada.
 */
export function BorrarModal({
  item,
  onClose,
  onHecho,
}: {
  item: AdminCircuitListItem;
  onClose: () => void;
  onHecho: () => void;
}) {
  const [escrito, setEscrito] = useState('');
  const toast = useToast();
  // sin distinguir mayúsculas ni espacios de los bordes: la traba es no borrar
  // por reflejo, no tomar un dictado
  const coincide = escrito.trim().toLowerCase() === item.name.trim().toLowerCase();

  const mutation = useMutation({
    mutationFn: () => api.admin.borrarDefinitivo(item.id),
    onSuccess: onHecho,
    onError: (e) => toast(mensajeParaPersona(e)),
  });

  return (
    <Modal title="Borrar para siempre" onClose={onClose}>
      {/* la advertencia va en rojo y arriba de todo: es lo primero que se lee, no
          una nota al pie debajo del campo */}
      <div className="mb-4 rounded-xl border border-red-400/30 bg-red-500/12 p-3">
        <p className="text-sm font-semibold text-red-200">Esto no se puede deshacer.</p>
        <p className="mt-1 text-sm text-red-100/85">
          <strong className="font-semibold text-white">{item.name}</strong> desaparece de la base
          junto con sus fotos y su archivo del recorrido. No queda copia ni forma de recuperarlo.
        </p>
      </div>
      <p className="mb-4 text-sm text-white/65">
        Si solo querés sacarlo del mapa, cerrá esto y usá <strong>Archivar</strong>: eso se puede
        revertir cuando quieras.
      </p>
      <Field
        label={`Escribí «${item.name}» para habilitar el botón`}
        id="confirmar-borrado"
        autoComplete="off"
        value={escrito}
        onChange={(e) => setEscrito(e.target.value)}
        placeholder={item.name}
      />
      <div className="mt-5 flex gap-2">
        <Button variante="secondary" ancho onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variante="danger-solido"
          ancho
          disabled={!coincide || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Borrando…' : 'Borrar para siempre'}
        </Button>
      </div>
    </Modal>
  );
}
