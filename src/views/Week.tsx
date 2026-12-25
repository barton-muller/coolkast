import { useState } from 'react';
import { Dialog } from '../Dialog';
import { icon } from '../icons';
import { live } from '../model';
import { go, Group } from '../parts';
import { parseRecipe } from '../recipe';
import { useStore } from '../store';
import { isOn, isPlanned, nextDays, setDay } from '../week';

export const dayName = (day: string, i: number) =>
  i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

export function Week() {
  const { state, put } = useStore();
  const [adding, setAdding] = useState<string | null>(null);
  const days = nextDays();
  const today = days[0];
  const recipes = live(state.recipes).map((r) => ({ id: r.id, title: parseRecipe(r.text, r.id).title, plan: state.plan[r.id] }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const planned = recipes.filter((r) => isPlanned(r.plan, today));
  const loose = planned.filter((r) => !days.some((d) => isOn(r.plan, d)));
  const place = (id: string, day: string, on: boolean) => put('plan', setDay(state.plan[id], id, day, on, today));
  // Planned recipes are offered first: they are the ones waiting for a day.
  const choices = [...recipes].sort((a, b) => Number(loose.includes(b)) - Number(loose.includes(a)));
  const at = adding ? days.indexOf(adding) : 0;

  return (
    <>
      {days.map((day, i) => (
        <section className="day" key={day}>
          <div className="row">
            <h3>{dayName(day, i)}</h3>
            <m-icon-button aria-label={`Add a recipe on ${dayName(day, i)}`} icon={icon('add')} onClick={() => setAdding(day)} />
          </div>
          {planned.filter((r) => isOn(r.plan, day)).map((r) => (
            <div className="meal" key={r.id}>
              <button onClick={() => go(`recipe/${r.id}`)}>{r.title}</button>
              <m-icon-button aria-label={`Take ${r.title} off ${dayName(day, i)}`} icon={icon('close')} onClick={() => place(r.id, day, false)} />
            </div>
          ))}
        </section>
      ))}
      {!!loose.length && (
        <>
          <Group title="Planned, no day yet" />
          {loose.map((r) => <div className="meal" key={r.id}><button onClick={() => go(`recipe/${r.id}`)}>{r.title}</button></div>)}
        </>
      )}
      <div className="next"><m-button variant="filled" onClick={() => go('shop')}>Shopping list</m-button></div>
      <Dialog open={!!adding} title={adding ? dayName(adding, at) : ''} onClose={() => setAdding(null)}
        actions={<m-button variant="text" onClick={() => setAdding(null)}>Cancel</m-button>}>
        <div className="list">
          {choices.filter((r) => !adding || !isPlanned(r.plan, today) || !isOn(r.plan, adding)).map((r) => (
            <button className="item" key={r.id} onClick={() => { place(r.id, adding!, true); setAdding(null); }}>
              <span className="item-text"><span className="item-name">{r.title}</span>{loose.includes(r) && <span className="item-note">Planned</span>}</span>
            </button>
          ))}
        </div>
      </Dialog>
    </>
  );
}
