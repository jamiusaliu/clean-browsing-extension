// A small declarativeNetRequest engine, for browsers that can't load extensions (headless shell).
// It covers the rule features this extension uses: requestDomains, excludedRequestDomains,
// initiatorDomains, excludedInitiatorDomains, regexFilter, urlFilter (|| and * only),
// resourceTypes, priority, and the block / allow / modifyHeaders actions.
// Real Chrome (CBE_REAL_EXTENSION=1) uses Chrome's own engine instead.

const hostMatches = (host, list) => list.some((d) => host === d || host.endsWith('.' + d));

export function urlFilterToRegex(f) {
  let re = '';
  let s = f;
  if (s.startsWith('||')) { re += '^[a-z][a-z0-9+.-]*://([^/]*\\.)?'; s = s.slice(2); }
  else if (s.startsWith('|')) { re += '^'; s = s.slice(1); }
  let end = '';
  if (s.endsWith('|')) { end = '$'; s = s.slice(0, -1); }
  re += s.split('').map((c) => (c === '*' ? '.*' : c === '^' ? '([^a-zA-Z0-9_.%-]|$)' : c.replace(/[.+?${}()|[\]\\/]/g, '\\$&'))).join('');
  return new RegExp(re + end, 'i');
}

export function ruleMatches(rule, req) {
  const c = rule.condition || {};
  let host;
  try { host = new URL(req.url).hostname; } catch (_) { return false; }
  const initiator = req.initiator ? (() => { try { return new URL(req.initiator).hostname; } catch (_) { return ''; } })() : '';
  if (c.resourceTypes && !c.resourceTypes.includes(req.type)) return false;
  if (c.excludedResourceTypes && c.excludedResourceTypes.includes(req.type)) return false;
  if (c.requestDomains && !hostMatches(host, c.requestDomains)) return false;
  if (c.excludedRequestDomains && hostMatches(host, c.excludedRequestDomains)) return false;
  if (c.initiatorDomains && !(initiator && hostMatches(initiator, c.initiatorDomains))) return false;
  if (c.excludedInitiatorDomains && initiator && hostMatches(initiator, c.excludedInitiatorDomains)) return false;
  if (c.regexFilter && !new RegExp(c.regexFilter, c.isUrlFilterCaseSensitive ? '' : 'i').test(req.url)) return false;
  if (c.urlFilter && !urlFilterToRegex(c.urlFilter).test(req.url)) return false;
  if (c.domainType) {
    const base = (h) => h.split('.').slice(-2).join('.');
    const third = !!initiator && base(initiator) !== base(host);
    if ((c.domainType === 'thirdParty') !== third) return false;
  }
  return true;
}

// Returns { action: 'allow' | 'block', headers: [...modifyHeaders actions] } for one request.
// Like Chrome: the highest-priority block/allow rule decides first; header changes apply only
// to requests that are not blocked, and only those at or above any matching allow rule.
export function evaluate(rules, req) {
  const hits = rules.filter((r) => ruleMatches(r, req));
  const pri = (r) => r.priority || 1;
  const decide = hits.filter((h) => h.action.type !== 'modifyHeaders');
  const rank = { allow: 4, allowAllRequests: 4, block: 3, upgradeScheme: 2, redirect: 1 };
  decide.sort((a, b) => pri(b) - pri(a) || rank[b.action.type] - rank[a.action.type]);
  const top = decide[0];
  if (top && top.action.type === 'block') return { action: 'block', rule: top.id, headers: [] };
  const floor = top ? pri(top) : -Infinity;
  const headers = hits.filter((h) => h.action.type === 'modifyHeaders' && pri(h) >= floor)
    .sort((a, b) => pri(b) - pri(a)).map((h) => h.action);
  return top ? { action: 'allow', rule: top.id, headers } : { action: 'allow', headers };
}

export function applyHeaderActions(headers, actions) {
  const out = { ...headers };
  for (const a of actions) {
    for (const h of a.responseHeaders || []) {
      const k = h.header.toLowerCase();
      if (h.operation === 'remove') delete out[k];
      else if (h.operation === 'set') out[k] = h.value;
      else if (h.operation === 'append') out[k] = out[k] ? `${out[k]}, ${h.value}` : h.value;
    }
  }
  return out;
}

// Maps a Playwright request to the DNR resource type and initiator.
export function describeRequest(request, page) {
  const pt = request.resourceType();
  const frame = request.frame ? safe(() => request.frame()) : null;
  let type;
  if (pt === 'document') type = frame && page && frame === page.mainFrame() && request.isNavigationRequest() ? 'main_frame' : 'sub_frame';
  else if (pt === 'xhr' || pt === 'fetch' || pt === 'eventsource') type = 'xmlhttprequest';
  else if (['script', 'stylesheet', 'image', 'font', 'media', 'websocket', 'ping'].includes(pt)) type = pt;
  else type = 'other';
  let initiator = '';
  if (type === 'sub_frame') initiator = frame && frame.parentFrame() ? frame.parentFrame().url() : '';
  else if (type !== 'main_frame') initiator = frame ? frame.url() : '';
  if (initiator === 'about:blank' && frame && frame.parentFrame()) initiator = frame.parentFrame().url();
  return { url: request.url(), type, initiator };
}

function safe(fn) { try { return fn(); } catch (_) { return null; } }
