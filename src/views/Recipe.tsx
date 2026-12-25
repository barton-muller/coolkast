import { useState } from 'react';
import { Dialog } from '../Dialog';
import { Area, Check, go, Group } from '../parts';
import { setFrontmatter } from '../model';
import { parseRecipe, setChecked, stamp } from '../recipe';
import { useStore } from '../store';
import { Empty } from '../ui';
import { isOn, isPlanned, nextDays, setDay } from '../week';
import { dayName } from './Week';

export function Recipe({ id }: { id: string }) {
  const { state, put, remove } = useStore();
  const [draft, setDraft] = useState<string | null>(null);
  const recipe = state.recipes[id];
  if (!recipe || recipe.deleted) return <Empty icon="menu_book" title="Not found" text="This recipe was removed." />;
  const p = parseRecipe(recipe.text, id);
  const days = nextDays();
  const today = days[0];
  const plan = isPlanned(state.plan[id], today) ? state.plan[id] : undefined;
  const setPlan = (patch: { planned?: boolean; weekly?: boolean; days?: string[]; bought?: boolean }) =>
    put('plan', { id, planned: !!plan, weekly: !!plan?.weekly, bought: !!plan?.bought, days: plan?.days ?? [], ...patch, deleted: false });
  const save = (text: string) => put('recipes', { id, text: stamp(text) });
  const toggle = (index: number, on: boolean) => save(setChecked(recipe.text, index, on));
  const del = () => { put('recipes', { id, text: stamp(setFrontmatter(recipe.text, 'deleted', 'true')) }); remove('recipes', id); remove('plan', id); go('recipes'); };

  return (
    <>
      <section className="card">
        <h2>{p.title}</h2>
        <p className="line">{[p.servings && `Serves ${p.servings}`, p.time].filter(Boolean).join(' · ')}</p>
        {p.url && <p className="line"><a href={p.url} target="_blank" rel="noreferrer">Source</a></p>}
        <div className="actions-row">
          <m-button variant="filled" disabled={!p.steps.length || undefined} onClick={() => go(`cook/${id}`)}>Cook</m-button>
          <m-button variant={plan ? 'tonal' : 'outlined'} onClick={() => setPlan({ planned: !plan, days: [], bought: false })}>{plan ? 'Planned' : 'Plan'}</m-button>
          <m-button variant={plan?.weekly ? 'tonal' : 'text'} onClick={() => setPlan({ weekly: !plan?.weekly, planned: !plan?.weekly || !!plan })}>Every week</m-button>
          <m-button variant="text" onClick={() => setDraft(recipe.text)}>Edit</m-button>
        </div>
        <div className="days" role="group" aria-label="Days">
          {days.map((d, i) => {
            const on = !!plan && isOn(plan, d);
            return (
              <button key={d} type="button" aria-pressed={on} aria-label={dayName(d, i)} onClick={() => put('plan', setDay(state.plan[id], id, d, !on, today))}>
                {new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' })}
              </button>
            );
          })}
        </div>
      </section>
      <Group title="Ingredients" />
      <p className="line">Untick what you do not have.</p>
      {p.lines.map((l, i) => <Check key={`${i}${l.text}`} checked={l.checked} onChange={(on) => toggle(i, on)}>{l.text}</Check>)}
      {!!p.steps.length && <Group title="Method" />}
      {p.steps.map((s, i) => <div className="stepline" key={i}><b>{i + 1}</b><span>{s}</span></div>)}
      <Dialog open={draft !== null} title="Edit recipe" onClose={() => setDraft(null)}
        actions={<><m-button variant="text" onClick={del}>Delete</m-button><m-button variant="text" onClick={() => setDraft(null)}>Cancel</m-button><m-button variant="filled" onClick={() => { save(draft!); setDraft(null); }}>Save</m-button></>}>
        <Area label="Markdown" value={draft ?? ''} onChange={setDraft} rows={16} />
      </Dialog>
    </>
  );
}
