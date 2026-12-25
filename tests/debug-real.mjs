// Diagnostics for real-extension runs: prints what the extension did on one fixture page.
// Usage: CBE_REAL_EXTENSION=1 node tests/debug-real.mjs [round] [profile] [server]
import { randomUUID } from 'node:crypto';
import { startFixture } from './fixture/server.mjs';
import { launch } from './lib/launch.mjs';
import { loadRounds, buildVariant } from './lib/variant.mjs';
import { isAllowedHost } from './lib/measure.mjs';

const [roundNo = '4', profile = 'desktop', server = '1'] = process.argv.slice(2);
const round = loadRounds().find((r) => r.round === Number(roundNo));
const fixture = await startFixture({ port: Number(process.env.FIXTURE_PORT || 443) });
const b = await launch({ variantDir: buildVariant(round), profile, fixture: true, marker: randomUUID() });
const page = await b.context.newPage();
const log = (...a) => console.log(`[R${roundNo} ${profile}]`, ...a);
page.on('console', (m) => log('console', m.type(), m.text().slice(0, 200)));
page.on('pageerror', (e) => log('pageerror', e.message.slice(0, 200)));
b.context.on('requestfinished', (r) => { const h = new URL(r.url()).hostname; if (!isAllowedHost(h)) log('ad request reached network:', r.resourceType(), r.url().slice(0, 120)); });
page.on('response', async (r) => { if (r.request().resourceType() === 'document' && r.frame() === page.mainFrame()) log('main CSP header:', (r.headers()['content-security-policy'] || 'none').slice(0, 160)); });
await page.goto(`https://luciferdonghua.in/ep/?server=${server}${round.reference ? '&clean=1' : ''}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const state = async () => page.evaluate(() => ({
  fsButton: !!document.querySelector('button[data-cbe-ui]'), overlay: !!document.getElementById('ovl'),
  keepMarks: document.querySelectorAll('[data-cbe-keep]').length, iframes: document.querySelectorAll('iframe').length,
  mov: getComputedStyle(document.documentElement).getPropertyValue('--mov').trim().slice(0, 20),
  guard: !!window.__CBE_GUARD__, miner: window.__minerWorker, wasm: window.__wasm
}));
log('state after 6 s:', JSON.stringify(await state()));
const sw = b.context.serviceWorkers()[0];
if (sw) log('counts in extension storage:', JSON.stringify(await sw.evaluate(() => chrome.storage.local.get('counts'))));
else log('no extension service worker found');
const el = await page.$('#player');
const box = el && await el.boundingBox();
log('player box', JSON.stringify(box));
for (let i = 1; i <= 3; i++) {
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1200);
  const f = page.frames().find((x) => /dailymotion|rumble|ok\.ru|yurn|luplaylu/.test(x.url()));
  const played = f ? await f.evaluate(() => ({ played: !!window.__played, v: (() => { const v = document.querySelector('video'); return v ? { paused: v.paused, t: v.currentTime } : null; })() })).catch((e) => e.message.slice(0, 80)) : 'no player frame';
  const top = box ? await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '#' + e.id + '.' + e.className : null; }, [box.x + box.width / 2, box.y + box.height / 2]) : null;
  log(`after click ${i}:`, JSON.stringify(played), 'top element:', top);
}
log('state at end:', JSON.stringify(await state()));
await b.close();
fixture.close();
