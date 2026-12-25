// Port of a Python preprocessor and matcher around ingredient-parser. tests/fixtures.json records the expected output.
import { parse_ingredient } from 'ingredient-parser-typescript';

const MODIFIERS = new Set(
  ('fresh large medium small ripe baby free-range lean low-sodium unsalted homemade store-bought full-fat raw ' +
    'mild neutral chopped sliced grated toasted steamed crusty leftover whole mixed-colour').split(' '),
);

const REWRITES: [RegExp, string][] = [
  [/desiccated \(shredded coconut\)/gi, 'desiccated coconut'],
  [/(?<![\p{L}\p{N}_])\p{Nd}+\s*[×x]\s+(?=\p{Nd}+\s*g(?![\p{L}\p{N}_]))/giu, ''],
  [/\b(\d+) portions\b/gi, '$1'],
  [/,\s*in (oil|water|brine)\b/gi, ''],
  [/\bin water\b/gi, ''],
];

export interface Amount { qty: number; unit: string; each: boolean }
export interface Item { name: string; parents: string[]; note: string; matched: boolean }
export interface Parsed extends Item { amounts: Amount[] }
export interface Taxonomy { index: Record<string, string>; parents: Record<string, string[]> }

// A range takes its upper bound. `each` marks a pack size such as the 400 g in "2 x 400 g tins".
function amountsOf(parsed: ReturnType<typeof parse_ingredient>): Amount[] {
  return parsed.amount.flatMap((a) => {
    if (!('quantity_max' in a) || typeof a.quantity_max === 'string') return [];
    const qty = Number(a.quantity_max.n) / Number(a.quantity_max.d);
    const unit = a.text.replace(/^[\d\s./-]+x?\s*/, '');
    return [{ qty, unit, each: a.SINGULAR }];
  });
}

function singular(word: string): string {
  if (word.endsWith('chillies')) return `${word.slice(0, -3)}i`;
  if (word.endsWith('chilies')) return word.slice(0, -3);
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(oes|ches|shes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

const split = (text: string) => text.split(/\s+/).filter(Boolean);

export function key(text: string): string {
  const words = split(text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('-', ' '));
  if (words.length) words[words.length - 1] = singular(words[words.length - 1]);
  return words.join(' ');
}

export function createParser({ index, parents }: Taxonomy, aliases: Record<string, string>) {
  const known = new Map(Object.entries(index));
  const overrides = new Map(Object.entries(aliases).map(([alias, canonical]) => [key(alias), canonical]));
  const parentsOf = new Map(Object.entries(parents));

  function resolve(name: string): { name: string; removed: string[]; matched: boolean } {
    const direct = overrides.get(key(name));
    if (direct) return { name: direct, removed: [], matched: true };
    const words = split(name);
    const removed = words.filter((w) => MODIFIERS.has(w.toLowerCase()));
    const k = key(words.filter((w) => !MODIFIERS.has(w.toLowerCase())).join(' ') || name);
    const hit = overrides.get(k) || known.get(k);
    return { name: hit || k, removed, matched: !!hit };
  }

  return function parse(line: string): Parsed[] {
    // The rewrite below drops the "2 x" of "2 x 400 g", so it is put back on the count.
    const times = Number(/(\d+)\s*[×x]\s+\d+\s*g\b/i.exec(line)?.[1] ?? 1);
    let text = REWRITES.reduce((t, [pattern, repl]) => t.replace(pattern, repl), line);
    const asides = Array.from(text.matchAll(/\(+([^()]*)\)+/g), (m) => m[1]);
    text = text.replace(/\(+[^()]*\)+/g, '').trim();
    const parsed = parse_ingredient(text);
    let names = parsed.name.map((n) => n.text);
    let alternatives: string[] = [];
    if (names.length > 1 && /\bor\b/i.test(text)) [names, alternatives] = [names.slice(0, 1), names.slice(1)];
    const extra = [parsed.preparation, parsed.comment].flatMap((f) => (f ? [f.text] : []));
    if (alternatives.length) extra.push(`or ${alternatives.join(' / ')}`);
    const amounts = amountsOf(parsed).map((a) => (a.each ? a : { ...a, qty: a.qty * times }));
    return names.map((raw) => {
      const { name, removed, matched } = resolve(raw);
      const note = [...new Set([...removed, ...extra, ...asides])].join('; ');
      return { name, parents: parentsOf.get(name) ?? [], note, matched, amounts };
    });
  };
}
