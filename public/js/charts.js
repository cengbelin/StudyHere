/* Bağımlılıksız SVG grafikler: çizgi (net takibi) ve sütun (günlük soru). */
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r1 = n => Math.round(n * 10) / 10;

  function niceMax(v) {
    if (v <= 0) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }

  // points: [{label, value, title}] ; target: sayı | null ; max: sabit üst sınır (ör. soru sayısı)
  function line({ points, target = null, max = null, height = 220, unit = 'net', cls = '' }) {
    const W = 640, H = height, L = 44, R = 18, Tp = 16, Bt = 34;
    if (!points.length) return `<div class="chart-empty">Henüz veri yok. İlk denemeni ekleyince grafik burada çizilir.</div>`;
    const vals = points.map(p => p.value).concat(target != null ? [target] : []);
    const top = max != null ? max : niceMax(Math.max(...vals) * 1.1);
    const lo = Math.min(0, ...points.map(p => p.value));
    const x = i => points.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (points.length - 1);
    const y = v => Tp + (H - Tp - Bt) * (1 - (v - lo) / (top - lo || 1));
    let g = '';
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const v = lo + (top - lo) * i / ticks;
      g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${r1(v)}</text>`;
    }
    const step = Math.max(1, Math.ceil(points.length / 8));
    points.forEach((p, i) => { if (i % step === 0 || i === points.length - 1) g += `<text class="axis" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(p.label)}</text>`; });
    if (target != null) g += `<line class="target" x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}"/><text class="target-l" x="${W - R}" y="${y(target) - 6}" text-anchor="end">hedef ${r1(target)}</text>`;
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
    const area = path + `L${x(points.length - 1).toFixed(1)},${y(lo)}L${x(0).toFixed(1)},${y(lo)}Z`;
    g += `<path class="area" d="${area}"/><path class="ln" d="${path}"/>`;
    points.forEach((p, i) => {
      const last = i === points.length - 1;
      g += `<circle class="${last ? 'pt last' : 'pt'}" cx="${x(i)}" cy="${y(p.value)}" r="${last ? 5 : 3.5}"><title>${esc(p.title || p.label)}: ${r1(p.value)} ${unit}</title></circle>`;
    });
    const lp = points[points.length - 1];
    g += `<text class="val" x="${Math.min(x(points.length - 1), W - R - 4)}" y="${y(lp.value) - 10}" text-anchor="${points.length > 1 ? 'end' : 'middle'}">${r1(lp.value)}</text>`;
    return `<svg class="chart ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik">${g}</svg>`;
  }

  // bars: [{label, value, target, title, current}]
  function bars({ bars, height = 200, unit = 'soru' }) {
    const W = 640, H = height, L = 40, R = 12, Tp = 14, Bt = 30;
    if (!bars.length) return '<div class="chart-empty">Veri yok.</div>';
    const top = niceMax(Math.max(10, ...bars.map(b => Math.max(b.value, b.target || 0))) * 1.08);
    const bw = (W - L - R) / bars.length;
    const y = v => Tp + (H - Tp - Bt) * (1 - v / top);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = top * i / 4; g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
    const step = Math.max(1, Math.ceil(bars.length / 16));
    bars.forEach((b, i) => {
      const x0 = L + i * bw + bw * 0.16, w = bw * 0.68;
      const hit = b.target && b.value >= b.target;
      if (b.target) g += `<rect class="bar-t" x="${x0}" y="${y(b.target)}" width="${w}" height="${y(0) - y(b.target)}" rx="3"/>`;
      if (b.value > 0) g += `<rect class="bar ${hit ? 'hit' : ''} ${b.current ? 'cur' : ''}" x="${x0}" y="${y(b.value)}" width="${w}" height="${Math.max(1, y(0) - y(b.value))}" rx="3"><title>${esc(b.title || b.label)}: ${b.value}${b.target ? ' / ' + b.target : ''} ${unit}</title></rect>`;
      if (i % step === 0) g += `<text class="axis" x="${x0 + w / 2}" y="${H - 10}" text-anchor="middle">${esc(b.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sütun grafik">${g}</svg>`;
  }

  // İlerleme halkası: pct 0..1
  function ring({ pct, label, sub, size = 92, cls = '' }) {
    const r = 38, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
    return `<svg class="ring ${cls}" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(label || '')}">
      <circle class="ring-bg" cx="50" cy="50" r="${r}"/>
      <circle class="ring-fg" cx="50" cy="50" r="${r}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>
      <text class="ring-t" x="50" y="${sub ? 50 : 56}" text-anchor="middle">${esc(label)}</text>${sub ? `<text class="ring-s" x="50" y="66" text-anchor="middle">${esc(sub)}</text>` : ''}</svg>`;
  }
  // Halka dilim grafiği: segments [{label, value, cls}]
  function donut({ segments, center, sub }) {
    const total = segments.reduce((a, s) => a + s.value, 0);
    if (!total) return '<div class="chart-empty">Bu aralıkta soru girilmedi.</div>';
    const r = 40, c = 2 * Math.PI * r;
    let off = 0, arcs = '';
    for (const s of segments) {
      if (!s.value) continue;
      const len = c * s.value / total;
      arcs += `<circle class="dn c-${s.cls}" cx="60" cy="60" r="${r}" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"><title>${esc(s.label)}: ${s.value}</title></circle>`;
      off += len;
    }
    const legend = segments.filter(s => s.value).map(s => `<li class="c-${s.cls}"><i></i>${esc(s.label)}<b>${s.value}</b><em>%${Math.round(s.value / total * 100)}</em></li>`).join('');
    return `<div class="donut"><svg viewBox="0 0 120 120" role="img" aria-label="Ders dağılımı">${arcs}<text class="ring-t" x="60" y="60" text-anchor="middle">${esc(center != null ? center : total)}</text><text class="ring-s" x="60" y="76" text-anchor="middle">${esc(sub || 'soru')}</text></svg><ul>${legend}</ul></div>`;
  }

  window.YKSCharts = { line, bars, ring, donut };
})();
