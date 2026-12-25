import { useState } from 'react';
import { Dialog } from '../Dialog';
import { device } from '../device';
import { live, slug } from '../model';
import { Check, Group, Seg } from '../parts';
import { stamp, tickLines } from '../recipe';
import { doubleBuys, plannedRecipes, SECTIONS, total, type Entry } from '../shop';
import { useStore } from '../store';
import { configured } from '../sync';
import { Empty, Fab, Ico } from '../ui';
import { useShop } from '../useShop';
import { Have } from './Have';

export function Shop() {
  const { state, put, remove, sync, status, cfg } = useStore();
  const { ready, list, ticks } = useShop();
  const [by, setBy] = useState<'section' | 'meal'>('section');
  const [till, setTill] = useState(false);
  const [checking, setChecking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const bought = list.filter((e) => ticks.get(e.name)?.done);
  const doubles = doubleBuys(ticks);
  const me = device();

  const tick = (item: string, on: boolean) => {
    if (on) put('ticks', { id: `${slug(item)}@${me.id}`, item, by: me.name, done: true, deleted: false });
    else for (const t of live(state.ticks)) if (t.item === item && t.done) put('ticks', { id: t.id, done: false });
  };
  const atTill = () => { setTill(true); void sync(); };
  const close = () => { setAdding(false); setName(''); };
  const add = () => { if (name.trim()) put('extras', { name: name.trim() }); close(); };

  // Bought things go in the cupboard if they are kept there, unticked recipe lines are ticked, and the rest carries over.
  const finish = () => {
    const done = new Set(bought.map((e) => e.name));
    for (const e of bought) if (e.cupboard) put('pantry', { id: slug(e.name), name: e.name, status: 'have', deleted: false });
    for (const { recipe } of plannedRecipes(state)) {
      const lines = new Set(bought.flatMap((e) => e.uses.filter((u) => u.unticked && u.recipe === recipe.id).map((u) => u.line)));
      if (lines.size) put('recipes', { id: recipe.id, text: stamp(tickLines(recipe.text, lines)) });
    }
    const extras = live(state.extras);
    for (const x of extras) remove('extras', x.id);
    for (const e of list) if (!done.has(e.name)) put('extras', { name: e.name });
    for (const t of live(state.ticks)) remove('ticks', t.id);
    for (const s of live(state.skips)) remove('skips', s.id);
    for (const r of live(state.shared)) if (r.by) remove('shared', r.id);
    for (const { plan } of plannedRecipes(state)) put('plan', { id: plan.id, bought: true });
    setTill(false);
  };

  const note = (e: Entry) => {
    const who = ticks.get(e.name)?.by.filter((b) => b !== me.name).join(', ');
    return [by === 'section' && [...new Set(e.uses.map((u) => u.title))].join(' · '), who && `Ticked by ${who}`].filter(Boolean).join(' · ');
  };
  const row = (e: Entry, uses = e.uses, extra = '') => (
    <Check key={e.name} checked={!!ticks.get(e.name)?.done} onChange={(on) => tick(e.name, on)} amount={total(uses)} note={[note(e), extra].filter(Boolean).join(' · ')}>{e.name}</Check>
  );
  const bySection = (entries: Entry[]) => SECTIONS.map((s) => {
    const in_ = entries.filter((e) => e.section === s);
    return in_.length ? <div key={s}><Group title={s} />{in_.map((e) => row(e))}</div> : null;
  });
  const byMeal = () => {
    const meals = new Map(list.flatMap((e) => e.uses.map((u) => [u.recipe, u.title] as const)));
    const hand = list.filter((e) => !e.uses.length);
    return (
      <>
        {[...meals].map(([id, title]) => (
          <div key={id}>
            <Group title={title} />
            {list.filter((e) => e.uses.some((u) => u.recipe === id)).map((e) => {
              const others = [...new Set(e.uses.filter((u) => u.recipe !== id).map((u) => u.title))];
              return row(e, e.uses.filter((u) => u.recipe === id), others.length ? `Also in ${others.join(', ')}` : '');
            })}
          </div>
        ))}
        {!!hand.length && <><Group title="Added by hand" />{hand.map((e) => row(e))}</>}
      </>
    );
  };

  if (till) {
    const todo = list.filter((e) => !ticks.get(e.name)?.done);
    const fresh = configured(cfg) && status === 'idle';
    return (
      <>
        {!!doubles.length && (
          <section className="card warn">
            <h2><Ico n="warning" />{doubles.length} double {doubles.length === 1 ? 'buy' : 'buys'}</h2>
            {doubles.map(([item, v]) => <p key={item}>{item}: {v.by.join(' and ')}</p>)}
          </section>
        )}
        <p className={`line ${fresh ? '' : 'err'}`}>{fresh ? 'Synced.' : status === 'syncing' ? 'Syncing.' : 'Not synced. Ticks from the other phone may be missing.'} {bought.length} of {list.length} bought.</p>
        <div className="actions-row">
          <m-button variant="filled" disabled={status === 'syncing' || undefined} onClick={finish}>Finish shop</m-button>
          <m-button variant="outlined" onClick={() => void sync()}>Sync again</m-button>
          <m-button variant="text" onClick={() => setTill(false)}>Back to list</m-button>
        </div>
        {!!todo.length && <Group title="Still to get" />}
        {todo.map((e) => row(e))}
      </>
    );
  }

  if (checking) return <Have onDone={() => setChecking(false)} />;

  return (
    <>
      <div className="actions-row">
        <m-button variant="tonal" onClick={() => setChecking(true)}>Check what we have</m-button>
        {!!list.length && <m-button variant="filled" onClick={atTill}>At the till</m-button>}
      </div>
      {!!list.length && <Seg label="Sort" options={[['section', 'By section'], ['meal', 'By meal']]} value={by} onChange={setBy} />}
      {ready && !list.length && <Empty icon="shopping_cart" title="Nothing to buy" text="Plan a meal or add an item." />}
      {by === 'section' ? bySection(list) : byMeal()}
      <Fab label="Add item" onClick={() => setAdding(true)} />
      <Dialog open={adding} title="Add to the list" onClose={close}
        actions={<><m-button variant="text" onClick={close}>Cancel</m-button><m-button variant="filled" disabled={!name.trim() || undefined} onClick={add}>Add</m-button></>}>
        <m-textfield label="Item" variant="outlined" value={name} onInput={(e: any) => setName(e.target.value)} onKeyDown={(e: any) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      </Dialog>
    </>
  );
}
