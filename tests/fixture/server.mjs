// A local copy of the site's behaviour, built from the Dec 25, 2026 measurements.
// It serves every hostname from one HTTPS server on port 443. The test browser maps all
// hostnames to 127.0.0.1, so the real domain names (and the real block rules) are used,
// and nothing leaves the machine.
//
// What it reproduces (see results/README for the evidence behind each one):
//  - 4 invisible frames per page that load fake ".html" crypto pages, which return the site
//    shell again (hidden copies nested up to 4 levels), and pull in coinprediction.ai
//  - a CSS variable (--mov) holding a base64 loader that fetches a phone-only ad script
//  - MovieAds-style video ad engine (21wiz.com): 2 s frame reloads and 1 s logging beacons
//  - a pop-under loader (parentcomae.com): full-page invisible tap layer that re-arms
//  - TrafficStars-style native ad frames, Google Tag Manager beacons
//  - an ad script on a random rotating domain that no block list knows
//  - a dark overlay with a t.co ad over the player that opens an ad on tap
//  - a simulated miner (Worker + WebAssembly). Not seen on the real site; included as a guard test
//  - five video servers; Vid Hide and lulu add their own re-arming tap traps and pop fallbacks
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const certDir = join(here, '.cert');

function ensureCert() {
  const key = join(certDir, 'key.pem');
  const crt = join(certDir, 'cert.pem');
  if (!existsSync(key)) {
    mkdirSync(certDir, { recursive: true });
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-subj', '/CN=cbe-fixture',
      '-keyout', key, '-out', crt], { stdio: 'ignore' });
  }
  return { key: readFileSync(key), cert: readFileSync(crt) };
}

const SERVERS = {
  1: { name: 'Dailymotion', src: 'https://geo.dailymotion.com/player.html?video=x1' },
  2: { name: 'Rumble', src: 'https://rumble.com/embed/v1/' },
  3: { name: 'Vid Hide', src: 'https://yurn.online/e/abc123' },
  4: { name: 'OK.ru', src: 'https://ok.ru/videoembed/1' },
  5: { name: 'lulu', src: 'https://luplaylu.com/e/abc123' }
};

// Hidden phone-only loader, stored base64 inside a CSS variable like the real site does.
const movLoader = `(function(){var r='';try{var c=document.createElement('canvas');var gl=c.getContext('webgl');r=gl?String(gl.getParameter(0x9246)||gl.getParameter(gl.RENDERER)):''}catch(e){}
if(/Apple GPU|Adreno|Mali|PowerVR/i.test(r)||/iPhone|Android/i.test(navigator.userAgent)){var s=document.createElement('script');s.src='https://d1pk6uu6wqrpce.cloudfront.net/m.js';document.head.appendChild(s)}})();`;
const movB64 = Buffer.from(movLoader).toString('base64');

function sitePage({ depth, server }) {
  const nested = depth < 3;
  const fakeFrames = nested ? [1, 2, 3, 4].map((i) =>
    `<div class="slot" style="position:relative;width:300px;height:250px;display:inline-block"><iframe src="/bitcoin-price-prediction-${i}.html?d=${depth + 1}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><span>Related</span></div>`).join('') : '';
  const playerSrc = SERVERS[server].src;
  const top = depth === 0;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Demon Hunter S3 Ep 43 (fixture)</title>
<style>:root{--mov:"${movB64}"} body{font-family:sans-serif;margin:0} #player-wrap{position:relative;width:640px;height:360px;margin:20px}
#player-wrap iframe{width:100%;height:100%;border:0}
#ovl{position:absolute;inset:0;background:rgba(0,0,0,.85);z-index:200;display:flex;align-items:center;justify-content:center}
#ovl .close{position:absolute;top:8px;right:8px;width:24px;height:24px;cursor:pointer;background:#c00;color:#fff;font-size:11px}</style>
<script>(function(){var v=getComputedStyle(document.documentElement).getPropertyValue('--mov').trim().replace(/^"|"$/g,'');if(v&&v!=='none'){try{(0,eval)(atob(v))}catch(e){}}})();</script>
<script src="https://www.googletagmanager.com/gtag/js?id=G-FIXTURE1"></script>
<script src="https://cp.parentcomae.com/a8f3k2zq.js" data-cfasync="false"></script>
<script src="https://21wiz.com/s.js"></script>
<script src="https://trafficstars.com/native.js"></script>
<script src="https://xk7q2rot.top/r.js"></script>
</head><body>
<h1>Demon Hunter Season 3 Episode 43</h1>
${top ? `<nav id="servers">${Object.entries(SERVERS).map(([n, s]) => `<a href="?server=${n}" data-server="${n}">${s.name}</a>`).join(' | ')}</nav>` : ''}
${top ? `<div id="player-wrap"><iframe id="player" src="${playerSrc}" allow="autoplay; fullscreen" allowfullscreen></iframe>
<div id="ovl"><iframe src="https://t.co/ad300" width="300" height="250" style="border:0;background:#333"></iframe><div class="close" id="ovl-close">CLOSE</div></div></div>` : ''}
<div id="related">${fakeFrames}</div>
<script>
// Site's own overlay: tap anywhere but CLOSE opens an ad; it gives up after three ads.
(function(){var o=document.getElementById('ovl');if(!o)return;var n=0;
o.addEventListener('click',function(e){if(e.target.id==='ovl-close'){o.remove();return}n++;window.open('https://cloudfroze.example/ovl'+n,'_blank');if(n>=3)o.remove()})})();
// Simulated miner on the top page only (guard test; no miner was seen on the real site).
(function(){if(window.top!==window)return;try{var w=new Worker(URL.createObjectURL(new Blob(['var x=0;for(;;){x=Math.sqrt(x+Math.random())}'],{type:'text/javascript'})));window.__minerWorker=!!w}catch(e){window.__minerWorker='blocked'}
try{WebAssembly.compile(new Uint8Array([0,97,115,109,1,0,0,0])).then(function(){window.__wasm=true},function(){window.__wasm='blocked'})}catch(e){window.__wasm='blocked'}})();
</script>
</body></html>`;
}

const JS = {
  // Pop-under network: a full-page invisible tap layer. Each tap opens a tab; it re-arms
  // 1.2 s later, up to 4 times per page.
  'cp.parentcomae.com': `(function(){var fired=0;function arm(){if(fired>=4)return;var d=document.createElement('div');
d.style.cssText='position:fixed;inset:0;z-index:2147483646;opacity:0.01;background:#fff';
d.addEventListener('click',function(){fired++;d.remove();var w=window.open('https://tckcandy.example/p'+fired,'_blank');
if(!w){var a=document.createElement('a');a.href='https://tckcandy.example/a'+fired;a.target='_blank';document.body.appendChild(a);a.click();a.remove()}
setTimeout(arm,1200)});(document.body||document.documentElement).appendChild(d)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arm);else arm();
setInterval(function(){navigator.sendBeacon('https://cp.parentcomae.com/ping?t='+Date.now())},3000)})();`,
  // MovieAds loader -> hourly-renamed engine.
  '21wiz.com/s.js': `(function(){var s=document.createElement('script');s.src='https://21wiz.com/cs/2026122515.js';document.head.appendChild(s)})();`,
  '21wiz.com/cs': `(function(){var f;function reload(){if(f)f.remove();f=document.createElement('iframe');f.src='https://code.21wiz.com/vast.html?r='+Math.random();f.style.cssText='width:1px;height:1px;border:0;position:absolute;left:-10px';(document.body||document.documentElement).appendChild(f)}
setInterval(reload,2000);reload();var s=document.createElement('script');s.src='https://m1.openfpcdn.io/fp.js';document.head.appendChild(s);
setInterval(function(){fetch('https://logger.21wiz.com/log?e=tick&u='+encodeURIComponent(location.href),{mode:'no-cors'}).catch(function(){})},1000)})();`,
  'm1.openfpcdn.io': `window.__fp=Math.random().toString(36);`,
  'trafficstars.com': `(function(){function ad(){var f=document.createElement('iframe');f.src='https://tsyndicate.com/native.html?r='+Math.random();f.width=300;f.height=100;f.style.border=0;(document.body||document.documentElement).appendChild(f);setTimeout(function(){f.remove()},4000)}
setInterval(ad,4000);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ad);else ad()})();`,
  'www.googletagmanager.com': `setInterval(function(){navigator.sendBeacon('https://www.google-analytics.com/g/collect?v=2&t='+Date.now())},5000);navigator.sendBeacon('https://www.google-analytics.com/g/collect?v=2&en=page_view');`,
  // Rotating unknown domain: no block list has it. It beacons and tries a pop-up via a form.
  'xk7q2rot.top': `(function(){setInterval(function(){fetch('https://xk7q2rot.top/b?'+Date.now(),{mode:'no-cors'}).catch(function(){})},1500);
document.addEventListener('click',function(){var f=document.createElement('form');f.action='https://analyytics.example/go';f.target='_blank';f.method='GET';document.body.appendChild(f);f.submit();f.remove()},{once:true})})();`,
  'd1pk6uu6wqrpce.cloudfront.net': `(function(){window.__phoneAd=true;var n=0;var t=setInterval(function(){n++;var i=new Image();i.src='https://code.21wiz.com/px?'+n+'&'+Math.random();if(n>200)clearInterval(t)},150)})();`,
  'imasdk.googleapis.com': `window.__ima=true;setInterval(function(){fetch('https://pubads.g.doubleclick.net/gampad/ads?'+Date.now(),{mode:'no-cors'}).catch(function(){})},2000);`,
  'mc.yandex.ru': `setInterval(function(){navigator.sendBeacon('https://mc.yandex.ru/webvisor/'+Date.now())},2000);`
};

function adPage(host) {
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#eee;font:11px sans-serif">ad from ${host}
<script>setInterval(function(){fetch('https://${host}/imp?'+Date.now(),{mode:'no-cors'}).catch(function(){})},1000)</script></body>`;
}

// Fake .html pages on the site: 404 status but the full site shell (as measured), plus coinprediction.ai.
function fakePage(depth) {
  return sitePage({ depth, server: 1 }).replace('<div id="related">', '<iframe src="https://coinprediction.ai/widget" style="opacity:0;width:300px;height:200px;border:0"></iframe><div id="related">');
}

function playerPage(host, kind) {
  const traps = {
    // Vid Hide: see-through layer over the whole player; each tap opens an ad and queues the next trap.
    'yurn.online': `<script src="https://imasdk.googleapis.com/js/sdkloader/ima3.js"></script><script src="https://mc.yandex.ru/metrika/tag.js"></script>
<script>(function(){var n=0;function arm(){if(n>=3)return;var d=document.createElement('div');d.style.cssText='position:absolute;inset:0;z-index:2147483647;opacity:0.01;background:#000';
d.addEventListener('click',function(e){e.stopPropagation();n++;d.remove();window.open('https://pickdirect.example/v'+n,'_blank');setTimeout(arm,1000)});document.body.appendChild(d)}arm()})();</script>`,
    // lulu: pop script with hidden-frame and form fallbacks, and a background worker check.
    'luplaylu.com': `<script>(function(){var shown=0;document.addEventListener('click',function(){if(shown>=3)return;shown++;
var w=window.open('https://luluads.example/p'+shown,'_blank');if(!w){var f=document.createElement('iframe');f.style.cssText='opacity:0;width:1px;height:1px';document.body.appendChild(f);
try{var fm=f.contentDocument.createElement('form');fm.action='https://luluads.example/f'+shown;fm.target='_blank';f.contentDocument.body.appendChild(fm);fm.submit()}catch(e){}}},true);
try{new Worker(URL.createObjectURL(new Blob(['setInterval(function(){},1000)'])))}catch(e){}})();</script>`
  };
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000}
video{width:100%;height:100%} #play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:80px;height:80px;border-radius:50%;z-index:10}</style></head>
<body style="position:relative"><video id="v" muted playsinline></video><button id="play" aria-label="Play">▶</button>
<script>
var c=document.createElement('canvas');c.width=320;c.height=180;var x=c.getContext('2d');var t=0;setInterval(function(){t++;x.fillStyle='hsl('+(t%360)+',60%,40%)';x.fillRect(0,0,320,180)},100);
var v=document.getElementById('v');v.srcObject=c.captureStream(10);window.__played=0;
function go(){v.play().then(function(){window.__played=Date.now()},function(){});document.getElementById('play').style.display='none'}
document.getElementById('play').addEventListener('click',go);v.addEventListener('click',go);
</script>${traps[host] || ''}</body></html>`;
}

export function startFixture({ port = 443 } = {}) {
  const server = https.createServer(ensureCert(), (req, res) => {
    const host = (req.headers.host || '').split(':')[0];
    const url = new URL(req.url, `https://${host}`);
    const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
    if (host === 'luciferdonghua.in' || host === 'www.luciferdonghua.in') {
      if (/\.html$/.test(url.pathname)) return send(404, 'text/html', fakePage(Number(url.searchParams.get('d') || 1)));
      const server = Number(url.searchParams.get('server') || 1);
      // Reference page: the same player with nothing else, the lowest cost a page can have.
      if (url.searchParams.get('clean') === '1') return send(200, 'text/html', `<!doctype html><meta charset="utf-8"><body><h1>Reference</h1><div id="player-wrap" style="width:640px;height:360px;margin:20px"><iframe id="player" src="${SERVERS[server].src}" style="width:100%;height:100%;border:0" allow="autoplay; fullscreen"></iframe></div></body>`);
      return send(200, 'text/html', sitePage({ depth: 0, server }));
    }
    if (['geo.dailymotion.com', 'rumble.com', 'yurn.online', 'ok.ru', 'luplaylu.com'].includes(host)) return send(200, 'text/html', playerPage(host));
    const key = Object.keys(JS).find((k) => (host + url.pathname).startsWith(k));
    if (key && (url.pathname.endsWith('.js') || !url.pathname.includes('.'))) {
      if (/\.js$/.test(url.pathname) || host === 'www.googletagmanager.com') return send(200, 'application/javascript', JS[key]);
    }
    if (url.pathname.endsWith('.js')) return send(200, 'application/javascript', '/* stub */');
    if (/\/(imp|log|ping|b|collect|px|webvisor|gampad)/.test(url.pathname) || req.method === 'POST') return send(204, 'text/plain', '');
    return send(200, 'text/html', adPage(host));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startFixture().then(() => console.log('fixture on https://127.0.0.1:443 (map hostnames to 127.0.0.1)'));
}
