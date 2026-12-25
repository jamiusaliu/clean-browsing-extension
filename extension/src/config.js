// Shared settings for every content script. Loaded first in both worlds.
// To protect another site, add it to SITES and to the "matches" lists in manifest.json.
(() => {
  const g = typeof globalThis !== 'undefined' ? globalThis : window;
  if (g.__CBE_CONFIG__) return;
  g.__CBE_CONFIG__ = Object.freeze({
    // Sites the user watches on. Full protection runs here.
    SITES: ['luciferdonghua.in', 'misterdonghua.com'],
    // Video players embedded by those sites. Trap removal and pop-up guards run here.
    PLAYERS: ['dailymotion.com', 'rumble.com', 'ok.ru', 'yurn.online', 'luplaylu.com'],
    // Hosts the site may load scripts and frames from (the allowlist).
    ALLOWED: [
      'luciferdonghua.in', 'misterdonghua.com',
      'dailymotion.com', 'dmcdn.net', 'dmxleo.com',
      'rumble.com', '1a-1791.com',
      'ok.ru', 'mycdn.me', 'vkuser.net',
      'yurn.online', 'luplaylu.com',
      'archive.org',
      'fonts.googleapis.com', 'fonts.gstatic.com',
      'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'ajax.googleapis.com', 'code.jquery.com',
      'wp.com', 'gravatar.com'
    ]
  });
})();
