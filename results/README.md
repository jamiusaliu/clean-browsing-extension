# Results

## Fixture rounds, Dec 25, 2026 (emulated mode)

Local copy of the site, 15 s per run, desktop and phone profiles, all five servers (10 runs per
round). Averages per run, except pop-ups and plays, which are totals over the 10 runs.

| Round | What is on | Requests | Ad / unknown-host requests | Hidden frames loaded | Pop-up tabs | CPU s | Memory MB | Video played |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| ref | The player alone, no site around it | 5 | 3 | 0 | 8 | 3.1 | 190 | 10/10 |
| 0 | No extension | 5,263 | 5,177 | 1,353 | 28 | 86.0 | 1,323 | 0/10 |
| 1 | Short block list from the first test | 889 | 803 | 85 | 0 | 24.0 | 492 | 0/10 |
| 2 | + hidden site copies blocked + allowlist | 2 | 0 | 0 | 0 | 16.9 | 218 | 0/10 |
| 3 | + pop-up guard + tap-layer cleaner | 2 | 0 | 0 | 0 | 3.1 | 204 | 10/10, first tap |
| 4 | + strict policy header (full extension) | 2 | 0 | 0 | 0 | 3.2 | 206 | 10/10, first tap |

What the rounds show:

- Round 2 already stops every ad request and hidden frame, but the video still can't be played:
  the overlay over the player stays, and the simulated miner keeps a core busy.
- Round 3 is what makes the video play on the first tap and drops CPU to the level of the
  player alone.
- Round 4 changes nothing on the local copy, because rounds 2 and 3 already catch everything
  there. It is a second wall for the live site, in case a script slips past the other layers.
- The 2 remaining requests are the page itself and the video player. The "ref" row has more,
  because Vid Hide's own ads and traps run when nothing blocks them.
- Each page still creates about 6 frame elements (the 4 hidden-copy frames, the overlay ad and
  the player). The browser creates them from the page's HTML before any extension can act; they
  are blocked from loading and then removed, so none of them loads anything.

Details for every run: `fixture-rounds.md` and `fixture-results.json`.

## Real extension in Chrome, local copy of the site (GitHub Actions, Dec 25)

The same rounds with the extension loaded for real: the full extension gives 2 requests per
page (the page and the player), 0 ad requests, 0 hidden frames, 0 pop-ups, and the video plays
on the first tap on every server, desktop and phone.

## Live site (GitHub Actions, Dec 25)

Averages per page over 12 pages (home page plus 5 servers, desktop and phone), 45 s each:

| | Requests | Ad / unknown-host requests | Hidden frames | Pop-up tabs (12 pages) | Page work CPU s | Drawing CPU s | Memory MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| No extension | 897 | 473 | 27 | 81 | 15.2 | 137 | 961 |
| Full extension | 77 | 3.5 | 0 | 0 | 6.5 | 106 | 544 |

Home page alone: total CPU 133 s without, 5.4 s with the extension. Details and caveats in
`live-2026-12-25.md`.
