// What a family link opens: the list, ticks and additions. No repo, no sign-in, nothing else from the app.
import { useCallback, useEffect, useState } from 'react';
import { BRAND } from '../brand';
import { client, type Share } from '../family';
import { GACB_ENDPOINT } from '../gacb';
import { id, live, type Shared } from '../model';
import { Check, Group } from '../parts';
import { SECTIONS } from '../shop';
import { Empty } from '../ui';

const api = client(GACB_ENDPOINT);
interface Saved { records: Record<string, Shared>; pending: Shared[]; name: string }

export function Family({ share }: { share: Share }) {
  const key = `${BRAND.storage}-family-${share.shareId}`;
  const [saved, setSaved] = useState<Saved>(() => JSON.parse(localStorage.getItem(key) ?? 'null') ?? { records: {}, pending: [], name: 'Family' });
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  useEffect(() => localStorage.setItem(key, JSON.stringify(saved)), [key, saved]);

  // Unsent changes stay in `pending` until a sync succeeds, so ticking works with no signal.
  const sync = useCallback(async () => {
    const sending: Shared[] = JSON.parse(localStorage.getItem(key) ?? 'null')?.pending ?? [];
    try {
      const records = await api.sync(share, sending);
      setSaved((s) => ({ ...s, records, pending: s.pending.filter((p) => !records[p.id]) }));
      setError('');
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code === 'share_not_found' ? 'This link no longer works.' : 'Not synced. Changes are kept on this phone.');
    }
  }, [key, share]);

  useEffect(() => {
    void sync();
    const t = setInterval(() => void sync(), 30_000);
    window.addEventListener('online', sync);
    return () => { clearInterval(t); window.removeEventListener('online', sync); };
  }, [sync]);

  const add = (patch: Pick<Shared, 'item' | 'done' | 'add'>) => {
    const record: Shared = { id: `f-${id()}`, by: saved.name, updatedAt: Date.now(), ...patch };
    const next = { ...saved, pending: [...saved.pending, record] };
    localStorage.setItem(key, JSON.stringify(next));
    setSaved(next);
    void sync();
  };

  const all = live({ ...saved.records, ...Object.fromEntries(saved.pending.map((p) => [p.id, p])) }).sort((a, b) => a.updatedAt - b.updatedAt);
  const list = all.filter((r) => !r.by);
  const added = all.filter((r) => r.by && r.add);
  const mine = new Map(all.filter((r) => r.by && !r.add).map((r) => [r.item, !!r.done]));
  const same = (a: string, b: string) => a.toLowerCase().replace(/s$/, '') === b.toLowerCase().replace(/s$/, '');
  const items = [...list, ...added.filter((a) => !list.some((l) => same(l.item, a.item)))];
  const submit = () => { if (text.trim()) add({ item: text.trim().slice(0, 80), add: true, done: false }); setText(''); };

  return (
    <div className="cook">
      <m-top-app-bar type="small" headline="Shopping list">
        <div slot="trailing" className="actions"><button className="sync" onClick={() => void sync()}>Sync</button></div>
      </m-top-app-bar>
      <div className="content"><main>
        {error && <p className="line err">{error}</p>}
        <m-textfield label="Your name" variant="outlined" value={saved.name} onInput={(e: any) => setSaved((s) => ({ ...s, name: e.target.value.slice(0, 40) || 'Family' }))} />
        <m-textfield label="Add something" variant="outlined" value={text} onInput={(e: any) => setText(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && submit()} />
        {!!text.trim() && <m-button variant="tonal" onClick={submit}>Add {text.trim()}</m-button>}
        {!items.length && !error && <Empty icon="shopping_cart" title="Nothing on the list" text="Check again later." />}
        {[...SECTIONS, undefined].map((section) => {
          const rows = items.filter((r) => r.section === section);
          return rows.length ? (
            <div key={section ?? 'added'}>
              <Group title={section ?? 'Added'} />
              {rows.map((r) => <Check key={r.id} amount={r.amount} checked={mine.get(r.item) ?? !!r.done} onChange={(done) => add({ item: r.item, done })}>{r.item}</Check>)}
            </div>
          ) : null;
        })}
      </main></div>
    </div>
  );
}
