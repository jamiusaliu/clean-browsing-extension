// Loads one page for a fixed time and measures what it costs:
// network requests, ad/third-party requests, frames created, pop-up tabs, memory, CPU time,
// and whether the video starts after tapping the player like a person would.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sandbox = {}; sandbox.globalThis = sandbox;
vm.runInNewContext(readFileSync(join(root, 'extension/src/config.js'), 'utf8'), sandbox);
export const CFG = sandbox.__CBE_CONFIG__;

const hostMatches = (h, list) => list.some((d) => h === d || h.endsWith('.' + d));
const hostOf = (u) => { try { return new URL(u).hostname; } catch (_) { return ''; } };
export const isAllowedHost = (h) => hostMatches(h, CFG.ALLOWED);
export const isPlayerHost = (h) => hostMatches(h, CFG.PLAYERS);

// ---- process accounting (Linux /proc): the browser started with our marker and its children
const TICK = 100;
function procTable() {
  const rows = [];
  for (const d of readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const stat = readFileSync(`/proc/${d}/stat`, 'utf8');
      const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      rows.push({ pid: Number(d), ppid: Number(rest[1]), cpu: (Number(rest[11]) + Number(rest[12])) / TICK });
    } catch (_) {}
  }
  return rows;
}
function browserTree(marker) {
  const rows = procTable();
  let rootPid = null;
  for (const r of rows) {
    try { if (readFileSync(`/proc/${r.pid}/cmdline`, 'utf8').includes(marker)) { rootPid = r.pid; break; } } catch (_) {}
  }
  if (!rootPid) return [];
  const tree = new Set([rootPid]);
  let grew = true;
  while (grew) { grew = false; for (const r of rows) if (!tree.has(r.pid) && tree.has(r.ppid)) { tree.add(r.pid); grew = true; } }
  return rows.filter((r) => tree.has(r.pid));
}
const procType = (pid) => {
  try { const m = readFileSync(`/proc/${pid}/cmdline`, 'utf8').match(/--type=([a-z-]+)/); return m ? m[1] : 'browser'; } catch (_) { return 'gone'; }
};
export function treeUsage(marker) {
  let cpu = 0; let pssKb = 0; const byType = {};
  for (const r of browserTree(marker)) {
    cpu += r.cpu;
    const t = procType(r.pid); byType[t] = (byType[t] || 0) + r.cpu;
    try {
      const m = readFileSync(`/proc/${r.pid}/smaps_rollup`, 'utf8').match(/^Pss:\s+(\d+)/m);
      if (m) pssKb += Number(m[1]);
    } catch (_) {}
  }
  return { cpu, memMB: pssKb / 1024, byType };
}

// ---- the run
// A request stopped by the extension's rules or by the policy header it adds never reaches
// the network. Chrome reports both as failures; neither is counted as a request.
export const blockedFailure = (t) => /ERR_BLOCKED_BY_(CLIENT|CSP)|blockedbyclient|\bcsp\b/i.test(t || '');
const within = (p, ms, fallback) => Promise.race([p.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);
const dbg = (...a) => { if (process.env.CBE_DEBUG) console.error('[measure]', ...a); };
export async function measurePage({ context, stats, url, marker, durationMs = 20000, clickAfterMs = 5000, maxClicks = 10, isBlockedFailure, ignoreFrame }) {
  const page = await context.newPage();
  const m = { url, requests: 0, adRequests: 0, blockedRequests: 0, framesCreated: 0, hiddenFramesLoaded: 0, maxLiveFrames: 0, popups: 0,
    clicksToPlay: null, videoPlayed: false, cpuSeconds: 0, memoryMB: 0, peakMemoryMB: 0, jsHeapMB: 0,
    adHosts: {}, popupUrls: [] };
  const onMain = (req) => { try { return req.frame().page() === page; } catch (_) { return false; } };
  m.refusedFrames = 0;
  page.on('framenavigated', (f) => { if (f !== page.mainFrame() && f.url().startsWith('chrome-error://')) m.refusedFrames++; });
  const blockedErr = isBlockedFailure || blockedFailure;
  const done = new Set();
  const settle = (req, failedText) => {
    if (done.has(req) || !onMain(req)) return;
    done.add(req);
    if (failedText !== undefined && blockedErr(failedText)) { m.blockedRequests++; return; }
    m.requests++;
    const h = hostOf(req.url());
    if (!isAllowedHost(h) && !req.url().startsWith('data:') && !req.url().startsWith('blob:')) {
      m.adRequests++; m.adHosts[h] = (m.adHosts[h] || 0) + 1;
    }
  };
  context.on('requestfinished', (r) => settle(r));
  context.on('requestfailed', (r) => settle(r, r.failure() && r.failure().errorText));
  page.on('frameattached', () => { m.framesCreated++; });
  // A frame that actually loaded a page (not blocked, not blank) and isn't the video player.
  const loadedFrames = new WeakSet();
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame() || loadedFrames.has(f)) return;
    const u = f.url();
    if (!/^https?:/.test(u) || isPlayerHost(hostOf(u)) || (ignoreFrame && ignoreFrame(u, f))) return;
    loadedFrames.add(f); m.hiddenFramesLoaded++;
  });
  context.on('page', (p) => {
    if (p === page) return;
    m.popups++;
    m.popupUrls.push(p.url());
    p.close().catch(() => {});
  });

  dbg('start');
  const start = treeUsage(marker);
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => { m.loadError = e.message.split('\n')[0]; });

  const sampler = setInterval(() => {
    m.maxLiveFrames = Math.max(m.maxLiveFrames, page.frames().length - 1);
    const u = treeUsage(marker); m.peakMemoryMB = Math.max(m.peakMemoryMB, u.memMB);
  }, 1000);

  const playerFrame = () => page.frames().find((f) => f !== page.mainFrame() && isPlayerHost(hostOf(f.url())));
  const played = async () => {
    const f = playerFrame();
    if (!f) return false;
    return within(f.evaluate(() => {
      if (window.__played) return true;
      return Array.from(document.querySelectorAll('video')).some((v) => !v.paused && v.currentTime > 0);
    }), 2000, false);
  };

  dbg('loaded', Date.now() - t0);
  await page.waitForTimeout(Math.max(0, clickAfterMs - (Date.now() - t0)));
  let clicks = 0;
  while (clicks < maxClicks && Date.now() - t0 < durationMs - 1500) {
    if (await played()) break;
    dbg('pre-click', Date.now() - t0);
    // Find the player frame wherever it is (also inside another frame), then fall back to the page.
    const pf = playerFrame();
    let el = pf ? await within(pf.frameElement(), 3000, null) : null;
    if (!el) el = await within(page.$('iframe[src*="dailymotion"], iframe[src*="rumble"], iframe[src*="ok.ru"], iframe[src*="yurn"], iframe[src*="luplaylu"], #player'), 3000, null);
    // Players often sit below the fold: bring it into view, or the tap lands outside the window.
    if (el) await within(el.scrollIntoViewIfNeeded(), 3000);
    const box = el ? await within(el.boundingBox(), 3000, null) : null;
    const x = box ? box.x + box.width / 2 : page.viewportSize().width / 2;
    const y = box ? box.y + box.height / 2 : 300;
    // A mouse click on both profiles: touch taps don't reach the page in Chrome's new headless mode.
    await within(page.mouse.click(x, y), 3000);
    clicks++;
    dbg('click', clicks, Date.now() - t0);
    await page.waitForTimeout(1200);
    if (await played()) { m.clicksToPlay = clicks; m.videoPlayed = true; break; }
  }
  if (!m.videoPlayed && (await played())) { m.videoPlayed = true; m.clicksToPlay = clicks; }
  m.clicks = clicks;

  await page.waitForTimeout(Math.max(0, durationMs - (Date.now() - t0)));
  clearInterval(sampler);
  dbg('end wait', Date.now() - t0);

  try {
    const cdp = await within(context.newCDPSession(page), 3000, null);
    await within(cdp.send('Performance.enable'), 3000);
    const { metrics } = await within(cdp.send('Performance.getMetrics'), 3000, { metrics: [] });
    const get = (n) => (metrics.find((x) => x.name === n) || {}).value || 0;
    m.jsHeapMB = +(get('JSHeapUsedSize') / 1048576).toFixed(1);
  } catch (_) {}
  m.counts = await within(page.evaluate(() => globalThis.__CBE_COUNTS__ || null), 3000, null);
  m.siteFlags = await within(page.evaluate(() => ({ minerWorker: window.__minerWorker, wasm: window.__wasm, phoneAd: !!window.__phoneAd })), 3000, null);
  const end = treeUsage(marker);
  m.cpuSeconds = +(end.cpu - start.cpu).toFixed(2);
  // CPU by Chrome process type (renderer = pages, gpu-process = drawing, utility = network/audio)
  m.cpuByProcess = Object.fromEntries(Object.entries(end.byType).map(([k, v]) => [k, +(v - ((start.byType || {})[k] || 0)).toFixed(1)]));
  m.memoryMB = +end.memMB.toFixed(0);
  m.peakMemoryMB = +Math.max(m.peakMemoryMB, end.memMB).toFixed(0);
  if (stats) m.blockedRequests = Math.max(m.blockedRequests, stats.blocked);
  m.seconds = Math.round((Date.now() - t0) / 1000);
  await page.close().catch(() => {});
  return m;
}
