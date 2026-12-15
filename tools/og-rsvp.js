// Renders the share-preview picture for /rsvp (public/images/og-rsvp.jpg) from the page itself:
// the opened envelope, the invitation rising out of it, and the names beside it.
//
//   1. serve the built site locally (dist/) on http://localhost:8788
//   2. start a Chromium browser:  msedge --headless=new --remote-debugging-port=9333 --user-data-dir=<tmp>
//   3. node tools/og-rsvp.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const PAGE = process.env.OG_PAGE || 'http://localhost:8788/rsvp';
const PORT = process.env.OG_PORT || 9333;
const OUT = path.join(__dirname, '..', 'public', 'images', 'og-rsvp.jpg');

// Runs in the page: lays the real envelope and card out as a still picture.
const scene = `(async () => {
  await document.fonts.ready;
  const css = document.createElement('style');
  css.textContent = \`
    *, *::before, *::after { animation: none !important; transition: none !important; }
    html, body { overflow: hidden !important; height: 630px !important; }
    body { background: radial-gradient(ellipse 75% 95% at 66% 46%, #1b2a47 0%, #111c30 42%, #0a1220 100%) !important; }
    .monogram, .opener, .lede, .cue, .after, .foot, #reply { display: none !important; }
    .hero { position: static !important; min-height: 0 !important; padding: 0 !important; }
    .packet { position: fixed !important; left: 605px !important; top: 204px !important; margin: 0 !important;
              --u: 4.6px; width: 460px !important; opacity: 1 !important; transform: none !important; translate: none !important; }
    .layer { display: block !important; transform: translate(0px, 0px) scale(0.95) rotate(-2.2deg) !important; opacity: 1 !important; }
    .invitation { transform: translate(-4px, -249px) scale(0.78) rotate(1.6deg) !important; opacity: 1 !important;
                  box-shadow: 0 18px 40px -8px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.35) !important; }
    #flapOuter { display: none !important; }
    #flapInner { transform: perspective(1500px) rotateX(0deg) !important; filter: brightness(1.12) !important; }
    #sealLower .seal { clip-path: none !important; }
    #sealLower { opacity: 1 !important; transform: translate(-50%, -50%) !important; }
    .og-words { position: fixed; left: 0; top: 0; width: 530px; height: 630px; display: flex; flex-direction: column;
                align-items: center; justify-content: center; text-align: center; color: #f1e9d6; z-index: 9; }
    .og-words .pre { font: 600 19px/1 'Crimson Pro', serif; letter-spacing: 0.42em; margin-right: -0.42em; color: #c9a96e; }
    .og-words .names { font: 400 104px/0.98 'Pinyon Script', cursive; margin-top: 26px; color: #f4ecd9;
                       text-shadow: 0 2px 18px rgba(0,0,0,0.45); }
    .og-words .names .amp { color: #c9a96e; font-size: 0.8em; margin-right: -0.14em; }
    .og-words .rule { display: flex; align-items: center; gap: 16px; margin-top: 30px; color: #c9a96e; }
    .og-words .rule i { display: block; width: 92px; height: 1px; background: linear-gradient(90deg, transparent, #c9a96e); }
    .og-words .rule i:last-child { transform: scaleX(-1); }
    .og-words .rule svg { width: 30px; height: 28px; }
    .og-words .ask { font: 600 31px/1 'Crimson Pro', serif; letter-spacing: 0.34em; margin-right: -0.34em; margin-top: 30px; }
    .og-words .when { font: italic 500 22px/1 'Crimson Pro', serif; letter-spacing: 0.08em; margin-top: 18px; color: rgba(241,233,214,0.72); }
    .og-vignette { position: fixed; inset: 0; z-index: 8; pointer-events: none;
                   background: radial-gradient(ellipse 80% 90% at 55% 50%, transparent 55%, rgba(4,8,16,0.55) 100%); }
  \`;
  document.head.appendChild(css);
  document.body.className = 'sealed';
  document.getAnimations().forEach((a) => { try { a.cancel(); } catch (e) {} });
  ['envBehind', 'envFront', 'invitation', 'flapInner', 'flapOuter', 'sealLower', 'packet'].forEach((id) => {
    const n = document.getElementById(id); if (n) { n.style.cssText = ''; }
  });
  const words = document.createElement('div');
  words.className = 'og-words';
  words.innerHTML =
    '<div class="pre">THE WEDDING OF</div>' +
    '<div class="names">Stephanie<br><span class="amp">&amp;</span> Corey</div>' +
    '<div class="rule"><i></i><svg viewBox="0 0 101.3 94.6"><use href="#w-sprig"/></svg><i></i></div>' +
    '<div class="ask">KINDLY REPLY</div>' +
    '<div class="when">January 24, 2027 &middot; Eau Palm Beach</div>';
  document.body.appendChild(words);
  const vig = document.createElement('div'); vig.className = 'og-vignette'; document.body.appendChild(vig);
  window.scrollTo(0, 0);
  await new Promise((r) => setTimeout(r, 900));
  return 'ok';
})()`;

async function main() {
  const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const waiting = new Map(); const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); }
    else if (d.method) events.push(d.method);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; waiting.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const until = async (name) => { for (let i = 0; i < 200; i++) { if (events.includes(name)) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error('timed out: ' + name); };

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: PAGE });
  await until('Page.loadEventFired');
  await new Promise((r) => setTimeout(r, 2500));
  const r = await send('Runtime.evaluate', { expression: scene, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`);
  ws.close();
  const png = Buffer.from(shot.data, 'base64');
  if (process.env.OG_PNG) fs.writeFileSync(process.env.OG_PNG, png);
  const jpg = await sharp(png).resize(1200, 630).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  fs.writeFileSync(OUT, jpg);
  console.log('og-rsvp.jpg', (jpg.length / 1024).toFixed(0) + ' KB');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
