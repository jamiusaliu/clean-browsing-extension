// Starts a browser for one round, with the extension loaded for real (Chrome / Chromium that
// supports extensions) or emulated (headless shell: rules applied by our engine, content
// scripts injected into every frame at document start).
import { chromium } from 'playwright';
import { readFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { evaluate, applyHeaderActions, describeRequest } from './dnr.mjs';

export const PROFILES = {
  desktop: {
    viewport: { width: 1366, height: 768 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
  },
  phone: {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    gpu: 'Apple GPU'
  }
};

// Reports a phone graphics chip to WebGL, so the site's phone-only ad code runs like on a phone.
const gpuSpoof = (name) => `(() => { const n = ${JSON.stringify(name)};
  for (const P of [self.WebGLRenderingContext, self.WebGL2RenderingContext]) { if (!P) continue;
    const g = P.prototype.getParameter; P.prototype.getParameter = function (p) { return (p === 0x9246 || p === 0x1F01) ? n : g.call(this, p); }; } })();`;

export function loadVariantParts(dir) {
  if (!dir) return { rules: [], script: '' };
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const rules = m.declarative_net_request.rule_resources.filter((r) => r.enabled)
    .flatMap((r) => JSON.parse(readFileSync(join(dir, r.path), 'utf8')));
  let script = '';
  for (const cs of m.content_scripts || []) {
    for (const css of cs.css || []) {
      const text = readFileSync(join(dir, css), 'utf8');
      script += `(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(text)};
        const put = () => (document.head || document.documentElement).appendChild(s);
        if (document.documentElement) put(); else document.addEventListener('readystatechange', put, { once: true }); })();\n`;
    }
    for (const js of cs.js || []) script += readFileSync(join(dir, js), 'utf8') + '\n';
  }
  return { rules, script };
}

export async function launch({ variantDir, profile = 'desktop', fixture = false, headless = true, marker }) {
  const real = process.env.CBE_REAL_EXTENSION === '1';
  const prof = PROFILES[profile];
  const args = ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  if (marker) args.push(`--cbe-run=${marker}`);
  if (fixture) args.push('--host-resolver-rules=MAP * 127.0.0.1', '--no-proxy-server', '--ignore-certificate-errors');
  const ctxOpts = {
    viewport: prof.viewport, userAgent: prof.userAgent, deviceScaleFactor: prof.deviceScaleFactor,
    isMobile: prof.isMobile, hasTouch: prof.hasTouch, ignoreHTTPSErrors: true
  };
  const executablePath = process.env.CHROME_PATH || undefined;
  // For the local copy of the site, keep the browser off any proxy so hostnames resolve to 127.0.0.1.
  const env = { ...process.env };
  if (fixture) for (const k of Object.keys(env)) if (/^(https?|all|no)_proxy$/i.test(k)) delete env[k];
  let context; let browser = null;
  const stats = { blocked: 0, blockedHosts: {} };

  if (real) {
    if (variantDir) args.push(`--disable-extensions-except=${variantDir}`, `--load-extension=${variantDir}`);
    context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'cbe-prof-')), {
      ...ctxOpts, headless, args, env, executablePath, channel: executablePath ? undefined : 'chromium'
    });
  } else {
    browser = await chromium.launch({ headless, args, env, executablePath });
    context = await browser.newContext(ctxOpts);
    const { rules, script } = loadVariantParts(variantDir);
    if (script) await context.addInitScript({ content: script });
    if (rules.length) {
      await context.route('**/*', async (route) => {
        const req = route.request();
        const page = safe(() => req.frame().page());
        const d = describeRequest(req, page);
        const verdict = evaluate(rules, d);
        if (verdict.action === 'block') {
          stats.blocked++;
          const h = hostOf(d.url); stats.blockedHosts[h] = (stats.blockedHosts[h] || 0) + 1;
          return route.abort('blockedbyclient');
        }
        if (verdict.headers.length && (d.type === 'main_frame' || d.type === 'sub_frame')) {
          try {
            const resp = await route.fetch();
            return route.fulfill({ response: resp, headers: applyHeaderActions(resp.headers(), verdict.headers) });
          } catch (_) { return route.continue().catch(() => {}); }
        }
        return route.continue().catch(() => {});
      });
    }
  }
  if (prof.gpu) await context.addInitScript({ content: gpuSpoof(prof.gpu) });
  return { context, browser, real, stats, close: async () => { await context.close().catch(() => {}); if (browser) await browser.close().catch(() => {}); } };
}

const hostOf = (u) => { try { return new URL(u).hostname; } catch (_) { return ''; } };
function safe(fn) { try { return fn(); } catch (_) { return null; } }
