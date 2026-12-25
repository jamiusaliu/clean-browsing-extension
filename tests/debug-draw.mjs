// What keeps Chrome drawing on the real site, and whether a tap starts the video.
// Usage: CBE_REAL_EXTENSION=1 node tests/debug-draw.mjs [round=4]
import { launch } from './lib/launch.mjs';
import { loadRounds, buildVariant } from './lib/variant.mjs';

const r = loadRounds().find((x) => x.round === Number(process.argv[2] || 4));
const b = await launch({ variantDir: buildVariant(r), profile: 'desktop' });
const page = await b.context.newPage();
b.context.on('page', (p) => { if (p !== page) p.close().catch(() => {}); });
const log = (...a) => console.log(`[draw R${r.round}]`, ...a);
await page.goto('https://luciferdonghua.in/the-demon-hunter-season-3-episode-43-109-lucifer-donghua/', { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForTimeout(10000);
const info = await page.evaluate(async () => {
  const anims = document.getAnimations().map((a) => { const t = a.effect && a.effect.target; return `${a.constructor.name}:${a.animationName || a.transitionProperty || ''} on ${t ? t.tagName + (t.id ? '#' + t.id : '') + (t.className && typeof t.className === 'string' ? '.' + t.className.split(' ').slice(0, 2).join('.') : '') : '?'} ${a.effect && a.effect.getTiming ? a.effect.getTiming().iterations : ''}`; });
  let raf = 0; const real = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { raf++; return real.call(this, cb); };
  await new Promise((res) => setTimeout(res, 3000));
  window.requestAnimationFrame = real;
  const gifs = Array.from(document.images).filter((i) => /\.gif|\.webp/i.test(i.currentSrc)).map((i) => i.currentSrc.slice(0, 80));
  const videos = Array.from(document.querySelectorAll('video')).map((v) => ({ paused: v.paused, src: (v.currentSrc || '').slice(0, 60), w: v.clientWidth }));
  const canvases = document.querySelectorAll('canvas').length;
  const marquee = document.querySelectorAll('marquee').length;
  const iframes = Array.from(document.querySelectorAll('iframe')).map((f) => (f.getAttribute('src') || f.getAttribute('data-src') || '(none)').slice(0, 80));
  return { animations: anims.length, sample: anims.slice(0, 12), rafCallsIn3s: raf, gifs: gifs.slice(0, 8), videos, canvases, marquee, iframes };
});
log(JSON.stringify(info, null, 1));
const el = await page.$('iframe[src*="dailymotion"], iframe[data-src*="dailymotion"]');
const box = el && await el.boundingBox();
log('player box', JSON.stringify(box));
if (box) {
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(4000);
  for (const f of page.frames()) {
    const v = await f.evaluate(() => Array.from(document.querySelectorAll('video')).map((v) => ({ paused: v.paused, t: v.currentTime, ready: v.readyState, err: v.error && v.error.code }))).catch(() => null);
    if (v && v.length) log('video after tap in', f.url().slice(0, 70), JSON.stringify(v));
  }
  log('element at player centre:', await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + ' ' + (e.id || '') + ' ' + (e.className || '') : null; }, [box.x + box.width / 2, box.y + box.height / 2]));
  const dm = page.frames().find((f) => /dailymotion/.test(f.url()));
  if (dm) log('player text:', (await dm.evaluate(() => document.body.innerText.slice(0, 300)).catch((e) => e.message)).replace(/\s+/g, ' '));
}
await b.close();
