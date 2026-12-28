import { marginal, taxSteps } from '../lib/calc.js';
import { RATES } from '../lib/rates.js';
import { pounds as G, pay as C, scales, tableRows } from '../lib/views.js';
import { draw, openLink, slip, tryCode, usePension } from './tool.js';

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

/* pension planner */
let ptype = 'netpay';
const TYPES = {
  sacrifice: 'Your pay goes down before income tax and National Insurance are worked out.',
  netpay: 'Taken before income tax, but after National Insurance.',
  relief: 'Taken after tax. Your pension provider then adds 20% tax relief.',
};
function pens() {
  const g = cur(),
    o = copt(),
    x = { ...o, pensionPct: 0, pensionType: 'none' },
    b = C(g, x).net;
  $('ps').textContent = (me ? 'Your ' : 'Example: ') + G(g);
  seg(
    $('pt'),
    [
      ['sacrifice', 'Salary sacrifice'],
      ['netpay', 'Net pay'],
      ['relief', 'Relief at source'],
    ],
    ptype,
    (v) => {
      ptype = v;
      if (o.pensionPct) usePension(o.pensionPct, v);
      else pens();
    },
  );
  $('ptn').textContent = TYPES[ptype];
  $('pn').innerHTML = [3, 5, 8, 10, 15]
    .map((p) => {
      const r = C(g, { ...x, pensionPct: p, pensionType: ptype }),
        on = o.pensionPct === p && o.pensionType === ptype;
      return `<tr class="${on ? 'on' : ''}"><th scope="row">${p}%</th><td>${G(r.contribution / 12)}</td><td><b>${G((b - r.net) / 12)}</b></td><td><button type="button" data-p="${p}" aria-pressed="${on}" aria-label="Use ${p}%">${on ? 'In use' : 'Use'}</button></td></tr>`;
    })
    .join('');
}
$('pn').onclick = (e) => {
  const p = e.target.closest('[data-p]')?.dataset.p;
  if (!p) return;
  const on = copt().pensionPct === +p && copt().pensionType === ptype;
  usePension(on ? 0 : +p, ptype);
  $('pn').querySelector(`[data-p="${p}"]`).focus();
};

/* how your tax is worked out */
const P = (r) => +(r * 100).toFixed(1) + '%';
function steps() {
  const t = taxSteps({ ...copt(), gross: cur() }),
    row = (a, b, c = '') => `<div class="${c}"><dt>${a}</dt><dd>${b}</dd></div>`,
    out = [row(me ? 'Your pay' : 'Example pay', G(t.gross))];
  if (t.before > 0.5) out.push(row('Pension, taken before tax', '-' + G(t.before)));
  if (t.benefits > 0.5) out.push(row('Taxed benefits', '+' + G(t.benefits)));
  if (t.allowance > 0.5) out.push(row('Tax-free pay', '-' + G(Math.min(t.allowance, t.gross - t.before + t.benefits))));
  if (t.allowance < -0.5) out.push(row('Added by your K code', '+' + G(-t.allowance)));
  out.push(row('Pay that is taxed', G(t.taxable), 'sum'));
  for (const b of t.tax) out.push(row(`${P(b.rate)} of ${G(b.amount)}`, G(b.tax), 'in'));
  if (t.capped) out.push(row('Limited to half of your pay', '', 'in'));
  out.push(row('<i class="f-tax"></i>Income tax', G(t.taxTotal), 'sum'));
  for (const b of t.ni) out.push(row(`${P(b.rate)} of ${G(b.amount)}`, G(b.tax), 'in'));
  out.push(row('<i class="f-ni"></i>National Insurance', G(t.niTotal), 'sum'));
  $('stl').innerHTML = out.join('');
}

/* tips: each one appears only when it fits the figures on the page */
function tips() {
  const g = cur(),
    o = copt(),
    r = C(g, o),
    c = r.code,
    uk = r.region === 'uk',
    T = [];
  if (c && (c.flat !== undefined || c.allowance === 0))
    T.push([
      `Your code ${c.label} gives no tax-free pay`,
      'This is common for a second job. If it is your only job, tell HMRC, because you may be paying too much.',
    ]);
  if (c && c.emergency)
    T.push(['You are on an emergency code', 'You may be paying too much until HMRC sends your employer a new code.']);
  if (r.taxPay > 100000 && !c) {
    const over = r.taxPay - 100000;
    T.push([
      'Your tax-free pay is shrinking',
      `You lose £1 of it for every £2 above £100,000. ${over <= 40000 ? `Putting ${G(over)} more a year into your pension would bring all of it back.` : 'Above £125,140 it is gone.'}`,
    ]);
  }
  if (r.claimable > 0.5)
    T.push([
      `Claim about ${G(r.claimable)} a year back`,
      'Your pension provider only adds 20% tax relief. You can ask HMRC for the rest.',
    ]);
  if (r.taxPay > 60000 && r.taxPay <= 80000)
    T.push([
      'Do you get Child Benefit?',
      'Part of it is taken back when the higher earner is between £60,000 and £80,000. Paying into a pension can lower that charge.',
    ]);
  if (g > 0 && g < 12570)
    T.push([
      'Married or in a civil partnership?',
      'You may be able to pass £1,260 of your tax-free pay to your partner. It can save them up to £252 a year.',
    ]);
  const line = RATES[o.year || '2026/27'].loans[o.loan]?.[0];
  if (line && r.niPay <= line)
    T.push(['No student loan to pay yet', `Plan ${o.loan} repayments start when you earn more than ${G(line)} a year.`]);
  if (r.taxPay > 13000 && !o.noNi) {
    const s = 100 - (r.net - C(g - 100, { ...o }).net);
    T.push([
      `£100 into your pension costs you about ${G(100 - s)}`,
      `That is by salary sacrifice. The other ${G(s)} would have gone on tax and other deductions.`,
    ]);
  }
  if (g >= 6240)
    T.push([
      'Ask what your employer adds',
      'Some employers pay more into your pension when you do. Your HR team can tell you the most they will match.',
    ]);
  if (!T.length) T.push(['Enter your pay', 'Tips that fit your pay will show here.']);
  $('tpc').textContent = me ? 'From your figures' : 'Example';
  $('tip').innerHTML = T.slice(0, 3)
    .map(([h, p]) => `<li><b>${h}</b><p>${p}</p></li>`)
    .join('');
}

document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => tryCode(b.dataset.c)));
$('cta').onclick = slip;
const all = () => {
  raise();
  $('sc').innerHTML = scales(me);
  table();
  pens();
  steps();
  tips();
};
addEventListener('pay', (e) => {
  me = e.detail.ex ? null : e.detail;
  if (me && me.opts.pensionType !== 'none') ptype = me.opts.pensionType;
  all();
});
openLink();
draw();
let rw;
addEventListener('resize', () => {
  clearTimeout(rw);
  rw = setTimeout(raise, 150);
});
