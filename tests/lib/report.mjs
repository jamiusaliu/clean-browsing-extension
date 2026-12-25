// Turns run results into the Markdown tables kept in results/.
export function summarise(rows) {
  const by = new Map();
  for (const r of rows) {
    const k = r.round;
    if (!by.has(k)) by.set(k, { round: r.round, name: r.roundName, runs: 0, requests: 0, adRequests: 0, hidden: 0, framesCreated: 0, popups: 0, cpuSeconds: 0, memoryMB: 0, played: 0, clicks: [] });
    const s = by.get(k);
    s.runs++; s.requests += r.requests; s.adRequests += r.adRequests; s.framesCreated += r.framesCreated; s.hidden += r.hiddenFramesLoaded; s.popups += r.popups;
    s.cpuSeconds += r.cpuSeconds; s.memoryMB += r.memoryMB; if (r.videoPlayed) { s.played++; s.clicks.push(r.clicksToPlay); }
  }
  return [...by.values()].sort((a, b) => a.round - b.round);
}

export function toMarkdown(rows, { title, seconds }) {
  const lines = [`# ${title}`, '', `Each run loads the episode page for ${seconds} s and taps the player like a person (up to 10 taps).`,
    `Generated ${new Date().toISOString()}. Mode: ${rows[0] ? rows[0].mode : 'n/a'}.`, '',
    '## Totals per round (all profiles and servers added up)', '',
    '| Round | What is on | Requests | Ad / unknown-host requests | Hidden frames loaded | Frame elements created | Pop-up tabs | CPU s | Memory MB (avg) | Video played | Taps to play (max) |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|'];
  for (const s of summarise(rows)) {
    lines.push(`| ${s.round} | ${s.name} | ${s.requests} | ${s.adRequests} | ${s.hidden} | ${s.framesCreated} | ${s.popups} | ${s.cpuSeconds.toFixed(1)} | ${Math.round(s.memoryMB / s.runs)} | ${s.played}/${s.runs} | ${s.clicks.length ? Math.max(...s.clicks) : '-'} |`);
  }
  lines.push('', '## Every run', '', '| Round | Profile | Server | Requests | Ad requests | Blocked | Hidden frames loaded | Frame elements | Max live frames | Pop-ups | Played | Taps | CPU s | Memory MB | JS heap MB |', '|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|');
  for (const r of rows) {
    lines.push(`| ${r.round} | ${r.profile} | ${r.server} | ${r.requests} | ${r.adRequests} | ${r.blockedRequests} | ${r.hiddenFramesLoaded} | ${r.framesCreated} | ${r.maxLiveFrames} | ${r.popups} | ${r.videoPlayed ? 'yes' : 'no'} | ${r.clicksToPlay ?? '-'} | ${r.cpuSeconds} | ${r.memoryMB} | ${r.jsHeapMB} |`);
  }
  return lines.join('\n') + '\n';
}
