import { useState } from 'react';
import { live, slug, type Status } from '../model';
import { Check, go, Group, Seg } from '../parts';
import { parseRecipe } from '../recipe';
import { total } from '../shop';
import { useStore } from '../store';
import { useShop } from '../useShop';

const STEPS = ['1. Meals', '2. Cupboard', '3. Extras'];

export function Plan() {
  const { state, put, remove } = useStore();
  const { ready, entries, list } = useShop();
  const [step, setStep] = useState(0);
  const [extra, setExtra] = useState('');
  const recipes = live(state.recipes).map((r) => ({ r, p: parseRecipe(r.text, r.id), plan: state.plan[r.id]?.deleted ? undefined : state.plan[r.id] }))
    .sort((a, b) => Number(!!b.plan?.weekly) - Number(!!a.plan?.weekly) || a.p.title.localeCompare(b.p.title));
  // Meals already shopped for are left out unless they repeat every week.
  const [picked, setPicked] = useState(() => new Set(recipes.filter(({ plan }) => plan && (plan.weekly || (plan.planned && !plan.bought))).map(({ r }) => r.id)));
  const pick = (id: string, on: boolean) => setPicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  const chooseMeals = () => {
    for (const { r, plan } of recipes) {
      const planned = picked.has(r.id);
      if (planned || plan?.planned) put('plan', { id: r.id, planned, weekly: !!plan?.weekly, bought: false, deleted: false });
    }
    setStep(1);
  };
  const status = (name: string): Status => live(state.pantry).find((p) => p.name === name)?.status ?? 'have';
  const addExtra = () => { if (extra.trim()) put('extras', { name: extra.trim() }); setExtra(''); };
  const skipped = new Set(live(state.skips).map((s) => s.item));
  const cupboard = entries.filter((e) => e.cupboard && e.uses.length);
  const fresh = entries.filter((e) => !e.cupboard && e.uses.length);
  const meals = (n: number) => (n === 1 ? '1 use' : `${n} uses`);

  return (
    <>
      <div className="stepper">{STEPS.map((s, i) => <span key={s} className={i === step ? 'on' : ''}>{s}</span>)}</div>
      {step === 0 && (
        <>
          <Group title={`Meals, ${picked.size} picked`} />
          {recipes.map(({ r, p, plan }) => (
            <Check key={r.id} checked={picked.has(r.id)} onChange={(on) => pick(r.id, on)} note={[plan?.weekly && 'Every week', p.servings && `Serves ${p.servings}`, p.time].filter(Boolean).join(' · ')}>{p.title}</Check>
          ))}
          <div className="next"><m-button variant="filled" onClick={chooseMeals}>Next</m-button></div>
        </>
      )}
      {step === 1 && (
        <>
          <p className="line">{ready ? 'These meals use things you should already have. Mark any that ran out.' : 'Reading the recipes.'}</p>
          {cupboard.map((e) => (
            <div className="row" key={e.name}>
              <span className="item-text"><span className="item-name">{e.name}</span><span className="item-note">{meals(e.uses.length)}</span></span>
              <Seg small label={e.name} options={[['have', 'Have'], ['out', 'Out']]} value={status(e.name) === 'have' ? 'have' : 'out'} onChange={(v) => put('pantry', { id: slug(e.name), name: e.name, status: v, deleted: false })} />
            </div>
          ))}
          <div className="next"><m-button variant="text" onClick={() => setStep(0)}>Back</m-button><m-button variant="filled" onClick={() => setStep(2)}>Next</m-button></div>
        </>
      )}
      {step === 2 && (
        <>
          <m-textfield label="Add something else" variant="outlined" value={extra} onInput={(e: any) => setExtra(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && addExtra()} />
          {!!extra.trim() && <m-button variant="tonal" onClick={addExtra}>Add {extra.trim()}</m-button>}
          {live(state.extras).map((x) => <Check key={x.id} checked onChange={() => remove('extras', x.id)}>{x.name}</Check>)}
          <Group title="Already got any of these?" />
          <p className="line">Tick to leave it off the list.</p>
          {fresh.map((e) => (
            <Check key={e.name} amount={total(e.uses)} checked={skipped.has(e.name)}
              onChange={(on) => (on ? put('skips', { id: slug(e.name), item: e.name, deleted: false }) : remove('skips', slug(e.name)))}>{e.name}</Check>
          ))}
          <div className="next"><m-button variant="text" onClick={() => setStep(1)}>Back</m-button><m-button variant="filled" onClick={() => go('shop')}>Make list ({list.length})</m-button></div>
        </>
      )}
    </>
  );
}
