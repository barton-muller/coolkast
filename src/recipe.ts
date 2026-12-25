// Reads and writes recipe markdown. No React and no browser APIs, so `npm test` runs it in Node.
import { frontmatter, setFrontmatter } from './model.ts';

export interface Line { text: string; checked: boolean }
export interface Parsed { title: string; url: string; servings: string; time: string; lines: Line[]; steps: string[] }

const CHECK = /^\s*[-*] \[([ xX])\]\s+(.*\S)/;

function section(text: string, name: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^## /.test(line)) inside = line.slice(3).trim().toLowerCase() === name;
    else if (inside) out.push(line);
  }
  return out;
}

export function parseRecipe(text: string, fallback = 'Recipe'): Parsed {
  const heading = /^# +(.*)$/m.exec(text)?.[1]?.trim() ?? fallback;
  const link = /^\[(.*)\]\((https?:[^)]*)\)$/.exec(heading);
  return {
    title: (link ? link[1] : heading) || fallback,
    url: link?.[2] ?? '',
    servings: frontmatter(text, 'yield') ?? '',
    time: frontmatter(text, 'total_time') ?? '',
    lines: section(text, 'ingredients').flatMap((l) => {
      const m = CHECK.exec(l);
      return m ? [{ text: m[2], checked: m[1] !== ' ' }] : [];
    }),
    steps: section(text, 'instructions').flatMap((l) => {
      const m = /^\s*(?:[-*]|\d+\.)\s+(.*\S)/.exec(l);
      return m ? [m[1]] : [];
    }),
  };
}

// Sets the box of the nth ingredient, counting only boxes in the Ingredients section.
export function setChecked(text: string, index: number, on: boolean): string {
  let inside = false;
  let n = -1;
  return text.split('\n').map((line) => {
    if (/^## /.test(line)) inside = line.slice(3).trim().toLowerCase() === 'ingredients';
    if (!inside || !CHECK.test(line) || ++n !== index) return line;
    return line.replace(/\[[ xX]\]/, on ? '[x]' : '[ ]');
  }).join('\n');
}

// Ticks the given ingredient lines and leaves every other character as it was.
export function tickLines(text: string, lines: ReadonlySet<string>): string {
  return text.replace(/^(\s*[-*] )\[ \](\s+(.*\S))/gm, (all, pre, rest, line) => (lines.has(line) ? `${pre}[x]${rest}` : all));
}

export const stamp = (text: string, now = Date.now()) => setFrontmatter(text, 'updated', String(now));

export interface Draft { title: string; url?: string; servings?: string; time?: string; ingredients: string[]; steps: string[] }

export function toMarkdown(d: Draft): string {
  const title = d.url ? `[${d.title}](${d.url})` : d.title;
  return [
    '---', `yield: ${d.servings ?? ''}`, `total_time: ${d.time ?? ''}`, '---',
    `# ${title}`, '',
    '## Ingredients', ...d.ingredients.map((i) => `- [x] ${i}`), '',
    '## Instructions', ...d.steps.map((s) => `- ${s}`), '',
    '## Notes', '',
  ].join('\n');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°' };
const clean = (v: unknown): string =>
  String(v ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (all, hex, n) => { const c = parseInt(n, hex ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : all; })
    .replace(/&([a-z0-9]+);/gi, (all, n) => ENTITIES[n] ?? all)
    .replace(/\s+/g, ' ')
    .trim();

type Json = Record<string, unknown>;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

function findRecipe(node: unknown): Json | undefined {
  if (!node || typeof node !== 'object') return;
  if (!Array.isArray(node) && list((node as Json)['@type']).includes('Recipe')) return node as Json;
  for (const child of Object.values(node)) {
    const hit = findRecipe(child);
    if (hit) return hit;
  }
}

function steps(node: unknown): string[] {
  return list(node).flatMap((s) => {
    if (typeof s === 'string') return s.split(/\r?\n/).map(clean).filter(Boolean);
    const o = s as Json;
    return o.itemListElement ? steps(o.itemListElement) : [clean(o.text ?? o.name)].filter(Boolean);
  });
}

function duration(v: unknown): string {
  const m = /^P(?:\d+D)?T(?:(\d+)H)?(?:(\d+)M)?/.exec(String(v ?? ''));
  return m ? [m[1] && `${m[1]}h`, m[2] && `${m[2]}m`].filter(Boolean).join(' ') : clean(v);
}

// Takes recipe JSON (schema.org) or a saved web page that contains it.
export function fromJson(input: string): Draft {
  const blocks = [...input.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const block of blocks.length ? blocks : [input]) {
    let data: unknown;
    try { data = JSON.parse(block); } catch { continue; }
    const r = findRecipe(data);
    if (!r) continue;
    const url = clean(r.url ?? (r.mainEntityOfPage as Json | undefined)?.['@id'] ?? r.mainEntityOfPage);
    return {
      title: clean(r.name) || 'Recipe',
      url: /^https?:\/\/\S+$/.test(url) ? url : '',
      servings: clean(list(r.recipeYield)[0]),
      time: duration(r.totalTime),
      ingredients: list(r.recipeIngredient).map(clean).filter(Boolean),
      steps: steps(r.recipeInstructions),
    };
  }
  throw new Error('No recipe found. Paste recipe JSON or the source of a recipe page.');
}

export function minutes(step: string): number {
  const m = /(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(hours?|hrs?|minutes?|mins?)\b/i.exec(step);
  return m ? Number(m[2] ?? m[1]) * (m[3].toLowerCase().startsWith('h') ? 60 : 1) : 0;
}
