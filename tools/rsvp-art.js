// Writes the printed suite's artwork into src/rsvp.html, between the ART markers.
// The artwork (tools/rsvp-art.json) was traced from photographs of the printed cards:
// the script lettering, the sprig, and each branch of the reply card's wreath.
//   node tools/rsvp-art.js
const fs = require('fs');
const path = require('path');
const ART = JSON.parse(fs.readFileSync(path.join(__dirname, 'rsvp-art.json'), 'utf8'));
const FILE = path.join(__dirname, '..', 'src', 'rsvp.html');
let html = fs.readFileSync(FILE, 'utf8');
const nl = html.includes('\r\n') ? '\r\n' : '\n';
html = html.split('\r\n').join('\n');

function between(open, close, body) {
  const i = html.indexOf(open), j = html.indexOf(close);
  if (i < 0 || j < 0 || j < i) throw new Error('markers not found: ' + open);
  html = html.slice(0, i + open.length) + '\n' + body + '\n' + html.slice(j);
}
const W = ART.words;
const word = (k) => `<path transform="translate(${W[k].x} ${W[k].y})" fill-rule="evenodd" d="${W[k].d}"/>`;
// One line of type, set from the printed line's width. y is the baseline.
// A phone shows the card far smaller than the printed one, so the serif lines are set larger
// than printed (READ), about their own centres; the script lettering keeps its printed size.
const READ = { c: 1.2, i: 1.3 };
const line = (cls, cx, y, w, size, text, k = READ[cls]) =>
  `<text class="${cls}" x="${+(cx - w * k / 2).toFixed(1)}" y="${y}" font-size="${+(size * k).toFixed(1)}" textLength="${+(w * k).toFixed(1)}" lengthAdjust="spacing">${text}</text>`;

/* ---- The invitation: drawn in the photograph's own pixels (card 1600 x 2240) ---- */
const IC = 901;
between('<!--ART:INV-->', '<!--/ART:INV-->', [
  '<span class="inv-bh" aria-hidden="true" dir="rtl">&#x5D1;&#x5F4;&#x5D4;</span>',
  '<svg class="card-svg" viewBox="100 -68 1600 2240" aria-hidden="true">',
  line('c', IC, 246, 662, 39.5, 'MR. AND MRS. ANDREW MOSBERG'),
  line('i', IC, 305, 661, 33.5, 'request the pleasure of your company'),
  line('i', IC, 366, 594, 33.5, 'at the marriage of their daughter'),
  word('stephanie'),
  line('c', IC, 713, 46, 39.5, 'TO'),
  word('corey'),
  line('c', IC, 1066, 146, 39.5, 'SON OF'),
  line('c', IC, 1134, 902, 39.5, 'MRS. AYELET ISRAEL &#183; MR. MICHAEL ZAPIN'),
  line('c', IC, 1259, 925, 39.5, 'SUNDAY, THE TWENTY-FOURTH OF JANUARY'),
  line('i', IC, 1328, 503, 33.5, 'two thousand twenty-seven'),
  line('i', IC, 1401, 755, 33.5, 'at half after five o&#8217;clock in the evening'),
  word('eau'),
  line('c', IC, 1666, 494, 39.5, 'PALM BEACH, FLORIDA'),
  word('blacktie'),
  '</svg>',
].join('\n'));

/* ---- The events card: the flattened photograph's pixels; the frame's inside is 811 x 1170 ---- */
const EC = 409.5;
between('<!--ART:EV-->', '<!--/ART:EV-->', [
  '<svg class="card-svg" viewBox="-57 -61 933 1292" aria-hidden="true">',
  '<rect x="1" y="-3" width="817" height="1176" fill="none" stroke="currentColor" stroke-width="6"/>',
  word('join'),
  line('c', EC, 333.8, 391, 30.7, 'AT THE EAU PALM BEACH', 1.15),
  line('c', EC, 433.2, 319.8, 38.2, 'WELCOME PARTY', 1.1),
  line('c', EC, 484.3, 404, 30.7, 'SATURDAY, JANUARY 23RD', 1.15),
  line('i', EC, 536, 99, 28, '7:30 pm', 1.25),
  word('chic'),
  word('sprig'),
  line('c', EC, 932.8, 213.2, 38.2, 'BREAKFAST', 1.1),
  line('c', EC, 985.3, 375.8, 30.7, 'MONDAY, JANUARY 25TH', 1.15),
  line('i', EC, 1042, 265, 28, '9:00 am to 11:00 am', 1.25),
  '</svg>',
].join('\n'));

/* ---- Pieces used on their own: the M of the name line, and the sprig ---- */
// The old sprig lay along +x from its stem's foot; lay the printed one the same way for the liner.
const sp = W.sprig;
between('<!--ART:DEFS-->', '<!--/ART:DEFS-->', [
  `<symbol id="w-m" viewBox="0 0 ${W.m.w} ${W.m.h}"><path fill="currentColor" fill-rule="evenodd" d="${W.m.d}"/></symbol>`,
  `<symbol id="w-sprig" viewBox="0 0 ${sp.w} ${sp.h}"><path fill="currentColor" fill-rule="evenodd" d="${sp.d}"/></symbol>`,
  `<symbol id="sprigSymbol" viewBox="-6 -20 82 40" overflow="visible"><path fill="currentColor" fill-rule="evenodd" transform="scale(0.6) rotate(141) translate(${-sp.w} ${-(sp.h * 0.86).toFixed(1)})" d="${sp.d}"/></symbol>`,
].join('\n'));

/* ---- The wreath: each branch in its own frame on the card's edge ---- */
// p: distance round the edge from the top of the card, clockwise positive, in the photograph's pixels.
// The photograph cuts off the card's left edge, so the three branches there are the right side's, mirrored.
const keep = ART.branches.filter((b) => ![9, 10, 11].includes(b.n));
const group = (b) => (Math.abs(b.deg) < 55 ? 't' : Math.abs(b.deg) < 120 ? 's' : 'b');
const wreath = {
  w: +(2 * ART.a0).toFixed(1),
  half: ART.half,
  branches: keep.map((b) => ({ p: b.p, g: group(b), d: b.d })),
};
between('/*ART:DATA*/', '/*/ART:DATA*/', '    var WREATH = ' + JSON.stringify(wreath) + ';');

fs.writeFileSync(FILE, html.split('\n').join(nl));
console.log('artwork written:', (JSON.stringify(wreath).length / 1024).toFixed(0) + ' KB of branches,',
  keep.length, 'branches;', Object.keys(W).length, 'pieces of lettering');
