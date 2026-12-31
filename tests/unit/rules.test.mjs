import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate } from '../lib/dnr.mjs';
import { CFG } from '../lib/measure.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ext = join(root, 'extension');
const load = (n) => JSON.parse(readFileSync(join(ext, 'rules', n + '.json'), 'utf8'));
let manifest; let all;
before(() => {
  execFileSync('node', [join(ext, 'rules/build-rules.mjs')]);
  manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
  all = manifest.declarative_net_request.rule_resources.flatMap((r) => load(r.id));
});
const site = 'https://luciferdonghua.in/the-demon-hunter-season-3-episode-43-109-lucifer-donghua/';
const v = (url, type, initiator = site) => evaluate(all, { url, type, initiator }).action;

test('every rule id is unique and every rule has an action and condition', () => {
  const ids = all.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const r of all) { assert.ok(r.action && r.action.type); assert.ok(r.condition); assert.ok(Number.isInteger(r.id) && r.id > 0); }
});

test('regex filters compile and stay under Chrome\'s 2 KB limit', () => {
  for (const r of all.filter((x) => x.condition.regexFilter)) {
    assert.doesNotThrow(() => new RegExp(r.condition.regexFilter));
    assert.ok(r.condition.regexFilter.length < 2000);
  }
});

test('known ad hosts are blocked from anywhere, also as a page redirect', () => {
  for (const u of ['https://21wiz.com/s.js', 'https://code.21wiz.com/v', 'https://cp.parentcomae.com/x.js', 'https://code.moviead55.ru/a', 'https://d1pk6uu6wqrpce.cloudfront.net/m.js', 'https://coinprediction.ai/']) {
    assert.equal(v(u, 'script', 'https://anything.com/'), 'block', u);
  }
  assert.equal(v('https://21wiz.com/pop', 'main_frame', ''), 'block');
});

test('the site\'s fake .html pages are blocked as frames, but the episode page is not', () => {
  assert.equal(v('https://luciferdonghua.in/bitcoin-price-prediction-2025.html', 'sub_frame'), 'block');
  assert.equal(v('https://www.luciferdonghua.in/x.htm?d=2', 'sub_frame'), 'block');
  assert.equal(v(site, 'sub_frame'), 'allow');
  assert.equal(v(site, 'main_frame', ''), 'allow');
  assert.equal(v('https://luciferdonghua.in/page.html', 'main_frame', ''), 'allow', 'opening such a page yourself still works');
});

test('allowlist: unknown hosts are blocked on the site, players and CDNs are not', () => {
  assert.equal(v('https://xk7q2rot.top/r.js', 'script'), 'block');
  assert.equal(v('https://brand-new-ad-domain.xyz/a', 'xmlhttprequest'), 'block');
  assert.equal(v('https://random.example/f', 'sub_frame'), 'block');
  assert.equal(v('https://geo.dailymotion.com/player.html', 'sub_frame'), 'allow');
  assert.equal(v('https://yurn.online/e/1', 'sub_frame'), 'allow');
  assert.equal(v('https://cdnjs.cloudflare.com/jquery.js', 'script'), 'allow');
  assert.equal(v('https://i0.wp.com/pic.jpg', 'image'), 'allow');
  assert.equal(v('https://some-image-host.com/pic.jpg', 'image'), 'allow', 'pictures are not touched by the allowlist');
});

test('inside players: ad scripts and pixels are blocked, video data is not', () => {
  const dm = 'https://geo.dailymotion.com/player/x.html';
  assert.equal(v('https://player.dm-event.net/track', 'image', dm), 'block');
  assert.equal(v('https://sync.inmobi.com/s.js', 'script', dm), 'block');
  assert.equal(v('https://static1.dmcdn.net/player.js', 'script', dm), 'allow');
  assert.equal(v('https://cdn-segments.example/seg1.ts', 'xmlhttprequest', dm), 'allow');
  assert.equal(v('https://cdn-segments.example/v.mp4', 'media', 'https://yurn.online/e/1'), 'allow');
});

test('the allowlist leaves other websites alone', () => {
  assert.equal(v('https://xk7q2rot.top/r.js', 'script', 'https://news.example.com/'), 'allow');
});

test('the site\'s pages get a strict policy header', () => {
  const r = evaluate(all, { url: site, type: 'main_frame', initiator: '' });
  const csp = r.headers.flatMap((h) => h.responseHeaders).find((h) => h.header === 'content-security-policy');
  assert.ok(csp, 'policy header added');
  assert.match(csp.value, /worker-src 'none'/);
  assert.match(csp.value, /object-src 'none'/);
  assert.doesNotMatch(csp.value, /unsafe-eval/, 'no eval: packed ad loaders and WebAssembly stay off');
  for (const d of CFG.PLAYERS) assert.ok(csp.value.includes(d), d + ' allowed in the policy');
  assert.equal(evaluate(all, { url: 'https://yurn.online/e/1', type: 'main_frame', initiator: '' }).headers.length, 0, 'players get no policy header');
});

test('manifest: rule files, scripts and matches are all present and consistent', () => {
  for (const r of manifest.declarative_net_request.rule_resources) assert.ok(existsSync(join(ext, r.path)), r.path);
  for (const cs of manifest.content_scripts) {
    for (const f of [...(cs.js || []), ...(cs.css || [])]) assert.ok(existsSync(join(ext, f)), f);
    assert.match(cs.js[0], /^src\/config(-isolated)?\.js$/, 'settings load first');
    for (const d of [...CFG.SITES, ...CFG.PLAYERS]) assert.ok(cs.matches.some((m) => m.includes(d)), d + ' in matches');
    assert.equal(cs.all_frames, true);
    assert.equal(cs.run_at, 'document_start');
  }
  assert.equal(manifest.content_scripts.find((c) => c.js.includes('src/guard-main.js')).world, 'MAIN');
  assert.ok(existsSync(join(ext, manifest.background.service_worker)));
  assert.ok(existsSync(join(ext, manifest.action.default_popup)));
  assert.equal(manifest.manifest_version, 3);
});

test('each world gets its own settings file, and the copy matches the source', () => {
  const files = manifest.content_scripts.map((c) => c.js[0]);
  assert.equal(new Set(files).size, files.length, 'no file listed in two entries (Chrome would inject it only once)');
  const all = manifest.content_scripts.flatMap((c) => c.js);
  assert.equal(new Set(all).size, all.length);
  const src = readFileSync(join(ext, 'src/config.js'), 'utf8');
  assert.ok(readFileSync(join(ext, 'src/config-isolated.js'), 'utf8').endsWith(src));
});

test('every site and player is on the allowlist', () => {
  for (const d of [...CFG.SITES, ...CFG.PLAYERS]) assert.ok(CFG.ALLOWED.includes(d), d);
});

test('the OK.ru player can load its own code and pictures', () => {
  for (const [url, type] of [['https://st-ok.cdn-vk.ru/res/js/player.js', 'script'], ['https://iv.okcdn.ru/videoPreview?id=1', 'image']]) {
    assert.notEqual(evaluate(all, { url, type, initiator: 'https://ok.ru' }).action, 'block', url);
  }
  assert.equal(evaluate(all, { url: 'https://top-fwz1.mail.ru/js/code.js', type: 'script', initiator: 'https://ok.ru' }).action, 'block', 'its tracker stays blocked');
});

test('donghuastream.org is protected: its pop-up network is blocked, its players are not', () => {
  const page = 'https://donghuastream.org/some-episode/';
  const v = (url, type) => evaluate(all, { url, type, initiator: page }).action;
  // Pop-up and ad hosts measured on Dec 25, 2026.
  for (const h of ['fedoq.com', 'dd133.com', 'a-zzz.com', 'aqle3.com', 'chagnougroalry.net', 'my.rtmark.net', 'pagead2.googlesyndication.com']) {
    assert.equal(v(`https://${h}/x.js`, 'script'), 'block', h);
  }
  for (const u of ['https://geo.dailymotion.com/player/x19jsm.html?video=1', 'https://rumble.com/embed/v7ibix6/', 'https://ok.ru/videoembed/1', 'https://play.streamplay.co.in/embed/abc']) {
    assert.notEqual(v(u, 'sub_frame'), 'block', u);
  }
  assert.ok(evaluate(all, { url: page, type: 'main_frame', initiator: '' }).headers.length, 'gets the policy header');
});

test('packed "data:" scripts are allowed on donghuastream.org only, which ships its own code that way', () => {
  const scriptSrc = (url) => {
    const found = evaluate(all, { url, type: 'main_frame', initiator: '' }).headers.flatMap((h) => h.responseHeaders);
    assert.equal(found.length, 1, 'one policy header for ' + url);
    return found[0].value.split(';').find((d) => d.trim().startsWith('script-src'));
  };
  assert.match(scriptSrc('https://donghuastream.org/'), / data:/);
  assert.doesNotMatch(scriptSrc('https://donghuastream.org/'), /unsafe-eval/);
  assert.doesNotMatch(scriptSrc('https://luciferdonghua.in/'), / data:/);
  assert.doesNotMatch(scriptSrc('https://misterdonghua.com/'), / data:/);
});
