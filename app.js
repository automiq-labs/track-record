/* Track record - site logic. All numbers are computed from data/data.json. */
(function () {
  'use strict';

  // ---------- constants ----------
  const FY = ['FY22', 'FY23', 'FY24', 'FY25', 'FY26', 'FY27'];
  const FY_LABEL = {
    FY22: ['FY 2021-22', 'Jul 2021 to Mar 2022', 'Jul 21 – Mar 22'],
    FY23: ['FY 2022-23', 'Apr 2022 to Mar 2023', 'Apr 22 – Mar 23'],
    FY24: ['FY 2023-24', 'Apr 2023 to Mar 2024', 'Apr 23 – Mar 24'],
    FY25: ['FY 2024-25', 'Apr 2024 to Mar 2025', 'Apr 24 – Mar 25'],
    FY26: ['FY 2025-26', 'Apr 2025 to Mar 2026', 'Apr 25 – Mar 26'],
    FY27: ['FY 2026-27', 'Apr 2026 to Nov 2026', 'Apr – Nov 26'],
  };
  const GROUPS = [
    { key: 'Target hit', label: 'Target hit', color: '#2f7d5b' },
    { key: 'Booked in profit', label: 'Booked in profit', color: '#5fa883' },
    { key: 'Rose 2% or more', label: 'Rose 2% or more', color: '#a9d2bb' },
    { key: 'Exited at buying price', label: 'Exited at buying price', color: '#d9b25e' },
    { key: 'Loss or no gain', label: 'Loss or no gain', color: '#d98b81' },
  ];
  const C = { navy: '#1e3a5f', navy2: '#8aa4c4', green: '#2f7d5b', green2: '#5fa883', grey: '#d5dae2', ink: '#0f1b2d', muted: '#6b7686', line: '#eef0f3' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const RESULT_TEXT = {
    'Target hit (price-checked)': 'Target hit (checked on NSE prices)',
    'Target hit': 'Target hit (confirmed in the chat)',
    'In profit (price-checked)': 'Rose 2% or more (checked on NSE prices)',
    'Booked profit before target': 'Profit booked before the target',
    'Booked profit (price not stated)': 'Profit booked (price not posted)',
    'Stop-loss hit (price-checked)': 'Stop-loss hit',
    'Holding at loss': 'Below buying price at the end of the window',
    'Exited at cost': 'Exited at buying price',
    'Exited at loss': 'Exited at a loss',
    'No 2% gain in window (price-checked)': 'Did not rise 2% in time',
    'Target not reached (long-term)': 'Target not reached yet',
    'Not tracked (no entry or target given)': 'Not counted: no price levels given',
    'Not verifiable (no price data)': 'Not counted: no price data',
    'Not verifiable (options/index)': 'Not counted: options or index trade',
    'Not verifiable (entry does not match NSE price)': "Not counted: entry did not match that day's price",
    'Not verifiable (no entry price given)': 'Not counted: no entry price given',
    'Cancelled by adviser': 'Not counted: cancelled by the adviser',
  };
  const resultText = (r) => RESULT_TEXT[r] || r;
  const small = () => window.innerWidth <= 640;

  // ---------- state ----------
  const state = { page: 'overview', fy: 'ALL', data: null, detail: null, shown: (window.innerWidth <= 640 ? 20 : 40) };
  const charts = {};

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); return n; };
  const fmtInt = (n) => (n == null || isNaN(n)) ? '—' : Math.round(n).toLocaleString('en-IN');
  const pct = (x, d = 0) => (x == null || isNaN(x)) ? '—' : (x * 100).toFixed(d) + '%';
  const signed = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d) + '%';
  function rupees(v) {
    const s = v < 0 ? '−' : '+'; const a = Math.abs(v);
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' crore';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(1) + ' lakh';
    return s + '₹' + Math.round(a).toLocaleString('en-IN');
  }
  function dateText(iso) { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; }
  function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function periodText() { return state.fy === 'ALL' ? 'All time · Jul 2021 to Nov 2026' : FY_LABEL[state.fy][0] + ' · ' + FY_LABEL[state.fy][1]; }

  // ---------- data selection ----------
  function sel({ who = null, fy = state.fy, counted = true } = {}) {
    return state.data.calls.filter((c) => (!counted || c.k === 1) && (!who || c.a === who) && (fy === 'ALL' || c.fy === fy));
  }
  function preds(fy = state.fy) { return state.data.preds.filter((p) => fy === 'ALL' || p.fy === fy); }
  function metrics(rows) {
    const n = rows.length;
    const conv = rows.filter((c) => c.c === 'Yes').length;
    const withT = rows.filter((c) => c.tr && c.tr !== 'N/A').length;
    const hit = rows.filter((c) => c.tr === 'Yes').length;
    const days = rows.filter((c) => c.r.startsWith('Target hit') && c.dy != null && c.dy >= 0).map((c) => c.dy);
    const L = rows.filter((c) => c.L != null);
    const lsum = L.reduce((a, c) => a + c.L, 0);
    return { n, conv, rate: n ? conv / n : null, withT, hit, hitRate: withT ? hit / withT : null, medDays: median(days),
      lN: L.length, lTotal: lsum * 1000, lAvg: L.length ? lsum / L.length : null,
      lWin: L.filter((c) => c.L > 0).length, lLoss: L.filter((c) => c.L < 0).length };
  }
  function groupCounts(rows) { const m = {}; GROUPS.forEach((g) => (m[g.key] = 0)); rows.forEach((c) => { if (c.g) m[c.g]++; }); return m; }

  // ---------- generic UI pieces ----------
  function kpi(label, value, foot, good) {
    const d = el('div', 'kpi'); d.appendChild(el('p', 'kpi-label', label));
    d.appendChild(el('p', 'kpi-value' + (good ? ' good' : ''), value));
    if (foot) d.appendChild(el('p', 'kpi-foot', foot));
    return d;
  }
  function headline(node, n, rate, what) {
    clear(node);
    if (!n) { node.textContent = 'No calls in this period.'; return; }
    node.append(fmtInt(n) + ' ' + what + '. ');
    const em = el('em', null, pct(rate)); node.appendChild(em);
    node.append(' of them made money.');
  }
  function daysText(d) { if (d == null) return '—'; if (d >= 60) return (d / 30.4).toFixed(1) + ' months'; return Math.round(d) + (Math.round(d) === 1 ? ' day' : ' days'); }

  function renderKpis(node, m, { months = false } = {}) {
    clear(node);
    node.appendChild(kpi('Calls given', fmtInt(m.n), state.fy === 'ALL' ? 'Jul 2021 to Nov 2026' : FY_LABEL[state.fy][2]));
    node.appendChild(kpi('Made money', pct(m.rate), fmtInt(m.conv) + ' of ' + fmtInt(m.n) + ' calls', true));
    node.appendChild(kpi('Hit their target', pct(m.hitRate), fmtInt(m.hit) + ' of ' + fmtInt(m.withT) + ' calls'));
    node.appendChild(kpi('Typical time to target', daysText(m.medDays), 'Median'));
  }

  function renderLakh(node, m, who) {
    clear(node);
    const t = el('h2', 'card-title', 'The ₹1 lakh test'); node.appendChild(t);
    node.appendChild(el('p', 'card-note', 'If you had put ₹1 lakh into every ' + (who ? 'one of ' + who + "'s calls" : 'call') + ' in this period, one call at a time.'));
    if (!m.lN) { node.appendChild(el('p', 'lakh-line', 'No calls to test in this period.')); return; }
    node.appendChild(el('p', 'lakh-big' + (m.lTotal < 0 ? ' neg' : ''), rupees(m.lTotal)));
    node.appendChild(el('p', 'lakh-line', 'Total gain across ' + fmtInt(m.lN) + ' calls, before costs.'));
    const st = el('div', 'lakh-stats');
    const add = (l, v) => { const w = el('div'); w.appendChild(el('p', 'l', l)); w.appendChild(el('p', 'v', v)); st.appendChild(w); };
    add('Average per call', rupees(m.lAvg * 1000)); st.firstChild.lastChild.appendChild(el('span', 'pctx', ' (' + signed(m.lAvg) + ')'));
    add('Calls with a gain', fmtInt(m.lWin));
    add('Calls with a loss', fmtInt(m.lLoss));
    node.appendChild(st);
    node.appendChild(el('p', 'fine', 'Before brokerage, taxes and MTF interest. Where profit was booked without a price, a 2% gain is assumed. Full method under How we measure.'));
  }

  // ---------- charts ----------
  const baseText = { fontFamily: 'Inter, system-ui, sans-serif', color: C.muted };
  const tooltipStyle = { confine: true, backgroundColor: '#fff', borderColor: '#e7e9ee', borderWidth: 1, padding: [8, 10], textStyle: { color: C.ink, fontSize: 12.5, fontFamily: 'Inter, system-ui, sans-serif' }, extraCssText: 'box-shadow:0 8px 24px rgba(15,27,45,.12);border-radius:10px;' };
  function chart(id) {
    const node = document.getElementById(id); if (!node || !window.echarts) return null;
    if (!charts[id] || charts[id].getDom() !== node) charts[id] = echarts.init(node, null, { renderer: 'svg' });
    return charts[id];
  }
  function donut(id, legendId, rows) {
    const g = groupCounts(rows); const total = rows.length; const ch = chart(id);
    const legend = clear(document.getElementById(legendId));
    const data = GROUPS.map((x) => ({ name: x.label, value: g[x.key], itemStyle: { color: x.color } }));
    GROUPS.forEach((x) => {
      const li = el('li'); const i = el('i'); i.style.background = x.color; li.appendChild(i);
      li.appendChild(el('span', null, x.label));
      const b = el('b', null, fmtInt(g[x.key])); const p = el('span', 'pct', total ? pct(g[x.key] / total) : '—'); b.appendChild(p); li.appendChild(b);
      legend.appendChild(li);
    });
    if (!ch) return;
    const made = g['Target hit'] + g['Booked in profit'] + g['Rose 2% or more'];
    ch.setOption({
      animationDuration: 500, textStyle: baseText,
      tooltip: Object.assign({ trigger: 'item', formatter: (p) => p.name + '<br><b>' + fmtInt(p.value) + '</b> calls · ' + p.percent.toFixed(0) + '%' }, tooltipStyle),
      title: { text: total ? pct(made / total) : '—', subtext: 'made money', left: 'center', top: '38%', textStyle: { fontSize: 22, fontWeight: 650, color: C.ink, fontFamily: 'Inter' }, subtextStyle: { fontSize: 12, color: C.muted, fontFamily: 'Inter' }, itemGap: 2 },
      series: [{ type: 'pie', radius: ['62%', '86%'], avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false }, padAngle: 1.5, itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 }, emphasis: { scale: true, scaleSize: 4 }, data }],
    }, true);
  }

  function byPeriod(rows) {
    // ALL -> by FY; one FY -> by month
    if (state.fy === 'ALL') return FY.map((f) => ({ key: f, label: f, rows: rows.filter((c) => c.fy === f) }));
    const months = [...new Set(rows.map((c) => c.d.slice(0, 7)))].sort();
    return months.map((m) => ({ key: m, label: MONTHS[+m.slice(5) - 1] + ' ' + m.slice(2, 4), rows: rows.filter((c) => c.d.startsWith(m)) }));
  }

  function rateChart(id, rows) {
    const ch = chart(id); if (!ch) return;
    const P = byPeriod(rows);
    const vals = P.map((p) => { const m = metrics(p.rows); return { value: m.n ? +(m.rate * 100).toFixed(1) : null, n: m.n, conv: m.conv }; });
    ch.setOption({
      animationDuration: 500, textStyle: baseText, grid: { left: 8, right: 8, top: 24, bottom: 8, containLabel: true },
      tooltip: Object.assign({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(30,58,95,.05)' } },
        formatter: (ps) => { const p = ps[0]; const v = vals[p.dataIndex]; return p.axisValue + '<br><b>' + (v.value == null ? '—' : v.value.toFixed(0) + '%') + '</b> made money<br>' + fmtInt(v.conv) + ' of ' + fmtInt(v.n) + ' calls'; } }, tooltipStyle),
      xAxis: { type: 'category', data: P.map((p) => p.label), axisLine: { lineStyle: { color: '#e7e9ee' } }, axisTick: { show: false }, axisLabel: { color: C.muted, fontSize: 12, hideOverlap: true, interval: P.length <= 6 ? 0 : 'auto' } },
      yAxis: { type: 'value', min: 0, max: 100, interval: 25, axisLabel: { formatter: '{value}%', color: '#9aa3af', fontSize: 11 }, splitLine: { lineStyle: { color: C.line } } },
      series: [{ type: 'bar', data: vals.map((v) => v.value), barMaxWidth: 42, itemStyle: { color: C.green, borderRadius: [6, 6, 0, 0] },
        label: { show: P.length <= 8 || window.innerWidth > 640, position: 'top', formatter: (p) => p.value == null ? '' : Math.round(p.value) + '%', color: C.ink, fontSize: window.innerWidth > 640 ? 12 : 10.5, fontWeight: 600 } }],
    }, true);
  }

  function callsChart(id, rows) {
    const ch = chart(id); if (!ch) return;
    const P = byPeriod(rows);
    const given = P.map((p) => p.rows.length); const made = P.map((p) => p.rows.filter((c) => c.c === 'Yes').length);
    ch.setOption({
      animationDuration: 500, textStyle: baseText, grid: { left: 8, right: 8, top: 36, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: C.muted, fontSize: 12 }, data: ['Calls given', 'Made money'] },
      tooltip: Object.assign({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(30,58,95,.05)' } },
        formatter: (ps) => { const i = ps[0].dataIndex; return P[i].label + '<br>Calls given <b>' + given[i] + '</b><br>Made money <b>' + made[i] + '</b> (' + (given[i] ? Math.round(made[i] / given[i] * 100) : 0) + '%)'; } }, tooltipStyle),
      xAxis: { type: 'category', data: P.map((p) => p.label), axisLine: { lineStyle: { color: '#e7e9ee' } }, axisTick: { show: false }, axisLabel: { color: C.muted, fontSize: 11.5, hideOverlap: true } },
      yAxis: { type: 'value', axisLabel: { color: '#9aa3af', fontSize: 11 }, splitLine: { lineStyle: { color: C.line } }, minInterval: 1 },
      series: [
        { name: 'Calls given', type: 'bar', data: given, barMaxWidth: 26, barGap: '15%', itemStyle: { color: '#c9d3e1', borderRadius: [5, 5, 0, 0] } },
        { name: 'Made money', type: 'bar', data: made, barMaxWidth: 26, itemStyle: { color: C.green2, borderRadius: [5, 5, 0, 0] } },
      ],
    }, true);
  }

  // ---------- small blocks ----------
  function barRow(name, valueNode, parts) {
    const r = el('div', 'row'); r.appendChild(el('span', 'name', name));
    const v = el('span', 'val'); v.appendChild(valueNode); r.appendChild(v);
    const b = el('div', 'bar'); parts.forEach(([w, cls]) => { const i = el('i', cls); i.style.width = (w * 100).toFixed(2) + '%'; b.appendChild(i); });
    r.appendChild(b); return r;
  }
  function valText(a, b) { const s = document.createDocumentFragment(); const x = el('b', null, a); s.appendChild(x); s.append(' ' + b); return s; }

  function sectorRows(node, rows, limit = 8) {
    clear(node); if (small()) limit = 6;
    const m = {}; rows.forEach((c) => { (m[c.sec] = m[c.sec] || []).push(c); });
    const list = Object.entries(m).filter(([k]) => k && k !== 'Other').map(([k, v]) => ({ k, n: v.length, y: v.filter((c) => c.c === 'Yes').length }))
      .sort((a, b) => b.n - a.n).slice(0, limit);
    if (!list.length) { node.appendChild(el('p', 'card-note', 'No calls in this period.')); return; }
    const max = list[0].n;
    list.forEach((s) => node.appendChild(barRow(s.k, valText(Math.round(s.y / s.n * 100) + '%', 'of ' + s.n + ' calls'), [[s.y / max, 'g'], [(s.n - s.y) / max, 'r']])));
  }
  function stockRows(node, rows, limit = 8) {
    clear(node); if (small()) limit = 6;
    const m = {}; rows.forEach((c) => { const k = c.s; (m[k] = m[k] || []).push(c); });
    const list = Object.entries(m).map(([k, v]) => ({ k, n: v.length, y: v.filter((c) => c.c === 'Yes').length })).filter((s) => s.n >= 2)
      .sort((a, b) => b.n - a.n || b.y - a.y).slice(0, limit);
    if (!list.length) { node.appendChild(el('p', 'card-note', 'No stock was called more than once in this period.')); return; }
    const max = list[0].n;
    list.forEach((s) => node.appendChild(barRow(s.k, valText(s.n + ' calls', '· ' + Math.round(s.y / s.n * 100) + '% made money'), [[s.y / max, 'g'], [(s.n - s.y) / max, 'r']])));
  }

  // ---------- pages ----------
  function renderOverview() {
    const rows = sel(); const m = metrics(rows);
    $('#ov-period').textContent = periodText();
    headline($('#ov-title'), m.n, m.rate, 'calls');
    const r = metrics(sel({ who: 'Raghav' })), y = metrics(sel({ who: 'Mayur' }));
    const parts = [];
    if (r.n) parts.push('Raghav ' + pct(r.rate) + ' of ' + fmtInt(r.n) + ' calls');
    if (y.n) parts.push('Mayur ' + pct(y.rate) + ' of ' + fmtInt(y.n) + ' calls');
    $('#ov-sub').textContent = parts.join(' · ') + '.';
    renderKpis($('#ov-kpis'), m);
    renderLakh($('#ov-lakh'), m);
    donut('ov-donut', 'ov-donut-legend', rows);
    $('#ov-trend-title').textContent = state.fy === 'ALL' ? 'Success rate by year' : 'Success rate by month';
    $('#ov-trend-note').textContent = state.fy === 'ALL' ? 'Share of calls that made money in each financial year.' : 'Share of calls that made money in each month of ' + FY_LABEL[state.fy][0] + '.';
    rateChart('ov-trend', rows);
    // market context
    const mk = clear($('#ov-market')); const N = state.data.meta.nifty;
    if (state.fy === 'ALL') {
      mk.appendChild(el('span', 'mk-label', 'Nifty in the same year'));
      const g = el('div', 'mk-grid');
      FY.forEach((f) => { const ch = el('span', 'chip'); ch.append(f + ' '); ch.appendChild(el('b', N[f].pct >= 0 ? 'up' : 'dn', signed(N[f].pct))); g.appendChild(ch); });
      mk.appendChild(g);
    } else {
      const f = state.fy; const ch = el('span', 'chip');
      ch.append('Nifty in ' + FY_LABEL[f][0] + ' '); ch.appendChild(el('b', N[f].pct >= 0 ? 'up' : 'dn', signed(N[f].pct)));
      ch.append(' · our calls made money ' + pct(metrics(sel({ fy: f })).rate)); mk.appendChild(ch);
    }
    // consistency (months with a net gain in the ₹1 lakh test)
    const cons = clear($('#ov-consistency'));
    const months = [...new Set(rows.map((c) => c.d.slice(0, 7)))].sort();
    const stat = months.map((mo) => { const L = rows.filter((c) => c.d.startsWith(mo) && c.L != null); return { mo, s: L.reduce((a, c) => a + c.L, 0), n: L.length }; }).filter((x) => x.n);
    const pos = stat.filter((x) => x.s > 0).length;
    const txt = el('div', 'ctext');
    const big = el('p', 'big'); big.append('Gained money in '); big.appendChild(el('span', 'num', fmtInt(pos))); big.append(' of ' + fmtInt(stat.length) + ' months'); txt.appendChild(big);
    txt.appendChild(el('p', 'card-note', 'Each square is a month. Green means the ₹1 lakh test made money that month, red means it lost.'));
    const sq = el('div', 'months');
    stat.forEach((x) => { const s = el('span', x.s > 0 ? 'p' : 'n'); s.title = MONTHS[+x.mo.slice(5) - 1] + ' ' + x.mo.slice(0, 4) + ': ' + rupees(x.s * 1000); sq.appendChild(s); });
    txt.appendChild(sq); cons.appendChild(txt);
  }

  function renderRaghav() {
    const rows = sel({ who: 'Raghav' }); const m = metrics(rows);
    headline($('#rg-title'), m.n, m.rate, 'calls');
    renderKpis($('#rg-kpis'), m);
    renderLakh($('#rg-lakh'), m, 'Raghav');
    donut('rg-donut', 'rg-donut-legend', rows);
    $('#rg-month-title').textContent = state.fy === 'ALL' ? 'Year by year' : 'Month by month';
    callsChart('rg-month', rows);
    sectorRows($('#rg-sectors'), rows);
    stockRows($('#rg-stocks'), rows);
  }

  function renderMayur() {
    const rows = sel({ who: 'Mayur' }); const m = metrics(rows);
    const P = preds(); const judged = P.filter((p) => ['Correct', 'Partly correct', 'Wrong'].includes(p.v));
    const ok = judged.filter((p) => p.v !== 'Wrong').length;
    const t = clear($('#my-title'));
    if (m.n) { headline(t, m.n, m.rate, 'stock calls'); }
    else if (judged.length) { t.append(fmtInt(judged.length) + ' market and IPO views. '); t.appendChild(el('em', null, pct(ok / judged.length))); t.append(' came true.'); }
    else t.textContent = 'No calls in this period.';
    renderKpis($('#my-kpis'), m);
    // predictions
    const big = clear($('#my-pred-big'));
    big.appendChild(el('b', null, judged.length ? pct(ok / judged.length) : '—'));
    big.appendChild(el('span', null, judged.length ? 'came true · ' + fmtInt(ok) + ' of ' + fmtInt(judged.length) + ' views that could be judged' : 'No views to judge in this period'));
    const cats = clear($('#my-pred-cats'));
    [['Market/Nifty', 'Market and Nifty'], ['IPO', 'IPOs'], ['Stock view', 'Stock views'], ['Macro/events', 'Economy and events']].forEach(([k, lab]) => {
      const J = judged.filter((p) => p.cat === k); if (!J.length) return;
      const c = J.filter((p) => p.v === 'Correct').length, pa = J.filter((p) => p.v === 'Partly correct').length, w = J.length - c - pa;
      cats.appendChild(barRow(lab, valText(Math.round((c + pa) / J.length * 100) + '%', 'of ' + J.length), [[c / J.length, 'g'], [pa / J.length, 'a'], [w / J.length, 'r']]));
    });
    if (cats.childNodes.length) {
      const lg = el('p', 'fine keyline');
      [['g', 'Correct'], ['a', 'Partly correct'], ['r', 'Wrong']].forEach(([k, t]) => { const i = el('i', 'kdot ' + k); lg.appendChild(i); lg.append(t + '   '); });
      cats.appendChild(lg);
    }
    // donut / empty
    const dw = $('#my-donut').parentElement;
    if (m.n) { dw.hidden = false; donut('my-donut', 'my-donut-legend', rows); } else { dw.hidden = true; }
    const note = dw.parentElement.querySelector('.empty-note');
    if (!m.n && !note) { const p = el('p', 'card-note empty-note', 'No stock calls in this period. Views are shown on the left.'); dw.parentElement.appendChild(p); }
    if (m.n && note) note.remove();
    // notable
    const nl = clear($('#my-notable'));
    const corr = P.filter((p) => p.v === 'Correct' && p.cat !== 'Macro/events').sort((a, b) => b.d.localeCompare(a.d)).slice(0, small() ? 3 : 5);
    if (!corr.length) nl.appendChild(el('li', null, 'No correct views to show in this period.'));
    corr.forEach((p) => {
      const li = el('li'); const tt = el('p', 't'); tt.appendChild(el('span', 'tag ok', 'Came true')); tt.append(p.p); li.appendChild(tt);
      li.appendChild(el('p', 'm', dateText(p.d) + ' · ' + p.ev)); nl.appendChild(li);
    });
    renderLakh($('#my-lakh'), m, 'Mayur');
    stockRows($('#my-stocks'), rows);
    sectorRows($('#my-sectors'), rows, 10);
  }

  // ---------- all calls ----------
  function callResultTag(c) {
    if (c.c === 'Yes') return el('span', 'tag ok', 'Made money');
    if (c.g === 'Exited at buying price') return el('span', 'tag part', 'No profit, no loss');
    if (c.c === 'No') return el('span', 'tag no', 'Did not make money');
    return el('span', 'tag na', 'Not counted');
  }
  function loadDetail() {
    if (state.detail) return Promise.resolve(state.detail);
    return fetch('data/detail.json').then((r) => r.json()).then((d) => (state.detail = d));
  }
  function renderCalls() {
    const q = $('#cl-q').value.trim().toLowerCase(); const who = $('#cl-who').value; const fy = $('#cl-fy').value; const res = $('#cl-res').value;
    const all = state.data.calls.map((c, i) => [c, i]).filter(([c]) => (!q || c.s.toLowerCase().includes(q)) && (!who || c.a === who) && (!fy || c.fy === fy) && (!res || c.c === res));
    all.sort((a, b) => b[0].d.localeCompare(a[0].d));
    $('#cl-count').textContent = fmtInt(all.length) + (all.length === 1 ? ' call' : ' calls');
    const list = clear($('#cl-list'));
    all.slice(0, state.shown).forEach(([c, i]) => {
      const card = el('div', 'call');
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
      const s1 = el('div', 's1'); s1.appendChild(el('div', 'stock', c.s)); s1.appendChild(el('div', 'meta', dateText(c.d) + ' · ' + c.a + (c.st ? ' · ' + c.st : '')));
      const lv = el('div', 'lv');
      const bits = [];
      if (c.e != null) bits.push(['Entry ', fmtNum(c.e)]); if (c.t) bits.push(['Target ', c.t]); if (c.sl != null) bits.push(['SL ', fmtNum(c.sl)]);
      bits.forEach(([k, v], j) => { if (j) lv.append(' · '); lv.appendChild(el('span', null, k)); lv.append(v); });
      const rs = el('div', 'res'); rs.appendChild(callResultTag(c)); rs.appendChild(el('span', 'rtext', c.x || resultText(c.r)));
      b.appendChild(s1); b.appendChild(lv); b.appendChild(rs); card.appendChild(b);
      const body = el('div', 'body'); body.hidden = true; card.appendChild(body);
      b.addEventListener('click', () => {
        const open = body.hidden; body.hidden = !open; b.setAttribute('aria-expanded', String(open));
        if (open && !body.childNodes.length) {
          body.appendChild(el('p', null, 'Loading…'));
          loadDetail().then((d) => {
            clear(body); const det = d[i] || {};
            const p1 = el('p'); p1.appendChild(el('span', 'lbl', 'Result')); p1.append(resultText(c.r) + (c.ret != null ? ' · return ' + signed(c.ret) : '') + (c.dy != null ? ' · ' + c.dy + ' days' : '')); body.appendChild(p1);
            if (det.m) { const p2 = el('div'); p2.appendChild(el('span', 'lbl', 'Original message')); p2.appendChild(el('div', 'msg', det.m)); body.appendChild(p2); }
            if (det.n) { const p3 = el('p'); p3.appendChild(el('span', 'lbl', 'How it was judged')); p3.append(det.n); body.appendChild(p3); }
            if (c.Lh) { const p4 = el('p'); p4.appendChild(el('span', 'lbl', 'In the ₹1 lakh test')); p4.append(signed(c.L) + ' · ' + c.Lh); body.appendChild(p4); }
          }).catch(() => { clear(body); body.appendChild(el('p', null, 'Could not load the details. Please try again.')); });
        }
      });
      list.appendChild(card);
    });
    $('#cl-more').hidden = all.length <= state.shown;
  }
  function fmtNum(v) { return Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }

  // ---------- routing ----------
  const PAGES = ['overview', 'raghav', 'mayur', 'calls', 'clients'];
  function render() {
    document.querySelectorAll('.page').forEach((p) => { p.hidden = p.id !== 'page-' + state.page; });
    document.querySelectorAll('.tabs a').forEach((a) => { if (a.dataset.page === state.page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#yearbar').hidden = !['overview', 'raghav', 'mayur'].includes(state.page);
    document.querySelectorAll('#yearseg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.fy === state.fy)));
    const ysel = $('#yearsel'); if (ysel) ysel.value = state.fy;
    if (!state.data) return;
    if (state.page === 'overview') renderOverview();
    else if (state.page === 'raghav') renderRaghav();
    else if (state.page === 'mayur') renderMayur();
    else if (state.page === 'calls') renderCalls();
    requestAnimationFrame(() => Object.values(charts).forEach((c) => c && c.resize()));
  }
  function fromHash() {
    const h = (location.hash || '#overview').slice(1).split('?')[0];
    state.page = PAGES.includes(h) ? h : 'overview';
    render(); window.scrollTo({ top: 0 });
  }

  // ---------- init ----------
  function buildYearBar() {
    const seg = $('#yearseg');
    [['ALL', 'All time', 'Jul 21 – Nov 26']].concat(FY.map((f) => [f, f, FY_LABEL[f][2]])).forEach(([k, a, b]) => {
      const bt = el('button'); bt.type = 'button'; bt.setAttribute('role', 'tab'); bt.dataset.fy = k;
      bt.append(a); bt.appendChild(el('small', null, b));
      bt.addEventListener('click', () => { state.fy = k; render(); });
      seg.appendChild(bt);
    });
    const ys = $('#yearsel');
    ys.appendChild(new Option('All time · Jul 2021 to Nov 2026', 'ALL'));
    FY.forEach((f) => ys.appendChild(new Option(FY_LABEL[f][0] + ' · ' + FY_LABEL[f][1], f)));
    ys.addEventListener('change', () => { state.fy = ys.value; render(); });
    const fsel = $('#cl-fy'); fsel.appendChild(new Option('All years', ''));
    FY.forEach((f) => fsel.appendChild(new Option(FY_LABEL[f][0], f)));
  }
  function syncTop() { const t = document.querySelector('.top'); if (t) document.documentElement.style.setProperty('--top-h', t.getBoundingClientRect().height + 'px'); }
  function init() {
    syncTop(); window.addEventListener('resize', syncTop); if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncTop);
    buildYearBar();
    ['cl-q', 'cl-who', 'cl-fy', 'cl-res'].forEach((id) => $('#' + id).addEventListener(id === 'cl-q' ? 'input' : 'change', () => { state.shown = small() ? 20 : 40; renderCalls(); }));
    $('#cl-more').addEventListener('click', () => { state.shown += small() ? 20 : 40; renderCalls(); });
    window.addEventListener('hashchange', fromHash);
    let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 120); });
    fetch('data/data.json').then((r) => r.json()).then((d) => {
      state.data = d;
      const u = d.meta.updated.split('-');
      $('#updated').textContent = 'Data updated ' + (+u[2]) + ' ' + MONTHS[+u[1] - 1] + ' ' + u[0] + '. Covers ' + d.meta.period + '.';
      fromHash();
    }).catch(() => { $('#main').prepend(el('p', 'card-note', 'The data could not be loaded. Please refresh the page.')); });
    fromHash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
