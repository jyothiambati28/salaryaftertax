import { marginal } from '../lib/calc.js';
import { pounds as G, pay as C, scales, tableRows } from '../lib/views.js';
import { draw, slip, tryCode } from './tool.js';

const $ = (i) => document.getElementById(i);
let me = null;
const cur = () => (me ? me.gross : 35000),
  copt = () => (me ? me.opts : {});
const seg = (el, items, val, cb) => {
  el.innerHTML = items
    .map(([v, t]) => `<button type="button" aria-pressed="${v === val}">${t}</button>`)
    .join('');
  [...el.children].forEach(
    (b, i) =>
      (b.onclick = () => {
        cb(items[i][0]);
        el.children[i].focus();
      }),
  );
};

/* raise */
let up = 3000;
function raise() {
  const g = cur(),
    op = copt(),
    a = C(g, op),
    b = C(g + up, op),
    k = b.net - a.net;
  $('rs').textContent = (me ? 'Your ' : 'Example: ') + G(g);
  $('rk').textContent = G(k / 12);
  $('rt').innerHTML =
    `more a month from a ${G(up)} raise. You keep <b>${Math.round((k / up) * 100)}p</b> of each extra £1.`;
  seg(
    $('rg'),
    [
      [1000, '+£1k'],
      [3000, '+£3k'],
      [5000, '+£5k'],
      [10000, '+£10k'],
    ],
    up,
    (v) => {
      up = v;
      raise();
    },
  );
  const VW = $('cv').clientWidth < 420 ? 320 : 480,
    X = (v) => 34 + (v / 150000) * (VW - 44),
    Y = (v) => 132 - v * 150,
    pts = [];
  for (let v = 0; v <= 150000; v += 500)
    pts.push([
      X(v),
      Y(marginal({ gross: v, year: op.year || '2026/27', region: op.region || 'uk', code: op.code || '' })),
    ]);
  let d =
    'M' +
    pts
      .map((p, i) =>
        i && p[1] !== pts[i - 1][1]
          ? `${p[0].toFixed(1)} ${pts[i - 1][1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}`
          : `${p[0].toFixed(1)} ${p[1].toFixed(1)}`,
      )
      .join('L');
  const m = marginal({
    gross: Math.min(g, 150000),
    year: op.year || '2026/27',
    region: op.region || 'uk',
    code: op.code || '',
  });
  $('cv').innerHTML =
    `<svg class="cv" viewBox="0 0 ${VW} 158" role="img" aria-label="Share of each extra pound taken at each salary. ">${op.code ? '' : `<rect x="${X(100000)}" y="14" width="${X(125140) - X(100000)}" height="118" fill="var(--bad-soft)"/><text x="${X(112500)}" y="11" text-anchor="middle" style="fill:var(--bad);font-weight:650">£100k–£125k</text>`}${[0, 0.2, 0.4, 0.6].map((v) => `<path d="M34 ${Y(v)}H${VW - 10}" stroke="var(--track)"/><text x="28" y="${Y(v) + 4}" text-anchor="end">${v * 100}p</text>`).join('')}<path d="${d}L${VW - 10} 132L34 132Z" fill="var(--go)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--go)" stroke-width="2.500"/>${[0, 50000, 100000, 150000].map((v) => `<text x="${X(v)}" y="150" text-anchor="${v === 150000 ? 'end' : 'middle'}">${v ? `£${v / 1000}k` : '£0'}</text>`).join('')}<circle cx="${X(Math.min(g, 150000))}" cy="${Y(m)}" r="7" fill="var(--ink)" stroke="var(--card)" stroke-width="3"/></svg>`;
}

/* pay table */
let per = 12;
function table() {
  seg(
    $('tp'),
    [
      [12, 'A month'],
      [1, 'A year'],
      [52, 'A week'],
    ],
    per,
    (v) => {
      per = v;
      table();
    },
  );
  $('tb').innerHTML = tableRows(per, me);
}

/* pension types */
function pens() {
  const g = cur(),
    x = { ...copt(), pensionPct: 0, pensionType: 'none' },
    b = C(g, x).net;
  $('ps').textContent = `5% of ${G(g)}`;
  const P = [
      ['sacrifice', 'Salary sacrifice', 'Your pay before tax goes down first'],
      ['netpay', 'Net pay', 'Taken before income tax, after National Insurance'],
      ['relief', 'Relief at source', 'Taken after tax, then topped up in your pension'],
    ].map((p) => [...p, (b - C(g, { ...x, pensionPct: 5, pensionType: p[0] }).net) / 12]),
    mx = Math.max(...P.map((p) => p[3]));
  $('pn').innerHTML =
    P.map(
      (p) =>
        `<div class="pn"><span><b>${p[1]}</b><small>${p[2]}</small></span><span class="br" aria-hidden="true"><i style="width:${(p[3] / mx) * 100}%"></i></span><strong>${G(p[3])}</strong></div>`,
    ).join('') +
    `<p class="t">Cost to you each month. Ask HR if your payslip doesn't say which one you have.${C(g, { ...x, pensionPct: 5, pensionType: 'relief' }).claimable > 0.5 ? ' With relief at source, you can claim more tax back from HMRC at your pay level.' : ''}</p>`;
}

document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => tryCode(b.dataset.c)));
$('cta').onclick = slip;
const all = () => {
  raise();
  $('sc').innerHTML = scales(me);
  table();
  pens();
};
addEventListener('pay', (e) => {
  me = e.detail.ex ? null : e.detail;
  all();
});
draw();
let rw;
addEventListener('resize', () => {
  clearTimeout(rw);
  rw = setTimeout(raise, 150);
});

/* menu: mark the section you are in */
const links = [...document.querySelectorAll('#links a')],
  marks = links.map((a) => document.querySelector(a.getAttribute('href')));
let tick = 0;
const spy = () => {
  tick = 0;
  let k = 0,
    top = -1e9;
  // The last section whose top has passed the line. Cards side by side share a top, so a clicked one wins.
  marks.forEach((m, i) => {
    const y = m.getBoundingClientRect().top;
    if (y <= 120 && (y > top + 4 || (Math.abs(y - top) <= 4 && links[i].hash === location.hash))) {
      top = y;
      k = i;
    }
  });
  if (innerHeight + scrollY >= document.body.scrollHeight - 4) {
    const h = links.findIndex((a) => a.hash === location.hash);
    if (h >= 0 && marks[h].getBoundingClientRect().top < innerHeight) k = h;
  }
  links.forEach((a, i) => {
    a.classList.toggle('on', i === k);
    if (i === k) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
};
addEventListener('scroll', () => (tick ||= requestAnimationFrame(spy)), { passive: true });
addEventListener('hashchange', spy);
