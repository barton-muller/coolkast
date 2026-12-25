import { emptyState, slug, type State } from './model.ts';
import { toMarkdown, type Draft } from './recipe.ts';

const RECIPES: Draft[] = [
  { title: 'Sample: tomato pasta', servings: '2', time: '25m', ingredients: ['200g spaghetti', '1 tbsp olive oil', '2 cloves garlic, sliced', '400g tin chopped tomatoes', 'fresh basil'],
    steps: ['Boil the spaghetti for 10 minutes.', 'Fry the garlic in the oil for 2 minutes, add the tomatoes and simmer for 15 minutes.', 'Toss with the pasta and basil.'] },
  { title: 'Sample: lentil soup', servings: '4', time: '40m', ingredients: ['1 onion, chopped', '2 carrots, diced', '1 tsp ground cumin', '200g red lentils', '1 litre vegetable stock'],
    steps: ['Fry the onion and carrots for 5 minutes.', 'Add the cumin, lentils and stock.', 'Simmer for 25 minutes.'] },
];

// Test data a new install starts with. It carries `sample: true`, so it is never written to the repo.
export function sampleState(): State {
  const s = emptyState();
  for (const d of RECIPES) {
    const id = slug(d.title);
    s.recipes[id] = { id, text: toMarkdown(d), updatedAt: Date.UTC(2026, 11, 1), sample: true };
  }
  return s;
}
