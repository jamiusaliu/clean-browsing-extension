// background.js and popup.js run against a fake chrome.* API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ext = join(dirname(fileURLToPath(import.meta.url)), '../../extension');
const flush = () => new Promise((r) => setTimeout(r, 20));

function fakeChrome(initial = {}) {
  const store = { ...initial };
  const listeners = { msg: [], installed: [] };
  const calls = [];
  const chrome = {
    runtime: { onMessage: { addListener: (f) => listeners.msg.push(f) }, onInstalled: { addListener: (f) => listeners.installed.push(f) }, sendMessage: (m) => calls.push(['send', JSON.parse(JSON.stringify(m))]) },
    storage: { local: {
      get: async (q) => { if (Array.isArray(q)) return Object.fromEntries(q.filter((k) => k in store).map((k) => [k, store[k]])); const out = {}; for (const [k, d] of Object.entries(q)) out[k] = k in store ? store[k] : d; return out; },
      set: async (o) => { Object.assign(store, JSON.parse(JSON.stringify(o))); }
    } },
    declarativeNetRequest: {
      setExtensionActionOptions: async (o) => calls.push(['badge', JSON.parse(JSON.stringify(o))]),
      updateEnabledRulesets: async (o) => calls.push(['rulesets', JSON.parse(JSON.stringify(o))])
    },
    tabs: { query: async () => [{ url: 'https://luciferdonghua.in/ep/' }] }
  };
  return { chrome, store, listeners, calls };
}

test('background: shows the block count on the badge after install', async () => {
  const f = fakeChrome();
  vm.runInNewContext(readFileSync(join(ext, 'src/background.js'), 'utf8'), { chrome: f.chrome, URL });
  f.listeners.installed.forEach((l) => l());
  await flush();
  assert.deepEqual(f.calls.find((c) => c[0] === 'badge')[1], { displayActionCountAsBadgeText: true });
});

test('background: adds up counts per site from content scripts', async () => {
  const f = fakeChrome();
  vm.runInNewContext(readFileSync(join(ext, 'src/background.js'), 'utf8'), { chrome: f.chrome, URL });
  const send = (batch) => f.listeners.msg.forEach((l) => l({ type: 'cbe-count', batch }, { tab: { url: 'https://luciferdonghua.in/ep/' } }, () => {}));
  send({ popup: 2, trap: 1 }); await flush();
  send({ popup: 3, bogus: 'x' }); await flush();
  assert.deepEqual(f.store.counts['luciferdonghua.in'], { popup: 5, trap: 1 });
});

test('background: ignores unrelated messages', async () => {
  const f = fakeChrome();
  vm.runInNewContext(readFileSync(join(ext, 'src/background.js'), 'utf8'), { chrome: f.chrome, URL });
  f.listeners.msg.forEach((l) => l({ type: 'other' }, {}, () => {}));
  f.listeners.msg.forEach((l) => l(null, {}, () => {}));
  await flush();
  assert.equal(f.store.counts, undefined);
});

test('background: the switch turns all four rule sets off and on', async () => {
  const f = fakeChrome();
  vm.runInNewContext(readFileSync(join(ext, 'src/background.js'), 'utf8'), { chrome: f.chrome, URL });
  let replied = null;
  const keep = f.listeners.msg.map((l) => l({ type: 'cbe-toggle', on: false }, {}, (r) => { replied = r; }));
  assert.ok(keep.includes(true), 'keeps the reply channel open');
  await flush();
  assert.deepEqual(f.calls.find((c) => c[0] === 'rulesets')[1], { disableRulesetIds: ['block_known', 'self_frames', 'allowlist_site', 'csp_site'] });
  assert.equal(f.store.on, false);
  assert.deepEqual(JSON.parse(JSON.stringify(replied)), { ok: true });
});

function fakeDoc() {
  const els = {};
  const mk = (id) => ({ id, textContent: '', checked: true, innerHTML: '', children: [], listeners: {},
    appendChild(c) { this.children.push(c); }, addEventListener(t, f) { this.listeners[t] = f; } });
  for (const id of ['site', 'on', 'tbl']) els[id] = mk(id);
  return { els, document: { getElementById: (id) => els[id], createElement: () => mk('tr') } };
}

test('popup: lists what was stopped on this site', async () => {
  const f = fakeChrome({ counts: { 'luciferdonghua.in': { popup: 4, trap: 2 } }, on: true });
  const d = fakeDoc();
  vm.runInNewContext(readFileSync(join(ext, 'popup/popup.js'), 'utf8'), { chrome: f.chrome, document: d.document, URL });
  await flush();
  assert.match(d.els.site.textContent, /luciferdonghua\.in/);
  assert.equal(d.els.tbl.children.length, 2);
  assert.match(d.els.tbl.children[0].innerHTML, /Pop-up tabs stopped.*4/);
});

test('popup: says so when nothing was stopped, and the switch sends a toggle', async () => {
  const f = fakeChrome({ on: false });
  const d = fakeDoc();
  vm.runInNewContext(readFileSync(join(ext, 'popup/popup.js'), 'utf8'), { chrome: f.chrome, document: d.document, URL });
  await flush();
  assert.match(d.els.tbl.innerHTML, /Nothing stopped/);
  assert.equal(d.els.on.checked, false);
  d.els.on.listeners.change({ target: { checked: true } });
  assert.deepEqual(f.calls.find((c) => c[0] === 'send')[1], { type: 'cbe-toggle', on: true });
});
