import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveExternalMap } from '@circuitos/shared';
import { Button, ButtonLink } from '../../components/Button';
import { PieSitio } from '../../components/PieSitio';
import { useToast } from '../../components/Toast';
import { api, mensajeParaPersona } from '../../lib/api';
import { kmAMetros } from '../../lib/distancia';
import { type PuntoLonLat } from '../../lib/puntos-a-gpx';
import { useTecladoAbierto } from '../../lib/use-teclado';
import { useSession } from '../../lib/use-session';
import { AuthModal } from '../auth/AuthModal';
import { parseGpxCoordinates } from '../admin/GpxPreview';
import { DibujarRecorrido } from './DibujarRecorrido';
import { armarPropuesta, type Origen } from './armar-propuesta';
import { PasoCaracteristicas } from './PasoCaracteristicas';
import { PasoEnlace } from './PasoEnlace';
import { PasoFotos } from './PasoFotos';
import { PasoGpx } from './PasoGpx';
import { PasoOrigen } from './PasoOrigen';
import { PasoUbicacion } from './PasoUbicacion';
import { PASOS, Progreso } from './pasos';
import { subirFotos, useFotos } from './use-fotos';

/**
 * Asistente para proponer un circuito.
 *
 * Antes era un formulario de trece campos en una sola pantalla que además exigía un
 * enlace de Relive o Strava: quien no había grabado su vuelta con ninguna app
 * simplemente no podía cargar el circuito que conoce. Ahora son cinco pasos y tres
 * formas de dar el recorrido, y las tres llegan al servidor por el camino que ya
 * existía —el GPX dibujado se arma en el navegador—, sin endpoints nuevos.
 *
 * Elegir la vía (paso 1) y cargarla (paso 2) están separados a propósito: son dos
 * decisiones distintas y juntas dejaban el mapa de dibujar apretado al fondo de una
 * pantalla que ya venía larga. Todo el estado vive acá arriba, así que volver atrás
 * a cambiar de idea no borra nada de lo cargado.
 */
export function ProponerPage() {
  const session = useSession();
  const toast = useToast();
  // con el teclado arriba no se navega, se escribe: la barra fija taparía el campo
  const tecladoAbierto = useTecladoAbierto();

  const [paso, setPaso] = useState(0);
  const [pedirCuenta, setPedirCuenta] = useState(false);
  const [enviado, setEnviado] = useState(false);

  // paso 1 · cómo nos lo pasás · paso 2 · el recorrido
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [externalMapUrl, setExternalMapUrl] = useState('');
  const [verEmbed, setVerEmbed] = useState(false);
  const [gpxFile, setGpxFile] = useState<File | null>(null);
  const [gpxCoords, setGpxCoords] = useState<[number, number][] | null>(null);
  const [dibujo, setDibujo] = useState<PuntoLonLat[]>([]);

  // paso 3 · dónde queda
  const [province, setProvince] = useState('la-rioja');
  const [locality, setLocality] = useState('');
  const [punto, setPunto] = useState<[number, number] | null>(null);

  // paso 4 · cómo es
  const [name, setName] = useState('');
  const [discipline, setDiscipline] = useState('enduro');
  const [difficulty, setDifficulty] = useState('intermedio');
  const [accessType, setAccessType] = useState('libre');
  const [km, setKm] = useState('');
  const [accessNotes, setAccessNotes] = useState('');
  const [description, setDescription] = useState('');

  // paso 5 · fotos y contacto
  const { fotos, miniaturas, agregarFotos, quitarFoto } = useFotos();
  const [telefono, setTelefono] = useState('');

  /* Si ya intentó avanzar con algo incompleto. Mientras es false, lo que falta se
     dice en gris al lado del botón; después, en rojo y pegado al campo. Avisar en
     rojo antes de que la persona haga nada es retarla por adelantado. */
  const [intento, setIntento] = useState(false);

  const mapaExterno = resolveExternalMap(externalMapUrl);
  const metros = kmAMetros(km);
  /* el punto de partida sale del propio trazado: pedirlo de nuevo sería preguntar
     dos veces lo mismo */
  const necesitaPunto = origen === 'enlace';

  async function tomarGpx(file: File) {
    setGpxFile(file);
    try {
      setGpxCoords(parseGpxCoordinates(await file.text()));
    } catch {
      setGpxCoords([]);
    }
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const creado = await api.proponerCircuito(
        armarPropuesta({
          origen,
          externalMapUrl,
          gpxFile,
          dibujo,
          punto,
          km,
          province,
          locality,
          name,
          discipline,
          difficulty,
          accessType,
          accessNotes,
          description,
          telefono,
        }),
      );
      const fotosCaidas = await subirFotos(creado.id, fotos);
      return { creado, fotosCaidas };
    },
    onSuccess: ({ fotosCaidas }) => {
      setEnviado(true);
      if (fotosCaidas > 0) {
        toast(
          fotosCaidas === 1
            ? 'Mandamos la propuesta, pero una foto no se pudo subir. Escribinos y la sumamos.'
            : `Mandamos la propuesta, pero ${fotosCaidas} fotos no se pudieron subir. Escribinos y las sumamos.`,
        );
      }
    },
    onError: (e) => toast(mensajeParaPersona(e)),
  });

  /** Qué falta para poder avanzar. Null si el paso está completo. */
  function faltaEnElPaso(n: number): string | null {
    if (n === 0) return origen ? null : 'Elegí cómo nos vas a pasar el recorrido';
    if (n === 1) {
      if (origen === 'enlace' && !mapaExterno) return 'Pegá el enlace del recorrido';
      if (origen === 'gpx' && !gpxFile) return 'Elegí el archivo del recorrido';
      if (origen === 'dibujo' && dibujo.length < 2) {
        return 'Marcá al menos dos puntos sobre el mapa';
      }
      return null;
    }
    if (n === 2) return necesitaPunto && !punto ? 'Marcá dónde arranca el circuito' : null;
    if (n === 3) {
      if (name.trim() === '') return 'Ponele un nombre al circuito';
      if (origen === 'enlace' && (!Number.isFinite(metros) || metros <= 0)) {
        return 'Cargá cuántos kilómetros tiene';
      }
      return null;
    }
    return telefono.trim().length < 6 ? 'Dejanos un teléfono para poder contactarte' : null;
  }

  const falta = faltaEnElPaso(paso);
  /** El error solo se pinta de rojo y pegado al campo después de intentar avanzar. */
  const errorDe = (mensaje: string | false): string | undefined =>
    intento && mensaje ? mensaje : undefined;

  function irAlPaso(n: number) {
    setIntento(false);
    setPaso(n);
  }

  function siguiente() {
    if (falta) {
      setIntento(true);
      return;
    }
    irAlPaso(Math.min(paso + 1, PASOS.length - 1));
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
        <div className="tarjeta p-6 text-center">
          <h1 className="titulo mb-2 text-2xl">Sumá un circuito que conocés</h1>
          <p className="mb-5 text-white/70">
            Para proponer un circuito necesitás una cuenta. Es gratis y toma un minuto: sirve para
            saber quién lo mandó y poder escribirte si falta algún dato.
          </p>
          <Button variante="primary" tamano="lg" ancho onClick={() => setPedirCuenta(true)}>
            Crear cuenta o ingresar
          </Button>
        </div>
        <Link
          to="/"
          className="mt-4 py-2 text-center text-sm font-medium text-white/65 hover:text-white"
        >
          ← Volver al mapa
        </Link>
        <PieSitio className="mt-6 justify-center text-xs text-white/50" />

        {pedirCuenta && (
          <AuthModal
            motivo="Con tu cuenta vas a poder proponer circuitos y ver las fichas completas."
            onClose={() => setPedirCuenta(false)}
            onListo={() => setPedirCuenta(false)}
          />
        )}
      </main>
    );
  }

  if (enviado) {
    return (
      <main className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
        <div className="tarjeta p-6 text-center">
          <p aria-hidden="true" className="mb-3 text-4xl">
            ✓
          </p>
          <h1 className="titulo mb-2 text-2xl">¡Gracias! Ya nos llegó</h1>
          <p className="mb-5 text-white/70">
            Vamos a revisar los datos antes de publicarlo en el mapa. Si falta algo, te escribimos
            al teléfono que dejaste.
          </p>
          <ButtonLink to="/" variante="primary" tamano="lg" ancho>
            Volver al mapa
          </ButtonLink>
        </div>
        <PieSitio className="mt-6 justify-center text-xs text-white/50" />
      </main>
    );
  }

  /*
   * El paso de dibujar ocupa la ventana entera y no scrollea: si la página se puede
   * desplazar, arrastrar para mover el mapa termina moviendo la página y marcar un
   * punto se vuelve imposible. `dvh` y no `vh` porque con `vh` la barra de
   * direcciones del teléfono corta el mapa por abajo.
   */
  const aPantalla = paso === 1 && origen === 'dibujo';

  return (
    <main
      className={
        aPantalla
          ? 'mx-auto flex h-dvh max-w-2xl flex-col overflow-hidden px-4 pt-4'
          : 'mx-auto max-w-2xl px-4 pt-6 pb-32'
      }
    >
      {!aPantalla && (
        <>
          <Link
            to="/"
            className="mb-4 inline-block py-2 text-sm font-medium text-white/65 hover:text-white"
          >
            ← Volver al mapa
          </Link>
          <h1 className="titulo mb-5 text-2xl">Sumá un circuito</h1>
        </>
      )}
      <Progreso actual={paso} />

      {/* la key remonta el bloque en cada avance: la animación de entrada sale sola */}
      <div key={paso} className={aPantalla ? 'flex min-h-0 flex-1 flex-col' : undefined}>
        {paso === 0 && (
          <PasoOrigen
            origen={origen}
            onElegir={(valor) => {
              // elegir ya es la respuesta: pedir además un "Siguiente" es un
              // toque de más sobre una decisión que la persona ya tomó
              setOrigen(valor);
              irAlPaso(1);
            }}
          />
        )}

        {paso === 1 && origen === 'enlace' && (
          <PasoEnlace
            externalMapUrl={externalMapUrl}
            mapaExterno={mapaExterno}
            verEmbed={verEmbed}
            error={errorDe(!mapaExterno && 'Pegá acá el enlace del recorrido.')}
            onCambiarUrl={(url) => {
              setExternalMapUrl(url);
              setVerEmbed(false);
            }}
            onVerEmbed={() => setVerEmbed(true)}
          />
        )}

        {paso === 1 && origen === 'gpx' && (
          <PasoGpx
            gpxFile={gpxFile}
            gpxCoords={gpxCoords}
            onElegir={(file) => void tomarGpx(file)}
          />
        )}

        {paso === 1 && origen === 'dibujo' && (
          <div className="min-h-0 flex-1">
            <DibujarRecorrido puntos={dibujo} onChange={setDibujo} className="h-full" />
          </div>
        )}

        {paso === 2 && (
          <PasoUbicacion
            necesitaPunto={necesitaPunto}
            province={province}
            locality={locality}
            punto={punto}
            onProvince={setProvince}
            onLocality={setLocality}
            onPunto={setPunto}
          />
        )}

        {paso === 3 && (
          <PasoCaracteristicas
            origen={origen}
            name={name}
            discipline={discipline}
            difficulty={difficulty}
            accessType={accessType}
            km={km}
            accessNotes={accessNotes}
            description={description}
            errorNombre={errorDe(name.trim() === '' && 'Ponele un nombre al circuito.')}
            errorKm={errorDe(
              (!Number.isFinite(metros) || metros <= 0) && 'Poné los kilómetros de la vuelta.',
            )}
            onName={setName}
            onDiscipline={setDiscipline}
            onDifficulty={setDifficulty}
            onAccessType={setAccessType}
            onKm={setKm}
            onAccessNotes={setAccessNotes}
            onDescription={setDescription}
          />
        )}

        {paso === 4 && (
          <PasoFotos
            fotos={fotos}
            miniaturas={miniaturas}
            enviando={mutation.isPending}
            telefono={telefono}
            errorTelefono={errorDe(
              telefono.trim().length < 6 && 'Dejanos un teléfono para escribirte.',
            )}
            nombre={name}
            recorrido={
              origen === 'enlace'
                ? (mapaExterno?.providerName ?? 'Enlace')
                : origen === 'gpx'
                  ? 'Archivo del recorrido'
                  : `Dibujado (${dibujo.length} puntos)`
            }
            onAgregar={agregarFotos}
            onQuitar={quitarFoto}
            onTelefono={setTelefono}
          />
        )}
      </div>

      {/* en el primer paso la acción son las tarjetas, que avanzan solas: una barra
          con un "Siguiente" apagado compite con ellas y no lleva a ninguna parte.
          Reaparece si se vuelve, porque ahí ya hay una vía elegida.

          al alcance del pulgar y siempre visible: en un formulario largo, tener que
          buscar el botón de seguir es de lo que más cansa en el teléfono. En el paso
          del dibujo no va fija, va como última fila de la columna, así el mapa
          termina justo encima y no queda nada tapado. */}
      {(paso > 0 || origen) && (
        <div
          className={`${
            aPantalla
              ? 'shrink-0 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]'
              : 'flotante fixed right-0 bottom-0 left-0 z-[600] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
          } ${tecladoAbierto ? 'hidden' : 'block'}`}
        >
          <div className="mx-auto w-full max-w-2xl">
            {/* qué falta, siempre a la vista: un botón apagado sin motivo deja a la
              persona tocando una y otra vez sin entender qué pasa */}
            {falta && paso > 0 && (
              <p
                role={intento ? 'alert' : undefined}
                className={`mb-2 text-sm ${intento ? 'font-medium text-red-300' : 'text-white/60'}`}
              >
                {falta}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variante="secondary"
                tamano="lg"
                disabled={paso === 0 || mutation.isPending}
                onClick={() => irAlPaso(Math.max(0, paso - 1))}
              >
                Atrás
              </Button>
              {paso < PASOS.length - 1 ? (
                <Button variante="primary" tamano="lg" className="flex-1" onClick={siguiente}>
                  Siguiente
                </Button>
              ) : (
                <Button
                  variante="primary"
                  tamano="lg"
                  className="flex-1"
                  disabled={mutation.isPending}
                  onClick={() => {
                    /*
                     * Se revisan TODOS los pasos, no solo este. Hoy no se puede
                     * llegar hasta acá con algo incompleto porque cada "Siguiente"
                     * valida lo suyo, pero el día que se pueda saltar tocando la
                     * barra de progreso, el envío es el punto sin retorno.
                     */
                    const incompleto = PASOS.findIndex((_, i) => faltaEnElPaso(i) !== null);
                    if (incompleto !== -1) {
                      setIntento(true);
                      setPaso(incompleto);
                      return;
                    }
                    mutation.mutate();
                  }}
                >
                  {mutation.isPending ? 'Enviando…' : 'Enviar circuito'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
