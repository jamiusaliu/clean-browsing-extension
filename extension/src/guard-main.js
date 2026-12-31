// Runs in the page's own world at document_start, in every frame.
// Stops pop-up tabs, forced redirects, fake clicks, hidden-frame copies and background CPU work.
(() => {
  const CFG = globalThis.__CBE_CONFIG__;
  if (!CFG || globalThis.__CBE_GUARD__) return;

  const host = location.hostname;
  const matches = (h, list) => list.some((d) => h === d || h.endsWith('.' + d));
  const onSite = matches(host, CFG.SITES);
  const onPlayer = matches(host, CFG.PLAYERS);
  if (!onSite && !onPlayer) return;
  globalThis.__CBE_GUARD__ = true;

  const report = (kind, detail) => {
    try { window.postMessage({ __cbe: true, kind, detail: String(detail || '').slice(0, 200) }, '*'); } catch (_) {}
  };

  // Remember the last real (trusted) click and where it landed.
  let lastTrusted = { t: 0, target: null };
  window.addEventListener('pointerdown', (e) => {
    if (e.isTrusted) lastTrusted = { t: Date.now(), target: e.target };
  }, true);

  const sameSite = (url) => {
    try {
      const u = new URL(url, location.href);
      return matches(u.hostname, CFG.SITES) || u.hostname === host;
    } catch (_) { return false; }
  };

  // A tab may open only when the user really clicked a visible link to the same site.
  const userClickedRealLink = (url) => {
    if (Date.now() - lastTrusted.t > 1000) return false;
    const a = lastTrusted.target && lastTrusted.target.closest && lastTrusted.target.closest('a[href]');
    return !!a && sameSite(a.href) && (!url || sameSite(url));
  };

  // Sections 1-3 run for this window and for every same-site blank frame the page makes,
  // because pop-up scripts fall back to opening tabs from inside an empty hidden frame.
  const protect = (W) => {
    if (!W || W.__CBE_PROTECTED__) return;
    try { W.__CBE_PROTECTED__ = true; } catch (_) { return; }
    // 1. W.open
    const realOpen = W.open;
    const guardedOpen = function open(url, name, features) {
      if (userClickedRealLink(url)) return realOpen.apply(this, arguments);
      report('popup', url);
      return null;
    };
    try {
      Object.defineProperty(W, 'open', { value: guardedOpen, writable: false, configurable: false });
    } catch (_) { W.open = guardedOpen; }

    // 2. Scripted clicks on links that open new tabs or leave the site.
    const isEscapeLink = (a) => {
      const t = (a.getAttribute('target') || '').toLowerCase();
      return (t && t !== '_self') || !sameSite(a.href);
    };
    const realClick = W.HTMLElement.prototype.click;
    W.HTMLElement.prototype.click = function click() {
      if (this instanceof W.HTMLAnchorElement && isEscapeLink(this) && !userClickedRealLink(this.href)) {
        report('scripted-link', this.href);
        return;
      }
      return realClick.apply(this, arguments);
    };
    const realDispatch = W.EventTarget.prototype.dispatchEvent;
    W.EventTarget.prototype.dispatchEvent = function dispatchEvent(ev) {
      if (ev && (ev.type === 'click' || ev.type === 'mouseup') && this instanceof W.Element) {
        const a = this.closest && this.closest('a[href]');
        if (a && isEscapeLink(a)) { report('fake-click', a.href); return false; }
      }
      return realDispatch.apply(this, arguments);
    };
    // Untrusted clicks on escape links (from any source) are cancelled in capture phase.
    W.addEventListener('click', (e) => {
      const a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a || !isEscapeLink(a)) return;
      if (!e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); report('fake-click', a.href); return; }
      // A real click on an off-site link inside a trap layer is still a trap.
      const r = a.getBoundingClientRect();
      const op = parseFloat(W.getComputedStyle(a).opacity || '1');
      if (op < 0.1 || r.width * r.height > W.innerWidth * W.innerHeight * 0.5) {
        e.preventDefault(); e.stopImmediatePropagation(); report('trap-link', a.href);
      }
    }, true);

    // 3. Forms that submit into a new tab or off the site.
    const formEscapes = (f) => {
      const t = (f.getAttribute('target') || '').toLowerCase();
      return (t && t !== '_self') || !sameSite(f.action || location.href);
    };
    const realSubmit = W.HTMLFormElement.prototype.submit;
    W.HTMLFormElement.prototype.submit = function submit() {
      if (formEscapes(this) && !userClickedRealLink()) { report('form', this.action); return; }
      return realSubmit.apply(this, arguments);
    };
    const realRequestSubmit = W.HTMLFormElement.prototype.requestSubmit;
    if (realRequestSubmit) {
      W.HTMLFormElement.prototype.requestSubmit = function requestSubmit() {
        if (formEscapes(this)) { report('form', this.action); return; }
        return realRequestSubmit.apply(this, arguments);
      };
    }
  };
  protect(window);
  const hookFrameAccess = (prop) => {
    const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, prop);
    if (!d || !d.get) return;
    Object.defineProperty(HTMLIFrameElement.prototype, prop, {
      configurable: true, enumerable: d.enumerable,
      get() {
        const v = d.get.call(this);
        try { const w = prop === 'contentWindow' ? v : v && v.defaultView; if (w) protect(w); } catch (_) {}
        return v;
      }
    });
  };
  hookFrameAccess('contentWindow');
  hookFrameAccess('contentDocument');

  // 4. Redirects: scripted navigation of this page to another site.
  if (window.navigation && window.navigation.addEventListener) {
    window.navigation.addEventListener('navigate', (e) => {
      try {
        const to = new URL(e.destination.url);
        if (!sameSite(to.href) && !matches(to.hostname, CFG.PLAYERS) && !e.userInitiated && e.cancelable) {
          e.preventDefault();
          report('redirect', to.href);
        }
      } catch (_) {}
    });
  }

  // 5. Background CPU work on the site's own pages (players keep theirs; video code can need workers).
  if (onSite) {
    const blocked = (name) => function () { report('cpu', name); throw new DOMException(name + ' is blocked by Clean Browsing', 'SecurityError'); };
    try { Object.defineProperty(window, 'Worker', { value: blocked('Worker'), configurable: false, writable: false }); } catch (_) {}
    try { Object.defineProperty(window, 'SharedWorker', { value: blocked('SharedWorker'), configurable: false, writable: false }); } catch (_) {}
    if (window.WebAssembly) {
      const wa = window.WebAssembly;
      ['compile', 'instantiate', 'compileStreaming', 'instantiateStreaming'].forEach((k) => {
        try { wa[k] = () => { report('cpu', 'WebAssembly.' + k); return Promise.reject(new Error('blocked')); }; } catch (_) {}
      });
      try { wa.Module = blocked('WebAssembly.Module'); wa.Instance = blocked('WebAssembly.Instance'); } catch (_) {}
    }
  }

  // 6. Hidden copies of the site: stop iframes that point back at the site's own .html pages,
  //    and frames inside a copy of the site (a site page that is itself framed by the site).
  if (onSite) {
    const isSelfCopy = (src) => {
      try {
        const u = new URL(src, location.href);
        return matches(u.hostname, CFG.SITES) && /\.html?$/i.test(u.pathname);
      } catch (_) { return false; }
    };
    const desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
    if (desc && desc.set) {
      Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
        configurable: true, enumerable: desc.enumerable, get: desc.get,
        set(v) { if (isSelfCopy(v)) { report('self-frame', v); return; } return desc.set.call(this, v); }
      });
    }
    const realSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function setAttribute(n, v) {
      if (this instanceof HTMLIFrameElement && String(n).toLowerCase() === 'src' && isSelfCopy(v)) { report('self-frame', v); return; }
      return realSetAttr.apply(this, arguments);
    };
    // A site page loaded inside another site page is a hidden copy: stop it before its scripts run.
    let framedBySite = false;
    try { framedBySite = window.top !== window && matches(window.parent.location.hostname, CFG.SITES); } catch (_) { framedBySite = window.top !== window; }
    if (framedBySite && /\.html?$/i.test(location.pathname)) {
      report('self-frame', location.href);
      try { window.stop(); } catch (_) {}
      try { document.documentElement && (document.documentElement.innerHTML = ''); } catch (_) {}
    }
  }

  // 7. The site's ad blocker wall (plugin premium-21). It asks the server for its settings, then
  //    test-loads ad addresses and covers the page if they fail. Taking the wall down doesn't
  //    work, because it puts itself back, so answer the settings question with "check is off".
  //    Only the check is switched off: the plugin's account and premium settings are not touched.
  if (onSite) {
    const isWallConfig = (input) => {
      try {
        const u = new URL(input && input.url ? input.url : input, location.href);
        return matches(u.hostname, CFG.SITES) && u.searchParams.get('action') === 'p21_ab_config';
      } catch (_) { return false; }
    };
    const realFetch = window.fetch;
    window.fetch = function fetch(input) {
      if (isWallConfig(input)) {
        report('adblock-wall');
        return Promise.resolve(new Response('{"on":0}', { status: 200, headers: { 'content-type': 'application/json' } }));
      }
      return realFetch.apply(this, arguments);
    };
    // The page also carries its own copy of the settings, with a "force" switch that would
    // ignore the server's answer.
    let wallSettings;
    try {
      Object.defineProperty(window, 'P21G', {
        configurable: true, enumerable: true,
        get() { return wallSettings; },
        set(v) { wallSettings = v && typeof v === 'object' ? Object.assign({}, v, { on: 0, force: 0 }) : v; }
      });
    } catch (_) {}
  }
})();
