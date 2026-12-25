// Model, list and sync checks against an in-memory git host. No browser, no network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { memoryStore, storeFromUrl } from 'git-as-backend/store';
import { fakes } from 'git-as-backend/testing';
import { BRAND } from '../src/brand.ts';
import { createParser } from '../src/ingredients.ts';
import { emptyState, fromFiles, mergeState, toFiles } from '../src/model.ts';
import { fromJson, minutes, parseRecipe, setChecked, stamp, tickLines, toMarkdown } from '../src/recipe.ts';
import { sampleState } from '../src/sample.ts';
import { doubleBuys, mentioned, mirror, sectionOf, shoppingList, tickState, total } from '../src/shop.ts';
import { syncState } from '../src/syncCore.ts';
import { isOn, isPlanned, nextDays, setDay } from '../src/week.ts';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failed++; };
const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const parse = createParser(load('../src/data/off-index.json'), load('../src/data/aliases.json'));

for (const { line, items } of load('../tests/fixtures.json')) {
  const got = parse(line).map(({ amounts, ...rest }) => rest);
  try { assert.deepStrictEqual(got, items); } catch { check(`parses "${line}"`, false); }
}
check('parser fixtures ran', load('../tests/fixtures.json').length > 10);

const md = toMarkdown({ title: 'Stew', url: 'https://example.org/stew', servings: '4', ingredients: ['2 x 400g tins chopped tomatoes', '1/4 tsp smoked paprika', '2 onions'], steps: ['Simmer for 20-25 minutes.'] });
{
  const r = parseRecipe(md);
  check('markdown round trip', r.title === 'Stew' && r.url.endsWith('/stew') && r.servings === '4' && r.lines.length === 3 && r.steps.length === 1);
  check('timer takes the upper bound', minutes(r.steps[0]) === 25 && minutes('Cook for 1 hour') === 60 && minutes('Serve.') === 0);
  const off = md.replace('- [x] 2 onions', '- [ ] 2 onions');
  check('ticking a line changes only that line', tickLines(off, new Set(['2 onions'])) === md && setChecked(md, 2, false) === off);
  const page = `<script type="application/ld+json">{"@graph":[{"@type":["Recipe"],"name":"A &amp; B","totalTime":"PT1H5M","recipeIngredient":["1 egg"],"recipeInstructions":[{"@type":"HowToSection","itemListElement":[{"text":"Boil."}]}]}]}</script>`;
  const d = fromJson(page);
  check('recipe JSON import', d.title === 'A & B' && d.time === '1h 5m' && d.ingredients[0] === '1 egg' && d.steps[0] === 'Boil.');
}

const s = emptyState();
s.recipes.stew = { id: 'stew', text: md, updatedAt: 1 };
s.plan.stew = { id: 'stew', planned: true, weekly: false, bought: false, updatedAt: 1 };
s.extras.a = { id: 'a', name: 'Washing-up liquid', updatedAt: 1 };
{
  const names = () => shoppingList(s, mentioned(s, parse)).map((e) => e.name).sort();
  const all = mentioned(s, parse);
  check('staples stay off the list', !names().includes('smoked paprika') && names().includes('onion') && names().includes('washing-up liquid'));
  check('pack sizes are multiplied', total(all.find((e) => e.name === 'tinned tomatoes').uses) === '800 g');
  s.pantry.p = { id: 'p', name: 'smoked paprika', status: 'out', updatedAt: 1 };
  check('a staple that ran out is listed', names().includes('smoked paprika'));
  s.pantry.o = { id: 'o', name: 'onion', status: 'have', updatedAt: 1 };
  check('an item in the cupboard is left off', !names().includes('onion'));
  s.recipes.stew.text = md.replace('- [x] 2 onions', '- [ ] 2 onions');
  check('an unticked line forces the item on', names().includes('onion'));
  check('sections', sectionOf('tinned tomatoes') === 'Tins and jars' && sectionOf('onion') === 'Fruit and veg' && sectionOf('black pepper') === 'Herbs and spices' && sectionOf('bell pepper') === 'Fruit and veg' && sectionOf('butternut squash') === 'Fruit and veg' && sectionOf('ground pork') === 'Meat and fish');
}

// family list
{
  const t = structuredClone(s);
  const list = () => shoppingList(t, mentioned(t, parse));
  const apply = () => { for (const r of mirror(t, list())) t.shared[r.id] = r; };
  apply();
  check('the shared list mirrors the list', Object.values(t.shared).length === list().length && mirror(t, list()).length === 0);
  t.ticks.a = { id: 'a', item: 'onion', by: 'Me', done: true, updatedAt: 2 };
  apply();
  check('a tick is mirrored', t.shared['list-onion'].done === true && mirror(t, list()).length === 0);
  t.shared['f-1'] = { id: 'f-1', item: 'onion', by: 'Gran', done: true, updatedAt: 3 };
  t.shared['f-2'] = { id: 'f-2', item: 'biscuits', by: 'Gran', add: true, updatedAt: 3 };
  check('a visitor tick makes a double buy', doubleBuys(tickState(t)).length === 1);
  check('a visitor addition joins the list', list().some((e) => e.name.startsWith('biscuit')));
  t.shared['f-3'] = { id: 'f-3', item: 'onion', by: 'Gran', done: false, updatedAt: 4 };
  check('a visitor can untick', doubleBuys(tickState(t)).length === 0);
}

// calendar
{
  const [today, , third] = nextDays(new Date(2026, 11, 28));
  check('seven days across a year end', nextDays(new Date(2026, 11, 28))[6] === '2027-01-03');
  const p = setDay(undefined, 'stew', third, true, today);
  check('putting a recipe on a day plans it', isPlanned(p, today) && isOn(p, third) && !isOn(p, today));
  check('taking it off keeps it planned', isPlanned(setDay(p, 'stew', third, false, today), today) && setDay(p, 'stew', third, false, today).days.length === 0);
  const eaten = { ...p, bought: true, days: ['2026-12-20'] };
  check('planned status ends once shopped for and past', !isPlanned(eaten, today) && isPlanned({ ...eaten, days: [third] }, today));
  check('planning it again needs shopping again', setDay(eaten, 'stew', third, true, today).bought === false);
  const weekly = { ...eaten, weekly: true, days: ['2026-12-23'] };
  check('a weekly recipe repeats on its weekday', isPlanned(weekly, today) && isOn(weekly, '2026-12-30') && !isOn(weekly, today));
  check('a weekly recipe can be taken off', !isOn(setDay(weekly, 'stew', '2026-12-30', false, today), '2026-12-30'));
}

// files
{
  const demo = sampleState();
  check('sample records are not written', !Object.keys(toFiles(demo)).some((p) => p.startsWith('recipes/')));
  const back = fromFiles(toFiles(s));
  check('files round trip', back.recipes.stew.text === s.recipes.stew.text && back.plan.stew.planned);
  const edited = { ...emptyState(), recipes: { stew: { id: 'stew', text: 'edited elsewhere', updatedAt: 1 } } };
  check('a recipe edited elsewhere arrives', mergeState(s, edited).recipes.stew.text === 'edited elsewhere');
}

// sync: two devices, one repo
async function twoDevices(store) {
  const tick = (by) => ({ id: `onion@${by}`, item: 'onion', by, done: true, updatedAt: Date.now() });
  let a = structuredClone(s);
  const first = await syncState(store, a, null);
  const second = await syncState(store, emptyState(), null);
  check('the second device gets the recipe file', second.state.recipes.stew?.text === a.recipes.stew.text);
  const b = second.state;
  a = first.state;
  a.ticks['onion@A'] = tick('A');
  b.ticks['onion@B'] = tick('B');
  b.recipes.stew = { ...b.recipes.stew, text: stamp(b.recipes.stew.text), updatedAt: Date.now() };
  const a2 = await syncState(store, a, first.base);
  const b2 = await syncState(store, b, second.base);
  const a3 = await syncState(store, a2.state, a2.base);
  check('both ticks survive and count as a double buy', doubleBuys(tickState(b2.state)).length === 1 && doubleBuys(tickState(a3.state)).length === 1);
  check('a recipe change reaches the other device', a3.state.recipes.stew.text === b2.state.recipes.stew.text);
  check('nothing to push when nothing changed', (await syncState(store, a3.state, a3.base)).pushed === 0);
}

await twoDevices(memoryStore());
const fake = fakes.github();
fake.seed({ 'README.md': 'x' });
await twoDevices(await storeFromUrl('https://github.com/me/data', { token: 't', folder: BRAND.folder, fetch: fake.fetch }));

process.exit(failed ? 1 : 0);
