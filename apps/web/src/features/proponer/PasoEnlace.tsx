import type { resolveExternalMap } from '@circuitos/shared';
import { Button } from '../../components/Button';
import { ExternalMapEmbed } from '../../components/ExternalMapEmbed';
import { Field } from '../../components/Field';
import { Paso } from './pasos';

export function PasoEnlace({
  externalMapUrl,
  mapaExterno,
  verEmbed,
  error,
  onCambiarUrl,
  onVerEmbed,
}: {
  externalMapUrl: string;
  mapaExterno: ReturnType<typeof resolveExternalMap>;
  verEmbed: boolean;
  /** El mensaje en rojo de "falta el enlace", que solo se pinta después de intentar avanzar. */
  error: string | undefined;
  onCambiarUrl: (url: string) => void;
  onVerEmbed: () => void;
}) {
  return (
    <Paso
      titulo="Pegá el enlace del recorrido"
      ayuda="Es la dirección web de la vuelta que grabaste, la que compartís por WhatsApp."
    >
      <Field
        label="Enlace al recorrido *"
        id="externalMapUrl"
        inputMode="url"
        placeholder="https://www.relive.com/view/..."
        value={externalMapUrl}
        onChange={(e) => {
          onCambiarUrl(e.target.value);
        }}
        error={
          externalMapUrl.trim() !== '' && !mapaExterno
            ? 'Ese enlace no lo reconocemos. Tiene que empezar con https:// y ser de Relive, Strava, Wikiloc, Komoot o Google My Maps.'
            : error
        }
        ayuda={
          mapaExterno
            ? undefined
            : 'Abrí la app donde grabaste, tocá Compartir y pegá lo que te copie. Si te da un código de insertar, también sirve.'
        }
      />
      {mapaExterno && (
        <div className="rounded-xl bg-green-500/10 p-3 ring-1 ring-green-400/25">
          <p className="text-sm font-medium text-green-300">
            Reconocí {mapaExterno.providerName}
            {mapaExterno.embedUrl
              ? ': el recorrido se va a ver dentro de la ficha.'
              : ': va a quedar como enlace, no se puede mostrar acá dentro.'}
          </p>
          {/* a pedido y no automático: el video pesa y mucha gente carga
              esto con datos móviles */}
          {mapaExterno.embedUrl && !verEmbed && (
            <Button variante="secondary" tamano="sm" className="mt-2" onClick={onVerEmbed}>
              Ver cómo queda
            </Button>
          )}
        </div>
      )}
      {verEmbed && mapaExterno?.embedUrl && <ExternalMapEmbed url={mapaExterno.url} />}
    </Paso>
  );
}
