import { ACCESS_TYPES, DIFFICULTIES, DISCIPLINES } from '@circuitos/shared';
import { Field } from '../../components/Field';
import { ACCESS_LABEL, DIFFICULTY_LABEL } from '../../lib/format';
import { Opciones, Paso } from './pasos';
import type { Origen } from './armar-propuesta';

const textareaClass =
  'scroll-mb-28 w-full rounded-xl bg-white/8 px-3 py-2.5 text-base text-white ring-1 ring-white/12 transition-[background-color,box-shadow] duration-[var(--duracion-rapida)] focus:bg-white/12 focus:ring-2 focus:ring-brand-400 focus:outline-none placeholder:text-white/55';

/** Campo de texto largo. El mismo marco que `Field`, con la ayuda debajo. */
function CampoLargo({
  id,
  label,
  ayuda,
  filas,
  maxLength,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  ayuda: string;
  filas: number;
  maxLength: number;
  placeholder: string;
  value: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-white/80">
        {label}
      </label>
      <textarea
        id={id}
        rows={filas}
        maxLength={maxLength}
        aria-describedby={`${id}-ayuda`}
        placeholder={placeholder}
        className={textareaClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-ayuda`} className="mt-1.5 text-xs text-white/55">
        {ayuda}
      </p>
    </div>
  );
}

export function PasoCaracteristicas({
  origen,
  name,
  discipline,
  difficulty,
  accessType,
  km,
  accessNotes,
  description,
  errorNombre,
  errorKm,
  onName,
  onDiscipline,
  onDifficulty,
  onAccessType,
  onKm,
  onAccessNotes,
  onDescription,
}: {
  origen: Origen | null;
  name: string;
  discipline: string;
  difficulty: string;
  accessType: string;
  km: string;
  accessNotes: string;
  description: string;
  /** Los mensajes en rojo, que solo se pintan después de intentar avanzar. */
  errorNombre: string | undefined;
  errorKm: string | undefined;
  onName: (valor: string) => void;
  onDiscipline: (valor: string) => void;
  onDifficulty: (valor: string) => void;
  onAccessType: (valor: string) => void;
  onKm: (valor: string) => void;
  onAccessNotes: (valor: string) => void;
  onDescription: (valor: string) => void;
}) {
  return (
    <Paso titulo="¿Cómo es el circuito?" ayuda="Con esto la gente decide si es para ella.">
      <Field
        label="Nombre *"
        id="name"
        required
        maxLength={200}
        placeholder="Quebrada del Cóndor"
        value={name}
        onChange={(e) => onName(e.target.value)}
        error={errorNombre}
        ayuda="Cómo lo llaman los que andan ahí."
      />
      <Opciones
        label="Disciplina *"
        valor={discipline}
        opciones={DISCIPLINES.map((d) => ({ valor: d.slug, nombre: d.name }))}
        onChange={onDiscipline}
      />
      <Opciones
        label="Dificultad *"
        valor={difficulty}
        opciones={DIFFICULTIES.map((d) => ({ valor: d, nombre: DIFFICULTY_LABEL[d] }))}
        onChange={onDifficulty}
      />
      <Opciones
        label="Acceso *"
        valor={accessType}
        opciones={ACCESS_TYPES.map((a) => ({ valor: a, nombre: ACCESS_LABEL[a] }))}
        onChange={onAccessType}
      />
      {origen === 'enlace' && (
        <Field
          label="Cuántos kilómetros tiene *"
          id="km"
          inputMode="decimal"
          placeholder="12,5"
          value={km}
          onChange={(e) => onKm(e.target.value)}
          error={errorKm}
          ayuda="El largo de la vuelta completa, aunque sea a ojo."
        />
      )}
      <CampoLargo
        id="accessNotes"
        label="Cómo se entra"
        filas={2}
        maxLength={2000}
        placeholder="Se entra por la ruta 40, hay que avisarle al encargado…"
        value={accessNotes}
        onChange={onAccessNotes}
        ayuda="Por dónde se llega, si hay que pedir permiso o pagar algo."
      />
      <CampoLargo
        id="description"
        label="Cómo es andar ahí"
        filas={3}
        maxLength={5000}
        placeholder="Arena floja los primeros kilómetros y después piedra suelta…"
        value={description}
        onChange={onDescription}
        ayuda="El terreno, las subidas, en qué época conviene ir."
      />
    </Paso>
  );
}
