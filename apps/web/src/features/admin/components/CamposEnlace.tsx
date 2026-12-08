import { resolveExternalMap } from '@circuitos/shared';
import { Field } from '../../../components/Field';
import { LocationPicker } from '../LocationPicker';

/** Recorrido que viene por enlace: la URL, el punto de partida, la distancia y el desnivel. */
export function CamposEnlace({
  externalMapUrl,
  onExternalMapUrl,
  mapaExterno,
  enlaceInvalido,
  punto,
  onPunto,
  km,
  onKm,
  desnivel,
  onDesnivel,
}: {
  externalMapUrl: string;
  onExternalMapUrl: (valor: string) => void;
  mapaExterno: ReturnType<typeof resolveExternalMap>;
  enlaceInvalido: boolean;
  punto: [number, number] | null;
  onPunto: (punto: [number, number]) => void;
  km: string;
  onKm: (valor: string) => void;
  desnivel: string;
  onDesnivel: (valor: string) => void;
}) {
  return (
    <>
      <Field
        label="Enlace al recorrido *"
        id="externalMapUrl"
        type="url"
        inputMode="url"
        placeholder="https://www.relive.com/view/…"
        value={externalMapUrl}
        onChange={(e) => onExternalMapUrl(e.target.value)}
        error={enlaceInvalido ? 'Tiene que ser un enlace que empiece con https://' : undefined}
        ayuda={
          mapaExterno ? (
            mapaExterno.embedUrl ? (
              <span className="font-medium text-green-400">
                Reconocí {mapaExterno.providerName}: el recorrido se va a ver dentro de la ficha.
              </span>
            ) : (
              <span className="text-white/65">
                {mapaExterno.providerName} no permite mostrarlo acá dentro: va a quedar como enlace.
              </span>
            )
          ) : (
            'Relive, Strava, Wikiloc, Komoot o Google My Maps. Cualquier otro sitio queda como enlace.'
          )
        }
      />

      <LocationPicker value={punto} onChange={onPunto} />

      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Distancia (km) *"
          id="km"
          inputMode="decimal"
          placeholder="12,5"
          value={km}
          onChange={(e) => onKm(e.target.value)}
          ayuda="El número que muestra la app del recorrido."
        />
        <Field
          label="Desnivel (m)"
          id="desnivel"
          inputMode="numeric"
          placeholder="340"
          value={desnivel}
          onChange={(e) => onDesnivel(e.target.value.replace(/\D/g, ''))}
        />
      </div>
    </>
  );
}
