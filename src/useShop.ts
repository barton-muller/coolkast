import { useEffect, useMemo, useState } from 'react';
import { live } from './model';
import { loadParser } from './parser';
import { mentioned, mirror as diff, shoppingList, tickState, type Parse } from './shop';
import { useStore } from './store';

// `parse` is null while the parser loads.
export function useParser(wanted = true): Parse | null {
  const { state } = useStore();
  const aliases = live(state.aliases);
  const key = aliases.map((a) => `${a.alias}=${a.canonical}`).join('\n');
  const [parse, setParse] = useState<{ fn: Parse } | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    void loadParser(aliases).then((fn) => { if (current) setParse({ fn }); });
    return () => { current = false; };
  }, [key, wanted]);
  return parse?.fn ?? null;
}

export function useShop(wanted = true) {
  const { state } = useStore();
  const parse = useParser(wanted);
  return useMemo(() => {
    const entries = parse ? mentioned(state, parse) : [];
    return { ready: !!parse, parse, entries, list: shoppingList(state, entries), ticks: tickState(state) };
  }, [state, parse]);
}

// While a family link exists, keeps shared.json equal to the list.
export function useFamilyMirror() {
  const { state, mirror } = useStore();
  const linked = live(state.links).length > 0;
  const { ready, list } = useShop(linked);
  useEffect(() => { if (linked && ready) mirror(diff(state, list)); }, [state, ready]);
}
