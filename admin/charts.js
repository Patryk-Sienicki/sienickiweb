
window.SWC = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PAL = ['#3b5bff', '#8b5cf6', '#06b6d4', '#f59e0b', '#ec4899', '#10b981', '#a3a8c3', '#ef4444', '#84cc16', '#0ea5e9'];
  const nf = (n, d = 0) => Number(n || 0).toLocaleString('pl-PL', { maximumFractionDigits: d, minimumFractionDigits: d });
  const observers = new WeakMap();
  function onResize(el, draw) {
    if (observers.has(el)) observers.get(el).disconnect();
    const ro = new ResizeObserver(() => draw()); ro.observe(el); observers.set(el, ro); draw();
  }
  function niceMax(v) { if (v <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

  function line(el, o) {
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight || 260, P = { l: 40, r: 12, t: 14, b: 26 };
      const n = o.labels.length, all = o.series.flatMap(s => s.data);
      const max = niceMax(Math.max(1, ...all)), iw = W - P.l - P.r, ih = H - P.t - P.b;
      const x = i => P.l + (n <= 1 ? iw / 2 : i * iw / (n - 1)), y = v => P.t + ih - v / max * ih;
      let g = '';
      for (let k = 0; k <= 4; k++) { const v = max * k / 4, yy = y(v); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" class="gl"/><text x="${P.l - 8}" y="${yy + 4}" class="ax" text-anchor="end">${nf(v, v % 1 ? 1 : 0)}</text>`; }
      const step = Math.max(1, Math.ceil(n / (W < 520 ? 5 : 10)));
      o.labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${esc(l)}</text>`; });
      o.series.forEach((s, si) => {
        const c = s.color || PAL[si], pts = s.data.map((v, i) => [x(i), y(v)]);
        const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
        if (s.area) g += `<path d="${d}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="url(#ga${si})" opacity=".9"/><defs><linearGradient id="ga${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`;
        g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${s.dash ? 1.6 : 2.4}" ${s.dash ? 'stroke-dasharray="5 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      });
      g += `<line class="hx" x1="0" x2="0" y1="${P.t}" y2="${P.t + ih}" visibility="hidden"/>` + o.series.map((s, si) => `<circle class="hp" data-s="${si}" r="4.5" fill="${s.color || PAL[si]}" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>`).join('');
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart">${g}<rect x="${P.l}" y="${P.t}" width="${iw}" height="${ih}" fill="transparent" class="hit"/></svg><div class="tip" hidden></div>`;
      const svg = el.querySelector('svg'), tip = el.querySelector('.tip');
      const move = ev => {
        const r = svg.getBoundingClientRect(), mx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
        const i = Math.max(0, Math.min(n - 1, Math.round((mx - P.l) / (iw / Math.max(1, n - 1)))));
        const hx = svg.querySelector('.hx'); hx.setAttribute('x1', x(i)); hx.setAttribute('x2', x(i)); hx.setAttribute('visibility', 'visible');
        svg.querySelectorAll('.hp').forEach(c => { const s = o.series[+c.dataset.s]; c.setAttribute('cx', x(i)); c.setAttribute('cy', y(s.data[i])); c.setAttribute('visibility', 'visible'); });
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(o.tipLabels ? o.tipLabels[i] : o.labels[i])}</b>` + o.series.map((s, si) => `<span><i style="background:${s.color || PAL[si]}"></i>${esc(s.name)}<em>${(o.fmt || nf)(s.data[i])}</em></span>`).join('');
        const tx = Math.min(W - tip.offsetWidth - 4, Math.max(4, x(i) + 12 + (x(i) > W * .6 ? -tip.offsetWidth - 24 : 0)));
        tip.style.left = tx + 'px'; tip.style.top = P.t + 'px';
      };
      const leave = () => { tip.hidden = true; svg.querySelectorAll('.hx,.hp').forEach(e => e.setAttribute('visibility', 'hidden')); };
      svg.addEventListener('mousemove', move); svg.addEventListener('touchmove', move, { passive: true }); svg.addEventListener('mouseleave', leave);
    };
    onResize(el, draw);
  }

  function cols(el, o) {
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight || 220, P = { l: 46, r: 8, t: 12, b: 26 };
      const n = o.values.length, max = niceMax(Math.max(1, ...o.values, o.limit || 0)), iw = W - P.l - P.r, ih = H - P.t - P.b, bw = iw / n;
      const y = v => P.t + ih - v / max * ih;
      let g = '';
      for (let k = 0; k <= 4; k++) { const v = max * k / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${P.l - 8}" y="${y(v) + 4}" class="ax" text-anchor="end">${nf(v)}</text>`; }
      o.values.forEach((v, i) => {
        const bx = P.l + i * bw + bw * .18, w = bw * .64, c = (o.colors && o.colors[i]) || o.color || PAL[0];
        g += `<rect x="${bx}" y="${y(v)}" width="${w}" height="${Math.max(0, P.t + ih - y(v))}" rx="${Math.min(6, w / 3)}" fill="${c}"><title>${esc(o.labels[i])}: ${(o.fmt || nf)(v)}</title></rect>`;
        g += `<text x="${bx + w / 2}" y="${H - 6}" class="ax" text-anchor="middle">${esc(o.labels[i])}</text>`;
      });
      if (o.limit) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(o.limit)}" y2="${y(o.limit)}" stroke="#ef4444" stroke-dasharray="6 5" stroke-width="1.6"/><text x="${W - P.r}" y="${y(o.limit) - 6}" class="ax" text-anchor="end" fill="#ef4444">${esc(o.limitLabel || 'limit')}</text>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart">${g}</svg>`;
    };
    onResize(el, draw);
  }

  function donut(items, o = {}) {
    const tot = items.reduce((a, b) => a + b.value, 0) || 1, R = 54, C = 2 * Math.PI * R;
    let off = 0;
    const arcs = items.map((it, i) => {
      const len = it.value / tot * C, c = it.color || PAL[i % PAL.length];
      const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${c}" stroke-width="18" stroke-dasharray="${Math.max(0, len - 1.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${esc(it.label)}: ${nf(it.value)}</title></circle>`;
      off += len; return s;
    }).join('');
    return `<div class="donut"><svg viewBox="0 0 140 140" width="140" height="140"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--bg2)" stroke-width="18"/>${arcs}<text x="70" y="66" text-anchor="middle" class="dn-v">${esc(o.center != null ? o.center : nf(tot))}</text><text x="70" y="86" text-anchor="middle" class="dn-l">${esc(o.centerLabel || 'razem')}</text></svg>
      <ul>${items.map((it, i) => `<li><i style="background:${it.color || PAL[i % PAL.length]}"></i><span>${esc(it.label)}</span><b>${nf(it.value / tot * 100, 1)}%</b></li>`).join('')}</ul></div>`;
  }

  function bars(items, o = {}) {
    if (!items.length) return `<p class="muted-s">${esc(o.empty || 'Brak danych w tym okresie')}</p>`;
    const max = Math.max(...items.map(i => i.value), 1), tot = o.total || items.reduce((a, b) => a + b.value, 0) || 1;
    return `<div class="hbars">${items.slice(0, o.limit || 10).map((it, i) => `<div class="hb"><div class="hb-f" style="width:${it.value / max * 100}%;${o.color ? `background:${o.color}` : ''}"></div><span class="hb-l">${it.icon || ''}${esc(it.label)}</span><span class="hb-v">${(o.fmt || nf)(it.value)}${o.pct !== false ? `<small>${nf(it.value / tot * 100, 1)}%</small>` : ''}</span></div>`).join('')}</div>`;
  }

  function spark(vals, color = '#3b5bff') {
    if (!vals.length) return '';
    const W = 120, H = 34, max = Math.max(1, ...vals), n = vals.length;
    const pts = vals.map((v, i) => [(n === 1 ? W / 2 : i * W / (n - 1)).toFixed(1), (H - 3 - v / max * (H - 6)).toFixed(1)]);
    const d = 'M' + pts.map(p => p.join(' ')).join('L');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}L${W} ${H}L0 ${H}Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function heat(m) {
    const days = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], max = Math.max(1, ...m.flat());
    return `<div class="heat"><div class="hh"><span></span>${Array.from({ length: 24 }, (_, h) => `<span>${h % 3 === 0 ? h : ''}</span>`).join('')}</div>${m.map((row, d) => `<div class="hr"><span>${days[d]}</span>${row.map((v, h) => `<i style="--a:${v ? .12 + v / max * .88 : 0}" title="${days[d]} ${h}:00 – ${v}"></i>`).join('')}</div>`).join('')}<div class="hl"><span>mniej</span><i style="--a:.15"></i><i style="--a:.4"></i><i style="--a:.7"></i><i style="--a:1"></i><span>więcej</span></div></div>`;
  }

  function funnel(steps) {
    const top = steps[0] ? steps[0].value || 1 : 1;
    return `<div class="funnel">${steps.map((s, i) => {
      const p = s.value / top * 100, prev = i ? steps[i - 1].value : 0, drop = i && prev ? 100 - s.value / prev * 100 : 0;
      return `<div class="fs"><div class="fs-h"><b>${esc(s.label)}</b><span>${nf(s.value)} <small>${nf(p, 1)}%</small></span></div><div class="fs-b"><i style="width:${Math.max(p, .5)}%"></i></div>${i ? `<small class="fs-d">−${nf(drop, 0)}% względem poprzedniego kroku</small>` : ''}</div>`;
    }).join('')}</div>`;
  }

  return { line, cols, donut, bars, spark, heat, funnel, PAL, nf };
})();
