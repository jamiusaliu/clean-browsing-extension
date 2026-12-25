// Runs every round against the local copy of the site, for each profile and video server,
// and writes results/fixture-results.json and results/fixture-rounds.md.
// Usage: node tests/run-fixture.mjs [--rounds 0,4] [--profiles desktop,phone] [--servers 1,3,5] [--seconds 20]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { startFixture } from './fixture/server.mjs';
import { launch } from './lib/launch.mjs';
import { measurePage } from './lib/measure.mjs';
import { loadRounds, buildVariant } from './lib/variant.mjs';
import { toMarkdown } from './lib/report.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const rounds = loadRounds().filter((r) => arg('rounds', '') === '' || arg('rounds').split(',').map(Number).includes(r.round));
const profiles = arg('profiles', 'desktop,phone').split(',');
const servers = arg('servers', '1,2,3,4,5').split(',').map(Number);
const seconds = Number(arg('seconds', '20'));
const out = arg('out', 'fixture');

const SERVER_NAMES = { 1: 'Dailymotion', 2: 'Rumble', 3: 'Vid Hide', 4: 'OK.ru', 5: 'lulu' };
const fixture = await startFixture({ port: Number(process.env.FIXTURE_PORT || 443) });
const results = [];
try {
  for (const round of rounds) {
    const dir = buildVariant(round);
    for (const profile of profiles) {
      for (const server of servers) {
        const marker = randomUUID();
        const b = await launch({ variantDir: dir, profile, fixture: true, marker });
        const m = await measurePage({ context: b.context, stats: b.stats, marker,
          url: `https://luciferdonghua.in/the-demon-hunter-season-3-episode-43/?server=${server}${round.reference ? '&clean=1' : ''}`, durationMs: seconds * 1000 });
        await b.close();
        const row = { round: round.round, roundName: round.name, profile, server: SERVER_NAMES[server], mode: b.real ? 'real extension' : 'emulated', ...m };
        results.push(row);
        console.log(`R${round.round} ${profile.padEnd(7)} ${SERVER_NAMES[server].padEnd(11)} req ${String(m.requests).padStart(4)} ad ${String(m.adRequests).padStart(4)} hidden ${String(m.hiddenFramesLoaded).padStart(4)} frames ${String(m.framesCreated).padStart(4)} popups ${m.popups} play ${m.videoPlayed ? 'yes@' + m.clicksToPlay : 'no'} cpu ${m.cpuSeconds}s mem ${m.memoryMB}MB`);
      }
    }
  }
} finally {
  fixture.close();
}
mkdirSync(join(root, 'results'), { recursive: true });
writeFileSync(join(root, `results/${out}-results.json`), JSON.stringify(results, null, 2));
writeFileSync(join(root, `results/${out}-rounds.md`), toMarkdown(results, { title: 'Fixture results (local copy of the site)', seconds }));
console.log('wrote results/' + out + '-rounds.md');
