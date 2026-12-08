import { PROVINCES } from '@circuitos/shared';
import { Field, SelectField } from '../../components/Field';
import { LocationPicker } from '../admin/LocationPicker';
import { Paso } from './pasos';

export function PasoUbicacion({
  necesitaPunto,
  province,
  locality,
  punto,
  onProvince,
  onLocality,
  onPunto,
}: {
  necesitaPunto: boolean;
  province: string;
  locality: string;
  punto: [number, number] | null;
  onProvince: (valor: string) => void;
  onLocality: (valor: string) => void;
  onPunto: (punto: [number, number] | null) => void;
}) {
  return (
    <Paso
      titulo="¿Dónde queda?"
      ayuda={
        necesitaPunto
          ? 'Buscá la localidad más cercana y tocá el mapa donde arranca.'
          : 'El punto de arranque ya salió del recorrido. Solo falta ubicarlo en el país.'
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Provincia *"
          id="province"
          value={province}
          onChange={(e) => onProvince(e.target.value)}
          ayuda="En qué provincia está el circuito."
        >
          {PROVINCES.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <Field
          label="Localidad más cercana"
          id="locality"
          maxLength={200}
          placeholder="Chilecito"
          value={locality}
          onChange={(e) => onLocality(e.target.value)}
          ayuda="El pueblo o ciudad desde donde se llega. Sirve para saber a cuánto queda."
        />
      </div>
      {necesitaPunto && <LocationPicker value={punto} onChange={onPunto} />}
    </Paso>
  );
}
