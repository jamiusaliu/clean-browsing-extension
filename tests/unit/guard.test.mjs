import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, stopBrowser, openPage, SITE, PLAYER, wait } from './browser-helper.mjs';

before(startBrowser);
after(stopBrowser);
const body = (inner = '') => `<!doctype html><html><head></head><body style="height:2000px">${inner}</body></html>`;

test('window.open is blocked when the user did not click a real link', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  const r = await t.page.evaluate(() => window.open('https://ads.example/'));
  await wait(300);
  assert.equal(r, null);
  assert.equal(t.popups.length, 0);
  assert.equal(await t.page.evaluate(() => globalThis.__CBE_COUNTS__.popup), 1);
  await t.close();
});

test('window.open cannot be put back by the page', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  const same = await t.page.evaluate(() => { try { window.open = () => 'x'; } catch (_) {} return window.open('https://ads.example/'); });
  assert.equal(same, null);
  await t.close();
});

test('a real click on a same-site link may open a tab', async () => {
  const t = await openPage({ [SITE]: body(`<a id="l" href="${SITE}next" style="display:block;width:200px;height:40px">next</a>
    <script>document.getElementById('l').addEventListener('click', function (e) { e.preventDefault(); window.open(this.href); });</script>`) }, SITE);
  await t.page.click('#l');
  await wait(500);
  assert.equal(t.popups.length, 1);
  await t.close();
});

test('a real click on a same-site link still cannot open an ad site', async () => {
  const t = await openPage({ [SITE]: body(`<a id="l" href="${SITE}next" style="display:block;width:200px;height:40px">next</a>
    <script>document.getElementById('l').addEventListener('click', function (e) { e.preventDefault(); window.open('https://ads.example/'); });</script>`) }, SITE);
  await t.page.click('#l');
  await wait(500);
  assert.equal(t.popups.length, 0);
  await t.close();
});

test('scripted clicks on new-tab or off-site links are stopped', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  await t.page.evaluate(() => {
    const a = document.createElement('a'); a.href = 'https://ads.example/'; a.target = '_blank'; document.body.appendChild(a); a.click();
    const b = document.createElement('a'); b.href = 'https://ads.example/'; document.body.appendChild(b); b.click();
  });
  await wait(500);
  assert.equal(t.popups.length, 0);
  assert.equal(t.page.url(), SITE);
  assert.equal(await t.page.evaluate(() => globalThis.__CBE_COUNTS__['scripted-link']), 2);
  await t.close();
});

test('scripted clicks on same-site links that stay in the tab still work', async () => {
  const t = await openPage({ [SITE]: body(), [SITE + 'two']: body('two') }, SITE);
  await t.page.evaluate((u) => { const a = document.createElement('a'); a.href = u; document.body.appendChild(a); a.click(); }, SITE + 'two');
  await t.page.waitForURL(SITE + 'two');
  assert.equal(t.page.url(), SITE + 'two');
  await t.close();
});

test('fake click events on escape links are stopped', async () => {
  const t = await openPage({ [SITE]: body('<a id="a" href="https://ads.example/" target="_blank">x</a>') }, SITE);
  const ret = await t.page.evaluate(() => document.getElementById('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  await wait(400);
  assert.equal(ret, false);
  assert.equal(t.popups.length, 0);
  await t.close();
});

test('a real click on an invisible full-page ad link is stopped', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  // The cleaner would remove the trap first; mark it as ours so this tests the guard alone.
  await t.page.evaluate(() => { const a = document.createElement('a'); a.dataset.cbeUi = '1'; a.href = 'https://ads.example/'; a.target = '_blank';
    a.style.cssText = 'position:fixed;inset:0;opacity:0.01;z-index:9'; document.body.appendChild(a); });
  await t.page.mouse.click(100, 100);
  await wait(400);
  assert.equal(t.popups.length, 0);
  await t.close();
});

test('forms that submit into a new tab or off the site are stopped', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  await t.page.evaluate(() => {
    const f = document.createElement('form'); f.action = 'https://ads.example/go'; f.target = '_blank'; document.body.appendChild(f); f.submit();
    const g = document.createElement('form'); g.action = 'https://ads.example/go'; document.body.appendChild(g); g.requestSubmit();
  });
  await wait(500);
  assert.equal(t.popups.length, 0);
  assert.equal(t.page.url(), SITE);
  assert.equal(await t.page.evaluate(() => globalThis.__CBE_COUNTS__.form), 2);
  await t.close();
});

test('same-site forms in the same tab still submit', async () => {
  const t = await openPage({ [SITE]: body(), [SITE + 'search']: body('results') }, SITE);
  await t.page.evaluate((u) => { const f = document.createElement('form'); f.action = u; f.method = 'GET'; document.body.appendChild(f); f.submit(); }, SITE + 'search');
  await t.page.waitForURL(/search/);
  await t.close();
});

test('pop-ups from inside an empty hidden frame are stopped too', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  const r = await t.page.evaluate(() => {
    const f = document.createElement('iframe'); document.body.appendChild(f);
    const w = f.contentWindow.open('https://ads.example/');
    const fm = f.contentDocument.createElement('form'); fm.action = 'https://ads.example/f'; fm.target = '_blank';
    f.contentDocument.body.appendChild(fm); fm.submit();
    return w;
  });
  await wait(500);
  assert.equal(r, null);
  assert.equal(t.popups.length, 0);
  await t.close();
});

test('scripted redirects of the page to another site are stopped', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  await t.page.evaluate(() => { location.href = 'https://ads.example/landing'; });
  await wait(800);
  assert.equal(t.page.url(), SITE);
  assert.ok(await t.page.evaluate(() => globalThis.__CBE_COUNTS__.redirect >= 1));
  await t.close();
});

test('Workers and WebAssembly are blocked on the site', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  const r = await t.page.evaluate(async () => {
    let w = 'ran'; try { new Worker('data:,1'); } catch (e) { w = 'blocked'; }
    let s = 'ran'; try { new SharedWorker('data:,1'); } catch (e) { s = 'blocked'; }
    let a = 'ran'; try { await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch (e) { a = 'blocked'; }
    let b = 'ran'; try { await WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch (e) { b = 'blocked'; }
    let c = 'ran'; try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch (e) { c = 'blocked'; }
    return [w, s, a, b, c];
  });
  assert.deepEqual(r, ['blocked', 'blocked', 'blocked', 'blocked', 'blocked']);
  await t.close();
});

test('players keep their Workers (video code can need them)', async () => {
  const t = await openPage({ [PLAYER]: body() }, PLAYER);
  const r = await t.page.evaluate(() => { try { new Worker(URL.createObjectURL(new Blob(['1']))); return 'ran'; } catch (e) { return 'blocked'; } });
  assert.equal(r, 'ran');
  assert.equal(await t.page.evaluate(() => window.open('https://ads.example/')), null, 'but still no pop-ups');
  await t.close();
});

test('frames pointing at the site\'s own .html pages are refused', async () => {
  const t = await openPage({ [SITE]: body() }, SITE);
  const r = await t.page.evaluate(() => {
    const a = document.createElement('iframe'); a.src = '/bitcoin-price-prediction.html';
    const b = document.createElement('iframe'); b.setAttribute('src', 'https://luciferdonghua.in/x.htm');
    const c = document.createElement('iframe'); c.src = 'https://geo.dailymotion.com/player.html';
    return [a.getAttribute('src'), b.getAttribute('src'), c.getAttribute('src')];
  });
  assert.deepEqual(r, [null, null, 'https://geo.dailymotion.com/player.html']);
  assert.equal(await t.page.evaluate(() => globalThis.__CBE_COUNTS__['self-frame']), 2);
  await t.close();
});

test('a copy of the site loaded inside the site stops itself', async () => {
  const t = await openPage({
    [SITE]: body('<iframe id="f" src="https://luciferdonghua.in/fake.html"></iframe>'),
    'https://luciferdonghua.in/fake.html': body('<script>window.parent.__copyRan = true</script><p>copy</p>')
  }, SITE);
  await wait(800);
  assert.notEqual(await t.page.evaluate(() => window.__copyRan), true);
  await t.close();
});

// A small model of the site's ad blocker check (plugin premium-21, Dec 25, 2026): it asks the
// server for its settings, then shows a wall that puts itself back when it is removed.
const wallCheck = (force = 0) => `<script>
  window.P21G = { on: 1, force: ${force}, ajax: '/wp-admin/admin-ajax.php' };
  var P21 = { premium: '0', nonce: 'n1', ab: { on: 1 } };
  (function () {
    var CFG = window.P21G, forced = !!CFG.force;
    function begin() {
      if (!CFG || !CFG.on) { window.checkOff = true; return; }
      var w = document.createElement('div'); w.id = 'wall'; w.textContent = 'Please turn off your ad blocker';
      w.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(6,7,11,.95)';
      document.body.appendChild(w); document.documentElement.style.overflow = 'hidden';
    }
    document.addEventListener('DOMContentLoaded', function () {
      window.fetch('/wp-admin/admin-ajax.php?action=p21_ab_config&t=' + Date.now())
        .then(function (r) { return r.json(); })
        .then(function (fresh) { if (forced) { fresh.on = 1; } CFG = fresh; begin(); })
        .catch(begin);
    });
  })();
</script>`;
const WALL_CONFIG = { 'https://luciferdonghua.in/wp-admin/admin-ajax.php?action=p21_ab_config': '{"on":1,"mode":"block"}' };

for (const force of [0, 1]) {
  test(`the ad blocker wall never starts (site setting force=${force})`, async () => {
    const t = await openPage({ [SITE]: body(wallCheck(force)), ...WALL_CONFIG }, SITE);
    await wait(600);
    const r = await t.page.evaluate(() => ({ wall: !!document.getElementById('wall'), off: window.checkOff, overflow: document.documentElement.style.overflow }));
    assert.deepEqual(r, { wall: false, off: true, overflow: '' });
    assert.equal(await t.page.evaluate(() => globalThis.__CBE_COUNTS__['adblock-wall']), 1);
    await t.close();
  });
}

test('without the extension the same check does show the wall', async () => {
  const t = await openPage({ [SITE]: body(wallCheck()), ...WALL_CONFIG }, SITE, { withExtension: false });
  await wait(600);
  assert.equal(await t.page.evaluate(() => !!document.getElementById('wall')), true);
  await t.close();
});

test('other requests and the rest of the plugin settings are left alone', async () => {
  const t = await openPage({ [SITE]: body(wallCheck()), ...WALL_CONFIG, 'https://luciferdonghua.in/wp-admin/admin-ajax.php?action=other': '{"ok":7}' }, SITE);
  const r = await t.page.evaluate(async () => ({
    other: await (await fetch('/wp-admin/admin-ajax.php?action=other')).json(),
    viaRequest: await (await fetch(new Request('/wp-admin/admin-ajax.php?action=other'))).json(),
    premium: window.P21.premium, nonce: window.P21.nonce
  }));
  assert.deepEqual(r, { other: { ok: 7 }, viaRequest: { ok: 7 }, premium: '0', nonce: 'n1' });
  await t.close();
});

test('the guard does nothing on other websites', async () => {
  const other = 'https://news.example.com/';
  const t = await openPage({ [other]: body() }, other);
  const r = await t.page.evaluate(() => ({ guard: !!globalThis.__CBE_GUARD__, opened: !!window.open('https://other.example/') }));
  await wait(300);
  assert.equal(r.opened, true);
  assert.equal(t.popups.length, 1);
  await t.close();
});
