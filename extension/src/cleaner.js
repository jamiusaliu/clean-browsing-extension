// Runs in the extension's isolated world in every frame.
// Keeps removing hidden frames, invisible tap layers and overlays, because the site re-arms them.
(() => {
  const CFG = globalThis.__CBE_CONFIG__;
  if (!CFG || globalThis.__CBE_CLEANER__) return;

  const host = location.hostname;
  const matches = (h, list) => list.some((d) => h === d || h.endsWith('.' + d));
  const onSite = matches(host, CFG.SITES);
  const onPlayer = matches(host, CFG.PLAYERS);
  if (!onSite && !onPlayer) return;
  globalThis.__CBE_CLEANER__ = true;

  // Counters: sent to the background worker when it exists, kept locally for tests.
  const counts = (globalThis.__CBE_COUNTS__ = globalThis.__CBE_COUNTS__ || {});
  const hasRuntime = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;
  let pending = {};
  let flushTimer = null;
  const bump = (kind, n = 1) => {
    counts[kind] = (counts[kind] || 0) + n;
    if (!hasRuntime) return;
    pending[kind] = (pending[kind] || 0) + n;
    if (!flushTimer) flushTimer = setTimeout(() => {
      const batch = pending; pending = {}; flushTimer = null;
      try { chrome.runtime.sendMessage({ type: 'cbe-count', site: onSite ? host : 'player', batch }); } catch (_) {}
    }, 500);
  };
  window.addEventListener('message', (e) => {
    if (e.source === window && e.data && e.data.__cbe === true && typeof e.data.kind === 'string') bump(e.data.kind);
  });

  const hostOf = (src) => { try { return new URL(src, location.href).hostname; } catch (_) { return ''; } };
  const allowedFrame = (src) => {
    if (!src || src === 'about:blank' || src.startsWith('javascript:')) return false;
    const h = hostOf(src);
    if (matches(h, CFG.SITES)) return !/\.html?($|[?#])/i.test(src);
    return matches(h, CFG.ALLOWED);
  };
  const effectiveOpacity = (el) => {
    let o = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const v = parseFloat(getComputedStyle(n).opacity);
      if (!Number.isNaN(v)) o *= v;
      if (o < 0.05) break;
    }
    return o;
  };
  const vw = () => Math.max(document.documentElement.clientWidth || 0, innerWidth || 0);
  const vh = () => Math.max(document.documentElement.clientHeight || 0, innerHeight || 0);

  // Where lazy-loading plugins keep a frame's real address until it is needed.
  const lazySrc = (f) => f.getAttribute('data-src') || f.getAttribute('data-lazy-src') || f.getAttribute('data-litespeed-src') || '';
  const frameSrc = (f) => { const raw = f.getAttribute('src') || ''; return (!raw || raw === 'about:blank') ? (lazySrc(f) || raw) : f.src; };
  const playerFrames = () => Array.from(document.querySelectorAll('iframe')).filter((f) => matches(hostOf(frameSrc(f)), CFG.PLAYERS));

  // 1. Frames: on the site, keep only real player frames and allowlisted embeds.
  const cleanFrames = () => {
    for (const f of document.querySelectorAll('iframe, frame, object, embed')) {
      // Lazy-loaded players start with no src (or a blank one) and get it later, often from
      // data-src. A frame like that is judged by data-src, or left alone until it gets a src.
      const lazy = lazySrc(f);
      const raw = f.getAttribute('src') || f.getAttribute('data') || '';
      const src = (!raw || raw === 'about:blank') && lazy ? lazy : raw;
      const pending = !src || src === 'about:blank';
      let kill = false;
      // A real player frame is never removed, even while the theme keeps it see-through
      // (lazy-loading themes fade players in from opacity 0).
      if (onSite && !pending && matches(hostOf(src), CFG.PLAYERS)) {
        const r = f.getBoundingClientRect();
        const laidOut = r.width > 0 || r.height > 0;
        if (laidOut && (r.width <= 8 || r.height <= 8)) { f.remove(); bump('frame'); continue; } // 1 px tracker copies
        if (!f.dataset.cbeKeep) f.dataset.cbeKeep = '1';
        continue;
      }
      if (onSite) {
        kill = (!pending && !allowedFrame(src)) || effectiveOpacity(f) < 0.1;
        if (!kill) {
          const r = f.getBoundingClientRect();
          if (r.width <= 8 || r.height <= 8) kill = true; // 1 px frames plus their border
        }
      } else if (onPlayer) {
        // Inside a player, only drop invisible frames (pop-up fallbacks) and third-party ad frames.
        kill = effectiveOpacity(f) < 0.1 || (src && !matches(hostOf(src), CFG.ALLOWED) && !src.startsWith('blob:'));
      }
      if (kill) { f.remove(); bump('frame'); } else if (!f.dataset.cbeKeep) { f.dataset.cbeKeep = '1'; }
    }
  };

  // 2. Tap traps: positioned layers that cover a large area and are (nearly) invisible,
  //    or that sit on top of the video player on the site page.
  const isTrap = (el, playerRects) => {
    if (el === document.body || el === document.documentElement) return false;
    if (el.querySelector && el.querySelector('video')) return false;
    if (el.dataset && el.dataset.cbeUi) return false;
    // Players keep their own video box empty and see-through until the video loads (OK.ru does).
    // Removing it leaves a play button that does nothing.
    // It then puts the video inside a shadow root, which querySelector('video') can't see into.
    if (onPlayer && el.shadowRoot) return false;
    if (onPlayer && /player|video/i.test(`${el.id} ${el.getAttribute('class') || ''}`)) return false;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') return false;
    const r = el.getBoundingClientRect();
    const area = r.width * r.height;
    if (area < 400) return false;
    // Never remove a box that contains a kept player frame.
    if (onSite && playerFrames().some((p) => el.contains(p))) return false;
    const big = area >= vw() * vh() * 0.3;
    if (big && effectiveOpacity(el) < 0.1) return true;
    if (onSite) {
      for (const pr of playerRects) {
        const ix = Math.max(0, Math.min(r.right, pr.right) - Math.max(r.left, pr.left));
        const iy = Math.max(0, Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top));
        if (ix * iy >= pr.width * pr.height * 0.25) return true; // covers a quarter of the player
      }
    }
    if (onPlayer && big) {
      // Full-player layers in a player that hold no controls (no buttons, no inputs, no text).
      const hasControls = el.querySelector('button, input, [role=button], [class*=control i], [class*=jw-], [class*=vjs-], [class*=plyr]');
      const text = (el.innerText || '').trim();
      if (!hasControls && !text && parseInt(cs.zIndex || '0', 10) > 100) return true;
    }
    return false;
  };
  const cleanTraps = () => {
    const playerRects = onSite ? playerFrames().map((p) => p.getBoundingClientRect()).filter((r) => r.width > 50) : [];
    const root = document.body || document.documentElement;
    if (!root) return;
    for (const el of root.querySelectorAll('div, a, span, section, ins, aside, iframe')) {
      if (!el.isConnected) continue;
      if (isTrap(el, playerRects)) { el.remove(); bump('trap'); }
    }
  };

  // 3. Our own fullscreen button over each player frame on the site page.
  const addFullscreenButtons = () => {
    if (!onSite) return;
    for (const p of playerFrames()) {
      if (p.dataset.cbeFs) continue;
      p.dataset.cbeFs = '1';
      p.setAttribute('allow', (p.getAttribute('allow') || '') + '; fullscreen');
      p.setAttribute('allowfullscreen', '');
      const b = document.createElement('button');
      b.textContent = '⛶ Fullscreen';
      b.dataset.cbeUi = '1';
      b.title = 'Clean Browsing: fullscreen without touching the player';
      b.style.cssText = 'position:relative;z-index:2147483647;margin:6px 0;padding:6px 12px;font:600 13px system-ui;background:#111;color:#fff;border:1px solid #444;border-radius:6px;cursor:pointer;display:block';
      b.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        e.stopImmediatePropagation();
        (p.requestFullscreen || p.webkitRequestFullscreen || (() => {})).call(p);
      }, true);
      p.insertAdjacentElement('afterend', b);
    }
  };

  // 5. When the site's server crashes halfway through a page, WordPress sends its error page after
  //    the half that was already sent. Its styles then squeeze the whole page into a narrow column.
  //    Take those styles out and say what happened. The missing half was never sent.
  const repairCrashedPage = () => {
    if (!onSite || !document.querySelector('.wp-die-message')) return;
    if (!document.querySelector('.bsx, .listupd, .bixbox')) return; // only the error page: leave it
    for (const st of document.querySelectorAll('style')) {
      if (st.textContent.includes('#error-page') && st.textContent.includes('max-width: 700px')) { st.remove(); bump('crash'); }
    }
    if (!document.body || document.querySelector('[data-cbe-ui="crash"]')) return;
    const note = document.createElement('div');
    note.dataset.cbeUi = 'crash';
    note.style.cssText = 'position:relative;z-index:10;padding:10px 16px;font:14px system-ui;background:#3a2a08;color:#ffe2a0;text-align:center';
    note.textContent = 'This page crashed on the website\'s own server, so the rest of it is missing. ';
    const link = document.createElement('a');
    link.href = '/anime/?order=update';
    link.textContent = 'See the latest updates';
    link.style.cssText = 'color:#fff;text-decoration:underline';
    note.appendChild(link);
    document.body.prepend(note);
  };

  let sweeps = 0;
  const sweep = () => {
    try { cleanFrames(); cleanTraps(); addFullscreenButtons(); repairCrashedPage(); } catch (_) {}
    sweeps++;
    if (sweeps % 20 === 0 && document.documentElement) document.documentElement.setAttribute('data-cbe-sweeps', String(sweeps));
  };

  // At click time, remove anything trap-like under the pointer before the page sees the click.
  window.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    const playerRects = onSite ? playerFrames().map((p) => p.getBoundingClientRect()) : [];
    let hit = false;
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (el.tagName === 'IFRAME' && el.dataset.cbeKeep) break;
      if (el.tagName === 'VIDEO') break;
      if (isTrap(el, playerRects)) { el.remove(); bump('trap'); hit = true; }
    }
    if (hit) retarget = { x: e.clientX, y: e.clientY, t: Date.now() };
  }, true);
  // The browser drops a click whose press landed on a layer that was then removed. Hand the
  // click to what is underneath (still inside the user's tap, so video play() is allowed).
  let retarget = null;
  window.addEventListener('pointerup', (e) => {
    if (!e.isTrusted || !retarget || Date.now() - retarget.t > 1500) { retarget = null; return; }
    const { x, y } = retarget; retarget = null;
    setTimeout(() => {
      const el = document.elementFromPoint(x, y);
      if (el && el.tagName !== 'IFRAME' && !(el.closest && el.closest('a[href]'))) el.click();
    }, 0);
  }, true);

  // 4. On the site's own page, stop endless decorative animations (pulsing buttons, glows,
  //    sweeping shines). They make the browser redraw all the time, which is GPU work.
  const stillStyle = () => {
    if (!onSite || document.getElementById('cbe-still')) return;
    const st = document.createElement('style');
    st.id = 'cbe-still';
    st.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:0s!important}';
    (document.head || document.documentElement).appendChild(st);
  };

  const start = () => {
    stillStyle();
    sweep();
    let queued = false;
    const schedule = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; sweep(); }, 50); };
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'src'] });
    setInterval(sweep, 500);
  };
  if (document.documentElement) start();
  else document.addEventListener('readystatechange', start, { once: true });
})();
