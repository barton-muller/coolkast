import { useState } from 'react';
import { icon } from '../icons';
import { live, slug, type Status } from '../model';
import { Group, Seg } from '../parts';
import { SECTIONS, sectionOf } from '../shop';
import { useStore } from '../store';
import { Empty } from '../ui';

const STATUS: [Status, string][] = [['have', 'Have'], ['low', 'Low'], ['out', 'Out']];

export function Pantry() {
  const { state, put, remove } = useStore();
  const [text, setText] = useState('');
  const all = live(state.pantry).sort((a, b) => a.name.localeCompare(b.name));
  const query = text.trim().toLowerCase();
  const found = all.filter((p) => p.name.includes(query));
  const add = () => { if (query) put('pantry', { id: slug(query), name: query, status: 'have', deleted: false }); setText(''); };

  return (
    <>
      <m-textfield label="Search or add" variant="outlined" value={text} onInput={(e: any) => setText(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && add()} />
      {!!query && !all.some((p) => p.name === query) && <m-button variant="tonal" onClick={add}>Add {query}</m-button>}
      {!all.length && <Empty icon="kitchen" title="Cupboard is empty" text="Add the things you keep at home." />}
      {SECTIONS.map((s) => {
        const rows = found.filter((p) => sectionOf(p.name) === s);
        return rows.length ? (
          <div key={s}>
            <Group title={s} />
            {rows.map((p) => (
              <div className="row" key={p.id}>
                <span className="item-name">{p.name}</span>
                <span className="actions">
                  <Seg small label={p.name} options={STATUS} value={p.status} onChange={(status) => put('pantry', { id: p.id, status })} />
                  <m-icon-button aria-label={`Remove ${p.name}`} icon={icon('close')} onClick={() => remove('pantry', p.id)} />
                </span>
              </div>
            ))}
          </div>
        ) : null;
      })}
    </>
  );
}
