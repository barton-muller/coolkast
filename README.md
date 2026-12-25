# Coolkast

Recipes, a week plan, a shopping list and a cupboard, kept in a git repo you own. The name is a pun on *koelkast*, Dutch for fridge.

![Recipes, week calendar, shopping list and cooking mode](docs/img/overview.png)

[Open the app](https://barton-muller.github.io/coolkast/) · [Install](#install) · [Your data](#your-data) · [Features](#features)

## Install

Open the web app on your phone and choose "Add to home screen".

The Android app can also add a recipe from its link. No release is published yet. To publish one, run `scripts/setup-release.sh` once, then bump `version` in `package.json`.

## Your data

Coolkast writes to a folder `coolkast/` in a repo you choose. **Use a private repo.** Recipes are markdown files you can also open in Obsidian. Everything else is JSON.

## Features

- Add recipes by link (Android app), by pasting recipe JSON or a page's source, by importing markdown files, or by hand.
- Search by name or ingredient.
- Put recipes on the next seven days. Check what you already have before you shop.
- The list joins ingredients that mean the same thing and adds up amounts that are compatible.
- Sort the list by shop section or by meal. It works with no signal.
- At the till, sync. Things two phones both ticked are flagged.
- A family link: others can see the list, tick items and add to it, and nothing else.
- Cooking mode with large steps, timers and the screen kept on.

The family link uses [git-as-backend-central](https://github.com/barton-muller/git-as-backend-central). It keeps a token for your data repo, encrypted with the link's secret. Use a fine-grained token limited to that repo. Anyone who has the link can use it, so turn it off when you are done.

## About this project

Written by an AI assistant (Claude). Checked with model, parser and sync tests in Node and browser tests at phone and desktop sizes. A debug Android build compiles. It has not been tried on a device. macOS has not been built.

## For developers

See [AGENTS.md](AGENTS.md). The ingredient parser is [ingredient-parser-typescript](https://github.com/vnekhai-personal/ingredient-parser-typescript) (MIT). Ingredient names come from Open Food Facts under the ODbL, see [src/data](src/data/README.md).

## Licence

MIT for the code. The data in `src/data/off-index.json` is under the ODbL.
