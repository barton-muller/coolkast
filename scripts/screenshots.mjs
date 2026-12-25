// Takes the README screenshots from `vite preview` with sample data. Run: npm run screenshots
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4180, strictPort: true } });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const shot = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `docs/img/${name}.png` }); };

await page.goto('http://localhost:4180/#/recipes');
await shot('recipes');
await page.goto('http://localhost:4180/#/week');
for (const [day, name] of [['Today', 'Sample: tomato pasta'], ['Tomorrow', 'Sample: lentil soup']]) {
  await page.getByRole('button', { name: `Add a recipe on ${day}` }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
await shot('week');
await page.goto('http://localhost:4180/#/shop');
await shot('shop');
await page.goto('http://localhost:4180/#/cook/sample-lentil-soup');
await shot('cook');
await browser.close();
await new Promise((done) => server.httpServer.close(done));
