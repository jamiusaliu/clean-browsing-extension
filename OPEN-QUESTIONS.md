# Open questions and improvements

Saved Dec 25, 2026. Nothing here has been decided yet.

## Question to answer

1. **Bring back luciferdonghua.in's own design?**
   The "no eval" rule in the policy header blocks the site script that styles the episode cards
   and the server buttons. In a trial with `'unsafe-eval'` allowed, all 63 home page cards got
   their design back (0 of 63 without it), with no new ad hosts, no pop-ups, and the video still
   playing. The catch: slightly weaker protection against packed ad scripts.
   Suggestion: allow it. It means changing `extension/rules/build-rules.mjs`, the "no eval" test
   in `tests/unit/rules.test.mjs`, and the README.

## Improvements, most useful first

1. **Google tags are blocked on every website, not just the streaming sites.** `block_known.json`
   has no site limit, so Tag Manager, Analytics and DoubleClick are blocked everywhere. This can
   mislead tracking checks on other sites. Fix: limit the rule to the protected sites and players.
2. **The off switch is only half off.** It stops the network rules, but the pop-up guard and the
   cleaner keep running.
3. **Dailymotion, Rumble and OK.ru are affected when visited directly.** Login pop-ups there may
   break. Fix: act only when the player is embedded in a protected site.
4. **The GitHub fixture test can't fail.** `tests/run-fixture.mjs` records whether videos play but
   never exits with an error. It also uses a local copy of the site, so it missed OK.ru.
5. **The measuring tools only work on Linux.** They read `/proc`, so one unit test and the fixture
   and live runs fail on a Mac.
6. **The Fullscreen button covers the video's top corner** instead of sitting under the player.
7. **Dailymotion's own tracking still gets through** (`player.dm-event.net`).
8. **donghuastream.org's streamplay server is unproven.** `play.streamplay.co.in` is allowed, but it
   showed "Server error!" even without the extension on Dec 25, so playback couldn't be checked.
