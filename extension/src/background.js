// Keeps per-site counters of what was stopped, and shows the network block count on the badge.
chrome.runtime.onInstalled.addListener(() => {
  chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'cbe-count' || !msg.batch) return;
  const site = (sender.tab && sender.tab.url) ? new URL(sender.tab.url).hostname : msg.site;
  chrome.storage.local.get({ counts: {} }).then(({ counts }) => {
    const c = counts[site] || {};
    for (const [k, n] of Object.entries(msg.batch)) if (typeof n === 'number') c[k] = (c[k] || 0) + n;
    counts[site] = c;
    return chrome.storage.local.set({ counts });
  });
});

// Turn all network rules on or off from the popup.
chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (!msg || msg.type !== 'cbe-toggle') return;
  const ids = ['block_known', 'self_frames', 'allowlist_site', 'csp_site'];
  const opts = msg.on ? { enableRulesetIds: ids } : { disableRulesetIds: ids };
  chrome.declarativeNetRequest.updateEnabledRulesets(opts)
    .then(() => chrome.storage.local.set({ on: !!msg.on }))
    .then(() => reply({ ok: true }));
  return true;
});
