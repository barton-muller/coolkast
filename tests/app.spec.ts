import { expect, test } from '@playwright/test';

test('plan a week, shop, finish', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/week');
  await page.getByRole('button', { name: 'Add a recipe on Tomorrow' }).click();
  await page.getByRole('button', { name: 'Sample: tomato pasta' }).click();
  await expect(page.getByRole('button', { name: 'Take Sample: tomato pasta off Tomorrow' })).toBeVisible();
  await page.goto('/#/recipes');
  await expect(page.getByRole('heading', { name: 'Planned' })).toBeVisible();

  await page.goto('/#/shop');
  await page.getByRole('button', { name: 'Check what we have' }).click();
  await page.getByRole('group', { name: 'garlic' }).getByRole('button', { name: 'Need' }).click();
  await page.getByRole('group', { name: 'basil' }).getByRole('button', { name: 'Have' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('basil', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('textbox', { name: 'Item' }).fill('Coffee');
  await page.getByRole('textbox', { name: 'Item' }).press('Enter');
  await expect(page.locator('m-dialog[open]')).toHaveCount(0);

  for (const name of ['garlic', 'tinned tomatoes', 'coffee']) await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText('olive oil', { exact: true })).toHaveCount(0);
  await page.getByText('garlic', { exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'At the till' }).click();
  await expect(page.getByText(/1 of \d+ bought/)).toBeVisible();
  await page.getByRole('button', { name: 'Finish shop' }).click();
  await expect(page.getByText('garlic', { exact: true })).toHaveCount(0);
  await expect(page.getByText('coffee', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('add a recipe from JSON and cook it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add recipe' }).first().click();
  await page.locator('.area textarea').fill(JSON.stringify({ '@type': 'Recipe', name: 'Rice', recipeIngredient: ['200g rice'], recipeInstructions: ['Boil the rice for 12 minutes.'] }));
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rice' })).toBeVisible();
  await page.getByRole('button', { name: 'Cook' }).click();
  await expect(page.locator('.chips')).toContainText('200g rice');
  await page.getByRole('button', { name: 'Start 12 min timer' }).click();
  await expect(page.getByRole('timer')).toContainText(/1[12]:\d\d/);
});

test('no layout overflow', async ({ page }) => {
  for (const path of ['', '#/shop', '#/week', '#/pantry', '#/settings', '#/cook/sample-lentil-soup']) {
    await page.goto(`/${path}`);
    await page.locator('m-top-app-bar').waitFor({ state: 'attached' });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});

test('a family link shows only the list and takes ticks and additions', async ({ page }) => {
  let records: Record<string, object> = { 'list-onion': { id: 'list-onion', item: 'onion', amount: '2', section: 'Fruit and veg', updatedAt: 1 } };
  await page.route('https://git-as-backend-central.barton-fna.workers.dev/**', async (route) => {
    const body = route.request().postDataJSON();
    if (route.request().url().endsWith('/join')) return route.fulfill({ json: { sessionToken: 's' } });
    if (body.op === 'write') records = JSON.parse(body.opArgs.changes['shared.json']);
    return route.fulfill({ json: body.op === 'write' ? 'r2' : { revision: 'r1', files: { 'shared.json': JSON.stringify(records) } } });
  });
  await page.goto('/#/family/abc.def');
  await expect(page.getByText('onion', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.getByText('onion', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Add something' }).fill('biscuits');
  await page.getByRole('textbox', { name: 'Add something' }).press('Enter');
  await expect(page.getByText('biscuits', { exact: true })).toBeVisible();
  await expect.poll(() => Object.keys(records).length).toBe(3);
});
