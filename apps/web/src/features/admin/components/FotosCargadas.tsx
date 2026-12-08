import { useState } from 'react';
import type { AdminCircuitDetail } from '@circuitos/shared';
import { useToast } from '../../../components/Toast';
import { api, mensajeParaPersona } from '../../../lib/api';
import { FotoDelPanel } from '../FotoDelPanel';

/** Fotos ya subidas del circuito que se edita, con el botón para quitar cada una. */
export function FotosCargadas({ editing }: { editing: AdminCircuitDetail }) {
  const toast = useToast();
  const [borradas, setBorradas] = useState<string[]>([]);

  return (
    <div>
      <p className="mb-1 text-sm font-medium">Fotos cargadas</p>
      <div className="flex flex-wrap gap-2">
        {editing.media
          .filter((m) => !borradas.includes(m.url))
          .map((m) => (
            <div key={m.url} className="relative">
              <FotoDelPanel
                circuitId={editing.id}
                url={m.url}
                className="h-20 w-20 rounded-lg object-cover"
              />
              {/*
                    La foto se saca de la lista **antes** de pedir el borrado, y se
                    devuelve si el pedido falla. Además de que la respuesta se ve al
                    instante, es lo que evita el segundo clic: el botón desaparece
                    con la miniatura. Antes se podía apretar dos veces, y el segundo
                    pedido daba 404 sobre una foto ya borrada, así que la pantalla
                    decía "no se pudo borrar" justo cuando sí se había borrado.

                    El botón mide 44 px para el dedo aunque el disco que se ve sea de
                    28, y va dentro de la miniatura: colgado en la esquina se apoyaba
                    sobre la foto de al lado.
                  */}
              <button
                type="button"
                aria-label="Borrar esta foto"
                onClick={() => {
                  setBorradas((prev) => [...prev, m.url]);
                  api.admin.removeMedia(editing.id, m.url).catch((e: unknown) => {
                    console.error(e);
                    setBorradas((prev) => prev.filter((u) => u !== m.url));
                    toast(mensajeParaPersona(e));
                  });
                }}
                className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-red-700 text-xs text-white shadow"
                >
                  ✕
                </span>
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}
