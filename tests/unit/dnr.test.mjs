import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlFilterToRegex, ruleMatches, evaluate, applyHeaderActions, describeRequest } from '../lib/dnr.mjs';

const req = (url, type = 'script', initiator = 'https://luciferdonghua.in/ep/') => ({ url, type, initiator });

test('urlFilter || anchors to a domain and its subdomains', () => {
  const re = urlFilterToRegex('||ads.com^');
  assert.ok(re.test('https://ads.com/x.js'));
  assert.ok(re.test('https://cdn.ads.com/x.js'));
  assert.ok(!re.test('https://notads.com/x.js'));
  assert.ok(!re.test('https://ads.company.org/'));
});

test('urlFilter * and | work', () => {
  assert.ok(urlFilterToRegex('|https://a.com/*.js|').test('https://a.com/b/c.js'));
  assert.ok(!urlFilterToRegex('|https://a.com/*.js|').test('https://a.com/b/c.json'));
});

test('requestDomains matches subdomains, excludedRequestDomains wins', () => {
  const r = { id: 1, action: { type: 'block' }, condition: { requestDomains: ['21wiz.com'], excludedRequestDomains: ['safe.21wiz.com'] } };
  assert.ok(ruleMatches(r, req('https://code.21wiz.com/a.js')));
  assert.ok(!ruleMatches(r, req('https://safe.21wiz.com/a.js')));
  assert.ok(!ruleMatches(r, req('https://x21wiz.com/a.js')));
});

test('initiatorDomains limits a rule to requests made by the site', () => {
  const r = { id: 1, action: { type: 'block' }, condition: { initiatorDomains: ['luciferdonghua.in'], excludedRequestDomains: ['luciferdonghua.in'] } };
  assert.ok(ruleMatches(r, req('https://rot.top/r.js')));
  assert.ok(!ruleMatches(r, req('https://rot.top/r.js', 'script', 'https://other.com/')));
  assert.ok(!ruleMatches(r, req('https://rot.top/r.js', 'script', '')), 'no initiator means no match');
});

test('resourceTypes and excludedResourceTypes', () => {
  const r = { id: 1, action: { type: 'block' }, condition: { resourceTypes: ['sub_frame'] } };
  assert.ok(ruleMatches(r, req('https://a.com/', 'sub_frame')));
  assert.ok(!ruleMatches(r, req('https://a.com/', 'script')));
  const r2 = { id: 2, action: { type: 'block' }, condition: { excludedResourceTypes: ['image'] } };
  assert.ok(!ruleMatches(r2, req('https://a.com/x.png', 'image')));
});

test('regexFilter is case-insensitive by default', () => {
  const r = { id: 1, action: { type: 'block' }, condition: { regexFilter: '\\.html$' } };
  assert.ok(ruleMatches(r, req('https://a.com/X.HTML')));
});

test('domainType thirdParty compares the base domains', () => {
  const r = { id: 1, action: { type: 'block' }, condition: { domainType: 'thirdParty' } };
  assert.ok(ruleMatches(r, req('https://ads.com/a', 'image')));
  assert.ok(!ruleMatches(r, req('https://img.luciferdonghua.in/a', 'image')));
});

test('bad URLs never match', () => {
  assert.equal(ruleMatches({ condition: {} }, req('not a url')), false);
});

test('evaluate: block beats modifyHeaders, allow beats block at equal priority, priority wins', () => {
  const block = { id: 1, priority: 1, action: { type: 'block' }, condition: {} };
  const allow = { id: 2, priority: 1, action: { type: 'allow' }, condition: {} };
  const mod = { id: 3, priority: 5, action: { type: 'modifyHeaders', responseHeaders: [] }, condition: {} };
  assert.equal(evaluate([block, mod], req('https://a.com/')).action, 'block');
  assert.equal(evaluate([block, allow], req('https://a.com/')).action, 'allow');
  const hiBlock = { ...block, id: 4, priority: 9 };
  assert.equal(evaluate([allow, hiBlock], req('https://a.com/')).action, 'block');
  assert.deepEqual(evaluate([], req('https://a.com/')), { action: 'allow', headers: [] });
  const lowMod = { ...mod, id: 5, priority: 1 };
  assert.equal(evaluate([allow, lowMod], req('https://a.com/')).headers.length, 1, 'header change at the allow rule\'s priority still applies');
  assert.equal(evaluate([{ ...allow, priority: 3 }, lowMod], req('https://a.com/')).headers.length, 0, 'a higher allow rule skips lower header changes');
});

test('evaluate returns all matching header changes', () => {
  const a = { id: 1, action: { type: 'modifyHeaders', responseHeaders: [{ header: 'x', operation: 'set', value: '1' }] }, condition: {} };
  const b = { id: 2, action: { type: 'modifyHeaders', responseHeaders: [{ header: 'y', operation: 'set', value: '2' }] }, condition: {} };
  assert.equal(evaluate([a, b], req('https://a.com/')).headers.length, 2);
});

test('applyHeaderActions: set, append, remove', () => {
  const out = applyHeaderActions({ 'content-security-policy': 'a', keep: 'k', drop: 'd' }, [{ responseHeaders: [
    { header: 'Content-Security-Policy', operation: 'append', value: 'b' },
    { header: 'new', operation: 'set', value: 'n' },
    { header: 'drop', operation: 'remove' }] }]);
  assert.deepEqual(out, { 'content-security-policy': 'a, b', keep: 'k', new: 'n' });
  assert.equal(applyHeaderActions({}, [{ responseHeaders: [{ header: 'csp', operation: 'append', value: 'z' }] }]).csp, 'z');
});

test('describeRequest maps Playwright types to DNR types and finds the initiator', () => {
  const parent = { url: () => 'https://luciferdonghua.in/ep/', parentFrame: () => null };
  const child = { url: () => 'about:blank', parentFrame: () => parent };
  const main = parent;
  const page = { mainFrame: () => main };
  const mk = (rt, frame, nav = false) => ({ resourceType: () => rt, frame: () => frame, url: () => 'https://x.com/a', isNavigationRequest: () => nav });
  assert.equal(describeRequest(mk('document', main, true), page).type, 'main_frame');
  const sub = describeRequest(mk('document', child, true), page);
  assert.equal(sub.type, 'sub_frame');
  assert.equal(sub.initiator, 'https://luciferdonghua.in/ep/');
  assert.equal(describeRequest(mk('fetch', main), page).type, 'xmlhttprequest');
  assert.equal(describeRequest(mk('xhr', main), page).type, 'xmlhttprequest');
  assert.equal(describeRequest(mk('manifest', main), page).type, 'other');
  const blankScript = describeRequest(mk('script', child), page);
  assert.equal(blankScript.initiator, 'https://luciferdonghua.in/ep/', 'about:blank frames act for their parent');
});
