// Shared browser for the DOM unit tests. Every URL is answered from the test's own HTML map,
// so nothing goes to the network and any hostname can be used.
import { chromium } from 'playwright';
import { loadVariantParts } from '../lib/launch.mjs';
import { EXT_DIR } from '../lib/variant.mjs';

let browser;
export async function startBrowser() {
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--no-proxy-server'] });
  return browser;
}
export async function stopBrowser() { if (browser) await browser.close(); }

export async function openPage(pages, url, { withExtension = true } = {}) {
  const context = await browser.newContext();
  if (withExtension) await context.addInitScript({ content: loadVariantParts(EXT_DIR).script });
  const popups = [];
  let main = null;
  context.on('page', (p) => { if (p === main || !main) return; popups.push(p.url()); p.close().catch(() => {}); });
  await context.route('**/*', (route) => {
    const u = route.request().url();
    const key = Object.keys(pages).find((k) => u.startsWith(k));
    route.fulfill({ status: 200, contentType: 'text/html', body: key ? pages[key] : '<!doctype html><body>blank</body>' });
  });
  const page = await context.newPage();
  main = page;
  await page.goto(url);
  return { page, context, popups, close: () => context.close() };
}

export const SITE = 'https://luciferdonghua.in/ep/';
export const PLAYER = 'https://yurn.online/e/1';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
