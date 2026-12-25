import { useEffect, useState } from 'react';
import { icon } from '../icons';
import { go, Seg } from '../parts';
import { minutes, parseRecipe } from '../recipe';
import { useStore } from '../store';
import { useParser } from '../useShop';

type View = 'step' | 'all' | 'ingredients';

function useWakeLock() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let done = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (done) void lock.release();
        else setOn(true);
      } catch { setOn(false); }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => { done = true; document.removeEventListener('visibilitychange', request); void lock?.release(); };
  }, []);
  return on;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Cook({ id }: { id: string }) {
  const { state } = useStore();
  const parse = useParser();
  const awake = useWakeLock();
  const [view, setView] = useState<View>('step');
  const [at, setAt] = useState(0);
  const [timer, setTimer] = useState<{ end: number; step: number } | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [timer]);
  const left = timer ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : 0;
  useEffect(() => { if (timer && left === 0) navigator.vibrate?.([400, 200, 400, 200, 400]); }, [timer, left === 0]);

  const recipe = state.recipes[id];
  const p = recipe && parseRecipe(recipe.text, id);
  const step = p?.steps[Math.min(at, p.steps.length - 1)] ?? '';
  const said = step.toLowerCase();
  // An ingredient belongs to a step when the step names its last word.
  const chips = parse && p ? p.lines.filter((l) => parse(l.text).some((i) => said.includes(i.name.split(' ').at(-1)!.replace(/s$/, '')))) : [];
  const length = minutes(step);
  const start = () => { setNow(Date.now()); setTimer({ end: Date.now() + length * 60_000, step: at }); };

  return (
    <div className="cook">
      <m-top-app-bar type="small" headline={p?.title ?? 'Recipe'}>
        <m-icon-button slot="leading" aria-label="Close" icon={icon('close')} onClick={() => go(`recipe/${id}`)} />
        {awake && <div slot="trailing" className="actions"><span className="sync">Screen stays on</span></div>}
      </m-top-app-bar>
      <div className="content"><main>
        <Seg label="View" options={[['step', 'One step'], ['all', 'All steps'], ['ingredients', 'Ingredients']]} value={view} onChange={setView} />
        {timer && (
          <section className="card timer" role="timer">
            <strong>{clock(left)}</strong>
            <span className="line">{left ? `Step ${timer.step + 1}` : 'Time is up'}</span>
            <m-button variant="text" onClick={() => setTimer(null)}>Stop</m-button>
          </section>
        )}
        {view === 'ingredients' && p?.lines.map((l, i) => <div className="stepline" key={i}><span>{l.text}</span></div>)}
        {view === 'all' && p?.steps.map((s, i) => (
          <button className={i < at ? 'stepline past' : 'stepline'} key={i} onClick={() => { setAt(i); setView('step'); }}><b>{i + 1}</b><span>{s}</span></button>
        ))}
        {view === 'step' && p && (
          <>
            <p className="line">Step {at + 1} of {p.steps.length}</p>
            <div className="chips">{chips.map((c, i) => <span key={i}>{c.text}</span>)}</div>
            <p className="big">{step}</p>
            {length > 0 && <m-button variant="tonal" onClick={start}>Start {length} min timer</m-button>}
            <div className="next">
              <m-button variant="outlined" disabled={at === 0 || undefined} onClick={() => setAt(at - 1)}>Previous</m-button>
              <m-button variant="filled" disabled={at >= p.steps.length - 1 || undefined} onClick={() => setAt(at + 1)}>Next step</m-button>
            </div>
          </>
        )}
      </main></div>
    </div>
  );
}
