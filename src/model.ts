import { mergeRecords, mergeText } from 'git-as-backend/merge';

// Every record has an id (its key), an `updatedAt` (epoch ms) and, once deleted, `deleted: true`. Deletes are tombstones, never removals,
// so a delete reaches other devices and is not undone by one that still has the record. The newest `updatedAt` wins per record.
export interface Rec { id: string; updatedAt: number; deleted?: boolean; sample?: boolean }
export type Status = 'have' | 'low' | 'out';
export interface Recipe extends Rec { text: string }
export interface Pantry extends Rec { name: string; status: Status }
// `days` are dates (YYYY-MM-DD) the recipe is on the calendar.
export interface Plan extends Rec { planned: boolean; weekly: boolean; bought: boolean; days?: string[] }
export interface Extra extends Rec { name: string }
export interface Tick extends Rec { item: string; by: string; done: boolean }
export interface Skip extends Rec { item: string }
export interface Alias extends Rec { alias: string; canonical: string }
// shared.json is the only file a family link can read. The app writes `list-*` records; visitors only add records with `by`.
export interface Shared extends Rec { item: string; by?: string; done?: boolean; add?: boolean; amount?: string; section?: string }
export interface Link extends Rec { shareId: string; secret: string }

export interface State {
  recipes: Record<string, Recipe>;
  pantry: Record<string, Pantry>;
  plan: Record<string, Plan>;
  extras: Record<string, Extra>;
  ticks: Record<string, Tick>;
  skips: Record<string, Skip>;
  aliases: Record<string, Alias>;
  shared: Record<string, Shared>;
  links: Record<string, Link>;
}
export type Kind = keyof State;
export const KINDS: readonly Kind[] = ['recipes', 'pantry', 'plan', 'extras', 'ticks', 'skips', 'aliases', 'shared', 'links'];
export const emptyState = (): State => ({ recipes: {}, pantry: {}, plan: {}, extras: {}, ticks: {}, skips: {}, aliases: {}, shared: {}, links: {} });

// Recipes are one markdown file each, so they stay readable in Obsidian or any editor. Everything else is one JSON file per kind.
const RECIPE = /^recipes\/([^/]+)\.md$/;
const JSON_KINDS = KINDS.filter((k) => k !== 'recipes');
export const FILE = (k: Kind) => `${k}.json`;
export const isDataPath = (p: string) => JSON_KINDS.some((k) => FILE(k) === p) || RECIPE.test(p);

const sorted = <T extends Rec>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)));
const parse = (t: string | undefined): Record<string, Rec> => {
  try { const v = t ? JSON.parse(t) : {}; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
};

export function frontmatter(text: string, key: string): string | undefined {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
  const m = block && new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(block);
  return m ? m[1].trim().replace(/^(["'])(.*)\1$/, '$2').trim() : undefined;
}

export function setFrontmatter(text: string, key: string, value: string): string {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return `---\n${key}: ${value}\n---\n${text}`;
  const line = new RegExp(`^${key}:.*$`, 'm');
  const block = line.test(m[1]) ? m[1].replace(line, () => `${key}: ${value}`) : `${m[1]}\n${key}: ${value}`;
  return `---\n${block}\n---${text.slice(m[0].length)}`;
}

export function toFiles(s: State): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of JSON_KINDS) {
    const live = Object.fromEntries(Object.entries(s[k]).filter(([, r]) => !r.sample));
    out[FILE(k)] = `${JSON.stringify(sorted(live), null, 2)}\n`;
  }
  for (const r of Object.values(s.recipes)) if (!r.sample) out[`recipes/${r.id}.md`] = r.text;
  return out;
}

export function fromFiles(files: Record<string, string>): State {
  const s = emptyState();
  for (const k of JSON_KINDS) (s[k] as Record<string, Rec>) = parse(files[FILE(k)]);
  for (const [path, text] of Object.entries(files)) {
    const id = RECIPE.exec(path)?.[1];
    if (!id) continue;
    const deleted = frontmatter(text, 'deleted') === 'true';
    s.recipes[id] = { id, text, updatedAt: Number(frontmatter(text, 'updated')) || 0, ...(deleted && { deleted }) };
  }
  return s;
}

export function mergeState(a: State, b: State): State {
  const s = emptyState();
  for (const k of JSON_KINDS) (s[k] as Record<string, Rec>) = mergeRecords<Rec>(a[k], b[k]);
  // A tie goes to `b`: a recipe edited in another editor keeps its `updated` value and must still arrive.
  s.recipes = { ...a.recipes };
  for (const [id, r] of Object.entries(b.recipes)) if (!a.recipes[id] || r.updatedAt >= a.recipes[id].updatedAt) s.recipes[id] = r;
  return s;
}

// The merge `syncFiles` calls for each file: records merge per id, newest wins. Other files use the library's default text rule.
export function mergeFile(path: string, base: string | undefined, local: string | undefined, remote: string | undefined): string | null {
  if (RECIPE.test(path) || !isDataPath(path)) return mergeText(path, base, local, remote);
  if (local === undefined) return remote ?? null;
  if (remote === undefined) return local;
  return `${JSON.stringify(sorted(mergeRecords<Rec>(parse(local), parse(remote))), null, 2)}\n`;
}

export const id = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const slug = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || id();
export const live = <T extends Rec>(r: Record<string, T>) => Object.values(r).filter((x) => !x.deleted);

// Written to the data folder so people and AI agents know the format. Update it when you change the kinds above.
export const DATA_README = `# Data folder

Written by Coolkast. Keep this repo private: it holds your recipes.

- \`recipes/*.md\`: one recipe each, with an \`## Ingredients\` checklist and \`## Instructions\`. An unticked box means you do not have it.
- \`pantry.json\`: \`{ name, status: have|low|out }\`
- \`plan.json\`: \`{ planned, weekly, bought, days: ["YYYY-MM-DD"] }\`, keyed by recipe file name
- \`extras.json\`: \`{ name }\`
- \`ticks.json\`: \`{ item, by, done }\`, one per item and device
- \`skips.json\`: \`{ item }\`, already got this week
- \`aliases.json\`: \`{ alias, canonical }\`
- \`shared.json\`: the list a family link shows, and what visitors ticked or added
- \`links.json\`: the family link, \`{ shareId, secret }\`. Whoever has it can read \`shared.json\`

Every JSON record also has \`id\` (its key) and \`updatedAt\` (epoch milliseconds). When you edit by hand or with a script:

1. Set \`updatedAt\` to now on every record you change. The newest \`updatedAt\` wins when devices merge.
2. Never remove a record. Set \`"deleted": true\` and bump \`updatedAt\`, so the delete reaches other devices.
3. In a recipe file, leave the \`updated\` line in the frontmatter as it is.
`;
