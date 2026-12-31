# Before and after

What the extension saves, measured two ways. The real-site numbers are the ones to quote for
everyday use. The stress test shows the worst case.

## Real site (luciferdonghua.in)

Average per page over 7 pages, 45 seconds each: the home page, plus one episode on the video
servers whose player ran, on desktop and phone profiles.

| | Without | With | Less |
|---|---:|---:|---:|
| Memory | 967 MB | 539 MB | 44% |
| Page work (CPU) | 17.2 s | 5.3 s | 69% |
| Drawing work (CPU) | 132 s | 74 s | 44% |
| Requests | 973 | 129 | 87% |
| Ad and unknown requests | 488 | 11 | 98% |
| Hidden frames loaded | 28 | 0 | 100% |
| Pop-up tabs, all 7 pages | 33 | 0 | 100% |

Measured on Dec 31, 2026 with the current version (commit `deab555`). Five more pages were measured
but left out, because their video player was idle and that would make the savings look bigger. Every
page, and the average of all 12, is in `live-2026-12-31.md`.

The first version, on Dec 25, 2026, used 43% less memory, 57% less page CPU and 91% fewer requests
over 12 pages (`live-2026-12-25.md`). The two runs average different pages, so they can't be
compared directly.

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
- The live test saw the video playing on 4 of the 10 episode pages with the extension, and on none
  without it. In the stress test every video played with it.
