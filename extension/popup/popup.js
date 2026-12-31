const NAMES = { popup: 'Pop-up tabs stopped', 'scripted-link': 'Scripted link clicks', 'fake-click': 'Fake clicks', 'trap-link': 'Trap links', form: 'Form pop-ups', redirect: 'Redirects', cpu: 'Workers / WebAssembly', 'self-frame': 'Hidden site copies', frame: 'Frames removed', trap: 'Tap layers removed', 'adblock-wall': 'Ad blocker walls stopped', crash: 'Crashed pages repaired' };
(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = tab && tab.url ? new URL(tab.url).hostname : '';
  document.getElementById('site').textContent = host ? 'This site: ' + host : '';
  const { counts = {}, on = true } = await chrome.storage.local.get(['counts', 'on']);
  document.getElementById('on').checked = on !== false;
  const c = counts[host] || {};
  const tbl = document.getElementById('tbl');
  const rows = Object.keys(NAMES).filter((k) => c[k]);
  if (!rows.length) tbl.innerHTML = '<tr><td>Nothing stopped here yet</td><td></td></tr>';
  for (const k of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${NAMES[k]}</td><td>${c[k]}</td>`;
    tbl.appendChild(tr);
  }
  document.getElementById('on').addEventListener('change', (e) => chrome.runtime.sendMessage({ type: 'cbe-toggle', on: e.target.checked }));
})();
