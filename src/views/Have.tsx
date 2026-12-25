// One pass over every ingredient of the planned meals: need it, or have it already.
import { live, slug } from '../model';
import { Seg } from '../parts';
import { total } from '../shop';
import { useStore } from '../store';
import { useShop } from '../useShop';

export function Have({ onDone }: { onDone: () => void }) {
  const { state, put, remove } = useStore();
  const { entries, list } = useShop();
  const needed = new Set(list.map((e) => e.name));
  const meals = entries.filter((e) => e.uses.length && !e.extra).sort((a, b) => Number(b.cupboard) - Number(a.cupboard));
  const set = (name: string, cupboard: boolean, have: boolean) => {
    if (have) put('skips', { id: slug(name), item: name, deleted: false });
    else if (live(state.skips).some((s) => s.id === slug(name))) remove('skips', slug(name));
    if (cupboard) put('pantry', { id: slug(name), name, status: have ? 'have' : 'out', deleted: false });
  };

  return (
    <>
      <p className="line">Mark what you need to buy. Cupboard things come first.</p>
      {meals.map((e) => (
        <div className="row" key={e.name}>
          <span className="item-text"><span className="item-name">{e.name}</span><span className="item-note">{total(e.uses)}</span></span>
          <Seg small label={e.name} options={[['need', 'Need'], ['have', 'Have']]} value={needed.has(e.name) ? 'need' : 'have'} onChange={(v) => set(e.name, e.cupboard, v === 'have')} />
        </div>
      ))}
      <div className="next"><m-button variant="filled" onClick={onDone}>Done</m-button></div>
    </>
  );
}
