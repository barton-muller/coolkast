// Loads the parser and its data on first use, so the rest of the app starts without them.
import type { Alias } from './model.ts';
import type { Parse } from './shop.ts';

export async function loadParser(userAliases: Alias[]): Promise<Parse> {
  const [{ createParser }, off, aliases] = await Promise.all([import('./ingredients.ts'), import('./data/off-index.json'), import('./data/aliases.json')]);
  const parse = createParser(off.default, { ...aliases.default, ...Object.fromEntries(userAliases.map((a) => [a.alias, a.canonical])) });
  const cache = new Map<string, ReturnType<Parse>>();
  return (line) => {
    let hit = cache.get(line);
    if (!hit) cache.set(line, (hit = parse(line)));
    return hit;
  };
}
