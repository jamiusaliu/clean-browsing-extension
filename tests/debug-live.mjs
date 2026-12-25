// Diagnostics on the real site: which hosts still get requests, what burns CPU in the page,
// whether the test browser can decode the video, and how often the cleaner runs.
// Usage: CBE_REAL_EXTENSION=1 node tests/debug-live.mjs [rounds=0,2,3,4] [seconds=30]
import { launch } from './lib/launch.mjs';
import { loadRounds, buildVariant } from './lib/variant.mjs';
import { isAllowedHost } from './lib/measure.mjs';

const rounds = (process.argv[2] || '0,2,3,4').split(',').map(Number);
const seconds = Number(process.argv[3] || 30);
const URL_EP = 'https://luciferdonghua.in/the-demon-hunter-season-3-episode-43-109-lucifer-donghua/';
for (const r of loadRounds().filter((x) => rounds.includes(x.round))) {
  const b = await launch({ variantDir: buildVariant(r), profile: 'desktop' });
  const page = await b.context.newPage();
  const hosts = {};
  b.context.on('requestfinished', (q) => { const h = new URL(q.url()).hostname; if (!isAllowedHost(h)) hosts[h] = (hosts[h] || 0) + 1; });
  b.context.on('page', (p) => { if (p !== page) p.close().catch(() => {}); });
  const log = (...a) => console.log(`[live R${r.round}]`, ...a);
  await page.goto(URL_EP, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => log('goto', e.message.slice(0, 80)));
  await page.waitForTimeout(8000);
  const cdp = await b.context.newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
  await page.waitForTimeout(Math.max(5000, seconds * 1000 - 8000));
  const { profile } = await cdp.send('Profiler.stop');
  const self = {}; const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id); const f = n.callFrame; const key = `${(f.url || '(native)').replace(/\?.*/, '').slice(0, 90)} ${f.functionName || '(anon)'}`; self[key] = (self[key] || 0) + (dt[i] || 0); });
  const top = Object.entries(self).sort((a, z) => z[1] - a[1]).slice(0, 12).map(([k, us]) => `${(us / 1e6).toFixed(2)}s ${k}`);
  log('main-page CPU by function (top 12):\n  ' + top.join('\n  '));
  log('hosts outside the allowlist that got answers:', JSON.stringify(Object.entries(hosts).sort((a, z) => z[1] - a[1]).slice(0, 15)));
  log('frames:', page.frames().length, page.frames().slice(1, 8).map((f) => f.url().slice(0, 70)).join(' | '));
  for (const f of page.frames()) {
    const v = await f.evaluate(() => { const v = document.querySelector('video'); if (!v) return null; return { paused: v.paused, ready: v.readyState, err: v.error && v.error.code, src: (v.currentSrc || '').slice(0, 60), h264: v.canPlayType('video/mp4; codecs="avc1.42E01E"'), hls: v.canPlayType('application/vnd.apple.mpegurl') }; }).catch(() => null);
    if (v) log('video in', f.url().slice(0, 60), JSON.stringify(v));
  }
  log('cleaner sweeps:', await page.evaluate(() => document.documentElement.getAttribute('data-cbe-sweeps')).catch(() => null), 'iframes in page:', await page.evaluate(() => document.querySelectorAll('iframe').length).catch(() => null));
  log('server menu:', JSON.stringify(await page.$$eval('select option, a', (els) => els.map((e) => e.textContent.trim()).filter((t) => /server|dailymotion|rumble|vid ?hide|ok\.?ru|lulu/i.test(t)).slice(0, 10)).catch(() => [])));
  await b.close();
}
