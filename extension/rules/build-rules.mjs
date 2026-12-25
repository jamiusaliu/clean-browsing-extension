// Builds the declarativeNetRequest rule files from one place, so the lists never drift apart.
// Run: node extension/rules/build-rules.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = {}; sandbox.globalThis = sandbox;
vm.runInNewContext(readFileSync(join(here, '../src/config.js'), 'utf8'), sandbox);
const CFG = sandbox.__CBE_CONFIG__;

const ALL_TYPES = ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'webtransport', 'webbundle', 'other'];
const NOT_MAIN = ALL_TYPES.filter((t) => t !== 'main_frame');

// Ad, tracking and pop-up hosts seen on the site and its players (Dec 25, 2026 measurements).
export const KNOWN_BAD = [
  '21wiz.com', 'moviead55.ru', 'parentcomae.com', 'openfpcdn.io',
  'trafficstars.com', 'tsyndicate.com', 'd1pk6uu6wqrpce.cloudfront.net',
  'coinprediction.ai', 'googletagmanager.com', 'google-analytics.com',
  'googlesyndication.com', 'doubleclick.net', 'googleadservices.com', 'imasdk.googleapis.com',
  'mc.yandex.ru', 'candy.ai'
];

let id = 1;
const rule = (priority, action, condition) => ({ id: id++, priority, action, condition });

// Ruleset 1: known bad hosts, from anywhere (also stops redirects to them).
id = 1;
const knownBad = [
  rule(1, { type: 'block' }, { requestDomains: KNOWN_BAD, resourceTypes: ALL_TYPES })
];

// Ruleset 2: the site's fake .html pages, loaded as hidden frames (copies of the site).
id = 100;
const siteRe = CFG.SITES.map((d) => d.replace(/\./g, '\\.')).join('|');
const selfFrames = [
  rule(2, { type: 'block' }, {
    regexFilter: `^https?://([a-z0-9-]+\\.)*(${siteRe})/[^?#]*\\.html?([?#].*)?$`,
    resourceTypes: ['sub_frame']
  })
];

// Ruleset 3: allowlist. On the site, anything from a host that isn't the site, a player or a
// known CDN is blocked, whatever it is called this hour. Pictures and styles are not touched.
id = 200;
const allowlist = [
  rule(1, { type: 'block' }, {
    initiatorDomains: CFG.SITES,
    excludedRequestDomains: CFG.ALLOWED,
    resourceTypes: ['script', 'sub_frame', 'xmlhttprequest', 'ping', 'websocket', 'webtransport', 'webbundle', 'object', 'media', 'csp_report', 'other']
  })
];

// Ruleset 4: a strict Content-Security-Policy on the site's pages. The browser then refuses
// scripts, frames, workers and WebAssembly from anywhere not listed.
id = 300;
const srcList = CFG.ALLOWED.map((d) => `https://*.${d} https://${d}`).join(' ');
const csp = [
  `script-src 'self' 'unsafe-inline' ${srcList}`,
  `frame-src 'self' ${srcList}`,
  `worker-src 'none'`,
  `object-src 'none'`,
  `connect-src 'self' ${srcList}`
].join('; ');
const cspRules = [
  rule(1, {
    type: 'modifyHeaders',
    responseHeaders: [{ header: 'content-security-policy', operation: 'append', value: csp }]
  }, { requestDomains: CFG.SITES, resourceTypes: ['main_frame'] })
];

const out = { block_known: knownBad, self_frames: selfFrames, allowlist_site: allowlist, csp_site: cspRules };
for (const [name, rules] of Object.entries(out)) {
  writeFileSync(join(here, `${name}.json`), JSON.stringify(rules, null, 2) + '\n');
}
console.log('wrote', Object.keys(out).map((n) => `${n}.json (${out[n].length})`).join(', '));
