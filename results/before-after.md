# Before and after

What the extension saves, measured two ways. The real-site numbers are the ones to quote for
everyday use. The stress test shows the worst case.

## Real site (luciferdonghua.in)

Average per page over 12 pages: the home page and one episode on five video servers, each on a
desktop and a phone profile, 45 seconds per page.

| | Without | With | Less |
|---|---:|---:|---:|
| Memory | 960 MB | 544 MB | 43% |
| Page work (CPU) | 15.2 s | 6.5 s | 57% |
| Drawing work (CPU) | 137 s | 106 s | 23% |
| Requests | 896 | 77 | 91% |
| Ad and unknown requests | 473 | 4 | 99% |
| Hidden frames loaded | 27 | 0 | 100% |
| Pop-up tabs, all 12 pages | 81 | 0 | 100% |

Measured on Dec 25, 2026 with the first version of the extension, before the ad blocker wall,
OK.ru and donghuastream.org changes. Every page is listed in `live-2026-12-25.md`.

## Stress test (local copy of the site)

Average per run over 20 runs: five video servers, desktop and phone profiles, two GitHub Actions
runs, 15 seconds each, with the real extension loaded in Chromium.

| | Without | With | Less |
|---|---:|---:|---:|
| Memory | 1,898 MB | 342 MB | 82% |
| CPU | 69.2 s | 0.57 s | 99% |
| Requests | 6,070 | 2 | over 99% |
| Ad and unknown requests | 5,984 | 0 | 100% |
| Frames created | 1,269 | 6 | over 99% |
| Pop-up tabs, all 20 runs | 77 | 0 | 100% |
| Video played | 0 of 20 | 20 of 20 | |

Measured on Dec 31, 2026 (GitHub Actions runs 52969617748 and 52969611942).

## How to read this

- The local copy is lighter than the real site once ads are gone, because it has no real images
  or video streams, and heavier while they run. Its savings are larger than a visitor will see.
- GitHub's machines have no graphics chip, so drawing counts as CPU there. On most computers the
  graphics chip does that work.
- The live test couldn't confirm that videos played. The stress test could.
