import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { AdminCircuitDetail, ScheduleInput } from '@circuitos/shared';
import {
  ACCESS_TYPES,
  DIFFICULTIES,
  DISCIPLINES,
  PROVINCES,
  resolveExternalMap,
} from '@circuitos/shared';
import { Button } from '../../components/Button';
import { Field, SelectField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { api, mensajeParaPersona } from '../../lib/api';
import { prepararFoto } from '../../lib/image';
import { ACCESS_LABEL, DIFFICULTY_LABEL } from '../../lib/format';
import { circuitKeys } from '../../lib/queries';
import { armarCuerpoCircuito } from './circuito-payload';
import { CamposEnlace } from './components/CamposEnlace';
import { FotosCargadas } from './components/FotosCargadas';
import { HorariosFieldset } from './components/HorariosFieldset';
import { PegarDatosModal } from './components/PegarDatosModal';
import { ProponenteAviso } from './components/ProponenteAviso';
import { SelectorOrigen } from './components/SelectorOrigen';
import { textareaClass } from './components/textarea-class';
import { ZonaGpx } from './components/ZonaGpx';
import { parseGpxCoordinates } from './GpxPreview';
import { parsearPlantilla } from './pegar-datos';
import { kmAMetros } from '../../lib/distancia';

interface Props {
  /** si viene, es edición; si no, alta */
  editing?: AdminCircuitDetail;
  onDone: () => void;
  /** Hay algo cargado: quien monta el formulario deja de cerrarlo por accidente. */
  onSucio?: () => void;
}

export function CircuitForm({ editing, onDone, onSucio = () => {} }: Props) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [discipline, setDiscipline] = useState(editing?.discipline ?? 'enduro');
  const [province, setProvince] = useState(editing?.province ?? 'la-rioja');
  const [locality, setLocality] = useState(editing?.locality ?? '');
  const [difficulty, setDifficulty] = useState<string>(editing?.difficulty ?? 'intermedio');
  const [accessType, setAccessType] = useState<string>(editing?.accessType ?? 'libre');
  const [accessNotes, setAccessNotes] = useState(editing?.accessNotes ?? '');
  const [schedules, setSchedules] = useState<ScheduleInput[]>(editing?.schedules ?? []);
  const [gpxFile, setGpxFile] = useState<File | null>(null);
  const [gpxCoords, setGpxCoords] = useState<[number, number][] | null>(null);

  // Desde Relive o Strava no se puede exportar el GPX, así que el camino del
  // enlace es el habitual y viene elegido de entrada.
  const [origen, setOrigen] = useState<'enlace' | 'gpx'>(editing?.hasTrack ? 'gpx' : 'enlace');
  const [externalMapUrl, setExternalMapUrl] = useState(editing?.externalMapUrl ?? '');
  const [punto, setPunto] = useState<[number, number] | null>(
    editing ? editing.startPoint.coordinates : null,
  );
  const [km, setKm] = useState(
    editing && !editing.hasTrack ? String(editing.distanceM / 1000).replace('.', ',') : '',
  );
  const [desnivel, setDesnivel] = useState(
    editing?.elevationGainM !== null && editing?.elevationGainM !== undefined
      ? String(editing.elevationGainM)
      : '',
  );

  const mapaExterno = resolveExternalMap(externalMapUrl);
  const enlaceInvalido = externalMapUrl.trim() !== '' && mapaExterno === null;
  const metros = kmAMetros(km);
  const [pegando, setPegando] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);

  async function handleGpx(file: File) {
    setGpxFile(file);
    onSucio();
    try {
      setGpxCoords(parseGpxCoordinates(await file.text()));
    } catch {
      setGpxCoords([]);
    }
  }

  /** Vuelca en el formulario lo que se entendió del mensaje pegado. */
  function aplicarPegado(texto: string) {
    const { campos, ignoradas } = parsearPlantilla(texto);
    const cuantos = Object.keys(campos).length;

    if (campos.name !== undefined) setName(campos.name);
    if (campos.description !== undefined) setDescription(campos.description);
    if (campos.discipline !== undefined) setDiscipline(campos.discipline);
    if (campos.province !== undefined) setProvince(campos.province);
    if (campos.locality !== undefined) setLocality(campos.locality);
    if (campos.difficulty !== undefined) setDifficulty(campos.difficulty);
    if (campos.accessType !== undefined) setAccessType(campos.accessType);
    if (campos.accessNotes !== undefined) setAccessNotes(campos.accessNotes);
    if (campos.km !== undefined) setKm(campos.km);
    if (campos.desnivel !== undefined) setDesnivel(campos.desnivel);
    if (campos.externalMapUrl !== undefined) {
      setExternalMapUrl(campos.externalMapUrl);
      // si trajo enlace, el camino es por enlace y no por archivo
      setOrigen('enlace');
    }

    setPegando(false);
    onSucio();
    if (cuantos === 0) {
      toast('No reconocí ningún dato. Revisá que cada renglón tenga "Campo: valor".');
      return;
    }
    toast(
      `${cuantos} ${cuantos === 1 ? 'campo completado' : 'campos completados'}` +
        (ignoradas.length ? `. Sin reconocer: ${ignoradas.join(', ')}` : '') +
        '. Falta marcar el punto en el mapa.',
      'success',
    );
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const cuerpo = armarCuerpoCircuito({
        name,
        description,
        discipline,
        province,
        locality,
        difficulty,
        accessType,
        accessNotes,
        schedules,
        origen,
        externalMapUrl,
        punto,
        metros,
        desnivel,
      });

      let circuitId: string;
      if (editing) {
        await api.admin.update(editing.id, cuerpo);
        circuitId = editing.id;
      } else {
        const form = new FormData();
        if (origen === 'gpx') {
          if (!gpxFile) throw new Error('Falta el archivo GPX');
          form.append('gpx', gpxFile);
        }
        for (const [key, value] of Object.entries(cuerpo)) {
          if (value === undefined) continue;
          form.append(key, key === 'schedules' ? JSON.stringify(value) : String(value));
        }
        const created = await api.admin.create(form);
        circuitId = created.id;
      }
      /*
       * Una foto que falla no puede hundir el alta, y esta es la razón por la que
       * en el panel aparecían circuitos repetidos.
       *
       * Antes el `await` cortaba el bucle: la mutación entera caía en `onError`, el
       * modal quedaba abierto y no se invalidaba nada, así que quien volvía a
       * apretar "Crear borrador" creaba un **segundo circuito** —con el mismo
       * nombre y el slug con sufijo, porque `uniqueSlug` no rechaza, agrega `-2`—.
       * El circuito ya estaba creado; lo único que había fallado era una imagen.
       */
      let fotosCaidas = 0;
      for (const photo of photos) {
        try {
          const { foto, mini } = await prepararFoto(photo);
          await api.admin.uploadMedia(circuitId, foto, mini);
        } catch (e) {
          // el detalle técnico a la consola; a la pantalla va el recuento, abajo
          console.error(e);
          fotosCaidas += 1;
        }
      }
      return { fotosCaidas };
    },
    onSuccess: ({ fotosCaidas }) => {
      void queryClient.invalidateQueries({ queryKey: circuitKeys.all });
      void queryClient.invalidateQueries({ queryKey: circuitKeys.adminList });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      if (fotosCaidas > 0) {
        toast(
          fotosCaidas === 1
            ? 'Se guardó el circuito, pero una foto no se pudo subir. Editalo y volvé a intentarla.'
            : `Se guardó el circuito, pero ${String(fotosCaidas)} fotos no se pudieron subir. Editalo y volvé a intentarlas.`,
        );
      } else {
        toast(editing ? 'Circuito actualizado' : 'Circuito creado como borrador', 'success');
      }
      onDone();
    },
    onError: (error) => {
      toast(mensajeParaPersona(error));
    },
  });

  return (
    <form
      className="space-y-4"
      /*
        Un solo listener para los diecisiete campos: `input` burbujea desde todos
        los controles nativos, así que no hay que tocar cada onChange. Lo que no
        pasa por un control nativo —el punto en el mapa, el GPX soltado en la
        zona, las fotos— avisa desde su propio handler.
      */
      onInput={onSucio}
      onSubmit={(e) => {
        e.preventDefault();
        if (origen === 'gpx') {
          if (!editing && (!gpxCoords || gpxCoords.length < 2)) {
            toast('Cargá un GPX válido antes de guardar');
            return;
          }
        } else {
          if (!mapaExterno) {
            toast('Pegá el enlace del recorrido (tiene que empezar con https://)');
            return;
          }
          if (!punto) {
            toast('Marcá en el mapa dónde arranca el circuito');
            return;
          }
          if (!Number.isFinite(metros) || metros <= 0) {
            toast('Cargá la distancia del circuito en kilómetros');
            return;
          }
        }
        mutation.mutate();
      }}
    >
      {/*
        Quién mandó la propuesta y cómo ubicarlo. Va arriba de todo porque es lo
        primero que se mira al revisar, y solo existe acá: el contacto no sale ni
        en la API pública ni en la ficha.
      */}
      {editing?.proponente && <ProponenteAviso proponente={editing.proponente} />}

      {/*
        Los datos llegan por WhatsApp con la planilla de docs/PLANTILLA-CIRCUITO.md,
        en texto o transcritos de un audio. Pegarlos completa el formulario de una
        vez, en vez de tipear campo por campo; nada se guarda sin revisarlo.
      */}
      {!editing && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPegando(true)}
            className="min-h-9 text-sm font-medium text-brand-300 underline-offset-4 hover:text-brand-200 hover:underline"
          >
            Pegar datos de un mensaje
          </button>
        </div>
      )}

      {!editing && <SelectorOrigen origen={origen} onChange={setOrigen} />}

      {origen === 'enlace' && (
        <CamposEnlace
          externalMapUrl={externalMapUrl}
          onExternalMapUrl={setExternalMapUrl}
          mapaExterno={mapaExterno}
          enlaceInvalido={enlaceInvalido}
          punto={punto}
          onPunto={(p) => {
            onSucio();
            setPunto(p);
          }}
          km={km}
          onKm={setKm}
          desnivel={desnivel}
          onDesnivel={setDesnivel}
        />
      )}

      {origen === 'gpx' && !editing && (
        <ZonaGpx gpxFile={gpxFile} gpxCoords={gpxCoords} onGpx={handleGpx} />
      )}

      <Field
        label="Nombre *"
        id="name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Disciplina *"
          id="discipline"
          value={discipline}
          onChange={(e) => setDiscipline(e.target.value)}
        >
          {DISCIPLINES.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Provincia *"
          id="province"
          value={province}
          onChange={(e) => setProvince(e.target.value)}
        >
          {PROVINCES.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Dificultad *"
          id="difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABEL[d]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Acceso *"
          id="accessType"
          value={accessType}
          onChange={(e) => setAccessType(e.target.value)}
        >
          {ACCESS_TYPES.map((a) => (
            <option key={a} value={a}>
              {ACCESS_LABEL[a]}
            </option>
          ))}
        </SelectField>
      </div>

      <Field
        label="Localidad"
        id="locality"
        value={locality}
        onChange={(e) => setLocality(e.target.value)}
      />

      <div>
        <label htmlFor="accessNotes" className="mb-1.5 block text-sm font-medium text-white/80">
          Notas de acceso
        </label>
        <textarea
          id="accessNotes"
          value={accessNotes}
          onChange={(e) => setAccessNotes(e.target.value)}
          rows={2}
          className={textareaClass}
          placeholder="Ej: pedir permiso en el club, cuota de mantenimiento…"
        />
      </div>

      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-white/80">
          Descripción
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          className={textareaClass}
        />
      </div>

      <HorariosFieldset schedules={schedules} setSchedules={setSchedules} />

      {editing && editing.media.length > 0 && <FotosCargadas editing={editing} />}

      <div>
        <label htmlFor="photos" className="mb-1 block text-sm font-medium">
          Agregar fotos (JPEG, PNG o WebP)
        </label>
        <input
          id="photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
          className="block text-sm"
        />
        {photos.length > 0 && (
          <p className="mt-1 text-sm text-white/65">
            {photos.length} foto(s) para subir. Se redimensionan solas antes de enviarlas.
          </p>
        )}
      </div>

      {/* pegado abajo: en el alta el formulario es largo y el guardar quedaba lejos */}
      <div className="flotante sticky bottom-0 -mx-5 mt-2 flex gap-2 rounded-none px-5 py-3">
        <Button
          type="submit"
          variante="primary"
          tamano="lg"
          className="flex-1"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear borrador'}
        </Button>
        <Button type="button" variante="secondary" tamano="lg" onClick={onDone}>
          Cancelar
        </Button>
      </div>

      {pegando && <PegarDatosModal onAplicar={aplicarPegado} onClose={() => setPegando(false)} />}
    </form>
  );
}
