import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, stopBrowser, openPage, SITE, PLAYER, wait } from './browser-helper.mjs';

before(startBrowser);
after(stopBrowser);
const page = (inner) => `<!doctype html><html><head></head><body style="margin:0">${inner}</body></html>`;
const playerFrame = '<div id="wrap" style="position:relative;width:640px;height:360px"><iframe id="pl" src="https://geo.dailymotion.com/player.html" style="width:100%;height:100%;border:0"></iframe></div>';
const ids = (t) => t.page.evaluate(() => Array.from(document.querySelectorAll('[id]')).map((e) => e.id));

test('hidden, tiny and unknown frames are removed; the player frame stays', async () => {
  const t = await openPage({ [SITE]: page(`${playerFrame}
    <iframe id="zero" src="https://luciferdonghua.in/a.html" style="opacity:0"></iframe>
    <iframe id="tiny" src="https://geo.dailymotion.com/x" style="width:1px;height:1px"></iframe>
    <iframe id="ad" src="https://tsyndicate.com/native.html" width="300" height="100"></iframe>
    <iframe id="blank" width="300" height="100"></iframe>
    <div style="opacity:0"><iframe id="nested" src="https://geo.dailymotion.com/y" width="300" height="100"></iframe></div>`) }, SITE);
  await wait(800);
  const left = await ids(t);
  assert.ok(left.includes('pl'));
  for (const id of ['zero', 'tiny', 'ad']) assert.ok(!left.includes(id), id + ' removed');
  assert.ok(left.includes('nested'), 'a player frame inside a see-through box is kept (themes fade players in)');
  assert.ok(left.includes('blank'), 'a visible frame with no src yet waits for its src');
  await t.page.evaluate(() => { document.getElementById('blank').src = 'https://tsyndicate.com/later.html'; });
  await wait(700);
  assert.ok(!(await ids(t)).includes('blank'), 'and goes once its src is an ad host');
  assert.ok((await t.page.evaluate(() => globalThis.__CBE_COUNTS__.frame)) >= 3);
  await t.close();
});

test('a lazy player frame with no src yet is kept, and a lazy ad frame is removed', async () => {
  const t = await openPage({ [SITE]: page(`<div style="width:640px;height:360px"><iframe id="lazy" width="640" height="360" data-src="https://geo.dailymotion.com/player/x.html"></iframe></div>
    <iframe id="later" width="640" height="360"></iframe>
    <iframe id="lazyad" width="300" height="250" data-lazy-src="https://tsyndicate.com/a.html" src="about:blank"></iframe>
    <script>setTimeout(function(){document.getElementById('later').src='https://ok.ru/videoembed/1'},600)</script>`) }, SITE);
  await wait(1300);
  const left = await ids(t);
  assert.ok(left.includes('lazy'), 'lazy player kept');
  assert.ok(left.includes('later'), 'player that gets its src later kept');
  assert.ok(!left.includes('lazyad'), 'lazy ad frame removed');
  await t.close();
});

test('a player waiting in data-litespeed-src is kept, even before it has a size (donghuastream.org)', async () => {
  const t = await openPage({ [SITE]: page(`<iframe id="ls" data-lazyloaded="1" src="about:blank" style="width:0;height:0;border:0" data-litespeed-src="https://geo.dailymotion.com/player/x19jsm.html?video=k6"></iframe>
    <iframe id="lsad" width="300" height="250" src="about:blank" data-litespeed-src="https://fedoq.com/a.html"></iframe>`) }, SITE);
  await wait(800);
  const left = await ids(t);
  assert.ok(left.includes('ls'), 'player kept');
  assert.ok(!left.includes('lsad'), 'ad frame removed');
  await t.close();
});

test('a player frame the theme keeps see-through while it loads is kept', async () => {
  const t = await openPage({ [SITE]: page(`<style>.lazyload{opacity:0}</style>
    <iframe id="fade" class="lazyload" width="640" height="360" src="https://geo.dailymotion.com/player/xdcdz.html?video=k7"></iframe>
    <iframe id="adfade" class="lazyload" width="300" height="250" src="https://tsyndicate.com/a.html"></iframe>`) }, SITE);
  await wait(800);
  const left = await ids(t);
  assert.ok(left.includes('fade'));
  assert.ok(!left.includes('adfade'));
  await t.close();
});

test('endless decorative animations are stopped on the site, not in players', async () => {
  const anim = page(`<style>@keyframes pulse{from{opacity:1}to{opacity:.5}} .btn{animation:pulse 1s infinite}</style><a id="b" class="btn">Login</a>`);
  const t = await openPage({ [SITE]: anim }, SITE);
  await wait(300);
  const running = await t.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  assert.equal(running, 0);
  await t.close();
  const p = await openPage({ [PLAYER]: anim }, PLAYER);
  await wait(300);
  assert.ok((await p.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)) >= 1);
  await p.close();
});

test('an invisible full-screen tap layer is removed, and again when it comes back', async () => {
  const t = await openPage({ [SITE]: page(`${playerFrame}<script>
    function arm(){ var d=document.createElement('div'); d.className='trap'; d.style.cssText='position:fixed;inset:0;opacity:0.01;z-index:2147483646;background:#fff'; document.body.appendChild(d); }
    arm(); setInterval(arm, 700);</script>`) }, SITE);
  for (let i = 0; i < 4; i++) {
    await wait(600);
    assert.equal(await t.page.evaluate(() => document.querySelectorAll('.trap').length) <= 1, true);
  }
  await wait(300);
  assert.ok((await t.page.evaluate(() => globalThis.__CBE_COUNTS__.trap)) >= 3, 're-armed traps removed each time');
  await t.close();
});

test('an overlay over the player is removed, but a box that holds the player is kept', async () => {
  const t = await openPage({ [SITE]: page(`<div id="box" style="position:absolute;left:0;top:0;width:700px;height:400px">${playerFrame}
    <div id="ovl" style="position:absolute;inset:0;background:rgba(0,0,0,.85);z-index:200"><span>CLOSE</span></div></div>`) }, SITE);
  await wait(800);
  const left = await ids(t);
  assert.ok(!left.includes('ovl'));
  assert.ok(left.includes('box'));
  assert.ok(left.includes('pl'));
  await t.close();
});

test('normal page content is never removed', async () => {
  const t = await openPage({ [SITE]: page(`${playerFrame}
    <header id="hdr" style="position:fixed;top:0;left:0;right:0;height:50px;background:#222;color:#fff">Site menu</header>
    <div id="side" style="position:absolute;right:0;top:400px;width:200px;height:300px;background:#eee">Episodes</div>
    <p id="text">Episode notes</p>`) }, SITE);
  await wait(800);
  const left = await ids(t);
  for (const id of ['hdr', 'side', 'text', 'pl']) assert.ok(left.includes(id), id + ' kept');
  await t.close();
});

test('a tap lands on the player even if a trap appeared a moment before', async () => {
  const t = await openPage({ [SITE]: page(`<button id="b" style="position:absolute;left:10px;top:10px;width:200px;height:60px">Play</button>
    <script>window.hits=0;document.getElementById('b').addEventListener('click',()=>window.hits++);</script>`) }, SITE);
  await t.page.evaluate(() => { const d = document.createElement('div'); d.id = 'late'; d.style.cssText = 'position:fixed;inset:0;opacity:0.01;z-index:99'; document.body.appendChild(d); });
  await t.page.mouse.click(100, 40);
  await wait(200);
  assert.equal(await t.page.evaluate(() => window.hits), 1);
  await t.close();
});

test('a fullscreen button is added under each player frame, once', async () => {
  const t = await openPage({ [SITE]: page(playerFrame) }, SITE);
  await wait(1200);
  const r = await t.page.evaluate(() => ({ n: document.querySelectorAll('button[data-cbe-ui]').length, allow: document.getElementById('pl').getAttribute('allow') }));
  assert.equal(r.n, 1);
  assert.match(r.allow, /fullscreen/);
  await t.close();
});

test('inside a player: invisible layers without controls go, controls stay', async () => {
  const t = await openPage({ [PLAYER]: page(`<video id="v" style="width:100%;height:300px"></video>
    <div id="trap" style="position:absolute;inset:0;opacity:0.01;z-index:2147483647;background:#000"></div>
    <div id="ctl" style="position:absolute;left:0;right:0;bottom:0;height:300px;z-index:500"><button>Play</button></div>
    <div id="title" style="position:absolute;inset:0;z-index:300">Episode 43</div>`) }, PLAYER);
  await wait(800);
  const left = await ids(t);
  assert.ok(!left.includes('trap'));
  assert.ok(left.includes('ctl'));
  assert.ok(left.includes('title'));
  assert.ok(left.includes('v'));
  await t.close();
});

test("a player's own empty, see-through video box is kept until the video is in it (OK.ru)", async () => {
  const t = await openPage({ [PLAYER]: page(`<div id="embedVideoE" class="vid-card_player __hidden" style="position:absolute;inset:0;opacity:0"></div>
    <div id="x9f2" style="position:absolute;inset:0;opacity:0;z-index:2147483647"></div>`) }, PLAYER);
  await wait(800);
  const left = await ids(t);
  assert.ok(left.includes('embedVideoE'), 'video box kept');
  assert.ok(!left.includes('x9f2'), 'an unnamed tap layer still goes');
  await t.close();
});

test('a player that keeps its video inside a shadow root is left alone (OK.ru)', async () => {
  const t = await openPage({ [PLAYER]: page(`<div id="host" style="position:absolute;inset:0;z-index:500"></div>
    <script>document.getElementById('host').attachShadow({ mode: 'open' }).innerHTML = '<video></video>';</script>`) }, PLAYER);
  await wait(800);
  assert.ok((await ids(t)).includes('host'));
  await t.close();
});

// When the site's server crashes halfway, WordPress adds its error page, styles included, to the
// half that was already sent. That squeezes the page into a 700 px column (Dec 26, 2026).
const wpDie = `<!DOCTYPE html><html><head><title>WordPress &rsaquo; Error</title><style type="text/css">
  html { background: #f1f1f1; } body { background: #fff; border: 1px solid #ccd0d4; margin: 2em auto; padding: 1em 2em; max-width: 700px; }
  #error-page { margin-top: 50px; }</style></head><body id="error-page"><div class="wp-die-message"><p>There has been a critical error on this website.</p></div></body></html>`;

test('a half-sent page gets its full width back, and a note says why part of it is missing', async () => {
  const t = await openPage({ [SITE]: `<!doctype html><html><head><style>body{margin:0;background:#0d0e12}</style></head><body><div id="content"><div class="listupd"><div class="bsx" id="card">Ep 43</div></div><div style="display:none">${wpDie}` }, SITE);
  await wait(800);
  const r = await t.page.evaluate(() => ({ full: document.body.getBoundingClientRect().width === document.documentElement.clientWidth, bg: getComputedStyle(document.body).backgroundColor,
    card: !!document.getElementById('card'), notes: document.querySelectorAll('[data-cbe-ui="crash"]').length, seen: document.querySelector('[data-cbe-ui="crash"]')?.getBoundingClientRect().height > 0, link: document.querySelector('[data-cbe-ui="crash"] a')?.getAttribute('href') }));
  assert.deepEqual(r, { full: true, bg: 'rgb(13, 14, 18)', card: true, notes: 1, seen: true, link: '/anime/?order=update' });
  await t.close();
});

test('a plain WordPress error page, with none of the site in it, is left as it is', async () => {
  const t = await openPage({ [SITE]: wpDie }, SITE);
  await wait(800);
  const r = await t.page.evaluate(() => ({ max: getComputedStyle(document.body).maxWidth, notes: document.querySelectorAll('[data-cbe-ui="crash"]').length }));
  assert.deepEqual(r, { max: '700px', notes: 0 });
  await t.close();
});

test('the CSS-hidden phone loader value is blanked', async () => {
  const t = await openPage({ [SITE]: `<!doctype html><html><head><style>:root{--mov:"YWxlcnQoMSk="}</style></head><body></body></html>` }, SITE);
  assert.equal((await t.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mov'))).trim(), 'none');
  await t.close();
});

test('the cleaner does nothing on other websites', async () => {
  const other = 'https://news.example.com/';
  const t = await openPage({ [other]: page('<iframe id="f" style="opacity:0"></iframe><div id="d" style="position:fixed;inset:0;opacity:0.01"></div>') }, other);
  await wait(800);
  const left = await ids(t);
  assert.ok(left.includes('f') && left.includes('d'));
  assert.equal(await t.page.evaluate(() => !!globalThis.__CBE_CLEANER__), false);
  await t.close();
});
