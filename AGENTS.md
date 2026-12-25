# AGENTS.md

`CLAUDE.md` is a symlink to this file.

Coolkast: recipes, a week plan, a shopping list and a cupboard for two people, made from [md3-git-app-starter](https://github.com/barton-muller/md3-git-app-starter). This repo is public. Never commit anyone's recipes or data.

## Commands
`npm run dev`, `npm run build`, `npm test` (model, parser, list and sync, in Node), `npm run test:ui` (Playwright), `npm run test:family` (needs `git-as-backend-central` cloned next to this repo, with its dependencies), `npm run screenshots`.

## Rules
- Managed files listed in `.starter.json` come from the starter. Change them there. `vite.config.ts` is the exception (see `.starter-ignore`).
- All data changes go through `put` and `remove` from `useStore()`. Deletes are tombstones.
- `src/model.ts`, `recipe.ts`, `shop.ts` and `ingredients.ts` stay free of React and browser APIs.
- `tests/fixtures.json` records the expected parser output. Do not edit it to make a test pass.
- Plain short text. No emojis.

## Layout
- `src/model.ts`: records and files. Recipes are `recipes/*.md`, the rest is one JSON file per kind.
- `src/ingredients.ts`, `src/parser.ts`, `src/data/`: ingredient parsing and naming.
- `src/week.ts`: planned status and calendar days.
- `src/recipe.ts`: recipe markdown and recipe JSON.
- `src/shop.ts`: the shopping list, amounts and shop sections.
- `src/family.ts`, `src/views/Family.tsx`, `src/views/Share.tsx`: the family link. It can read and append to `shared.json` only.
- `src/link.ts`: recipe pages fetched natively in the Tauri app.
- `src/views/`: Recipes, Recipe, Cook, Week, Shop, Pantry, Settings.

## Deploy
A push to `main` publishes to GitHub Pages. A version bump in `package.json` also builds the apps.
