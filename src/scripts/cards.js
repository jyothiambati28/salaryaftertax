import { pounds as G, pay as C, bandBar, bandList, tableRows } from '../lib/views.js';
import { draw, openLink, tryCode, usePension } from './tool.js';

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

/* tabs: one tool at a time */
const TABS = ['check', 'raise', 'offer', 'pension'];
function showTab(k, focus) {
  for (const t of TABS) {
    const on = t === k;
    $('t-' + t).setAttribute('aria-selected', on);
    $('t-' + t).tabIndex = on ? 0 : -1;
    $(t).hidden = !on;
  }
  if (focus) $('t-' + k).focus();
}
TABS.forEach((t, i) => {
  $('t-' + t).onclick = () => showTab(t);
  $('t-' + t).onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      showTab(TABS[e.key === 'Home' ? 0 : TABS.length - 1], true);
    } else if (d) {
      e.preventDefault();
      showTab(TABS[(i + d + TABS.length) % TABS.length], true);
    }
  };
});
const fromHash = () => {
  const k = location.hash.slice(1);
  if (TABS.includes(k)) showTab(k);
};
addEventListener('hashchange', fromHash);
document.querySelectorAll('a[href*="#"]').forEach((a) =>
  a.addEventListener('click', () => {
    const k = a.getAttribute('href').split('#')[1];
    if (TABS.includes(k)) showTab(k);
  }),
);

/* raise */
let up = 3000;
function raise() {
  const g = cur(),
    op = copt(),
    k = C(g + up, op).net - C(g, op).net;
  $('rs').textContent = (me ? 'From your salary of ' : 'Example: a salary of ') + G(g) + '.';
  $('rk').textContent = G(k / 12);
  $('rt').innerHTML = `more a month. You keep <b>${Math.round((k / up) * 100)}p</b> of each extra £1.`;
  $('rw').hidden = !(g + up > 100000 && g < 125140 && !op.code);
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
}

/* pension: what a share of pay puts in, and what it really costs */
let pp = 5;
const TYPE = {
  sacrifice: 'taken before tax and National Insurance',
  netpay: 'taken before tax only',
  relief: 'taken after tax, with 20% added by your provider',
};
function pens() {
  const g = cur(),
    o = copt(),
    type = o.pensionType && o.pensionType !== 'none' ? o.pensionType : 'netpay',
    x = { ...o, pensionPct: 0, pensionType: 'none' },
    r = C(g, { ...x, pensionPct: pp, pensionType: type }),
    on = o.pensionPct === pp && o.pensionType === type;
  seg(
    $('pg'),
    [3, 5, 8, 10].map((p) => [p, p + '%']),
    pp,
    (v) => {
      pp = v;
      pens();
    },
  );
  $('pgi').textContent = G(r.pension / 12);
  $('pgc').textContent = G((C(g, x).net - r.net) / 12);
  $('pgt').textContent = `It costs less than it puts in, because you pay less tax. Worked out as ${TYPE[type]}.`;
  $('puse').textContent = on ? 'Remove it from the calculator' : `Use ${pp}% in the calculator ↑`;
  $('puse').onclick = () => usePension(on ? 0 : pp, type);
}

/* tax bands */
let region = null;
function bands() {
  const r = region || copt().region || 'uk';
  seg(
    $('bg'),
    [
      ['uk', 'England, Wales, NI'],
      ['scotland', 'Scotland'],
    ],
    r,
    (v) => {
      region = v;
      bands();
    },
  );
  $('bb').innerHTML = bandBar(r, me ? me.gross : null);
  $('bl').innerHTML = bandList(r);
}

/* pay table */
let per = 12;
function table() {
  seg(
    $('tp'),
    [
      [12, 'Month'],
      [1, 'Year'],
    ],
    per,
    (v) => {
      per = v;
      table();
    },
  );
  $('tb').innerHTML = tableRows(per, me);
}

document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => tryCode(b.dataset.c)));
addEventListener('pay', (e) => {
  me = e.detail.ex ? null : e.detail;
  raise();
  pens();
  bands();
  table();
});
openLink();
draw();
fromHash();
