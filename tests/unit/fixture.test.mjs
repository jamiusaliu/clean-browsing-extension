// The local copy of the site must keep reproducing what was measured on the real one.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { startFixture } from '../fixture/server.mjs';

let server; let port;
before(async () => { server = await startFixture({ port: 0 }); port = server.address().port; });
after(() => server.close());
const get = (host, path) => new Promise((resolve, reject) => {
  https.get({ host: '127.0.0.1', port, path, headers: { host }, rejectUnauthorized: false }, (res) => {
    let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b, type: res.headers['content-type'] }));
  }).on('error', reject);
});

test('episode page has 4 invisible frames, the CSS loader, the ad scripts, the overlay and the server menu', async () => {
  const r = await get('luciferdonghua.in', '/ep/?server=1');
  assert.equal(r.status, 200);
  assert.equal((r.body.match(/bitcoin-price-prediction-\d\.html/g) || []).length, 4);
  assert.match(r.body, /--mov:"/);
  for (const h of ['cp.parentcomae.com', '21wiz.com', 'trafficstars.com', 'googletagmanager.com', 'xk7q2rot.top']) assert.ok(r.body.includes(h), h);
  assert.match(r.body, /id="ovl"/);
  assert.equal((r.body.match(/data-server="\d"/g) || []).length, 5);
});

test('fake .html pages answer 404 with the full site again, and stop nesting at depth 3', async () => {
  const d1 = await get('luciferdonghua.in', '/bitcoin-price-prediction-1.html?d=1');
  assert.equal(d1.status, 404);
  assert.equal((d1.body.match(/prediction-\d\.html\?d=2/g) || []).length, 4);
  assert.match(d1.body, /coinprediction\.ai/);
  const d3 = await get('luciferdonghua.in', '/bitcoin-price-prediction-1.html?d=3');
  assert.equal((d3.body.match(/prediction-\d\.html/g) || []).length, 0);
});

test('each server uses its own player host, and the reference page has only the player', async () => {
  const hosts = { 1: 'dailymotion', 2: 'rumble', 3: 'yurn.online', 4: 'ok.ru', 5: 'luplaylu' };
  for (const [n, h] of Object.entries(hosts)) assert.match((await get('luciferdonghua.in', `/ep/?server=${n}`)).body, new RegExp(`id="player" src="[^"]*${h}`));
  const ref = await get('luciferdonghua.in', '/ep/?server=1&clean=1');
  assert.doesNotMatch(ref.body, /21wiz|parentcomae|prediction/);
  assert.match(ref.body, /dailymotion/);
});

test('players: Vid Hide and lulu add traps; Dailymotion does not', async () => {
  assert.match((await get('yurn.online', '/e/abc')).body, /opacity:0\.01/);
  assert.match((await get('luplaylu.com', '/e/abc')).body, /fm\.target='_blank'/);
  const dm = await get('geo.dailymotion.com', '/player.html');
  assert.doesNotMatch(dm.body, /opacity:0\.01/);
  assert.match(dm.body, /captureStream/);
});

test('ad hosts serve scripts, pages and beacons', async () => {
  assert.match((await get('21wiz.com', '/s.js')).type, /javascript/);
  assert.match((await get('21wiz.com', '/cs/2026122515.js')).body, /setInterval\(reload,2000\)/);
  assert.equal((await get('logger.21wiz.com', '/log?e=1')).status, 204);
  assert.match((await get('tsyndicate.com', '/native.html')).body, /ad from tsyndicate\.com/);
  assert.match((await get('anything.top', '/x.js')).body, /stub/);
});
