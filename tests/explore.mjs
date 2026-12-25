// First look at a site: framing headers, frames and players, third-party hosts, server menu.
// Usage: node tests/explore.mjs <url> [<url> ...]
import { launch } from './lib/launch.mjs';
import { isAllowedHost } from './lib/measure.mjs';

for (const url of process.argv.slice(2)) {
  const b = await launch({ variantDir: null, profile: 'desktop' });
  const page = await b.context.newPage();
  const hosts = {};
  const log = (...a) => console.log(`[explore ${new URL(url).pathname.slice(0, 40)}]`, ...a);
  b.context.on('requestfinished', (q) => { const h = new URL(q.url()).hostname; hosts[h] = (hosts[h] || 0) + 1; });
  b.context.on('page', (p) => { if (p !== page) { log('pop-up opened:', p.url().slice(0, 100)); p.close().catch(() => {}); } });
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => { log('goto', e.message.slice(0, 80)); return null; });
  if (resp) {
    const h = resp.headers();
    log('status', resp.status(), 'x-frame-options:', h['x-frame-options'] || '(none)', '| csp:', (h['content-security-policy'] || '(none)').slice(0, 200), '| server:', h.server || '');
  }
  await page.waitForTimeout(12000);
  const info = await page.evaluate(() => ({
    title: document.title,
    iframes: Array.from(document.querySelectorAll('iframe')).map((f) => ({ src: (f.getAttribute('src') || '').slice(0, 100), data: (f.getAttribute('data-src') || '').slice(0, 100), w: f.clientWidth, h: f.clientHeight, op: getComputedStyle(f).opacity })),
    selects: Array.from(document.querySelectorAll('select')).map((s) => Array.from(s.options).map((o) => `${o.textContent.trim().slice(0, 50)} => ${o.value.slice(0, 80)}`)),
    serverButtons: Array.from(document.querySelectorAll('a, button, li, span')).map((e) => e.textContent.trim()).filter((t) => t.length < 60 && /server|stream|mirror|player|sub|dub|hd|1080|720/i.test(t)).slice(0, 15),
    videos: document.querySelectorAll('video').length,
    tiles: Array.from(document.querySelectorAll('a[href]')).filter((a) => a.querySelector('img')).slice(0, 4).map((a) => a.href.slice(0, 100)),
    animations: document.getAnimations().length
  })).catch((e) => ({ error: e.message.slice(0, 100) }));
  log(JSON.stringify(info, null, 1));
  log('frames:', page.frames().length, page.frames().slice(1, 12).map((f) => f.url().slice(0, 80)).join(' | '));
  log('hosts (top 30):', JSON.stringify(Object.entries(hosts).sort((a, z) => z[1] - a[1]).slice(0, 30).map(([h, n]) => `${isAllowedHost(h) ? '' : '!'}${h}:${n}`)));
  await b.close();
}
