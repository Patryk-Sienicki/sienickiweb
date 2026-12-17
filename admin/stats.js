
(() => {
  const A = window.SWA, { $, $$, esc, ic, st, ls, api, toast } = A, X = window.SWC, nf = X.nf;
  const DAY = 86400e3;
  const S = { range: '30', from: null, to: null, compare: true, src: 'sample', metric: 'visitors', live: null, liveTimer: null, cache: null };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const startOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const regionName = (() => { try { const dn = new Intl.DisplayNames(['pl'], { type: 'region' }); return c => { try { return dn.of(c); } catch (e) { return c; } }; } catch (e) { return c => c; } })();
  const langName = (() => { try { const dn = new Intl.DisplayNames(['pl'], { type: 'language' }); return c => { try { return dn.of(c); } catch (e) { return c; } }; } catch (e) { return c => c; } })();
  const fmtDur = s => { s = Math.round(s || 0); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
  const pct = (a, b) => b ? a / b * 100 : 0;

  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const pick = (r, arr) => { const tot = arr.reduce((a, b) => a + b[1], 0); let x = r() * tot; for (const [v, w] of arr) { if ((x -= w) <= 0) return v; } return arr[0][0]; };
  const SAMPLE_CACHE = {};
  function sampleDay(day) {
    const key = ymd(day); if (SAMPLE_CACHE[key]) return SAMPLE_CACHE[key];
    const r = rng(+key.replace(/-/g, '')), ev = [];
    const age = (Date.now() - day) / DAY, growth = Math.max(.35, 1 - age / 260);
    const wd = [0.72, 1.12, 1.18, 1.1, 1.04, .82, .64][(day.getDay() + 6) % 7];
    const n = Math.max(1, Math.round((26 + r() * 10) * growth * wd));
    const proj = (window.SITE.portfolio || []).map(p => p.id);
    for (let k = 0; k < n; k++) {
      const v = (key + k).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36).slice(0, 8);
      const hour = pick(r, [[7, 2], [8, 4], [9, 7], [10, 9], [11, 9], [12, 8], [13, 8], [14, 8], [15, 7], [16, 6], [17, 6], [18, 6], [19, 7], [20, 8], [21, 7], [22, 4], [23, 2], [0, 1], [6, 1]]);
      let t = Math.floor(day.getTime() / 1000 + hour * 3600 + r() * 3600);
      const sessions = r() < .12 ? 2 : 1;
      const src = pick(r, [['google.com', 36], ['', 29], ['facebook.com', 9], ['instagram.com', 6], ['linkedin.com', 3], ['bing.com', 3], ['hsfarm.eu', 4], ['duckduckgo.com', 2], ['github.com', 2], ['utm', 6]]);
      const utm = src === 'utm' ? pick(r, [[['facebook', 'cpc', 'jesien_2026'], 3], [['newsletter', 'email', 'listopad'], 2], [['google', 'cpc', 'strony_www'], 2]]) : null;
      const c = pick(r, [['PL', 78], ['DE', 6], ['UA', 5], ['GB', 3], ['NL', 2], ['CZ', 2], ['FR', 1], ['US', 2], ['IE', 1]]);
      const d = pick(r, [['mobile', 57], ['desktop', 39], ['tablet', 4]]);
      const o = d === 'desktop' ? pick(r, [['Windows', 70], ['macOS', 24], ['Linux', 6]]) : pick(r, [['Android', 60], ['iOS', 40]]);
      const b = o === 'iOS' || (o === 'macOS' && r() < .5) ? 'Safari' : pick(r, [['Chrome', 72], ['Edge', 10], ['Firefox', 8], ['Samsung', d === 'mobile' ? 8 : 0], ['Opera', 2]]);
      const sl = { PL: 'pl', DE: 'de', UA: 'uk', GB: 'en', NL: 'nl', CZ: 'cs', FR: 'fr', US: 'en', IE: 'en' }[c];
      const w = d === 'mobile' ? pick(r, [[390, 5], [412, 4], [360, 2], [430, 2]]) : d === 'tablet' ? pick(r, [[768, 2], [820, 2], [1024, 1]]) : pick(r, [[1920, 5], [1536, 3], [1440, 3], [1366, 2], [2560, 1]]);
      for (let s = 0; s < sessions; s++) {
        const i = Math.floor(r() * 1e9).toString(36);
        const path = r() < .04 ? (r() < .5 ? '/regulamin' : '/polityka-prywatnosci') : '/';
        const base = { t, v, i };
        ev.push(Object.assign({ e: 'pv', p: path, r: utm ? '' : src, u: utm ? utm[0] : undefined, m: utm ? utm[1] : undefined, cp: utm ? utm[2] : undefined, bl: sl === 'en' ? 'en-GB' : sl + '-' + c, sl, th: r() < .27 ? 'dark' : 'light', w, d, b, o, c }, base));
        let dur = Math.round(Math.exp(3.6 + r() * 1.9));
        if (path !== '/') { ev.push(Object.assign({ e: 'end', k: Math.min(dur, 120) }, base)); continue; }
        const engaged = r() > .34;
        if (!engaged) { ev.push(Object.assign({ e: 'end', k: Math.round(3 + r() * 9) }, base)); continue; }
        const depth = r();
        const secs = ['oferta', 'portfolio', 'panel', 'proces', 'brief', 'faq', 'kontakt'];
        const reach = Math.min(7, Math.floor(1 + depth * 7.6));
        secs.slice(0, reach).forEach((x, j) => ev.push(Object.assign({ e: 'sec', k: x, t: t + j * 9 }, base)));
        [25, 50, 75, 100].forEach((p, j) => { if (depth * 110 >= p) ev.push(Object.assign({ e: 'scroll', k: p, t: t + j * 15 }, base)); });
        if (reach >= 2) {
          const seen = proj.slice(0, 2 + Math.floor(r() * (proj.length - 1)));
          seen.forEach((p, j) => {
            const wgt = 1 - j * .09;
            ev.push(Object.assign({ e: 'pf', k: p + '|view' }, base));
            if (r() < .55 * wgt) ev.push(Object.assign({ e: 'pf', k: p + '|scroll' }, base));
            if (r() < .16 * wgt) ev.push(Object.assign({ e: 'pf', k: p + '|full' }, base));
            if (r() < .07 * wgt && ['hsfarm', 'kynar'].includes(p)) ev.push(Object.assign({ e: 'pf', k: p + '|live' }, base));
            if (p === 'ultra' && r() < .2) ev.push(Object.assign({ e: 'pf', k: p + '|admin' }, base));
          });
          if (r() < .12) ev.push(Object.assign({ e: 'filter', k: pick(r, [['game', 3], ['biz', 2], ['b2b', 2]]) }, base));
        }
        if (r() < .22) ev.push(Object.assign({ e: 'cta', k: pick(r, [['hero_work', 5], ['hero_contact', 3], ['nav_quote', 3], ['offer_quote', 1], ['nav:portfolio', 2], ['nav:oferta', 1]]) }, base));
        if (reach >= 6 && r() < .3) ev.push(Object.assign({ e: 'faq', k: pick(r, [[0, 3], [5, 4], [1, 2], [2, 2], [3, 1], [4, 1]]) }, base));
        if (r() < .05) ev.push(Object.assign({ e: 'lang', k: pick(r, [['en', 4], ['de', 2], ['uk', 2], ['pl', 1]]) }, base));
        if (r() < .06) ev.push(Object.assign({ e: 'theme', k: r() < .8 ? 'dark' : 'light' }, base));
        if (reach >= 7) {
          if (r() < .18) ev.push(Object.assign({ e: 'cta', k: pick(r, [['email', 3], ['phone', 4], ['copy_email', 1]]) }, base));
          if (r() < .32) {
            ev.push(Object.assign({ e: 'form', k: 'start' }, base));
            if (r() < .35) ev.push(Object.assign({ e: 'brief', k: pick(r, [[0, 5], [1, 2], [2, 2], [4, 3], [3, 1]]), f: [0, 1, 5, 6].filter(() => r() < .45).join(','), tm: Math.floor(r() * 3) }, base));
            if (r() < .55) ev.push(Object.assign({ e: 'form', k: 'budget', x: pick(r, [[0, 3], [1, 4], [2, 3], [3, 2], [4, 2]]) }, base));
            if (r() < .62) { ev.push(Object.assign({ e: 'form', k: 'cap' }, base)); if (r() < .86) { ev.push(Object.assign({ e: 'form', k: 'submit' }, base), Object.assign({ e: 'form', k: 'sent' }, base)); dur += 120; } }
          }
        }
        ev.push(Object.assign({ e: 'end', k: dur }, base));
        t += 3600 * (2 + r() * 20);
      }
    }
    return (SAMPLE_CACHE[key] = ev);
  }
  function sampleRange(from, to) { const out = []; for (let d = startOf(from); d <= to; d = new Date(d.getTime() + DAY)) { if (d > new Date()) break; out.push(...sampleDay(d)); } return out; }

  async function load(from, to) {
    const now = Date.now();
    if (st.mode === 'server') {
      const r = await api(`stats&from=${ymd(from)}&to=${ymd(to)}`);
      if (r.truncated) toast('Bardzo dużo danych – pokazuję część okresu');
      return r.events;
    }
    if (S.src === 'me') { const a = from.getTime() / 1000, b = to.getTime() / 1000 + 86400; return ls.get('sw_demo_events', []).filter(e => e.t >= a && e.t < b); }
    return sampleRange(from, to).filter(e => e.t * 1000 <= now);
  }
  A.statsLoad = async days => { const to = startOf(new Date()), from = new Date(to.getTime() - (days - 1) * DAY); return { ev: await load(from, to), from, to }; };
  A.statsSample = () => st.mode === 'demo' && S.src === 'sample';

  const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|yandex|ecosia|seznam|qwant|baidu|startpage|brave)\./;
  const SOCIAL = /(^|\.)(facebook|fb|instagram|linkedin|lnkd|t\.co|twitter|x\.com|tiktok|youtube|youtu|pinterest|reddit|wykop|threads|messenger|whatsapp|discord)\b/;
  function sourceOf(pv) { if (pv.u) return 'Kampanie (UTM)'; if (!pv.r) return 'Bezpośrednie'; if (SEARCH.test(pv.r)) return 'Wyszukiwarki'; if (SOCIAL.test(pv.r)) return 'Media społecznościowe'; return 'Inne strony'; }
  function compute(ev, from, to) {
    const days = Math.round((startOf(to) - startOf(from)) / DAY) + 1;
    const dayIdx = t => Math.floor((startOf(new Date(t * 1000)) - startOf(from)) / DAY);
    const P = new Map();
    ev.forEach(e => {
      let p = P.get(e.i); if (!p) { p = { ev: [], set: new Set() }; P.set(e.i, p); }
      if (e.e === 'pv') p.pv = e; else { p.ev.push(e); p.set.add(e.e + ':' + e.k); }
      if (e.e === 'end') p.dur = Math.max(p.dur || 0, +e.k || 0);
    });
    const pvs = [...P.values()].filter(p => p.pv && dayIdx(p.pv.t) >= 0 && dayIdx(p.pv.t) < days);
    const home = pvs.filter(p => p.pv.p === '/' || p.pv.p === '');

    const byV = {}; pvs.forEach(p => (byV[p.pv.v + '|' + dayIdx(p.pv.t)] = byV[p.pv.v + '|' + dayIdx(p.pv.t)] || []).push(p));
    const sessions = [];
    Object.values(byV).forEach(list => { list.sort((a, b) => a.pv.t - b.pv.t); let cur = null; list.forEach(p => { if (!cur || p.pv.t - cur.last > 1800) { cur = { pages: [], last: p.pv.t, first: p }; sessions.push(cur); } cur.pages.push(p); cur.last = p.pv.t; }); });
    const has = (p, k) => p.set.has(k);
    const interacted = p => p.ev.some(e => e.e !== 'end') || (p.dur || 0) > 15;
    const bounce = sessions.filter(s => s.pages.length === 1 && !interacted(s.pages[0])).length;
    const durs = sessions.map(s => s.pages.reduce((a, p) => a + (p.dur || 0), 0)).filter(x => x > 0);
    const conv = pvs.filter(p => has(p, 'form:sent') || has(p, 'form:mailto')).length;
    const contactClicks = ev.filter(e => e.e === 'cta' && /^(email|phone|copy_email|phone_footer|email_footer)$/.test(e.k)).length;

    const ser = { visitors: Array(days).fill(0), visits: Array(days).fill(0), views: Array(days).fill(0), conv: Array(days).fill(0) };
    const vSeen = new Set();
    pvs.forEach(p => { const d = dayIdx(p.pv.t); ser.views[d]++; const key = d + p.pv.v; if (!vSeen.has(key)) { vSeen.add(key); ser.visitors[d]++; } if (has(p, 'form:sent') || has(p, 'form:mailto')) ser.conv[d]++; });
    sessions.forEach(s => ser.visits[dayIdx(s.first.pv.t)]++);
    const count = (arr, f) => { const m = {}; arr.forEach(x => { const k = f(x); if (k == null || k === '') return; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value); };
    const firstPv = sessions.map(s => s.first.pv);
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
    pvs.forEach(p => { const d = new Date(p.pv.t * 1000); heat[(d.getDay() + 6) % 7][d.getHours()]++; });
    const secIds = ['oferta', 'portfolio', 'panel', 'proces', 'brief', 'faq', 'kontakt'];
    const pf = {};
    ev.forEach(e => { if (e.e !== 'pf') return; const [id, a] = String(e.k).split('|'); pf[id] = pf[id] || { view: new Set(), scroll: new Set(), full: new Set(), live: new Set(), admin: new Set() }; if (pf[id][a]) pf[id][a].add(e.i); });
    const evc = (type, key) => ev.filter(e => e.e === type && (key == null || String(e.k) === String(key))).length;
    const pidsWith = k => home.filter(p => has(p, k)).length;
    const utm = count(firstPv.filter(p => p.u), p => [p.u, p.m || '–', p.cp || '–'].join(' / '));
    const convBySrc = {}; sessions.forEach(s => { const src = sourceOf(s.first.pv); convBySrc[src] = convBySrc[src] || { s: 0, c: 0 }; convBySrc[src].s++; if (s.pages.some(p => has(p, 'form:sent') || has(p, 'form:mailto'))) convBySrc[src].c++; });
    return {
      days, ser, totals: { visitors: ser.visitors.reduce((a, b) => a + b, 0), visits: sessions.length, views: pvs.length, bounce: pct(bounce, sessions.length), dur: durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : 0, conv, cr: pct(conv, sessions.length), contact: contactClicks },
      sources: count(firstPv, sourceOf), refs: count(firstPv, p => p.r), utm, convBySrc,
      countries: count(firstPv, p => p.c), blang: count(firstPv, p => (p.bl || '').split('-')[0].toLowerCase()), slang: count(firstPv, p => p.sl),
      devices: count(firstPv, p => p.d), browsers: count(firstPv, p => p.b), os: count(firstPv, p => p.o),
      screens: count(firstPv, p => !p.w ? null : p.w < 480 ? 'Telefon (< 480 px)' : p.w < 768 ? 'Duży telefon (480–767)' : p.w < 1024 ? 'Tablet (768–1023)' : p.w < 1440 ? 'Laptop (1024–1439)' : p.w < 1920 ? 'Monitor (1440–1919)' : 'Duży monitor (1920+)'),
      themes: count(pvs, p => p.pv.th), themeToggles: count(ev.filter(e => e.e === 'theme'), e => e.k),
      pages: count(pvs, p => p.pv.p), heat, home: home.length,
      sections: secIds.map(id => ({ id, value: pidsWith('sec:' + id) })),
      scroll: [25, 50, 75, 100].map(s => ({ s, value: pidsWith('scroll:' + s) })),
      pf: Object.entries(pf).map(([id, o]) => ({ id, view: o.view.size, scroll: o.scroll.size, full: o.full.size, live: o.live.size, admin: o.admin.size, act: new Set([...o.scroll, ...o.full, ...o.live, ...o.admin]).size })).sort((a, b) => b.view - a.view),
      filters: count(ev.filter(e => e.e === 'filter'), e => e.k),
      cta: count(ev.filter(e => e.e === 'cta'), e => e.k),
      funnel: [home.length, pidsWith('sec:kontakt'), pidsWith('form:start'), pidsWith('form:cap'), home.filter(p => has(p, 'form:sent') || has(p, 'form:mailto')).length],
      brief: count(ev.filter(e => e.e === 'brief'), e => e.k), briefF: count(ev.filter(e => e.e === 'brief').flatMap(e => String(e.f || '').split(',').filter(Boolean)), x => x),
      budget: count(ev.filter(e => e.e === 'form' && e.k === 'budget'), e => e.x),
      faq: count(ev.filter(e => e.e === 'faq'), e => e.k), langs: count(ev.filter(e => e.e === 'lang'), e => e.k)
    };
  }

  const I = window.I18N.pl;
  const DEV = { mobile: 'Telefon', desktop: 'Komputer', tablet: 'Tablet' };
  const CTA = { hero_work: 'Nagłówek: „Zobacz realizacje”', hero_contact: 'Nagłówek: „Napisz do mnie”', nav_quote: 'Menu: „Darmowa wycena”', offer_quote: 'Oferta: „Darmowa wycena”', email: 'Klik w e-mail', phone: 'Klik w telefon', copy_email: 'Kopiowanie e-maila', phone_footer: 'Telefon w stopce', email_footer: 'E-mail w stopce', copy_message: 'Kopiowanie gotowej wiadomości', open_mail: 'Otwarcie poczty z okna' };
  const ctaLabel = k => CTA[k] || (k.startsWith('nav:') ? 'Menu: ' + (I.nav[{ oferta: 'offer', portfolio: 'work', panel: 'admin', proces: 'process', faq: 'faq', kontakt: 'contact' }[k.slice(4)]] || k.slice(4)) : k);
  const SEC = { oferta: 'Oferta', portfolio: 'Portfolio', panel: 'Panel admina', proces: 'Jak pracuję', brief: 'Szybki brief', faq: 'FAQ', kontakt: 'Kontakt' };
  const projName = id => { const p = (st.content.portfolio || []).find(x => x.id === id); return p ? p.name : id; };
  const flagTxt = c => `<span class="cc">${esc(c)}</span>`;

  function rangeDates() {
    const today = startOf(new Date());
    if (S.range === 'custom' && S.from && S.to) return [S.from, S.to];
    if (S.range === 'today') return [today, today];
    if (S.range === 'yesterday') { const y = new Date(today - DAY); return [y, y]; }
    if (S.range === 'month') return [new Date(today.getFullYear(), today.getMonth(), 1), today];
    const n = +S.range; return [new Date(today - (n - 1) * DAY), today];
  }
  async function page() {
    clearInterval(S.liveTimer);
    const [from, to] = rangeDates(), len = Math.round((to - from) / DAY) + 1;
    const pFrom = new Date(from - len * DAY), pTo = new Date(from - DAY);
    const view = $('#view');
    view.innerHTML = `<div class="card"><div class="empty">${ic('chart')}<p>Liczę statystyki…</p></div></div>`;
    let cur, prev = null;
    try {
      const canCompare = S.compare && len <= 200;
      const evAll = await load(canCompare ? pFrom : from, to);
      cur = compute(evAll, from, to);
      if (canCompare) prev = compute(evAll, pFrom, pTo);
    } catch (e) { view.innerHTML = `<div class="card"><div class="empty">${ic('info')}<p>Nie udało się wczytać statystyk: ${esc(e.message)}</p></div></div>`; return; }
    if (st.page !== 'statystyki') return;
    S.cache = { cur, prev, from, to };
    render(cur, prev, from, to);
    liveTick(); S.liveTimer = setInterval(() => { if (st.page !== 'statystyki') return clearInterval(S.liveTimer); liveTick(); }, 20000);
  }
  async function liveTick() {
    const el = $('#liveNow'); if (!el) return;
    let n = 0, recent = [];
    if (st.mode === 'server') { try { const r = await api('live'); n = r.now; recent = r.recent; } catch (e) {} }
    else if (S.src === 'sample') { const h = new Date().getHours(); n = Math.max(0, Math.round((h > 7 && h < 23 ? 2.2 : .5) + Math.sin(Date.now() / 6e4) * 1.4)); }
    else { const a = Date.now() / 1000 - 300; n = new Set(ls.get('sw_demo_events', []).filter(e => e.t >= a).map(e => e.i)).size; }
    el.textContent = n;
    const rl = $('#liveRecent'); if (rl) rl.innerHTML = recent.length ? recent.slice(0, 5).map(r => `<span>${flagTxt(r.c || '··')} ${esc(DEV[r.d] || r.d || '')} · ${esc(sourceOf(r))}</span>`).join('') : '';
  }
  const delta = (a, b, inv) => {
    if (b == null) return '';
    if (!b) return a ? '<span class="dl up">nowe</span>' : '';
    const d = (a - b) / b * 100, good = inv ? d < 0 : d > 0;
    return `<span class="dl ${Math.abs(d) < 1 ? '' : good ? 'up' : 'down'}">${d > 0 ? '▲' : d < 0 ? '▼' : '•'} ${nf(Math.abs(d), Math.abs(d) < 10 ? 1 : 0)}%</span>`;
  };

  function render(c, p, from, to) {
    const T = c.totals, PT = p && p.totals;
    const sample = A.statsSample();
    const fmtD = d => d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
    const labels = Array.from({ length: c.days }, (_, i) => fmtD(new Date(from.getTime() + i * DAY)));
    const kpis = [
      ['visitors', 'Odwiedzający', nf(T.visitors), PT && PT.visitors, T.visitors, 'users', 'Unikalne osoby w danym dniu (bez ciasteczek), zsumowane'],
      ['visits', 'Wizyty', nf(T.visits), PT && PT.visits, T.visits, 'eye', 'Wizyta = wejście na stronę; przerwa ponad 30 min to nowa wizyta'],
      ['views', 'Odsłony', nf(T.views), PT && PT.views, T.views, 'doc', 'Wszystkie wyświetlenia stron, w tym regulaminu i polityki'],
      [null, 'Średni czas wizyty', fmtDur(T.dur), PT && PT.dur, T.dur, 'clock', 'Aktywny czas na stronie (karta była widoczna)'],
      [null, 'Odrzucenia', nf(T.bounce, 1) + '%', PT && PT.bounce, T.bounce, 'out', 'Wizyty bez żadnej interakcji i krótsze niż 15 s', true],
      ['conv', 'Wysłane zapytania', nf(T.conv), PT && PT.conv, T.conv, 'mail', 'Formularz wysłany przez serwer lub otwarta poczta z gotową wiadomością'],
      [null, 'Konwersja', nf(T.cr, 2) + '%', PT && PT.cr, T.cr, 'trend', 'Wysłane zapytania / wizyty'],
      [null, 'Kliknięcia w kontakt', nf(T.contact), PT && PT.contact, T.contact, 'phone', 'Klik w e-mail, telefon lub kopiowanie adresu']
    ];
    const srcColors = { 'Wyszukiwarki': '#3b5bff', 'Bezpośrednie': '#a3a8c3', 'Media społecznościowe': '#ec4899', 'Inne strony': '#06b6d4', 'Kampanie (UTM)': '#f59e0b' };
    const bestDay = (() => { let bd = 0, bh = 0, bv = -1; c.heat.forEach((r, d) => r.forEach((v, h) => { if (v > bv) { bv = v; bd = d; bh = h; } })); return { d: ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'][bd], h: bh }; })();
    const mob = c.devices.find(d => d.label === 'mobile'), devTot = c.devices.reduce((a, b) => a + b.value, 0);
    const insights = [];
    if (PT && PT.visitors) { const d = (T.visitors - PT.visitors) / PT.visitors * 100; insights.push([d >= 0 ? 'trend' : 'out', `Ruch ${d >= 0 ? 'wzrósł' : 'spadł'} o <b>${nf(Math.abs(d), 0)}%</b> względem poprzedniego okresu.`]); }
    if (c.sources[0]) insights.push(['globe', `Najwięcej wejść: <b>${esc(c.sources[0].label)}</b> (${nf(pct(c.sources[0].value, T.visits), 0)}% wizyt).`]);
    if (mob && devTot) insights.push(['device', `<b>${nf(pct(mob.value, devTot), 0)}%</b> odwiedzających ogląda stronę na telefonie.`]);
    if (T.views) insights.push(['clock', `Najwięcej ruchu: <b>${bestDay.d}, ${bestDay.h}:00–${bestDay.h + 1}:00</b> – dobry moment na posty.`]);
    if (c.pf[0]) insights.push(['grid', `Najczęściej oglądany projekt: <b>${esc(projName(c.pf[0].id))}</b>.`]);
    const f = c.funnel; if (f[2]) insights.push(['mail', `<b>${nf(pct(f[4], f[2]), 0)}%</b> osób, które zaczęły wypełniać formularz, wysłało zapytanie.`]);
    const view = $('#view');
    view.innerHTML = `
      ${sample ? `<div class="sample-note">${ic('info')}<span><b>Dane przykładowe.</b> W trybie podglądu nie ma jeszcze prawdziwego ruchu – liczby są wygenerowane, żebyś zobaczył, jak działa ta zakładka. Po wgraniu na hosting statystyki zbierają się same z prawdziwych wizyt.</span></div>` : ''}
      <div class="card st-bar">
        <div class="chips" id="stRange">${[['today', 'Dziś'], ['yesterday', 'Wczoraj'], ['7', '7 dni'], ['30', '30 dni'], ['month', 'Ten miesiąc'], ['90', '90 dni'], ['365', '12 miesięcy'], ['custom', 'Własny']].map(([k, n]) => `<button class="chip ${S.range === k ? 'on' : ''}" data-r="${k}">${n}</button>`).join('')}</div>
        <div class="st-custom" ${S.range === 'custom' ? '' : 'hidden'}><input type="date" id="stFrom" value="${ymd(from)}" max="${ymd(new Date())}"><span>–</span><input type="date" id="stTo" value="${ymd(to)}" max="${ymd(new Date())}"><button class="b b-ghost b-sm" id="stGo">Pokaż</button></div>
        <label class="sw sm"><input type="checkbox" id="stCmp" ${S.compare ? 'checked' : ''}><i></i><span>Porównaj z poprzednim okresem</span></label>
        ${st.mode === 'demo' ? `<div class="seg" id="stSrc"><button class="${S.src === 'sample' ? 'on' : ''}" data-s="sample">Dane przykładowe</button><button class="${S.src === 'me' ? 'on' : ''}" data-s="me">Moje wizyty (ta przeglądarka)</button></div>` : ''}
        <div class="live">${ic('live')}<b id="liveNow">–</b><span>teraz na stronie${sample ? ' (przykład)' : ''}</span><div class="live-r" id="liveRecent"></div></div>
        <button class="b b-ghost b-sm" id="stCsv">${ic('copy')}Kopiuj jako CSV</button>
      </div>
      <div class="kpis k8">${kpis.map(([m, n, v, pv, raw, i, hint, inv]) => `<button class="kpi kc ${m && S.metric === m ? 'sel' : ''}" ${m ? `data-m="${m}"` : 'disabled'} title="${esc(hint)}"><span class="kt">${ic(i)}${n}</span><b>${v}</b>${delta(raw, pv, inv)}${m ? X.spark(c.ser[m], S.metric === m ? '#3b5bff' : '#a3a8c3') : ''}</button>`).join('')}</div>
      <div class="card"><div class="card-h"><div class="grow"><h3>${{ visitors: 'Odwiedzający', visits: 'Wizyty', views: 'Odsłony', conv: 'Wysłane zapytania' }[S.metric]} – ${esc(fmtD(from))} – ${esc(fmtD(to))}</h3><p>${p ? 'Linia przerywana = poprzedni okres' : 'Najedź na wykres, żeby zobaczyć dokładne liczby'}</p></div></div><div class="fig" id="stMain"></div></div>
      ${insights.length ? `<div class="card"><div class="card-h"><div class="grow"><h3>Wnioski</h3><p>Automatyczne podsumowanie okresu</p></div></div><div class="insights">${insights.map(([i, t]) => `<div>${ic(i)}<p>${t}</p></div>`).join('')}</div></div>` : ''}
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Źródła ruchu</h3><p>Skąd przychodzą odwiedzający</p></div></div>${X.donut(c.sources.map(s => ({ label: s.label, value: s.value, color: srcColors[s.label] })), { center: nf(T.visits), centerLabel: 'wizyt' })}
          <table class="tbl"><thead><tr><th>Źródło</th><th>Wizyty</th><th>Zapytania</th><th>Konwersja</th></tr></thead><tbody>${Object.entries(c.convBySrc).sort((a, b) => b[1].s - a[1].s).map(([k, v]) => `<tr><td><i class="sq" style="background:${srcColors[k]}"></i>${esc(k)}</td><td>${nf(v.s)}</td><td>${nf(v.c)}</td><td>${nf(pct(v.c, v.s), 1)}%</td></tr>`).join('')}</tbody></table></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Strony odsyłające</h3><p>Konkretne adresy, z których kliknięto link</p></div></div>${X.bars(c.refs.map(r => ({ label: r.label, value: r.value })), { limit: 9, empty: 'Brak wejść z innych stron' })}
          <h4 class="sub-h">Kampanie UTM</h4>${c.utm.length ? `<table class="tbl"><thead><tr><th>źródło / medium / kampania</th><th>Wizyty</th></tr></thead><tbody>${c.utm.slice(0, 8).map(u => `<tr><td>${esc(u.label)}</td><td>${nf(u.value)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted-s">Dodawaj do linków np. <code>?utm_source=facebook&amp;utm_campaign=promocja</code>, a kampanie pojawią się tutaj.</p>'}</div>
      </div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Kraje</h3><p>${st.mode === 'server' ? 'Na podstawie Cloudflare lub regionu z języka przeglądarki' : 'Kraj odwiedzającego'}</p></div></div>${X.bars(c.countries.map(x => ({ label: regionName(x.label), value: x.value, icon: flagTxt(x.label) })), { limit: 10 })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Języki</h3><p>Język przeglądarki i wersja strony, którą zobaczyli</p></div></div>
          <div class="g2 in">${'<div><h4 class="sub-h">Przeglądarka</h4>' + X.bars(c.blang.map(x => ({ label: langName(x.label), value: x.value })), { limit: 7 }) + '</div><div><h4 class="sub-h">Wersja strony</h4>' + X.bars(c.slang.map(x => ({ label: (A.LANGS.find(l => l.code === x.label) || {}).name || x.label, value: x.value, icon: window.flag(x.label) })), { limit: 9 }) + '</div>'}</div>
          ${c.langs.length ? `<h4 class="sub-h">Ręczne zmiany języka</h4>${X.bars(c.langs.map(x => ({ label: '→ ' + ((A.LANGS.find(l => l.code === x.label) || {}).name || x.label), value: x.value })), { limit: 6 })}` : ''}</div>
      </div>
      <div class="g3">
        <div class="card"><div class="card-h"><div class="grow"><h3>Urządzenia</h3></div></div>${X.donut(c.devices.map(d => ({ label: DEV[d.label] || d.label, value: d.value })), { centerLabel: 'wizyt' })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Przeglądarki</h3></div></div>${X.bars(c.browsers, { limit: 7 })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Systemy</h3></div></div>${X.bars(c.os, { limit: 7 })}</div>
      </div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Rozdzielczość ekranu</h3><p>Szerokość okna przeglądarki</p></div></div>${X.bars(c.screens, { limit: 6 })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Motyw strony</h3><p>Jasny czy ciemny – i ile osób przełączyło</p></div></div>${X.donut(c.themes.map(t => ({ label: t.label === 'dark' ? 'Ciemny' : 'Jasny', value: t.value, color: t.label === 'dark' ? '#0d1020' : '#c8f65a' })), { centerLabel: 'odsłon' })}<p class="muted-s" style="margin-top:10px">Przełączenia: ${c.themeToggles.map(t => `${t.label === 'dark' ? 'na ciemny' : 'na jasny'} <b>${nf(t.value)}</b>`).join(' · ') || 'brak'}</p></div>
      </div>
      <div class="card"><div class="card-h"><div class="grow"><h3>Kiedy ludzie odwiedzają stronę</h3><p>Odsłony według dnia tygodnia i godziny (czas lokalny)</p></div></div>${X.heat(c.heat)}</div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Do której sekcji dochodzą</h3><p>Procent wejść na stronę główną, które zobaczyły sekcję</p></div></div>${X.bars(c.sections.map(s => ({ label: SEC[s.id], value: s.value })), { total: c.home, fmt: v => nf(v), color: 'linear-gradient(90deg,#3b5bff,#8b5cf6)' })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Głębokość przewijania</h3><p>Jak daleko przewinęli stronę główną</p></div></div>${X.funnel([{ label: 'Weszli na stronę', value: c.home }, ...c.scroll.map(s => ({ label: `Przewinęli ${s.s}%`, value: s.value }))])}</div>
      </div>
      <div class="card"><div class="card-h"><div class="grow"><h3>Portfolio – co oglądają</h3><p>Liczba wejść na stronę, w których dany projekt był widoczny, przewijany lub otwarty</p></div></div>
        <div class="tbl-w"><table class="tbl big"><thead><tr><th>Projekt</th><th>Widoczny</th><th>Przewijany</th><th>Pełny podgląd</th><th>„Na żywo”</th><th>Panel</th><th title="Procent wyświetleń, w których ktoś przewinął, otworzył podgląd lub link">Zaangażowanie</th></tr></thead><tbody>${c.pf.map(r => { const e = Math.min(100, pct(r.act, Math.max(r.view, r.act))); return `<tr><td><b>${esc(projName(r.id))}</b></td><td>${nf(r.view)}</td><td>${nf(r.scroll)}</td><td>${nf(r.full)}</td><td>${nf(r.live)}</td><td>${r.admin ? nf(r.admin) : '–'}</td><td><div class="mini"><i style="width:${Math.min(100, e)}%"></i></div>${nf(e, 0)}%</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted-s">Brak danych</td></tr>'}</tbody></table></div>
        ${c.filters.length ? `<p class="muted-s" style="margin-top:12px">Filtry portfolio: ${c.filters.map(f => `${esc(A.CATS[f.label] || f.label)} <b>${nf(f.value)}</b>`).join(' · ')}</p>` : ''}</div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Lejek kontaktu</h3><p>Od wejścia na stronę do wysłanego zapytania</p></div></div>${X.funnel([{ label: 'Weszli na stronę główną', value: f[0] }, { label: 'Zobaczyli sekcję Kontakt', value: f[1] }, { label: 'Zaczęli wypełniać formularz', value: f[2] }, { label: 'Przeszli weryfikację (suwak)', value: f[3] }, { label: 'Wysłali zapytanie', value: f[4] }])}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Kliknięcia</h3><p>Przyciski i dane kontaktowe</p></div></div>${X.bars(c.cta.map(x => ({ label: ctaLabel(x.label), value: x.value })), { limit: 12, empty: 'Brak kliknięć' })}</div>
      </div>
      <div class="g3">
        <div class="card"><div class="card-h"><div class="grow"><h3>Brief – rodzaj strony</h3></div></div>${X.bars(c.brief.map(x => ({ label: I.br.o1[x.label] || x.label, value: x.value })), { empty: 'Nikt jeszcze nie dołączył briefu' })}<h4 class="sub-h">Wybierane funkcje</h4>${X.bars(c.briefF.map(x => ({ label: I.br.o2[x.label] || x.label, value: x.value })), { pct: false, empty: '—' })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Wybierany budżet</h3></div></div>${X.bars(c.budget.map(x => ({ label: budgetLabel(+x.label), value: x.value })), { empty: 'Brak wyborów budżetu' })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Otwierane pytania FAQ</h3></div></div>${X.bars(c.faq.map(x => ({ label: ((I.faq.items[+x.label] || {}).q) || 'Pytanie ' + (+x.label + 1), value: x.value })), { empty: 'Nikt nie otwierał FAQ' })}</div>
      </div>
      <div class="card"><div class="card-h"><div class="grow"><h3>Odsłony podstron</h3></div></div>${X.bars(c.pages.map(x => ({ label: x.label === '/' ? 'Strona główna' : x.label, value: x.value })), {})}</div>
      <p class="muted-s" style="text-align:center">Statystyki nie używają ciasteczek ani zewnętrznych firm. Nie są liczone wizyty z Do Not Track / Global Privacy Control, boty i Twoje wizyty po zalogowaniu do panelu.</p>`;

    const m = S.metric;
    const series = [{ name: 'Ten okres', data: c.ser[m], area: true, color: '#3b5bff' }];
    if (p) series.push({ name: 'Poprzedni okres', data: p.ser[m].slice(0, c.days), dash: true, color: '#a3a8c3' });
    X.line($('#stMain'), { labels, series });
    bind();
  }
  function budgetLabel(i) { const B = (st.content.settings.budget || [500, 800, 1000]).slice().sort((a, b) => a - b); const L = ['do ' + B[0] + ' zł']; for (let k = 0; k < B.length - 1; k++) L.push(B[k] + '–' + B[k + 1] + ' zł'); L.push('powyżej ' + B[B.length - 1] + ' zł', 'Nie wiem – doradź'); return L[i] || '?'; }
  function bind() {
    $$('#stRange .chip').forEach(b => b.addEventListener('click', () => { S.range = b.dataset.r; if (S.range === 'custom') { const [f, t] = rangeDates(); S.from = S.from || f; S.to = S.to || t; } page(); }));
    const go = $('#stGo'); if (go) go.addEventListener('click', () => { const f = new Date($('#stFrom').value), t = new Date($('#stTo').value); if (isNaN(f) || isNaN(t) || t < f) return toast('Wybierz poprawny zakres dat'); if ((t - f) / DAY > 400) return toast('Maksymalnie 400 dni'); S.from = startOf(f); S.to = startOf(t); page(); });
    $('#stCmp').addEventListener('change', e => { S.compare = e.target.checked; page(); });
    $$('#stSrc button').forEach(b => b.addEventListener('click', () => { S.src = b.dataset.s; page(); }));
    $$('.kc[data-m]').forEach(b => b.addEventListener('click', () => { S.metric = b.dataset.m; render(S.cache.cur, S.cache.prev, S.cache.from, S.cache.to); }));
    $('#stCsv').addEventListener('click', () => {
      const c = S.cache.cur, rows = [['data', 'odwiedzajacy', 'wizyty', 'odslony', 'zapytania']];
      c.ser.views.forEach((_, i) => rows.push([ymd(new Date(S.cache.from.getTime() + i * DAY)), c.ser.visitors[i], c.ser.visits[i], c.ser.views[i], c.ser.conv[i]]));
      const txt = rows.map(r => r.join(';')).join('\n');
      navigator.clipboard ? navigator.clipboard.writeText(txt).then(() => toast('Skopiowano – wklej do Excela lub Arkuszy'), () => toast('Nie udało się skopiować')) : 0;
    });
  }
  A.pages.statystyki = page;
  A.statsCompute = compute;
})();
