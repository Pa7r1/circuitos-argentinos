import { Field } from '../../components/Field';
import { MAX_FOTOS } from '../../lib/sumar-fotos';
import { BOTON_ARCHIVO, Paso } from './pasos';

export function PasoFotos({
  fotos,
  miniaturas,
  enviando,
  telefono,
  errorTelefono,
  nombre,
  recorrido,
  onAgregar,
  onQuitar,
  onTelefono,
}: {
  fotos: File[];
  miniaturas: Map<File, string>;
  enviando: boolean;
  telefono: string;
  /** El mensaje en rojo, que solo se pinta después de intentar avanzar. */
  errorTelefono: string | undefined;
  nombre: string;
  /** Cómo se resume el recorrido en el repaso final. */
  recorrido: string;
  onAgregar: (elegidas: FileList | null) => void;
  onQuitar: (foto: File) => void;
  onTelefono: (valor: string) => void;
}) {
  return (
    <Paso
      titulo="Fotos y cómo ubicarte"
      ayuda="Las fotos son lo que más ayuda a decidir. El teléfono es solo para nosotros."
    >
      {/*
        El control se ve como una zona de carga y no como un botón chico: hay
        tres huecos a la vista y un contador explícito, así que se entiende que
        faltan fotos por sumar sin tener que leer la ayuda. Antes era un botón
        que decía "Elegir otras fotos" —o sea, anunciaba que las anteriores se
        perdían— y de hecho eso hacía.
      */}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor="fotos" className="block text-sm font-medium text-white/80">
            Fotos
          </label>
          <span id="fotos-contador" role="status" className="text-xs tabular-nums text-white/55">
            {fotos.length} de {MAX_FOTOS}
          </span>
        </div>

        <input
          id="fotos"
          type="file"
          accept="image/*"
          multiple
          aria-describedby="fotos-ayuda fotos-contador"
          onChange={(e) => {
            onAgregar(e.target.files);
            /* sin esto, volver a elegir el mismo archivo no dispara `change`
               —el valor del input no cambió— y parece que la app se colgó */
            e.target.value = '';
          }}
          className="peer sr-only"
        />

        {/*
          El aro de foco va acá y no en el label: `peer-focus-visible:` genera
          `.peer:focus-visible ~ .destino`, o sea hermano siguiente, y el label
          pasó a estar dentro de este div en vez de al lado del input. Las
          clases que trae `BOTON_ARCHIVO` no aplican desde adentro —siguen
          sirviendo en el campo del GPX, donde el label sí es hermano—, así que
          sin esto, llegar tabulando dejaba como única señal un punteado de 1 px.
        */}
        <div className="rounded-xl border border-dashed border-white/15 bg-white/4 p-3 peer-focus-visible:border-brand-400 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-400">
          <ul className="mb-3 grid grid-cols-3 gap-2">
            {Array.from({ length: MAX_FOTOS }, (_, i) => {
              const foto = fotos[i];
              return (
                <li
                  key={foto ? `${foto.name}:${foto.size}` : `hueco-${String(i)}`}
                  className="relative"
                >
                  {foto ? (
                    <>
                      <img
                        src={miniaturas.get(foto)}
                        alt=""
                        className="aspect-square w-full rounded-lg object-cover ring-1 ring-white/15"
                      />
                      {/* el botón mide 44 px para el dedo, aunque el disco que
                          se ve sea de 28: el objetivo táctil no es el dibujo.
                          Va dentro de la miniatura y no montado en la esquina:
                          colgado hacia afuera, con huecos de 8 px entre las
                          tres, el aspa de una foto se apoyaba sobre la de al
                          lado y no se veía cuál iba a quitar. */}
                      <button
                        type="button"
                        aria-label={`Quitar la foto ${String(i + 1)}`}
                        onClick={() => onQuitar(foto)}
                        /* mientras se envía no se puede quitar: el bucle de
                           subida ya tiene la lista y la subiría igual, así que
                           sacarla acá solo borra la miniatura y deja la foto
                           puesta en el circuito. Es lo mismo que se hace con
                           "Atrás" y con el botón de enviar. */
                        disabled={enviando}
                        className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center disabled:opacity-40"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-white ring-1 ring-white/25"
                        >
                          ✕
                        </span>
                      </button>
                    </>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex aspect-square w-full items-center justify-center rounded-lg border border-dashed border-white/12 bg-white/4 text-white/25"
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                      >
                        <path d="M12 6v12M6 12h12" />
                      </svg>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* al llegar al máximo el control se apaga con el motivo escrito, en
              vez de abrir el selector y descartar en silencio lo que se elija */}
          {fotos.length >= MAX_FOTOS ? (
            <p className="text-xs text-white/55">
              Llegaste a las {MAX_FOTOS} fotos. Si querés cambiar alguna, quitala y elegí otra.
            </p>
          ) : (
            <label htmlFor="fotos" className={BOTON_ARCHIVO}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.25}
                strokeLinecap="round"
                aria-hidden="true"
                className="mr-2"
              >
                <path d="M12 5.5v13M5.5 12h13" />
              </svg>
              {fotos.length > 0 ? 'Agregar otra foto' : 'Elegir fotos'}
            </label>
          )}
        </div>

        <p id="fotos-ayuda" className="mt-2 text-xs text-white/55">
          Del terreno, la entrada o el paisaje. Podés sacarlas ahora con la cámara, de a una: cada
          una se suma a las anteriores.
        </p>
      </div>

      <Field
        label="Tu teléfono *"
        id="contactPhone"
        type="tel"
        required
        maxLength={40}
        placeholder="3804 123456"
        value={telefono}
        onChange={(e) => onTelefono(e.target.value)}
        error={errorTelefono}
        ayuda="Es para escribirte si falta algún dato. No se publica en ningún lado."
      />

      {/* repaso: es la última chance de ver lo cargado sin volver paso por paso */}
      <dl className="rounded-xl bg-white/6 p-3 text-sm">
        <div className="flex justify-between gap-3 py-0.5">
          <dt className="text-white/55">Circuito</dt>
          <dd className="truncate text-right font-medium text-white">{nombre || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3 py-0.5">
          <dt className="text-white/55">Recorrido</dt>
          <dd className="text-right font-medium text-white">{recorrido}</dd>
        </div>
        <div className="flex justify-between gap-3 py-0.5">
          <dt className="text-white/55">Fotos</dt>
          <dd className="text-right font-medium text-white">{fotos.length}</dd>
        </div>
      </dl>
    </Paso>
  );
}
