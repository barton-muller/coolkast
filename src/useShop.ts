import { useEffect, useMemo, useState } from 'react';
import { live } from './model';
import { loadParser } from './parser';
import { mentioned, shoppingList, tickState, type Parse } from './shop';
import { useStore } from './store';

// `parse` is null while the parser loads.
export function useParser(): Parse | null {
  const { state } = useStore();
  const aliases = live(state.aliases);
  const key = aliases.map((a) => `${a.alias}=${a.canonical}`).join('\n');
  const [parse, setParse] = useState<{ fn: Parse } | null>(null);
  useEffect(() => {
    let current = true;
    void loadParser(aliases).then((fn) => { if (current) setParse({ fn }); });
    return () => { current = false; };
  }, [key]);
  return parse?.fn ?? null;
}

export function useShop() {
  const { state } = useStore();
  const parse = useParser();
  return useMemo(() => {
    const entries = parse ? mentioned(state, parse) : [];
    return { ready: !!parse, parse, entries, list: shoppingList(state, entries), ticks: tickState(state) };
  }, [state, parse]);
}
