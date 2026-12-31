# Clean Browsing

A Chrome extension (Manifest V3) that makes heavy streaming sites usable again. On the sites it
protects, it stops:

- hidden copies of the site loading inside invisible frames
- ad, tracking and pop-up scripts, including ones on domains that rename themselves every hour
- pop-up tabs, scripted redirects and fake clicks
- invisible tap layers that sit over the video, its controls and the fullscreen button
- background CPU work (Workers and WebAssembly) on the site's own pages

The video players keep working, and the extension adds its own fullscreen button under the
player so you never have to tap through the player's controls.

It covers `luciferdonghua.in`, `misterdonghua.com` and `donghuastream.org`, and their video servers.

## Install (on your computer)

1. Download or clone this repository.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Open the site. The badge shows how many requests were blocked; click the icon for the
   per-site counters and the on/off switch.

## How it works

The key idea: block by **allowlist and behaviour**, not by chasing ad domains, because the
domains and file names on this site keep changing.

| Layer | File | What it does |
|---|---|---|
| Known bad hosts | `extension/rules/block_known.json` | Blocks the ad, pop-up and tracking hosts measured on the site, from anywhere, also as redirects |
| Hidden site copies | `extension/rules/self_frames.json` | Blocks frames that load the site's own fake `.html` pages |
| Allowlist | `extension/rules/allowlist_site.json` | On the site, any script, frame, request or socket from a host that isn't the site, a video player or a known CDN is blocked |
| Strict policy header | `extension/rules/csp_site.json` | Adds a Content-Security-Policy to the site's pages: no workers, no plugins, no eval, scripts and frames only from the allowlist |
| Pop-up guard | `extension/src/guard-main.js` | Runs in the page's own world in every frame: `window.open`, scripted link clicks, fake clicks, new-tab forms, redirects, Workers, WebAssembly and self-frames |
| Trap cleaner | `extension/src/cleaner.js` | Keeps removing hidden frames, invisible tap layers and overlays over the player (they re-arm after every ad), adds the fullscreen button, counts what it stopped |
| CSS | `extension/src/clean.css` | Blanks the CSS value the site hides its phone-only ad loader in |

The host lists live in one place, `extension/src/config.js`. After changing it, run
`npm run build:rules` to rebuild the rule files.

### Adding another site

1. Add the site to `SITES` (and any new video host to `PLAYERS` and `ALLOWED`) in `extension/src/config.js`.
2. Add the same hosts to `host_permissions` and both `content_scripts` `matches` lists in `extension/manifest.json`.
3. Run `npm run build:rules` and `npm test`.

## Tests

```
npm install
npx playwright install chromium
npm test                 # unit tests + a short fixture run (baseline vs full extension)
```

### Unit tests (`npm run test:unit`)

82 tests in `tests/unit/`, covering every part:

- `dnr.test.mjs`: the rule engine used in emulated runs (domain, initiator, type, regex, priority, header changes)
- `rules.test.mjs`: the real rule files and manifest (ids, regex limits, what is blocked and allowed, the policy header, file paths, matches)
- `guard.test.mjs`: the pop-up guard in a real browser (pop-ups, scripted and fake clicks, forms, blank-frame pop-ups, redirects, Workers, WebAssembly, self-frames, other sites untouched)
- `cleaner.test.mjs`: the trap cleaner in a real browser (hidden, tiny and unknown frames, re-arming tap layers, overlays, normal content kept, one-tap play, fullscreen button, player controls kept, the CSS loader value, other sites untouched)
- `background-popup.test.mjs`: the background worker and the popup against a fake `chrome` API
- `fixture.test.mjs`: the local copy of the site still reproduces what was measured
- `tools.test.mjs`: round variants, reports and measuring helpers

### Fixture runs (`npm run test:fixture`)

`tests/fixture/server.mjs` is a local copy of the site's behaviour, built from the Dec 25, 2026
measurements: self-nesting hidden frames, the CSS-hidden phone loader, the video ad engine with
2 s frame reloads, a re-arming pop-under layer, native ad frames, analytics, an ad script on a
random unknown domain, the overlay over the player, a simulated miner, and five video servers
(Vid Hide and lulu with their own traps and pop-up fallbacks). It runs on port 443 under the
real domain names, with the test browser mapping every hostname to 127.0.0.1, so the real rules
are tested and nothing leaves the machine.

Each **round** in `tests/rounds.json` switches on more of the extension. Every round runs on a
desktop and a phone-like profile (iPhone screen, touch, phone graphics chip) for each server,
taps the player like a person, and records requests, ad requests, hidden frames loaded, frame
elements, pop-up tabs, CPU seconds, memory, JS heap and whether the video played. Results go to
`results/fixture-rounds.md`.

Two modes:

- **Real extension**: `CBE_REAL_EXTENSION=1`, with a Chromium that can load extensions
  (Playwright's Chromium, Chrome for Testing). This is what GitHub Actions runs.
- **Emulated**: for headless-only browsers. The rules are applied by the engine in
  `tests/lib/dnr.mjs` and the content scripts are injected into every frame at start.
  The first results in this repository were made this way (see the mode line in each table).

### Live runs (`npm run test:live`)

`tests/run-live.mjs` measures the real site, home page and episode page, each server, desktop
and phone, for each round. It needs a network that can reach the site. Run it from the
**Actions** tab (workflow `tests`, **Run workflow**, tick *live*) or on your own computer:

```
CBE_REAL_EXTENSION=1 node tests/run-live.mjs --seconds 60
```

Taps on the player can open ad tabs. The test closes each one at once and only records its
address. The server picker reads the site's server menu; if a server isn't found it is listed
as skipped.

## Locked-frame web app (`webapp/index.html`)

A page for a phone's home screen that shows an allowed site (`luciferdonghua.in`,
`donghuastream.org`) inside a sandboxed frame. The site can run its scripts and play video, but
it can't open new tabs or move the page somewhere else. It stops pop-ups, not the ads loading
inside. Open it as `index.html?u=<page address>`. It is not published anywhere yet. Its test is
`node tests/run-locked.mjs <url>`; results are in `results/locked-2026-12-25.md`.

## Results

Average per page, without and with the extension:

| | Real site | Stress test (local copy) |
|---|---|---|
| Memory | 967 to 539 MB (44% less) | 1,898 to 342 MB (82% less) |
| Page work (CPU) | 17.2 to 5.3 s (69% less) | 69.2 to 0.57 s (99% less) |
| Requests | 973 to 129 (87% less) | 6,070 to 2 (over 99% less) |
| Pop-up tabs, whole test | 33 to 0 | 77 to 0 |

The stress-test CPU figure includes drawing; the real-site one doesn't. Details and limits are in
`results/before-after.md`, and the full tables are in the other files in `results/`.

## Limits

- Chrome on phones doesn't run extensions. On Android, Firefox with the same rules is the route.
- The live site changes its ad setup often, so the allowlist may need a new host now and then
  (a missing image CDN, for example). The live run shows it: a site part that stops loading.
- A request the video itself needs can never be blocked, so live requests won't reach zero.
