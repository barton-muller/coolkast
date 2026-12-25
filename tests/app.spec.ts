import { expect, test } from '@playwright/test';

test('plan a week, shop, finish', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/plan');
  await page.getByText('Sample: tomato pasta').click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('These meals use things')).toBeVisible();
  await page.getByRole('group', { name: 'garlic' }).getByRole('button', { name: 'Out' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('textbox', { name: 'Add something else' }).fill('Coffee');
  await page.getByRole('textbox', { name: 'Add something else' }).press('Enter');
  await page.getByRole('button', { name: /Make list/ }).click();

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
  for (const path of ['', '#/shop', '#/plan', '#/pantry', '#/settings', '#/cook/sample-lentil-soup']) {
    await page.goto(`/${path}`);
    await page.locator('m-top-app-bar').waitFor({ state: 'attached' });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});
