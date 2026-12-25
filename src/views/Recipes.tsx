import { useRef, useState } from 'react';
import { Dialog } from '../Dialog';
import { icon } from '../icons';
import { canFetch, fetchPage, isLink } from '../link';
import { live, slug, type Recipe } from '../model';
import { Area, go, Group } from '../parts';
import { fromJson, parseRecipe, stamp, toMarkdown } from '../recipe';
import { useStore } from '../store';
import { isPlanned, nextDays } from '../week';
import { Empty, Fab } from '../ui';

type Mode = 'paste' | 'write';
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const blank = { title: '', servings: '', time: '', ingredients: '', steps: '', json: '' };

export function Recipes() {
  const { state, put } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('paste');
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }));
  const close = () => { setOpen(false); setForm(blank); setError(''); };

  const all = live(state.recipes).map((r) => ({ r, p: parseRecipe(r.text, r.id) })).sort((a, b) => a.p.title.localeCompare(b.p.title));
  // Every word must appear in the title or an ingredient line, so this also finds recipes by ingredient.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter(({ p }) => { const text = `${p.title} ${p.lines.map((l) => l.text).join(' ')}`.toLowerCase(); return words.every((w) => text.includes(w)); });
  const planned = found.filter(({ r }) => isPlanned(state.plan[r.id], nextDays()[0]));
  const rest = found.filter((x) => !planned.includes(x));

  const add = (title: string, text: string) => {
    const base = slug(title);
    let id = base;
    for (let n = 2; state.recipes[id]; n++) id = `${base}-${n}`;
    put('recipes', { id, text: stamp(text) });
    return id;
  };
  const read = async () => {
    if (!isLink(form.json)) return fromJson(form.json);
    if (!canFetch) throw new Error('Links work in the Android app. Here, paste the source of the page.');
    const draft = fromJson(await fetchPage(form.json));
    return { ...draft, url: draft.url || form.json.trim() };
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const draft = mode === 'paste' ? await read() : { title: form.title.trim(), servings: form.servings, time: form.time, ingredients: lines(form.ingredients), steps: lines(form.steps) };
      const id = add(draft.title, toMarkdown(draft));
      close();
      go(`recipe/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const importFiles = async (list: FileList | null) => {
    let added = 0;
    const used = new Set(Object.keys(state.recipes));
    for (const f of Array.from(list ?? [])) {
      const text = await f.text();
      const name = f.name.replace(/\.md$/i, '');
      if (!parseRecipe(text, name).lines.length) continue;
      let id = slug(name);
      for (let n = 2; used.has(id); n++) id = `${slug(name)}-${n}`;
      used.add(id);
      put('recipes', { id, text: stamp(text) });
      added++;
    }
    if (added) close();
    else setError('No file had an "## Ingredients" checklist.');
  };
  const valid = mode === 'paste' ? !!form.json.trim() : !!form.title.trim() && !!form.ingredients.trim();

  const row = ({ r, p }: { r: Recipe; p: ReturnType<typeof parseRecipe> }) => (
    <button className="item" key={r.id} onClick={() => go(`recipe/${r.id}`)}>
      <span className="item-icon" dangerouslySetInnerHTML={{ __html: icon('restaurant') }} />
      <span className="item-text"><span className="item-name">{p.title}</span><span className="item-note">{[p.servings && `Serves ${p.servings}`, p.time].filter(Boolean).join(' · ')}</span></span>
    </button>
  );

  return (
    <>
      {!all.length && <Empty icon="menu_book" title="No recipes" text="Add one with the + button." />}
      {!!all.length && <m-textfield label="Search by name or ingredient" variant="outlined" value={query} onInput={(e: any) => setQuery(e.target.value)} />}
      {!!planned.length && <Group title="Planned" />}
      <div className="list">{planned.map(row)}</div>
      {!!rest.length && <Group title="All recipes" />}
      <div className="list">{rest.map(row)}</div>
      <Fab label="Add recipe" onClick={() => setOpen(true)} />
      <Dialog open={open} title="Add a recipe" onClose={close}
        actions={<><m-button variant="text" onClick={close}>Cancel</m-button><m-button variant="filled" disabled={!valid || busy || undefined} onClick={() => void save()}>{busy ? 'Reading' : 'Add'}</m-button></>}>
        <div className="actions-row">
          <m-button variant={mode === 'paste' ? 'tonal' : 'text'} onClick={() => setMode('paste')}>Paste</m-button>
          <m-button variant={mode === 'write' ? 'tonal' : 'text'} onClick={() => setMode('write')}>Write</m-button>
          <m-button variant="text" onClick={() => files.current?.click()}>Markdown files</m-button>
        </div>
        <input ref={files} type="file" accept=".md,text/markdown" multiple hidden onChange={(e) => void importFiles(e.target.files)} />
        {mode === 'paste' ? (
          <Area label={canFetch ? 'A link, recipe JSON or page source' : 'Recipe JSON, or the source of a recipe page'} value={form.json} onChange={(json) => set({ json })} rows={8} />
        ) : (
          <>
            <m-textfield label="Name" variant="outlined" value={form.title} onInput={(e: any) => set({ title: e.target.value })} />
            <m-textfield label="Serves" variant="outlined" value={form.servings} onInput={(e: any) => set({ servings: e.target.value })} />
            <m-textfield label="Time" variant="outlined" value={form.time} onInput={(e: any) => set({ time: e.target.value })} />
            <Area label="Ingredients, one per line" value={form.ingredients} onChange={(ingredients) => set({ ingredients })} />
            <Area label="Steps, one per line" value={form.steps} onChange={(steps) => set({ steps })} />
          </>
        )}
        {error && <p className="line err">{error}</p>}
      </Dialog>
    </>
  );
}
