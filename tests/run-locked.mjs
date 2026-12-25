// Tests the "locked frame" web app (webapp/index.html): the site shown inside a sandboxed
// frame that may run scripts and play video, but can't open tabs or move the page.
// Compares each page opened directly with the same page inside the locked frame (no extension).
// Usage: node tests/run-locked.mjs [--seconds 45] [--profiles desktop,phone] <url> [<url> ...]
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { launch } from './lib/launch.mjs';
import { measurePage } from './lib/measure.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const seconds = Number(opt('seconds', '45'));
const profiles = opt('profiles', 'desktop,phone').split(',');
const urls = args;

const html = readFileSync(join(root, 'webapp/index.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
await new Promise((r) => server.listen(8099, '127.0.0.1', r));

const rows = [];
for (const url of urls) {
  for (const profile of profiles) {
    for (const mode of ['direct', 'locked']) {
      const marker = randomUUID();
      const b = await launch({ variantDir: null, profile, marker });
      const target = mode === 'locked' ? `http://127.0.0.1:8099/?u=${encodeURIComponent(url)}` : url;
      const m = await measurePage({ context: b.context, marker, url: target, durationMs: seconds * 1000, clickAfterMs: 8000,
        ignoreFrame: mode === 'locked' ? (u) => u.split('#')[0] === url : undefined });
      await b.close();
      const row = { url, profile, mode, ...m };
      rows.push(row);
      console.log(`LOCKED ${mode.padEnd(6)} ${profile.padEnd(7)} ${url.slice(8, 70)}: req ${m.requests} ad ${m.adRequests} hidden ${m.hiddenFramesLoaded} refused ${m.refusedFrames} popups ${m.popups} played ${m.videoPlayed} taps ${m.clicks} cpu ${m.cpuSeconds}s ${JSON.stringify(m.cpuByProcess)} mem ${m.memoryMB}MB popupUrls ${JSON.stringify(m.popupUrls.slice(0, 2))}`);
    }
  }
}
server.close();
mkdirSync(join(root, 'results'), { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
const lines = [`# Locked-frame web app results, ${stamp}`, '', `Each page for ${seconds} s with 10 taps on the player, opened directly and inside webapp/index.html. No extension.`, '',
  '| Page | Profile | Opened | Requests | Ad requests | Hidden frames | Refused frames | Pop-ups | Video played | CPU s | Memory MB |', '|---|---|---|---:|---:|---:|---:|---:|---|---:|---:|'];
for (const r of rows) lines.push(`| ${r.url.replace('https://', '')} | ${r.profile} | ${r.mode} | ${r.requests} | ${r.adRequests} | ${r.hiddenFramesLoaded} | ${r.refusedFrames} | ${r.popups} | ${r.videoPlayed ? 'yes' : 'no'} | ${r.cpuSeconds} | ${r.memoryMB} |`);
writeFileSync(join(root, `results/locked-${stamp}.md`), lines.join('\n') + '\n');
console.log('wrote results/locked-' + stamp + '.md');
