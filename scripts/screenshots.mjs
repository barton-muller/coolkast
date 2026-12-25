// Takes the README screenshots from `vite preview` with sample data. Run: npm run screenshots
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4180, strictPort: true } });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const shot = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `docs/img/${name}.png` }); };

await page.goto('http://localhost:4180/#/recipes');
await shot('recipes');
await page.goto('http://localhost:4180/#/plan');
await page.getByText('Sample: tomato pasta').click();
await page.getByText('Sample: lentil soup').click();
await page.getByRole('button', { name: 'Next', exact: true }).click();
await page.getByText('These meals use things').waitFor();
await shot('plan');
await page.getByRole('button', { name: 'Next', exact: true }).click();
await page.getByRole('button', { name: /Make list/ }).click();
await shot('shop');
await page.goto('http://localhost:4180/#/cook/sample-lentil-soup');
await shot('cook');
await browser.close();
await new Promise((done) => server.httpServer.close(done));
