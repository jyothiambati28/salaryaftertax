import * as Calc from '../lib/calc.js';
import { RATES } from '../lib/rates.js';

const $ = (i) => document.getElementById(i),
  G = (n) => (n < -0.5 ? '-' : '') + '£' + Math.abs(Math.round(n)).toLocaleString('en-GB'),
  num = (s) => {
    const t = String(s).replace(/[£,\s%]/g, '');
    return /^\d*\.?\d+$/.test(t) ? +t : NaN;
  },
  n0 = (i) => num($(i).value) || 0;
let offered = false,
  base = 35000,
  net = false,
  target = 0,
  region = 'uk',
  per = 12,
  touched = false,
  badCode = false;
const WE =
  '<p class="t">We check these common reasons:</p><div class="we">' +
  [
    ['Tax code', 'M4 8h22v14H4zM9 15h6M19 15h2'],
    ['Pension', 'M7 10h16l-2 14H9zM5 10h20M15 3v4'],
    ['Student loan', 'M3 12l12-6 12 6-12 6zM8 15v6c4 3 10 3 14 0v-6'],
    ['Scotland', 'M6 5v21M6 6h18l-4 5 4 5H6'],
  ]
    .map((x) => `<span><svg viewBox="0 0 30 30" aria-hidden="true"><path d="${x[1]}"/></svg>${x[0]}</span>`)
    .join('') +
  '</div>';
const seg = (el, a, val, cb) => {
  el.innerHTML = a
    .map(([v, t]) => `<button type="button" aria-pressed="${v === val}">${t}</button>`)
    .join('');
  [...el.children].forEach(
    (b, i) =>
      (b.onclick = () => {
        cb(a[i][0]);
        el.children[i].focus();
      }),
  );
};
const hrs = () => {
    const h = n0('hrs');
    return h > 0 && h <= 100 ? h : 37.5;
  },
  share = () => (n0('ot') * 12 * +$('otr').value) / (52 * hrs()),
  extra = (b = base) => n0('bonus') + b * share();
const type = () => $('ptype').value.replace('2', '');
const opts = () => {
  const c = $('code').value.trim(),
    pc = Calc.parseCode(c);
  badCode = !!(pc && pc.error);
  return {
    year: $('year').value,
    region,
    pensionPct: +$('pct').value,
    pensionType: +$('pct').value ? type() : 'none',
    pensionBase: $('part').checked ? 'qualifying' : 'all',
    loan: $('loan').value,
    postgrad: $('pgl').checked,
    code: badCode ? '' : c,
    noNi: $('noni').checked,
    blind: $('blind').checked,
    benefits: n0('ben'),
    deductions: n0('ded') * 12,
  };
};
const run = (g = base + extra()) => Calc.calculate({ ...Calc.DEFAULTS, ...opts(), gross: g });
const parts = (r) =>
  [
    ['Income tax', r.tax, 'tax'],
    ['National Insurance', r.ni, 'ni'],
    ['Pension', r.pension, 'pension'],
    ['Student loan', r.loan, 'loan'],
    ['Other deductions', r.deductions, 'loan'],
  ].filter((p) => p[1] > 0.5 || p[2] === 'tax' || p[2] === 'ni');
// Show a short message under a box we can't read. Until it is fixed, that box counts as empty.
const check = (i, msg, good = (v) => v >= 0) => {
  const e = $(i),
    bad = !!e.value.trim() && !good(num(e.value)),
    l = e.closest('label');
  e.setAttribute('aria-invalid', String(bad));
  let m = l.querySelector('.er');
  if (!m && bad) {
    m = document.createElement('span');
    m.className = 'er';
    m.setAttribute('role', 'alert');
    l.append(m);
  }
  if (m) m.textContent = bad ? msg : '';
};
const checks = () => {
  for (const i of ['bonus', 'ot', 'ben', 'ded', 'ov']) check(i, 'Use numbers only.');
  check('hrs', 'Use 1 to 100 hours. We used 37.5.', (v) => v > 0 && v <= 100);
  check('op', 'Use 0 to 60.', (v) => v >= 0 && v <= 60);
};
let valid = true;
// A wrong salary fades the old result, so it is never taken for the new one.
const fail = (t) => {
  $('er').textContent = t;
  valid = false;
  $('out').classList.add('stale');
  clearSlip();
  return false;
};
function clearSlip() {
  $('cko').innerHTML = WE;
  $('ckc').textContent = 'Not checked';
  $('ckc').className = 'chip';
}
function read() {
  const v = num($('pay').value),
    y = Calc.toYearly(v, $('per').value, hrs());
  if (!(y >= 0)) {
    return fail($('pay').value.trim() ? 'Use numbers only, like 35,000.' : 'Enter your pay to see your take-home.');
  }
  if (y > 5e6) {
    return fail('That is ' + G(y) + ' a year. Check the amount.');
  }
  valid = true;
  $('out').classList.remove('stale');
  $('er').textContent = '';
  if (net) target = y;
  else base = y;
  return true;
}
// Say it when a typed code overrides another choice on the page.
const codeNote = (o) => {
  const c = Calc.parseCode(o.code);
  if (!c) return 'Leave it empty if you are not sure.';
  const N = [];
  if (c.region && c.region !== region)
    N.push(
      c.region === 'scotland'
        ? 'This code starts with S, so Scottish rates are used.'
        : 'This code has no S, so England, Wales and NI rates are used.',
    );
  if (o.blind || o.benefits)
    N.push("Benefits and Blind Person's Allowance are already inside your code, so they are not counted twice.");
  return N.join(' ') || 'Your result now uses this code.';
};
function draw() {
  checks();
  if (net)
    base = Math.max(
      0,
      (Calc.grossFromNet(target, { ...Calc.DEFAULTS, ...opts() }) - n0('bonus')) / (1 + share()),
    );
  const o = opts(),
    r = run(),
    P = parts(r),
    t = r.gross || 1;
  seg(
    $('show'),
    [
      [12, 'Month'],
      [52, 'Week'],
      [1, 'Year'],
    ],
    per,
    (v) => {
      per = v;
      draw();
    },
  );
  seg(
    $('reg'),
    [
      ['uk', 'England, Wales, NI'],
      ['scotland', 'Scotland'],
    ],
    region,
    (v) => {
      region = v;
      touched = true;
      draw();
    },
  );
  $('rng').value = Math.min(base, 150000);
  $('rng').style.setProperty('--p', Math.min(base, 150000) / 1500 + '%');
  $('sl').hidden = net;
  $('pct').style.setProperty('--p', +$('pct').value / 0.4 + '%');
  $('pv').textContent = $('pct').value + '%';
  $('pmore').hidden = !+$('pct').value;
  const C = 2 * Math.PI * 48;
  let at = 0;
  $('dn').innerHTML =
    '<circle cx="60" cy="60" r="48" fill="none" stroke="var(--track)" stroke-width="17"/>' +
    [['', Math.max(0, r.net), 'net'], ...P]
      .map((p) => {
        const l = (p[1] / t) * C,
          s = `<circle cx="60" cy="60" r="48" fill="none" stroke="${p[2] === 'loan' ? 'var(--loan)' : `var(--${p[2]})`}" stroke-width="17" stroke-dasharray="${Math.max(0, l - 1)} ${C}" stroke-dashoffset="${-at}"/>`;
        at += l;
        return s;
      })
      .join('');
  $('kp').textContent = r.gross ? Math.round(r.kept * 100) + 'p' : '–';
  const w = { 12: 'a month', 52: 'a week', 1: 'a year' }[per];
  $('thl').textContent = net
    ? 'Pay you need before tax, a year'
    : 'Take-home pay ' + w + (extra() ? ', on average' : '');
  $('thv').textContent = net ? G(base) : G(r.net / per);
  $('ln').innerHTML =
    `<div><span><i style="box-shadow:inset 0 0 0 2px var(--edge)"></i>${extra() ? 'Pay with extras' : 'Before tax'}</span><b>${G(r.gross / per)}</b></div>` +
    P.map((p) => `<div><span><i class="f-${p[2]}"></i>${p[0]}</span><b>${G(-p[1] / per)}</b></div>`).join(
      '',
    ) +
    (net ? `<div><span><i class="f-net"></i>Take-home</span><b>${G(r.net / per)}</b></div>` : '');
  $('eg').hidden = touched;
  const S = (i, v, no = 'None') => {
    $('s-' + i).textContent = v || no;
    $('s-' + i).className = v ? 'on' : '';
  };
  S('loan', [o.loan !== '0' && 'Plan ' + o.loan, o.postgrad && 'PG'].filter(Boolean).join(', '));
  S('extra', extra() ? '+' + G(extra()) + ' a year' : '');
  S('code', badCode ? 'Check it' : o.code.toUpperCase(), 'Standard');
  const c = [o.noNi, o.blind, o.benefits, o.deductions, hrs() !== 37.5].filter(Boolean).length;
  S('oth', c ? c + ' added' : '');
  $('ce').textContent = badCode
    ? "We can't read that code. Try one like 1257L, BR or K100."
    : codeNote(o);
  $('ce').style.color = badCode ? 'var(--bad)' : '';
  const N = RATES[o.year].notes || {},
    W = [region === 'scotland' && N.scotland, N['plan' + o.loan], o.blind && N.blind].filter(Boolean);
  $('warn').hidden = !W.length;
  $('warn').textContent = W.join(' ');
  offer(r);
  month(r);
  slipBars(r);
  clearSlip();
  dispatchEvent(new CustomEvent('pay', { detail: { gross: r.gross, opts: o, ex: !touched } }));
}
const bars = (el, a) => {
  const m = Math.max(1, ...a.map((x) => x[1] || 0));
  el.innerHTML = a
    .map(
      ([n, v, c]) =>
        `<div><span>${n}</span>${v == null ? '<u class="q"></u>' : `<u><i style="width:${(Math.max(0, v) / m) * 100}%;background:${c}"></i></u>`}<b>${v == null ? '£ ?' : G(v)}</b></div>`,
    )
    .join('');
};
function slipBars(r) {
  const v = num($('sn').value);
  bars($('ckb'), [
    ['This page', r.net / 12, 'var(--net)'],
    ['Your payslip', v > 0 ? v : null, 'var(--bar)'],
  ]);
}
function offer(r) {
  $('ofc').textContent = offered ? 'After tax and travel' : 'Example';
  const s = num($('os').value),
    p = num($('op').value),
    t = n0('ov');
  if (!(s > 0 && s <= 5e6)) {
    $('ofv').textContent = $('os').value.trim() ? 'Use numbers only, like 42,000.' : 'Enter the offer to compare.';
    bars($('ofb'), [
      ['Your pay', r.net / 12, 'var(--net)'],
      ['The offer', null],
    ]);
    return;
  }
  const o = opts(),
    x = p >= 0 && p <= 60 ? { pensionPct: p, pensionType: p ? type() : 'none' } : {},
    b = Calc.calculate({ ...Calc.DEFAULTS, ...o, ...x, gross: s }).net / 12 - t,
    d = b - r.net / 12;
  $('ofv').textContent =
    Math.abs(d) < 1
      ? 'Both pay you the same each month.'
      : `The offer pays you ${G(Math.abs(d))} ${d > 0 ? 'more' : 'less'} a month.`;
  bars($('ofb'), [
    ['Your pay', r.net / 12, 'var(--bar)'],
    ['The offer', b, 'var(--net)'],
  ]);
}
function month(r) {
  const P = [...parts(r).map((p) => [p[0], p[1], p[2]])],
    D = [];
  let s = 0;
  const cut = P.reduce((a, p) => a + p[1], 0),
    n = r.gross ? Math.min(20, Math.round((cut / r.gross) * 20)) : 0;
  for (let i = 0; i < n; i++) {
    const m = ((i + 0.5) / n) * cut;
    let a = 0,
      k = P[0];
    for (const p of P) {
      a += p[1];
      if (m <= a) {
        k = p;
        break;
      }
    }
    D.push(k[2]);
  }
  $('wkv').textContent =
    n >= 20
      ? 'All 20 working days go on tax and other deductions.'
      : n
        ? `${n} of 20 working ${n === 1 ? 'days goes' : 'days go'} on tax and other deductions.`
        : !r.gross
          ? 'Enter your pay to see this.'
          : cut > 0.5
            ? 'Less than one day goes on tax and other deductions.'
            : 'No tax or other deductions on this pay.';
  $('wk').innerHTML =
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => `<span>${d}</span>`).join('') +
    Array.from({ length: 20 }, (_, i) => `<i class="f-${D[i] || 'net'}">${i + 1}</i>`).join('');
  const u = [...new Set(D)];
  $('wkl').innerHTML = [
    ...P.filter((p, i, a) => u.includes(p[2]) && a.findIndex((q) => q[2] === p[2]) === i),
    ['You keep', 0, 'net'],
  ]
    .map(
      (p) =>
        `<span class="k"><i class="f-${p[2]}"></i>${p[0]}: ${D.filter((d) => d === p[2]).length || (p[2] === 'net' ? 20 - n : 0)} ${(D.filter((d) => d === p[2]).length || (p[2] === 'net' ? 20 - n : 0)) === 1 ? 'day' : 'days'}</span>`,
    )
    .join('');
}
const CAUSES = {
  'pension-sacrifice': 'Your pension may be salary sacrifice.',
  'pension-netpay': 'Your pension may be the net pay type.',
  'pension-relief': 'Your pension may be relief at source.',
  'pension-none': 'No pension may have been taken this month.',
  'base-qualifying': 'Your pension may only count pay from £6,240 to £50,270.',
  'base-all': 'Your pension may count all of your pay.',
  'auto-sacrifice': 'You may pay a standard 5% workplace pension by salary sacrifice.',
  'auto-netpay': 'You may pay a standard 5% workplace pension (net pay type).',
  'auto-relief': 'You may pay a standard 5% workplace pension (relief at source).',
  'region-scotland': 'You may be taxed at Scottish rates. Look for a tax code starting with S.',
  'region-uk': 'You may not be taxed at Scottish rates. Look for a tax code without an S.',
  'code-BR': 'Your tax code may be BR, which gives no tax-free pay.',
  'code-0T': 'Your tax code may be 0T, which gives no tax-free pay.',
  'code-standard': 'Payroll may be using the standard tax code.',
  'loan-1': 'A Plan 1 student loan may be coming off.',
  'loan-2': 'A Plan 2 student loan may be coming off.',
  'loan-4': 'A Plan 4 student loan may be coming off.',
  'loan-5': 'A Plan 5 student loan may be coming off.',
  'loan-none': 'No student loan may have been taken this month.',
  'pg-on': 'A postgraduate loan may be coming off.',
  'pg-off': 'No postgraduate loan may have been taken this month.',
};
$('ckf').onsubmit = (e) => {
  e.preventDefault();
  const v = num($('sn').value),
    tx = $('stx').value.trim(),
    t = num(tx);
  $('cke').textContent = '';
  if (!valid) {
    $('cke').textContent = 'Fix the pay at the top of the page first.';
    return;
  }
  if (!(v > 0)) {
    $('cke').textContent = 'Enter the take-home from your payslip.';
    $('sn').focus();
    return;
  }
  if (tx && !(t >= 0)) {
    $('cke').textContent = 'Use numbers only, like 374.';
    return;
  }
  const r = run(),
    o = { ...Calc.DEFAULTS, ...opts(), gross: r.gross },
    c = Calc.checkPayslip({ net: v, tax: tx ? t : null, ni: null, pension: null }, o),
    d = v - r.net / 12;
  slipBars(r);
  $('ckc').textContent = c.matched ? 'Matches' : 'Differs';
  $('ckc').className = 'chip ' + (c.matched ? 'ok' : 'warn');
  const L = [
    ...c.causes
      .slice(0, 2)
      .map((x) => [CAUSES[x.key], `Explains ${Math.round(x.closes * 100)}% of the gap`, x.change]),
    ...(c.implied
      ? [
          [
            `Your tax fits a code near <b>${c.implied}</b>.`,
            'Check the code on your payslip',
            { code: c.implied },
          ],
        ]
      : []),
  ].slice(0, 2);
  $('cko').innerHTML =
    `<p class="vd">${c.matched ? 'Your payslip matches. Nothing to fix.' : Math.abs(d) < 3 ? 'The take-home matches, but the tax line differs.' : `Your payslip is ${G(Math.abs(d))} ${d > 0 ? 'higher' : 'lower'}.`}</p>` +
    (c.matched
      ? ''
      : L.length
        ? L.map(
            (x, i) =>
              `<div class="cs"><span>${x[0]}</span><small>${x[1]}</small><button type="button" data-i="${i}">Try it</button></div>`,
          ).join('') +
          '<p class="t" style="margin-top:8px">This is a likely reason, not proof. Ask your payroll team to confirm it.</p>'
        : '<p class="t">None of the usual reasons fit. A bonus, unpaid leave or a mid-year start can also cause this.</p>');
  $('cko')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          set(L[b.dataset.i][2]);
          $('ckf').requestSubmit();
        }),
    );
};
function set(c) {
  touched = true;
  if ('pensionPct' in c) $('pct').value = c.pensionPct;
  if (c.pensionType === 'none') $('pct').value = 0;
  else if (c.pensionType) $('ptype').value = c.pensionType === 'netpay' ? 'netpay2' : c.pensionType;
  if (c.pensionBase) $('part').checked = c.pensionBase === 'qualifying';
  if (c.region) region = c.region;
  if ('code' in c) $('code').value = c.code;
  if ('loan' in c) $('loan').value = c.loan;
  if ('postgrad' in c) $('pgl').checked = c.postgrad;
  draw();
}
const to = (id) =>
  $(id).scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  });
const slip = () => {
  to('check');
  $('sn').focus({ preventScroll: true });
};
export function tryCode(c) {
  set({ code: c });
  to('calc');
}
export { slip, draw };
$('go').onclick = slip;
$('pay').oninput = () => {
  touched = true;
  if (read()) draw();
};
$('pay').onblur = () => {
  const v = num($('pay').value);
  if (v >= 0) $('pay').value = v.toLocaleString('en-GB');
};
$('per').onchange = () => {
  touched = true;
  if ($('per').value === 'hour') $('oth').open = true;
  if (read()) draw();
};
$('rng').oninput = () => {
  touched = true;
  base = +$('rng').value;
  $('per').value = 'year';
  $('pay').value = base.toLocaleString('en-GB');
  valid = true;
  $('out').classList.remove('stale');
  $('er').textContent = '';
  draw();
};
for (const i of ['pct', 'bonus', 'ot', 'code', 'ben', 'ded', 'hrs'])
  $(i).oninput = () => {
    touched = true;
    if (i === 'hrs') read();
    draw();
  };
for (const i of ['year', 'ptype', 'part', 'loan', 'pgl', 'otr', 'noni', 'blind'])
  $(i).onchange = () => {
    touched = true;
    draw();
  };
for (const i of ['os', 'op', 'ov'])
  $(i).oninput = () => {
    offered = true;
    checks();
    offer(run());
  };
// A new number needs a new check, so the old answer goes.
for (const i of ['sn', 'stx'])
  $(i).oninput = () => {
    $('cke').textContent = '';
    slipBars(run());
    clearSlip();
  };
function mode(n) {
  net = n;
  $('payl').textContent = n ? 'Take-home you want' : 'Salary before tax';
  $('flip').textContent = n ? 'I know my salary' : 'I know my take-home';
}
$('flip').onclick = () => {
  touched = true;
  const r = run();
  mode(!net);
  $('per').value = net ? 'month' : 'year';
  $('pay').value = Math.round(net ? r.net / 12 : base).toLocaleString('en-GB');
  read();
  draw();
};
$('reset').onclick = () => {
  mode(false);
  region = 'uk';
  per = 12;
  base = 35000;
  touched = offered = false;
  $('pay').value = '35,000';
  $('per').value = 'year';
  $('year').value = '2026/27';
  for (const i of ['bonus', 'ot', 'code', 'ben', 'ded', 'sn', 'stx', 'op', 'ov']) $(i).value = '';
  $('os').value = '42,000';
  $('hrs').value = '37.5';
  $('pct').value = 0;
  $('ptype').value = 'netpay';
  $('loan').value = '0';
  $('otr').value = '1.5';
  for (const i of ['part', 'pgl', 'noni', 'blind']) $(i).checked = false;
  document.querySelectorAll('.ex').forEach((d) => (d.open = false));
  valid = true;
  $('out').classList.remove('stale');
  $('er').textContent = $('cke').textContent = '';
  draw();
};
$('pct').value = 0;
