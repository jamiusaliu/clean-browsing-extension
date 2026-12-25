import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { buildVariant, loadRounds } from '../lib/variant.mjs';
import { loadVariantParts } from '../lib/launch.mjs';
import { summarise, toMarkdown } from '../lib/report.mjs';
import { isAllowedHost, isPlayerHost, treeUsage, blockedFailure } from '../lib/measure.mjs';

test('rounds are numbered, unique and the last one is the full extension', () => {
  const r = loadRounds();
  assert.equal(new Set(r.map((x) => x.round)).size, r.length);
  const last = r[r.length - 1];
  assert.deepEqual(last.rulesets.sort(), ['allowlist_site', 'block_known', 'csp_site', 'self_frames']);
  assert.equal(last.scripts, true);
});

test('buildVariant switches rulesets and scripts on and off', () => {
  const dir = buildVariant({ round: 99, extension: true, rulesets: ['block_known'], scripts: false });
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(m.declarative_net_request.rule_resources.filter((x) => x.enabled).map((x) => x.id), ['block_known']);
  assert.equal(m.content_scripts, undefined);
  const parts = loadVariantParts(dir);
  assert.ok(parts.rules.length >= 1);
  assert.equal(parts.script, '');
  rmSync(dir, { recursive: true, force: true });
  assert.equal(buildVariant({ round: 98, extension: false }), null);
  assert.deepEqual(loadVariantParts(null), { rules: [], script: '' });
});

test('loadVariantParts puts config first and includes the CSS', () => {
  const dir = buildVariant({ round: 97, extension: true, rulesets: [], scripts: true });
  const { script, rules } = loadVariantParts(dir);
  assert.equal(rules.length, 0);
  assert.ok(script.indexOf('__CBE_CONFIG__') < script.indexOf('__CBE_GUARD__'));
  assert.ok(script.includes('--mov'));
  rmSync(dir, { recursive: true, force: true });
});

test('host helpers', () => {
  assert.ok(isAllowedHost('geo.dailymotion.com'));
  assert.ok(!isAllowedHost('21wiz.com'));
  assert.ok(isPlayerHost('yurn.online'));
  assert.ok(!isPlayerHost('luciferdonghua.in'));
});

test('treeUsage returns zero for a browser that is not running', () => {
  assert.deepEqual(treeUsage('no-such-marker-' + Date.now()), { cpu: 0, memMB: 0, byType: {} });
});

test('report sums rounds and writes a table row per run', () => {
  const row = (round, extra) => ({ round, roundName: 'R' + round, profile: 'desktop', server: 'x', mode: 'emulated', requests: 10, adRequests: 5, hiddenFramesLoaded: 2, framesCreated: 3, maxLiveFrames: 1, blockedRequests: 0, popups: 1, videoPlayed: true, clicksToPlay: 2, cpuSeconds: 1.5, memoryMB: 100, jsHeapMB: 4, ...extra });
  const rows = [row(0), row(0, { videoPlayed: false, clicksToPlay: null }), row(1)];
  const s = summarise(rows);
  assert.equal(s.length, 2);
  assert.equal(s[0].requests, 20);
  assert.equal(s[0].played, 1);
  const md = toMarkdown(rows, { title: 'T', seconds: 5 });
  assert.match(md, /^# T/);
  assert.equal(md.split('\n').filter((l) => /^\| [01] \| desktop/.test(l)).length, 3);
});

test('requests stopped by the rules or the policy header count as blocked, other failures do not', () => {
  assert.ok(blockedFailure('net::ERR_BLOCKED_BY_CLIENT'));
  assert.ok(blockedFailure('net::ERR_BLOCKED_BY_CSP'));
  assert.ok(blockedFailure('csp'));
  assert.ok(!blockedFailure('net::ERR_CONNECTION_REFUSED'));
  assert.ok(!blockedFailure(undefined));
});
