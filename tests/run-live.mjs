// Measures the real site, without and with the extension, on desktop and phone profiles and
// on each video server. Needs a network that can reach the site (GitHub Actions, or your own
// computer). Taps on the player may open ad tabs: the test closes each one at once and only
// records its address.
// Usage: CBE_REAL_EXTENSION=1 node tests/run-live.mjs [--rounds 0,4] [--profiles desktop,phone] [--servers all] [--seconds 60]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { launch } from './lib/launch.mjs';
import { measurePage } from './lib/measure.mjs';
import { loadRounds, buildVariant } from './lib/variant.mjs';
import { toMarkdown } from './lib/report.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const wanted = arg('rounds', '0,1,2,3,4').split(',').map(Number);
const rounds = loadRounds().filter((r) => !r.reference && wanted.includes(r.round));
const profiles = arg('profiles', 'desktop,phone').split(',');
const seconds = Number(arg('seconds', '60'));
const HOME = 'https://luciferdonghua.in/';
const EPISODE = 'https://luciferdonghua.in/the-demon-hunter-season-3-episode-43-109-lucifer-donghua/';
// Names as they appear in the site's server menu (Dec 25, 2026).
const SERVERS = ['Dailymotion', 'Rumble', 'Vid Hide', 'OK', 'lulu'];
const servers = arg('servers', 'all') === 'all' ? SERVERS : arg('servers').split(',');

// Picks a server from the episode page's menu and returns the page address it leads to.
// The menu changes reload the page, so we read the address and measure that page fresh.
async function serverUrl(context, name) {
  if (name === 'Dailymotion') return EPISODE;
  const page = await context.newPage();
  try {
    await page.goto(EPISODE, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const re = new RegExp(name.replace(/\s+/g, '\\s*'), 'i');
    const opt = await page.$$eval('select option', (os) => os.map((o) => ({ text: o.textContent, value: o.value })));
    const hit = opt.find((o) => re.test(o.text));
    if (hit && /^https?:|^\//.test(hit.value)) return new URL(hit.value, EPISODE).href;
    const link = await page.$$eval('a[href]', (as) => as.map((a) => ({ text: a.textContent.trim(), href: a.href })));
    const l = link.find((a) => re.test(a.text) && a.href.startsWith('https://luciferdonghua.in'));
    return l ? l.href : null;
  } catch (_) { return null; } finally { await page.close().catch(() => {}); }
}

const results = [];
for (const round of rounds) {
  const dir = buildVariant(round);
  for (const profile of profiles) {
    const targets = [{ server: 'Home page', url: HOME }];
    {
      const b = await launch({ variantDir: null, profile });
      for (const s of servers) {
        const url = await serverUrl(b.context, s);
        targets.push({ server: s, url });
      }
      await b.close();
    }
    for (const t of targets) {
      if (!t.url) { results.push({ round: round.round, roundName: round.name, profile, server: t.server, mode: 'n/a', skipped: 'server not found in menu', requests: 0, adRequests: 0, hiddenFramesLoaded: 0, framesCreated: 0, maxLiveFrames: 0, blockedRequests: 0, popups: 0, videoPlayed: false, cpuSeconds: 0, memoryMB: 0, jsHeapMB: 0 }); continue; }
      const marker = randomUUID();
      const b = await launch({ variantDir: dir, profile, marker });
      const m = await measurePage({ context: b.context, stats: b.stats, marker, url: t.url, durationMs: seconds * 1000, clickAfterMs: 8000 });
      await b.close();
      results.push({ round: round.round, roundName: round.name, profile, server: t.server, mode: b.real ? 'real extension' : 'emulated', ...m });
      console.log(`R${round.round} ${profile} ${t.server}: req ${m.requests} ad ${m.adRequests} hidden ${m.hiddenFramesLoaded} popups ${m.popups} played ${m.videoPlayed} cpu ${m.cpuSeconds}s ${JSON.stringify(m.cpuByProcess)} mem ${m.memoryMB}MB taps ${m.clicks} popupUrls ${JSON.stringify(m.popupUrls.slice(0, 3))} adHosts ${JSON.stringify(Object.entries(m.adHosts).sort((a, z) => z[1] - a[1]).slice(0, 6))}`);
    }
  }
}
mkdirSync(join(root, 'results'), { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
writeFileSync(join(root, `results/live-${stamp}.json`), JSON.stringify(results, null, 2));
writeFileSync(join(root, `results/live-${stamp}.md`), toMarkdown(results, { title: `Live results, ${stamp}`, seconds }));
console.log(`wrote results/live-${stamp}.md`);
