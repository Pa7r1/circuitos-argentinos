import type { Dispatch, SetStateAction } from 'react';
import type { ScheduleInput } from '@circuitos/shared';
import { Button } from '../../../components/Button';
import { DAY_LABEL } from '../../../lib/format';

export function HorariosFieldset({
  schedules,
  setSchedules,
}: {
  schedules: ScheduleInput[];
  setSchedules: Dispatch<SetStateAction<ScheduleInput[]>>;
}) {
  function updateSchedule(index: number, patch: Partial<ScheduleInput>) {
    setSchedules((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">Horarios</legend>
      {schedules.map((s, i) => (
        <div key={i} className="mb-2 flex flex-wrap items-center gap-2">
          <select
            aria-label="Día"
            value={s.dayOfWeek}
            onChange={(e) => updateSchedule(i, { dayOfWeek: Number(e.target.value) })}
            className="rounded-xl bg-white/8 px-2 py-2 text-white ring-1 ring-white/12"
          >
            {DAY_LABEL.map((d, day) => (
              <option key={day} value={day}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="time"
            aria-label="Abre"
            value={s.opens ?? ''}
            onChange={(e) => updateSchedule(i, { opens: e.target.value || null })}
            className="rounded-xl bg-white/8 px-2 py-2 text-white ring-1 ring-white/12"
          />
          <input
            type="time"
            aria-label="Cierra"
            value={s.closes ?? ''}
            onChange={(e) => updateSchedule(i, { closes: e.target.value || null })}
            className="rounded-xl bg-white/8 px-2 py-2 text-white ring-1 ring-white/12"
          />
          <Button
            type="button"
            variante="danger"
            tamano="sm"
            aria-label="Quitar horario"
            onClick={() => setSchedules((prev) => prev.filter((_, j) => j !== i))}
          >
            ✕
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variante="secondary"
        tamano="sm"
        onClick={() =>
          setSchedules((prev) => [...prev, { dayOfWeek: 6, opens: null, closes: null }])
        }
      >
        <span aria-hidden="true">+</span> Agregar horario
      </Button>
    </fieldset>
  );
}
