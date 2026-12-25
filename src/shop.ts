// The shopping list is computed from the plan, the recipes and the cupboard. It is never stored.
import type { Amount, Parsed as Item } from './ingredients.ts';
import { live, slug, type Shared, type State } from './model.ts';
import { parseRecipe } from './recipe.ts';

export type Parse = (line: string) => Item[];

export const SECTIONS = ['Fruit and veg', 'Meat and fish', 'Dairy and chilled', 'Bakery', 'Tins and jars', 'Dry goods', 'Herbs and spices', 'Frozen', 'Cleaning', 'Other'] as const;
export type Section = (typeof SECTIONS)[number];

// First match wins, so the specific rules come before the general ones.
const RULES: [Section, RegExp][] = [
  ['Frozen', /\bfrozen\b|ice cream/],
  ['Cleaning', /washing|detergent|bin bag|sponge|bleach|cleaner|toilet|kitchen roll|foil|soap|shampoo|toothpaste/],
  ['Meat and fish', /ground (pork|beef|lamb|chicken|turkey)/],
  ['Dry goods', /corn ?starch|cornflour/],
  ['Herbs and spices', /^(dried|ground|smoked) |chill?i flake|cardamom|powder|seed|spice|paprika|cumin|turmeric|cinnamon|oregano|salt|black pepper|white pepper|chili flake|bay lea|masala|nutmeg|saffron/],
  ['Fruit and veg', /butternut|green bean|sugar snap|galangal|okra|daikon|mushroom/],
  ['Tins and jars', /tinned|paste|sauce|stock|broth|oil|vinegar|coconut milk|chickpea|lentil|bean|passata|honey|syrup|tahini|mustard|miso|jam|peanut butter|sun-dried|olive|caper|gochujang|sriracha|doubanjiang|wine/],
  ['Meat and fish', /chicken|beef|pork|lamb|sausage|bacon|prosciutto|ham\b|fish|salmon|tuna|prawn|shrimp|mince|chorizo/],
  ['Dairy and chilled', /milk|cream|cheese|cheddar|\bbutter\b|yog|egg|parmesan|feta|halloumi|mozzarella|ricotta|tofu|hummus/],
  ['Bakery', /bread|bun|wrap|tortilla|pitta|naan|roll\b|baguette|croissant/],
  ['Dry goods', /rice|pasta|spaghetti|noodle|orzo|rigatoni|penne|lasagne|flour|sugar|oat|couscous|quinoa|nut|almond|cashew|raisin|coffee|tea\b|cereal|yeast/],
  ['Fruit and veg', /onion|garlic|tomato|potato|pepper|carrot|spinach|lettuce|courgette|aubergine|mushroom|lemon|lime|apple|banana|ginger|chil|coriander|basil|parsley|mint|cabbage|kale|broccoli|cauliflower|squash|celery|leek|cucumber|avocado|berry|orange|mango|herb|thyme|rosemary|sage|chive|dill|corn|pea\b|shallot|radish|beetroot|salad/],
];
export const sectionOf = (name: string): Section => RULES.find(([, re]) => re.test(name))?.[0] ?? 'Other';

// Things a kitchen usually has. The plan asks about these instead of putting them on the list.
const STAPLE = /(^|\s)(salt|black pepper|oil|sugar|flour|rice|pasta|spaghetti|vinegar|stock|broth|soy sauce|honey|garlic)$|^(ground|dried|smoked) |powder$|masala$|paprika|cumin|turmeric/;
export const isStaple = (name: string) => STAPLE.test(name);

export interface Use { recipe: string; title: string; line: string; amounts: Amount[]; unticked: boolean }
export interface Entry { name: string; section: Section; uses: Use[]; extra: boolean; cupboard: boolean; matched: boolean }

const liveMap = <T extends { id: string; updatedAt: number; deleted?: boolean }>(r: Record<string, T>) => new Map(live(r).map((x) => [x.id, x]));

export function plannedRecipes(s: State) {
  const recipes = liveMap(s.recipes);
  return live(s.plan).flatMap((p) => {
    const r = p.planned ? recipes.get(p.id) : undefined;
    return r ? [{ plan: p, recipe: r, parsed: parseRecipe(r.text, r.id) }] : [];
  });
}

// Every ingredient the plan and the extras mention, whether or not it needs buying.
export function mentioned(s: State, parse: Parse): Entry[] {
  const entries = new Map<string, Entry>();
  const pantry = new Set(live(s.pantry).map((p) => p.name));
  const entry = (name: string, matched = true) => {
    let e = entries.get(name);
    if (!e) entries.set(name, (e = { name, section: sectionOf(name), uses: [], extra: false, matched, cupboard: pantry.has(name) || isStaple(name) }));
    return e;
  };
  for (const { plan, recipe, parsed } of plannedRecipes(s)) {
    if (plan.bought) continue;
    for (const line of parsed.lines) {
      for (const item of parse(line.text)) {
        if (item.name && item.name !== 'water') {
          entry(item.name, item.matched).uses.push({ recipe: recipe.id, title: parsed.title, line: line.text, amounts: item.amounts, unticked: !line.checked });
        }
      }
    }
  }
  for (const x of [...live(s.extras), ...familyAdds(s).map((a) => ({ name: a.item }))]) {
    const [hit] = parse(x.name);
    entry(hit?.matched ? hit.name : x.name.toLowerCase()).extra = true;
  }
  return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// On the list: added by hand, or unticked in a recipe, or not something in the cupboard, or marked low or out.
export function shoppingList(s: State, entries: Entry[]): Entry[] {
  const status = new Map(live(s.pantry).map((p) => [p.name, p.status]));
  const skipped = new Set(live(s.skips).map((k) => k.item));
  return entries.filter((e) => {
    if (e.extra) return true;
    if (skipped.has(e.name)) return false;
    const have = status.get(e.name) ?? (e.cupboard ? 'have' : 'out');
    return have !== 'have' || e.uses.some((u) => u.unticked);
  });
}

const UNITS: Record<string, [string, number]> = {
  g: ['g', 1], gram: ['g', 1], grams: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000],
  tsp: ['ml', 5], tsps: ['ml', 5], teaspoon: ['ml', 5], teaspoons: ['ml', 5], tbsp: ['ml', 15], tbsps: ['ml', 15], tablespoon: ['ml', 15], tablespoons: ['ml', 15],
  cup: ['ml', 240], cups: ['ml', 240], oz: ['g', 28.35], ounce: ['g', 28.35], ounces: ['g', 28.35], lb: ['g', 453.6], lbs: ['g', 453.6], pound: ['g', 453.6], pounds: ['g', 453.6],
};
const METRIC = /^(g|grams?|kg|ml|l|litres?)$/;
const round = (n: number) => String(Math.round(n * 100) / 100);

// One amount per ingredient line: a pack size times its count, otherwise the metric figure if the line gives two.
function pick(amounts: Amount[]): { qty: number; unit: string } | undefined {
  const size = amounts.find((a) => a.each && UNITS[a.unit]);
  const count = amounts.find((a) => !a.each && !UNITS[a.unit]);
  if (size && count) return { qty: size.qty * count.qty, unit: size.unit };
  return amounts.find((a) => METRIC.test(a.unit)) ?? amounts[0];
}

// Adds up what is compatible (mass, volume or the same count word) and lists the rest side by side.
export function total(uses: Use[]): string {
  const sums = new Map<string, { qty: number; raw: Set<string> }>();
  for (const u of uses) {
    const a = pick(u.amounts);
    if (!a) continue;
    const unit = a.unit.replace(/^(small|medium|large|heaped|generous) /, '');
    const [base, factor] = UNITS[unit] ?? [unit.replace(/(ch|sh)es$|s$/, '$1'), 1];
    const sum = sums.get(base) ?? { qty: 0, raw: new Set<string>() };
    sum.qty += a.qty * factor;
    sum.raw.add(unit);
    sums.set(base, sum);
  }
  return [...sums].map(([base, { qty, raw }]) => {
    // A single unit is shown as written: two cups stay two cups.
    const [only] = raw;
    if (raw.size === 1 && UNITS[only]) return `${round(qty / UNITS[only][1])} ${only}`;
    if (base === 'g') return qty >= 1000 ? `${round(qty / 1000)} kg` : `${round(qty)} g`;
    if (base === 'ml') return qty >= 1000 ? `${round(qty / 1000)} l` : `${round(qty)} ml`;
    return base ? `${round(qty)} ${qty > 1 ? `${base}${/(ch|sh)$/.test(base) ? 'es' : 's'}` : base}` : round(qty);
  }).join(' + ');
}

export const familyAdds = (s: State) => live(s.shared).filter((r) => r.by && r.add);

// Visitors can only add records, so their latest one per item counts.
export function familyTicks(s: State): Shared[] {
  const latest = new Map<string, Shared>();
  for (const r of live(s.shared).sort((a, b) => a.updatedAt - b.updatedAt)) if (r.by && !r.add) latest.set(`${r.by}\n${r.item}`, r);
  return [...latest.values()];
}

export interface ItemState { done: boolean; by: string[] }

export function tickState(s: State): Map<string, ItemState> {
  const out = new Map<string, ItemState>();
  for (const t of [...live(s.ticks), ...familyTicks(s)]) {
    if (!t.done) continue;
    const v = out.get(t.item) ?? { done: true, by: [] };
    v.by.push(t.by!);
    out.set(t.item, v);
  }
  return out;
}

export const doubleBuys = (ticks: Map<string, ItemState>) => [...ticks].filter(([, v]) => v.by.length > 1);

// The records that make shared.json match the list. Only what differs is returned.
export function mirror(s: State, list: Entry[], now = Date.now()): Shared[] {
  const want = new Map(list.map((e) => [`list-${slug(e.name)}`, { item: e.name, amount: total(e.uses), section: e.section }]));
  const out: Shared[] = [];
  for (const [id, w] of want) {
    const r = s.shared[id];
    if (!r || r.deleted || r.item !== w.item || r.amount !== w.amount || r.section !== w.section) out.push({ id, ...w, updatedAt: now });
  }
  for (const r of live(s.shared)) if (r.id.startsWith('list-') && !r.by && !want.has(r.id)) out.push({ ...r, deleted: true, updatedAt: now });
  // The app's own ticks, so visitors see what is already in the trolley.
  for (const e of list) {
    const id = `list-${slug(e.name)}`;
    const done = live(s.ticks).some((t) => t.item === e.name && t.done);
    const r = out.find((x) => x.id === id) ?? s.shared[id];
    if (r && !!r.done !== done) {
      const next = { ...r, done, updatedAt: now };
      const at = out.findIndex((x) => x.id === id);
      if (at < 0) out.push(next);
      else out[at] = next;
    }
  }
  return out;
}
