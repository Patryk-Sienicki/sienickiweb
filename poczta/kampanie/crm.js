(function () {
  'use strict';
  /* ================= narzędzia ================= */
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EMBED = window.top !== window;
  if (!EMBED) { location.replace('../#k' + location.hash.replace(/^#\/?/, '/').replace(/^\/$/, '')); return; }
  const toParent = m => { try { window.parent.postMessage(Object.assign({ crm: 1 }, m), location.origin); } catch (e) { } };
  const TZ = 'Europe/Warsaw';
  const fD = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
  const fDT = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const fDS = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, day: 'numeric', month: 'short' });
  const fT = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const date = t => t ? fD.format(t) : '–', dt = t => t ? fDT.format(t) : '–';
  const nf = new Intl.NumberFormat('pl-PL'), num = n => nf.format(n || 0);
  const pct = (a, b) => b ? (a / b * 100).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + '%' : '–';
  const pctv = v => v == null ? '–' : v.toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + '%';
  const plural = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c;
  function rel(t) { if (!t) return '–'; const now = APP.now(), d = t - now, a = Math.abs(d), m = Math.round(a / 60e3), h = Math.round(a / 36e5), dd = Math.round(a / 864e5); const s = m < 60 ? m + ' min' : h < 24 ? h + ' h' : dd + ' ' + plural(dd, 'dzień', 'dni', 'dni'); return d > 0 ? 'za ' + s : s + ' temu'; }
  const LANGS = { pl: 'Polski', en: 'Angielski', de: 'Niemiecki', nl: 'Niderlandzki', ru: 'Rosyjski' };
  const LK = Object.keys(LANGS);
  const colorFor = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ['#5f8f22', '#7a5cc9', '#2d6cb5', '#b7791f', '#c2412b', '#2f8f83', '#8a5a2b'][h % 7]; };
  const initials = p => ((p.first || p.company || p.email || '?')[0] + ((p.last || '')[0] || '')).toUpperCase();

  const I = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="m6 3 14 9-14 9z"/>', pause: '<path d="M8 4v16M16 4v16"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>', copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>', down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
    task: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>', branch: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="9" r="3"/><path d="M6 9v6M18 12a6 6 0 0 1-6 6H9"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    chevU: '<path d="m18 15-6-6-6 6"/>', chevD: '<path d="m6 9 6 6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>', dots: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    flask: '<path d="M9 3h6M10 3v6L4 20a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 20L14 9V3"/><path d="M7 15h10"/>', tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>', shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', skip: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>', refresh: '<path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5"/>'
  };
  const ic = (n, cls = '') => `<svg class="${cls}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
  const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c6bff"/><stop offset="1" stop-color="#2a2fd6"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#lg1)"/><text x="32" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="34" fill="#fff">S</text></svg>';

  /* ================= API ================= */
  let CSRF = '';
  async function api(action, data) {
    try {
      if (window.CRM_DEMO) return await window.CRM_DEMO.call(action, data);
      const r = await fetch('../../api/mail.php?action=crm&a=' + encodeURIComponent(action), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: JSON.stringify(data || {}) });
      let j = null; try { j = await r.json(); } catch (e) { throw Object.assign(new Error('Serwer zwrócił nieprawidłową odpowiedź (' + r.status + ').'), { user: true }); }
      if (r.status === 401 && action !== 'login') { loginScreen(); throw Object.assign(new Error('Zaloguj się ponownie.'), { user: true, silent: true }); }
      if (!r.ok || (j && j.error)) throw Object.assign(new Error((j && j.error) || 'Błąd serwera'), { user: true });
      return j;
    } catch (e) { if (!e.silent) toast(e.user || e.message ? e.message : 'Błąd połączenia', 'bad'); throw e; }
  }
  function loginScreen() { try { window.top.location.href = '../'; } catch (e) { location.href = '../'; } }


  /* ================= UI: toast, modal ================= */
  function toast(msg, cls = '') { let w = $('.toasts'); if (!w) { w = document.createElement('div'); w.className = 'toasts'; document.body.appendChild(w); } const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; w.appendChild(t); setTimeout(() => t.remove(), 4200); }
  function modal({ title, sub, body, foot, size = '', onOpen }) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true"><div class="modal-h"><div class="grow"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="btn ghost icon" data-x aria-label="Zamknij">${ic('x')}</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div>`;
    const close = () => { bg.remove(); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    $$('[data-x]', bg).forEach(b => b.onclick = close);
    document.addEventListener('keydown', key);
    document.body.appendChild(bg); const m = $('.modal', bg); m.close = close;
    if (onOpen) onOpen(m, close);
    const f = $('input:not([type=checkbox]):not([type=radio]),textarea,select', m); if (f) setTimeout(() => f.focus(), 30);
    return m;
  }
  function confirmBox(title, text, okLabel = 'Potwierdź', danger = false) {
    return new Promise(res => { let done = false; const m = modal({ title, body: `<p style="margin:0">${text}</p>`, foot: `<button class="btn" data-x>Anuluj</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${okLabel}</button>`, onOpen: (m, close) => { $('[data-ok]', m).onclick = () => { done = true; close(); res(true); }; } }); const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (!done) res(false); } }); obs.observe(document.body, { childList: true }); });
  }
  function promptBox(title, label, value = '') {
    return new Promise(res => { let done = false; const m = modal({ title, body: `<label class="f">${label}<input class="inp" id="pbx" value="${esc(value)}"></label>`, foot: `<button class="btn" data-x>Anuluj</button><button class="btn pri" data-ok>OK</button>`, onOpen: (m, close) => { const ok = () => { done = true; const v = $('#pbx', m).value; close(); res(v); }; $('[data-ok]', m).onclick = ok; $('#pbx', m).onkeydown = e => { if (e.key === 'Enter') ok(); }; } }); const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (!done) res(null); } }); obs.observe(document.body, { childList: true }); });
  }
  const tipEl = () => $('.tip') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tip' }));

  /* ================= stan aplikacji ================= */
  const APP = { boot: null, now: () => APP.boot ? APP.boot.now + (Date.now() - APP.bootAt) : Date.now(), bootAt: Date.now(), route: [], q: {} };
  async function refreshBoot() { APP.boot = await api('boot'); APP.bootAt = Date.now(); renderNav(); }

  /* ================= szkielet ================= */
  const NAV = [
    ['', 'Pulpit', 'home'], ['kampanie', 'Kampanie', 'send'], ['odpowiedzi', 'Odpowiedzi', 'inbox', 'unhandled'], ['do-sprawdzenia', 'Do sprawdzenia', 'alert', 'check'],
    ['prospekci', 'Kontakty', 'users'], ['wykluczenia', 'Wykluczenia', 'ban'], ['skrzynki', 'Skrzynki', 'mail'], ['ustawienia', 'Ustawienia', 'cog', 'alerts']
  ];
  function shell() {
    document.documentElement.classList.add('embed');
    document.body.innerHTML = `<div class="embed-wrap"><div id="crumbs" hidden></div><div id="nav" hidden></div><span id="who" hidden></span><main class="content" id="view"></main></div>`;
    const lo = $('#logout'); if (lo) lo.onclick = async () => { try { await fetch('../../api/admin.php?action=logout', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF': CSRF } }); } catch (e) { } location.href = '../'; };
    const th = $('#theme'); if (th) th.onclick = () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; try { localStorage.setItem('sw_admin_theme', d); } catch (e) { } };
    $$('[data-sim]').forEach(b => b.onclick = async () => { b.disabled = true; await api('demo.simulate', { hours: +b.dataset.sim }); b.disabled = false; toast('Przewinięto czas o ' + b.textContent + ' – silnik wysłał zaplanowane wiadomości.'); await refreshBoot(); route(); });
    const rs = $('[data-reset]'); if (rs) rs.onclick = async () => { if (await confirmBox('Przywrócić dane przykładowe?', 'Wszystkie zmiany zrobione w podglądzie zostaną usunięte.', 'Przywróć', true)) { await api('demo.reset'); await refreshBoot(); location.hash = '#/'; route(); } };
  }
  function renderNav() {
    const b = APP.boot, cur = APP.route[0] || '';
    const map = { k: 'kampanie', kampanie: 'kampanie' };
    const active = map[cur] || cur;
    $('#nav').innerHTML = NAV.map(([k, l, i, c]) => { const n = c ? b.counts[c] : 0; return `<a href="#/${k}" class="${active === k ? 'on' : ''}">${ic(i)}${l}${n ? `<span class="cnt ${c === 'alerts' || c === 'check' ? 'red' : ''}">${n}</span>` : ''}</a>`; }).join('');
    $('#who').textContent = b.user.name + ' · ' + b.user.email;
    toParent({ counts: b.counts, route: APP.route[0] || '' });
    const sc = $('#simclock'); if (sc) sc.textContent = dt(b.now);
  }
  function crumbs(list) { toParent({ title: list.map(c => c[0]), hash: location.hash }); $('#crumbs').innerHTML = list.map((c, i) => i === list.length - 1 ? `<b>${esc(c[0])}</b>` : `<a href="${c[1]}">${esc(c[0])}</a>${ic('chevR')}`).join('').replace(/<svg/g, '<svg style="width:14px;height:14px"'); document.title = list[list.length - 1][0] + ' · Kampanie SienickiWeb'; }
  const V = () => $('#view');
  const loading = () => { V().innerHTML = '<div class="empty"><div class="spinner" style="width:28px;height:28px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--acc);animation:spin .8s linear infinite;margin:2rem auto"></div></div><style>@keyframes spin{to{transform:rotate(360deg)}}</style>'; };

  /* ================= router ================= */
  let leaveGuard = null;
  let lastHash = location.hash, guardBusy = false;
  window.addEventListener('hashchange', async () => {
    if (guardBusy) return;
    if (leaveGuard && leaveGuard()) { const target = location.hash; guardBusy = true; history.replaceState(null, '', lastHash || '#/'); const ok = await confirmBox('Wyjść bez zapisywania?', 'Masz niezapisane zmiany w kampanii.', 'Wyjdź bez zapisu', true); guardBusy = false; if (!ok) return; leaveGuard = null; window.onbeforeunload = null; history.replaceState(null, '', target); }
    lastHash = location.hash; route();
  });
  async function route() {
    leaveGuard = null; lastHash = location.hash; window.onbeforeunload = null;
    const h = location.hash.replace(/^#\/?/, ''); const [path, qs] = h.split('?');
    APP.route = path.split('/').filter(Boolean); APP.q = Object.fromEntries(new URLSearchParams(qs || ''));
    $('#side') && $('#side').classList.remove('open');
    renderNav(); window.scrollTo(0, 0);
    const [a, b, c] = APP.route;
    try {
      if (!a) return await vDash();
      if (a === 'kampanie' && b === 'nowa') { await vCampaigns(); return newCampaignModal(); }
      if (a === 'kampanie') return await vCampaigns();
      if (a === 'k' && b && c === 'edytuj') return await vEditor(b);
      if (a === 'k' && b) return await vCampaign(b);
      if (a === 'odpowiedzi') return await vReplies();
      if (a === 'do-sprawdzenia') return await vToCheck();
      if (a === 'prospekci') return await vProspects();
      if (a === 'wykluczenia') return await vExclusions();
      if (a === 'skrzynki') return await vMailboxes();
      if (a === 'ustawienia') return await vSettings();
      V().innerHTML = '<div class="empty">Nie ma takiej strony.</div>';
    } catch (e) { console.error(e); V().innerHTML = `<div class="alert bad">${ic('alert')}<div><b>Nie udało się wczytać widoku</b>${esc(e.message)}</div></div>`; }
  }

  /* ================= etykiety ================= */
  const CST = { draft: ['Szkic', ''], active: ['Aktywna', 'good'], paused: ['Wstrzymana', 'warn'], finished: ['Zakończona', 'info'], stopped: ['Przerwana', 'bad'] };
  const cBadge = s => `<span class="badge dot ${CST[s][1]}">${CST[s][0]}</span>`;
  const EST = { pending: ['Czeka na start', ''], queued: ['W kolejce', 'info'], active: ['W sekwencji', 'good'], waiting_task: ['Czeka na zadanie', 'vio'], paused: ['Wstrzymany', 'warn'], replied: ['Odpowiedział', 'acc'], bounced: ['Odbity', 'bad'], unsub: ['Wypisany', 'bad'], finished: ['Zakończony bez odp.', ''], stopped: ['Przerwany', ''], check: ['Do sprawdzenia', 'warn'] };
  const eBadge = s => `<span class="badge ${(EST[s] || ['', ''])[1]}">${(EST[s] || [s])[0]}</span>`;
  const REASON = r => { if (!r) return ''; if (r.startsWith('missing:')) return 'Brak danych: ' + r.slice(8).split(',').map(x => '{{' + x + '}}').join(', '); return { excluded: 'Adres lub domena na liście wykluczeń', replied_before: 'Odpowiedział już w innej kampanii', company_replied: 'Odpowiedział ktoś z tej firmy', manual: 'Zatrzymany ręcznie', campaign_stopped: 'Kampania przerwana', no_content: 'Brak treści w języku odbiorcy', unsub: 'Wypisany' }[r] || r; };
  const XR = { unsub: ['Wypis', 'bad'], bounce: ['Odbicie trwałe', 'bad'], manual: ['Ręczne', ''], complaint: ['Skarga', 'bad'], gdpr: ['Usunięcie danych (RODO)', 'vio'], objection: ['Sprzeciw', 'warn'] };
  const PST = { free: ['Wolny', 'good'], in_campaign: ['W kampanii', 'info'], replied: ['Odpowiedział', 'acc'], cooldown: ['Karencja', 'warn'], unsub: ['Wypisany', 'bad'], bounce: ['Odbity', 'bad'], manual: ['Wykluczony', ''], gdpr: ['RODO', 'vio'], objection: ['Sprzeciw', 'warn'], complaint: ['Skarga', 'bad'] };
  const INT = { 3: ['Zainteresowany', 'good'], 2: ['Może później', 'warn'], 1: ['Niezainteresowany', 'bad'] };
  const langFlag = l => `<span class="flag">${(l || '').toUpperCase()}</span>`;

  /* ================= wykresy ================= */
  function barChart(data, key, color, { h = 150, label, w } = {}) {
    const W = Math.max(320, Math.round(w || 640)), P = { l: 30, r: 8, t: 10, b: 22 }, n = data.length, max = Math.max(1, ...data.map(d => d[key])), nice = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
    const bw = (W - P.l - P.r) / n, ih = h - P.t - P.b;
    let g = '';
    for (let i = 0; i <= 4; i++) { const y = P.t + ih - ih * i / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${P.l - 6}" y="${y + 3.5}" text-anchor="end">${Math.round(nice * i / 4)}</text>`; }
    const bars = data.map((d, i) => { const v = d[key], bh = v / nice * ih, x = P.l + i * bw + bw * 0.18, w = Math.max(2, bw * 0.64), y = P.t + ih - bh; const lbl = (i % Math.ceil(n / 7) === 0 || i === n - 1) ? `<text x="${x + w / 2}" y="${h - 6}" text-anchor="middle">${fDS.format(d.d)}</text>` : ''; return `<g data-tip="${esc(fD.format(d.d) + ': ' + v + ' ' + (label || ''))}"><rect x="${P.l + i * bw}" y="${P.t}" width="${bw}" height="${ih}" fill="transparent"/>${v ? `<path d="M${x},${P.t + ih} V${y + Math.min(4, bh)} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${P.t + ih} z" fill="${color}"/>` : ''}</g>${lbl}`; }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label || '')}">${g}${bars}</svg>`;
  }
  function fitCharts(root) { $$('[data-chart]', root).forEach(el => { const o = el._c; if (!o) return; el.innerHTML = barChart(o.d, o.k, o.c, Object.assign({}, o.o, { w: el.clientWidth })); }); bindTips(root); }
  function chartBox(id, d, k, c, o) { setTimeout(() => { const el = document.getElementById(id); if (!el) return; el._c = { d, k, c, o }; el.setAttribute('data-chart', ''); fitCharts(el.parentNode); }, 0); return `<div id="${id}"></div>`; }
  window.addEventListener('resize', () => { clearTimeout(fitCharts._t); fitCharts._t = setTimeout(() => fitCharts(document), 150); });
  function bindTips(root) { const t = tipEl(); $$('[data-tip]', root).forEach(g => { g.onmousemove = e => { t.textContent = g.dataset.tip; t.style.display = 'block'; t.style.left = (e.clientX + 12) + 'px'; t.style.top = (e.clientY - 34) + 'px'; }; g.onmouseleave = () => t.style.display = 'none'; }); }
  function funnel(rows) { const max = Math.max(1, rows[0][1]); return `<div class="funnel">${rows.map(([l, v, c, s]) => `<div class="fr"><span>${l}</span><div class="fb"><i style="width:${Math.max(v ? 2 : 0, v / max * 100)}%;background:${c}"></i></div><span class="right"><b>${num(v)}</b> <span class="muted small">${s || ''}</span></span></div>`).join('')}</div>`; }

  /* ================= PULPIT ================= */
  async function vDash() {
    crumbs([['Pulpit']]); loading();
    const d = await api('dashboard');
    const k = d.kpi;
    V().innerHTML = `
    <div class="ph"><div><h1>Dzień dobry, ${esc(APP.boot.user.name)}</h1><p>Kampanie e-mail SienickiWeb - co się dzieje w wysyłce i kto odpisał.</p></div></div>
    ${d.alerts.map(a => `<div class="alert ${a.sev === 'warn' ? 'warn' : 'bad'}" style="margin-bottom:.6rem">${ic('alert')}<div class="grow"><b>${esc(a.text)}</b><span class="small muted">${dt(a.at)}</span></div>${a.cid ? `<a class="btn sm" href="#/k/${a.cid}">Otwórz</a>` : ''}<button class="btn sm" data-ack="${a.id}">Potwierdź</button></div>`).join('')}
    <div class="kpis">
      <div class="kpi"><div class="l">${ic('play', '').replace('<svg', '<svg style="width:13px;height:13px"')}Aktywne kampanie</div><div class="v">${k.active}</div><div class="s">${num(k.prospects)} prospektów w bazie</div></div>
      <div class="kpi"><div class="l">Wysłane (7 dni)</div><div class="v">${num(k.sent7)}</div><div class="s">${num(k.contacted)} firm skontaktowanych łącznie</div></div>
      <div class="kpi"><div class="l">Odpowiedzi (7 dni)</div><div class="v">${num(k.replies7)}</div><div class="s">wskaźnik odpowiedzi ${pctv(k.replyRate)}</div></div>
      <div class="kpi"><div class="l">Zainteresowani</div><div class="v">${num(k.interested)}</div><div class="s">oznaczeni w „Odpowiedziach”</div></div>
    </div>
    <div class="grid2">
      <div class="card"><div class="card-h"><h3>Wysłane wiadomości dziennie</h3><span class="muted small grow right">ostatnie 21 dni</span></div><div class="card-b">${chartBox('ch1', d.series, 'sent', 'var(--acc)', { label: 'wysłanych' })}</div></div>
      <div class="card"><div class="card-h"><h3>Odpowiedzi dziennie</h3><span class="muted small grow right">bez autoodpowiedzi i odbić</span></div><div class="card-b">${chartBox('ch2', d.series, 'replies', 'var(--vio)', { label: 'odpowiedzi' })}</div></div>
    </div>
    <div class="sp"></div>
    <div class="card"><div class="card-h"><h3>Kampanie w toku</h3><a class="small grow right" href="#/kampanie">Wszystkie kampanie →</a></div>${campTable(d.campaigns, true)}</div>
    <div class="sp"></div>
    <div class="grid2">
      <div class="card"><div class="card-h"><h3>Najnowsze odpowiedzi</h3><a class="small grow right" href="#/odpowiedzi">Wszystkie →</a></div><div>${d.replies.length ? d.replies.map(replyRow).join('') : '<div class="empty">Na razie nikt nie odpisał.</div>'}</div></div>
      <div class="col" style="gap:1rem">
        <div class="card"><div class="card-h"><h3>Do zrobienia</h3><span class="badge grow" style="flex:none">${d.tasks.length}</span></div><div class="card-b" style="padding:.4rem 1.1rem">${d.tasks.length ? d.tasks.map(t => `<div class="row" style="padding:.5rem 0;border-bottom:1px solid var(--line)"><span class="badge ${t.kind === 'reply' ? 'acc' : 'vio'}">${t.kind === 'reply' ? 'Odpowiedz' : 'Zadanie'}</span><div class="grow"><b>${esc(t.title)}</b><div class="tiny muted">${esc(t.p.email || '')} · ${esc(t.cname || '')} · ${rel(t.at)}</div></div><button class="btn sm" data-done="${t.id}">${ic('check')}Zrobione</button></div>`).join('') : '<div class="empty">Brak zadań.</div>'}</div></div>
        <div class="card"><div class="card-h"><h3>Skrzynki dziś</h3><a class="small grow right" href="#/skrzynki">Zarządzaj →</a></div><div class="card-b col">${d.mailboxes.map(mbGauge).join('')}</div></div>
      </div>
    </div>`;
    bindTips(V()); bindReplyRows(V());
    $$('[data-ack]').forEach(b => b.onclick = async () => { await api('alert.ack', { id: b.dataset.ack }); await refreshBoot(); vDash(); });
    $$('[data-done]').forEach(b => b.onclick = async () => { await api('task.done', { id: b.dataset.done }); toast('Oznaczono jako zrobione.'); await refreshBoot(); vDash(); });
  }
  function mbGauge(m) { const u = m.usage, l = m.limits; const st = m.paused ? ['Wstrzymana', 'warn'] : m.breaker === 'open' ? ['Bezpiecznik', 'bad'] : m.status === 'warn' ? ['Uwaga', 'warn'] : m.status === 'error' ? ['Błąd', 'bad'] : ['Gotowa', 'good']; return `<div class="gauge"><div class="row"><b class="grow">${esc(m.email)}</b><span class="badge ${st[1]}">${st[0]}</span></div><div class="bar"><i style="width:${Math.min(100, u.d / l.daily * 100)}%"></i></div><div class="tiny muted">${u.d} / ${l.daily} dziś · ${u.h} / ${l.hourly} w tej godzinie${m.warmup && m.warmup.on ? ' · rozgrzewanie: tydzień ' + m.warmup.week : ''}</div></div>`; }

  /* ================= KAMPANIE – lista ================= */
  function campTable(items, compact) {
    if (!items.length) return `<div class="empty">${ic('send')}<div>Brak kampanii.</div><div class="sp"></div><a class="btn pri" href="#/kampanie/nowa">${ic('plus')}Utwórz pierwszą kampanię</a></div>`;
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kampania</th><th>Status</th><th>Postęp</th><th class="num">Odbiorcy</th><th class="num">Wysłane</th>${compact ? '' : '<th class="num">Otwarcia</th>'}<th class="num">Odpowiedzi</th><th class="num">Odbicia</th><th>Następna wysyłka</th></tr></thead><tbody>${items.map(c => { const s = c.stats; return `<tr class="click camp-row" data-href="#/k/${c.id}"><td><div class="camp-name">${esc(c.name)}</div><div class="camp-meta">${c.settings.langs.map(langFlag).join('')}<span>${c.steps.length} ${plural(c.steps.length, 'krok', 'kroki', 'kroków')}</span><span>· ${esc((c.mailboxEmails || []).join(', ') || 'brak skrzynki')}</span></div></td><td>${cBadge(c.status)}${c.pauseReason === 'bounces' ? '<div class="tiny" style="color:var(--bad)">auto: odbicia</div>' : ''}</td><td><div class="mini"><div class="bar"><i style="width:${s.progress}%"></i></div><span class="tiny muted">${s.progress}% zakończonych · dziś ${s.sentToday}</span></div></td><td class="num">${num(s.total)}</td><td class="num">${num(s.sent)}</td>${compact ? '' : `<td class="num">${s.opened ? num(s.opened) + ' <span class="muted tiny">' + pctv(s.openRate) + '</span>' : '–'}</td>`}<td class="num"><b>${num(s.replied)}</b> <span class="muted tiny">${pctv(s.replyRate)}</span>${s.unhandled ? ` <span class="badge acc">${s.unhandled} nowe</span>` : ''}</td><td class="num">${s.bounced ? num(s.bounced) + ' <span class="tiny" style="color:' + (s.bounceRate > 3 ? 'var(--bad)' : 'var(--muted)') + '">' + pctv(s.bounceRate) + '</span>' : '–'}</td><td class="nowrap small">${c.status === 'active' && s.nextAt ? dt(s.nextAt) : c.status === 'draft' ? '<span class="muted">nie uruchomiona</span>' : '<span class="muted">–</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  async function vCampaigns() {
    crumbs([['Kampanie']]); loading();
    const d = await api('campaigns.list');
    const view = APP.q.widok === 'szablony' ? 'tpl' : 'list';
    let st = APP.q.status || '', q = '';
    const draw = () => {
      const items = d.items.filter(c => (!st || c.status === st) && (!q || c.name.toLowerCase().includes(q)));
      $('#clist').innerHTML = view === 'tpl' ? tplList(d.templates) : campTable(items);
      $$('#clist tr[data-href]').forEach(r => r.onclick = () => location.hash = r.dataset.href);
      $$('#clist [data-usetpl]').forEach(b => b.onclick = () => newCampaignModal({ base: 'template', templateId: b.dataset.usetpl }));
      $$('#clist [data-deltpl]').forEach(b => b.onclick = async () => { if (await confirmBox('Usunąć szablon?', 'Kampanie utworzone z szablonu zostają bez zmian.', 'Usuń', true)) { await api('template.delete', { id: b.dataset.deltpl }); vCampaigns(); } });
    };
    const cnt = s => d.items.filter(c => c.status === s).length;
    V().innerHTML = `<div class="ph"><div><h1>Kampanie</h1><p>Sekwencje e-maili wysyłane z Waszych skrzynek w tempie zwykłej korespondencji – z follow-upami, które same się zatrzymują, gdy ktoś odpisze.</p></div><div class="acts"><a class="btn pri" href="#/kampanie/nowa">${ic('plus')}Nowa kampania</a></div></div>
    <div class="toolbar"><div class="seg"><button class="${view === 'list' ? 'on' : ''}" data-v="list">Kampanie</button><button class="${view === 'tpl' ? 'on' : ''}" data-v="tpl">Szablony sekwencji (${d.templates.length})</button></div>
    ${view === 'list' ? `<div class="search">${ic('search')}<input class="inp" id="cq" placeholder="Szukaj kampanii…"></div><div class="seg" id="stf"><button data-s="" class="${!st ? 'on' : ''}">Wszystkie ${d.items.length}</button><button data-s="active" class="${st === 'active' ? 'on' : ''}">Aktywne ${cnt('active')}</button><button data-s="paused" class="${st === 'paused' ? 'on' : ''}">Wstrzymane ${cnt('paused')}</button><button data-s="draft" class="${st === 'draft' ? 'on' : ''}">Szkice ${cnt('draft')}</button><button data-s="finished" class="${st === 'finished' ? 'on' : ''}">Zakończone ${cnt('finished')}</button></div>` : ''}</div>
    <div class="card" id="clist"></div>`;
    $$('[data-v]').forEach(b => b.onclick = () => location.hash = '#/kampanie' + (b.dataset.v === 'tpl' ? '?widok=szablony' : ''));
    $$('#stf button').forEach(b => b.onclick = () => { st = b.dataset.s; $$('#stf button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    const cq = $('#cq'); if (cq) cq.oninput = () => { q = cq.value.toLowerCase(); draw(); };
    draw();
  }
  function tplList(t) {
    if (!t.length) return '<div class="empty">Brak szablonów. Zapisz dowolną kampanię jako szablon („⋯” → Zapisz jako szablon).</div>';
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Szablon</th><th>Kroki</th><th>Języki</th><th>Dostęp</th><th>Utworzony</th><th></th></tr></thead><tbody>${t.map(x => `<tr><td><b>${esc(x.name)}</b><div class="tiny muted">${x.steps.map((s, i) => s.type === 'task' ? 'zadanie' : (i ? 'follow-up' : 'e-mail')).join(' → ')}</div></td><td>${x.steps.length}</td><td>${x.langs.map(langFlag).join(' ')}</td><td>${x.shared ? '<span class="badge info">Zespół</span>' : '<span class="badge">Mój</span>'}</td><td class="small">${date(x.createdAt)}</td><td class="right nowrap"><button class="btn sm pri" data-usetpl="${x.id}">Użyj</button> <button class="btn sm ghost danger" data-deltpl="${x.id}" title="Usuń">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  async function newCampaignModal(pre = {}) {
    const d = await api('campaigns.list');
    let base = pre.base || 'empty';
    const m = modal({
      title: 'Nowa kampania', sub: 'Nazwij kampanię i wybierz, od czego zacząć. Kroki i odbiorców dodasz w edytorze.',
      body: `<label class="f">Nazwa kampanii<input class="inp" id="nc-name" maxlength="200" placeholder="np. Biura rachunkowe - nowa strona"></label>
      <div class="f" style="font-weight:600;font-size:12.5px">Na czym oprzeć kampanię</div>
      <div class="opt-cards" id="nc-base">
        <label class="opt-card"><input type="radio" name="base" value="empty"><div><b>Pusta</b><span>Zaczniesz od pierwszego kroku e-mail.</span></div></label>
        <label class="opt-card"><input type="radio" name="base" value="template"><div class="grow"><b>Z szablonu</b><span>Kroki i treści z gotowej sekwencji (także wielojęzyczne).</span><select class="inp sm" id="nc-tpl" style="margin-top:.4rem">${d.templates.map(t => `<option value="${t.id}" ${t.id === pre.templateId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div></label>
        <label class="opt-card"><input type="radio" name="base" value="copy"><div class="grow"><b>Kopia istniejącej kampanii</b><span>Kroki i ustawienia, bez odbiorców.</span><select class="inp sm" id="nc-copy" style="margin-top:.4rem">${d.items.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div></label>
      </div>
      <div class="f" style="font-weight:600;font-size:12.5px">Typ kampanii</div>
      <div class="opt-cards" id="nc-kind"><label class="opt-card on"><input type="radio" name="kind" value="commercial" checked><div><b>Handlowa</b><span>Oferta, katalog, zaproszenie do współpracy. Dołącza stopkę z informacją handlową i linkiem wypisu.</span></div></label><label class="opt-card"><input type="radio" name="kind" value="service"><div><b>Niehandlowa</b><span>Sprawa w toku, potwierdzenie zamówienia, umówienie spotkania - bez treści promocyjnych.</span></div></label></div>`,
      foot: `<button class="btn" data-x>Anuluj</button><button class="btn pri" id="nc-ok">Utwórz szkic</button>`,
      onOpen(m) {
        const sync = () => { $$('#nc-base .opt-card,#nc-kind .opt-card', m).forEach(c => c.classList.toggle('on', $('input', c).checked)); };
        $$(`#nc-base input`, m).forEach(r => { r.checked = r.value === base; r.onchange = sync; }); $$('#nc-kind input', m).forEach(r => r.onchange = sync); sync();
        $('#nc-tpl', m).onfocus = () => { $('#nc-base input[value=template]', m).checked = true; sync(); };
        $('#nc-copy', m).onfocus = () => { $('#nc-base input[value=copy]', m).checked = true; sync(); };
        $('#nc-ok', m).onclick = async () => {
          const r = await api('campaign.create', { name: $('#nc-name', m).value, kind: $('#nc-kind input:checked', m).value, base: $('#nc-base input:checked', m).value, templateId: $('#nc-tpl', m).value, copyId: $('#nc-copy', m).value });
          m.close(); await refreshBoot(); location.hash = '#/k/' + r.id + '/edytuj';
        };
      }
    });
    if (location.hash.includes('/nowa')) { const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (location.hash.includes('/nowa')) history.replaceState(null, '', '#/kampanie'); } }); obs.observe(document.body, { childList: true }); }
  }

  /* ================= KAMPANIA – szczegóły ================= */
  async function vCampaign(id) {
    loading();
    const d = await api('campaign.get', { id }), c = d.c, s = c.stats;
    crumbs([['Kampanie', '#/kampanie'], [c.name]]);
    const tab = APP.q.tab || 'summary';
    const acts = [];
    if (c.status === 'draft') acts.push(`<a class="btn pri" href="#/k/${id}/edytuj?tab=launch">${ic('play')}Uruchom…</a>`);
    if (c.status === 'active') acts.push(`<button class="btn" data-a="pause">${ic('pause')}Wstrzymaj</button>`);
    if (c.status === 'paused') acts.push(`<button class="btn pri" data-a="resume">${ic('play')}Wznów</button>`);
    if (c.status !== 'stopped' && c.status !== 'finished') acts.push(`<a class="btn" href="#/k/${id}/edytuj">${ic('edit')}Edytuj</a>`);
    acts.push(`<button class="btn icon" data-a="menu" title="Więcej">${ic('dots')}</button>`);
    V().innerHTML = `
    <div class="ph"><div><div class="row wrap" style="gap:.5rem"><h1>${esc(c.name)}</h1>${cBadge(c.status)}<span class="badge">${c.kind === 'commercial' ? 'Handlowa' : 'Niehandlowa'}</span></div>
      <p class="row wrap" style="gap:.4rem .9rem;font-size:13px"><span>Nadawcy: <b>${esc(c.mailboxEmails.join(', ') || '–')}</b></span><span>Języki: ${c.settings.langs.map(langFlag).join(' ')}</span><span>${c.launchedAt ? 'Uruchomiona ' + date(c.launchedAt) : 'Utworzona ' + date(c.createdAt)}</span>${c.status === 'active' ? `<span>Następna wysyłka: <b>${s.nextAt ? dt(s.nextAt) : 'nic nie czeka'}</b></span>` : ''}</p></div>
      <div class="acts">${acts.join('')}</div></div>
    ${c.status === 'paused' ? `<div class="alert warn" style="margin-bottom:1rem">${ic('pause')}<div><b>Kampania wstrzymana${c.pauseReason === 'bounces' ? ' automatycznie – za dużo odbić' : ''}</b>Nowe wiadomości i follow-upy nie wychodzą. Odpowiedzi nadal są wykrywane.${c.pauseReason === 'bounces' ? ' Sprawdź jakość adresów w „Odbiorcach”, zanim wznowisz.' : ''}</div></div>` : ''}
    ${s.check ? `<div class="alert warn" style="margin-bottom:1rem">${ic('alert')}<div class="grow"><b>${s.check} ${plural(s.check, 'odbiorca czeka', 'odbiorców czeka', 'odbiorców czeka')} na decyzję</b>Najczęściej brakuje danych do pól w treści albo adres jest na liście wykluczeń.</div><a class="btn sm" href="#/do-sprawdzenia">Sprawdź</a></div>` : ''}
    <div class="tabs" id="ctabs">${[['summary', 'Podsumowanie'], ['steps', 'Kroki', c.steps.length], ['recipients', 'Odbiorcy', s.total], ['tasks', 'Zadania', d.tasks.filter(t => !t.done).length || ''], ['replies', 'Odpowiedzi', s.replies]].map(([k, l, n]) => `<a href="#/k/${id}?tab=${k}" class="${tab === k ? 'on' : ''}">${l}${n !== undefined && n !== '' ? `<span class="c">${n}</span>` : ''}</a>`).join('')}</div>
    <div id="ctab"></div>`;
    $$('[data-a]').forEach(b => b.onclick = () => campAction(c, b.dataset.a, b));
    const T = $('#ctab');
    if (tab === 'summary') {
      T.innerHTML = `<div class="kpis">
        <div class="kpi"><div class="l">Odbiorcy</div><div class="v">${num(s.total)}</div><div class="s">${num(s.contacted)} skontaktowanych · ${num(s.queued + s.pending)} w kolejce</div></div>
        <div class="kpi"><div class="l">Wysłane</div><div class="v">${num(s.sent)}</div><div class="s">dziś ${s.sentToday}</div></div>
        <div class="kpi"><div class="l">Otwarcia <span title="Szacunkowe: Apple Mail i skanery antywirusowe zawyżają otwarcia.">${ic('info').replace('<svg', '<svg style="width:13px;height:13px"')}</span></div><div class="v">${c.settings.trackOpens ? pctv(s.openRate) : '–'}</div><div class="s">${c.settings.trackOpens ? num(s.opened) + ' odbiorców (szac.)' : 'śledzenie wyłączone'}</div></div>
        <div class="kpi"><div class="l">Odpowiedzi</div><div class="v">${pctv(s.replyRate)}</div><div class="s">${num(s.replied)} odbiorców · ${s.interested} zainteresowanych</div></div>
        <div class="kpi"><div class="l">Odbicia</div><div class="v" style="${s.bounceRate > 3 ? 'color:var(--bad)' : ''}">${pctv(s.bounceRate)}</div><div class="s">${num(s.bounced)} adresów · próg ${c.settings.bounceStop}%</div></div>
        <div class="kpi"><div class="l">Wypisy</div><div class="v">${num(s.unsub)}</div><div class="s">${pct(s.unsub, s.contacted)} skontaktowanych</div></div>
      </div>
      <div class="grid2"><div class="card"><div class="card-h"><h3>Lejek</h3><span class="muted small grow right">mianownik: odbiorcy z co najmniej 1 wysyłką</span></div><div class="card-b">${funnel([['Skontaktowani', s.contacted, 'var(--acc)'], ['Otworzyli (szac.)', s.opened, '#8fb85a', pctv(s.openRate)], ['Odpowiedzieli', s.replied, 'var(--vio)', pctv(s.replyRate)], ['Zainteresowani', s.interested, 'var(--good)', pct(s.interested, s.contacted)]])}</div></div>
      <div class="card"><div class="card-h"><h3>Status odbiorców</h3></div><div class="card-b">${funnel([['W sekwencji', s.active, 'var(--good)'], ['W kolejce', s.queued + s.pending, 'var(--info)'], ['Odpowiedzieli', s.replied, 'var(--vio)'], ['Zakończeni bez odp.', s.finished, '#9aa58e'], ['Odbici / wypisani', s.bounced + s.unsub, 'var(--bad)'], ['Do sprawdzenia', s.check, 'var(--warn)']].map(r => [r[0], r[1], r[2], pct(r[1], s.total)]))}</div></div></div>
      <div class="sp"></div>
      <div class="card"><div class="card-h"><h3>Wysłane dziennie</h3><span class="muted small grow right">14 dni</span></div><div class="card-b">${chartBox('ch3', d.series, 'sent', 'var(--acc)', { label: 'wysłanych', h: 150 })}</div></div>
      <div class="sp"></div>
      <div class="card"><div class="card-h"><h3>Skrzynki nadawcze w tej kampanii</h3><span class="muted small grow right">odbiorcy rozłożeni po równo – rotacja skrzynek</span></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Skrzynka</th><th>Stan</th><th class="num">Odbiorcy</th><th class="num">Wysłane</th><th class="num">Odpowiedzi</th><th class="num">Odbicia</th><th class="num">Wypisy</th></tr></thead><tbody>${d.mailboxes.map(m => `<tr><td><b>${esc(m.email)}</b></td><td>${m.status === 'ok' ? '<span class="badge good">Gotowa</span>' : m.status === 'paused' ? '<span class="badge warn">Wstrzymana</span>' : m.status === 'breaker' ? '<span class="badge bad">Bezpiecznik</span>' : '<span class="badge warn">Uwaga</span>'}</td><td class="num">${m.recipients}</td><td class="num">${m.sent}</td><td class="num">${m.replied}</td><td class="num">${m.bounced} <span class="tiny muted">${pct(m.bounced, m.recipients)}</span></td><td class="num">${m.unsub}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="sp"></div>
      <div class="card"><div class="card-h"><h3>Ustawienia wysyłki</h3><a class="small grow right" href="#/k/${id}/edytuj?tab=settings">Zmień →</a></div><div class="card-b grid3 small">
        <div><div class="muted">Okno wysyłki</div><b>${['', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].filter((x, i) => c.settings.days.includes(i)).join(', ')} · ${c.settings.from}–${c.settings.to}</b>${c.settings.recipientTz ? '<div class="tiny muted">w strefie czasowej odbiorcy</div>' : ''}</div>
        <div><div class="muted">Tempo</div><b>do ${c.settings.dailyNew} nowych odbiorców dziennie</b><div class="tiny muted">follow-upy się nie liczą</div></div>
        <div><div class="muted">Reguły</div><b>${c.settings.stopCompany ? 'Odpowiedź zatrzymuje całą firmę' : 'Odpowiedź zatrzymuje tylko osobę'}</b><div class="tiny muted">auto-pauza przy odbiciach > ${c.settings.bounceStop}%</div></div></div></div>`;
      bindTips(T);
    }
    if (tab === 'steps') {
      T.innerHTML = `<div class="col" style="gap:0">${c.steps.map((st, i) => { const ss = d.steps[i]; const best = ss.vars.length > 1 ? ss.vars.filter(v => v.sent >= 5).sort((a, b) => b.replies / b.sent - a.replies / a.sent || b.opened / b.sent - a.opened / a.sent)[0] : null; return `${i ? `<div class="seq-gap"><span class="pill">${ic('clock')}${delayText(st.delay)}${st.type === 'email' ? ' · ' + (st.thread === 'same' ? 'w tym samym wątku' : 'nowy wątek') : ''}</span></div>` : ''}<div class="step ${st.skip ? 'off' : ''}"><div class="step-h" style="cursor:default"><span class="step-n ${st.type === 'task' ? 'task' : ''}">${i + 1}</span><div class="step-t"><b>${st.type === 'task' ? 'Zadanie: ' + esc(st.title) : esc(firstSubject(st, c) || '(Re: poprzedni temat)')}</b><span>${st.type === 'task' ? 'zadanie dla handlowca' : st.variants.length > 1 ? 'test A/B: ' + st.variants.length + ' warianty' : 'e-mail'}${st.skip ? ' · pominięty' : ''}${st.cond ? ' · warunek: ' + condText(st.cond, c) : ''}</span></div>
        <div class="row" style="gap:1.4rem;text-align:right">${st.type === 'task' ? `<div><div class="tiny muted">Zadania</div><b>${d.tasks.filter(t => !t.kind).length}</b></div>` : `<div><div class="tiny muted">Wysłane</div><b>${ss.sent}</b></div><div><div class="tiny muted">Otwarcia</div><b>${pct(ss.opened, ss.sent)}</b></div><div><div class="tiny muted">Odpowiedzi</div><b>${ss.replies}</b> <span class="tiny muted">${pct(ss.replies, ss.sent)}</span></div><div><div class="tiny muted">Odbicia</div><b>${ss.bounces}</b></div>`}</div></div>
        ${ss.vars.length > 1 ? `<div class="step-b" style="padding:.6rem 1rem"><table class="tbl"><thead><tr><th>Wariant</th><th>Temat</th><th class="num">Wysłane</th><th class="num">Otwarcia</th><th class="num">Odpowiedzi</th><th></th></tr></thead><tbody>${ss.vars.map(v => { const sv = st.variants.find(x => x.key === v.key); const ct = sv.content[c.settings.defaultLang] || Object.values(sv.content)[0] || {}; return `<tr><td><b>${v.key}</b>${v.on ? '' : ' <span class="badge">wyłączony</span>'}</td><td class="small">${esc(ct.subject || '')}</td><td class="num">${v.sent}</td><td class="num">${pct(v.opened, v.sent)}</td><td class="num">${v.replies} <span class="tiny muted">${pct(v.replies, v.sent)}</span></td><td>${best && best.key === v.key ? '<span class="badge good">' + ic('star').replace('<svg', '<svg style="width:11px;height:11px"') + 'prowadzi</span>' : ''}</td></tr>`; }).join('')}</tbody></table><div class="tiny muted">Każdy odbiorca dostaje zawsze ten sam wariant. Wyniki są wiarygodne od ok. 50 wysyłek na wariant.</div></div>` : ''}</div>`; }).join('')}</div>`;
    }
    if (tab === 'recipients') await recipientsTab(T, c, false);
    if (tab === 'tasks') {
      T.innerHTML = `<div class="card">${d.tasks.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Zadanie</th><th>Kontakt</th><th>Utworzone</th><th>Stan</th><th></th></tr></thead><tbody>${d.tasks.sort((a, b) => b.at - a.at).map(t => `<tr><td><b>${esc(t.title)}</b><div class="tiny muted">${esc(t.desc || '')}</div></td><td>${esc(t.p.company || '')}<div class="tiny muted">${esc(t.p.email || '')}</div></td><td class="small">${dt(t.at)}</td><td>${t.done ? '<span class="badge good">Wykonane</span>' : '<span class="badge warn">Otwarte</span>'}</td><td class="right">${t.done ? '' : `<button class="btn sm" data-done="${t.id}">${ic('check')}Wykonane</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Kampania nie ma zadań. Dodaj krok „Zadanie” w sekwencji, np. telefon po drugim mailu.</div>'}</div>`;
      $$('[data-done]', T).forEach(b => b.onclick = async () => { await api('task.done', { id: b.dataset.done }); vCampaign(id); });
    }
    if (tab === 'replies') { const r = await api('replies.list', { cid: id, cls: 'all' }); T.innerHTML = `<div class="card">${r.items.length ? r.items.map(replyRow).join('') : '<div class="empty">Brak odpowiedzi.</div>'}</div>`; bindReplyRows(T); }
  }
  const delayText = d => d.unit === 'hours' ? `po ${d.n} ${plural(d.n, 'godzinie', 'godzinach', 'godzinach')}` : `po ${d.n} ${d.n === 1 ? 'dniu' : 'dniach'}${d.business ? (d.n === 1 ? ' roboczym' : ' roboczych') : ''}`;
  const firstSubject = (st, c) => { if (st.type !== 'email') return ''; const v = st.variants[0]; if (!v) return ''; const ct = v.content[c.settings.defaultLang] || Object.values(v.content)[0]; return ct ? ct.subject : ''; };
  function condText(cond, c) { const k = { opened: 'otworzył', clicked: 'kliknął link', field: 'pole „' + (cond.field || '') + '” ma wartość' }[cond.kind]; const t = x => x === 'next' ? 'dalej' : x === 'end' ? 'koniec' : 'krok ' + (c.steps.findIndex(s => s.id === x) + 1); return `jeśli ${k} → ${t(cond.yes)}, jeśli nie → ${t(cond.no)}`; }
  async function campAction(c, a, btn) {
    if (a === 'pause') { await api('campaign.pause', { id: c.id }); toast('Kampania wstrzymana.'); }
    if (a === 'resume') { await api('campaign.resume', { id: c.id }); toast('Kampania wznowiona.'); }
    if (a === 'menu') {
      const m = modal({ title: 'Więcej działań', body: `<div class="col">
        <button class="btn" data-m="dup">${ic('copy')}Duplikuj kampanię (bez odbiorców)</button>
        <button class="btn" data-m="tpl">${ic('star')}Zapisz jako szablon</button>
        <button class="btn" data-m="csv">${ic('down')}Eksportuj odbiorców do CSV</button>
        ${c.status !== 'draft' && c.status !== 'stopped' && c.status !== 'finished' ? `<button class="btn danger" data-m="stop">${ic('stop')}Przerwij kampanię na stałe</button>` : ''}
        ${c.status === 'draft' ? `<button class="btn danger" data-m="del">${ic('trash')}Usuń szkic</button>` : ''}</div>` });
      $$('[data-m]', m).forEach(b => b.onclick = async () => {
        const k = b.dataset.m; m.close();
        if (k === 'dup') { const r = await api('campaign.create', { name: c.name + ' (kopia)', kind: c.kind, base: 'copy', copyId: c.id }); location.hash = '#/k/' + r.id + '/edytuj'; return; }
        if (k === 'tpl') { const mm = modal({ title: 'Zapisz jako szablon', sub: 'Szablon zapisze kroki i treści (wariant A, wszystkie języki), bez odbiorców.', body: `<label class="f">Nazwa szablonu<input class="inp" id="tn" value="${esc(c.name)}"></label><label class="chk"><input type="checkbox" id="ts" checked>Udostępnij całemu zespołowi</label>`, foot: '<button class="btn" data-x>Anuluj</button><button class="btn pri" id="tok">Zapisz szablon</button>' }); $('#tok', mm).onclick = async () => { await api('campaign.saveTemplate', { id: c.id, name: $('#tn', mm).value, shared: $('#ts', mm).checked }); mm.close(); toast('Zapisano szablon.'); }; return; }
        if (k === 'csv') { const r = await api('export.recipients', { id: c.id }); downloadCSV(r.name + '.csv', r.rows); return; }
        if (k === 'stop') { if (await confirmBox('Przerwać kampanię?', 'Żaden odbiorca nie dostanie już kolejnych wiadomości. Tego nie da się cofnąć – jeśli chcesz tylko przerwy, użyj „Wstrzymaj”.', 'Przerwij kampanię', true)) { await api('campaign.stop', { id: c.id }); toast('Kampania przerwana.'); vCampaign(c.id); } return; }
        if (k === 'del') { if (await confirmBox('Usunąć szkic?', 'Szkic i lista jego odbiorców zostaną usunięte (prospekci zostają w bazie).', 'Usuń', true)) { await api('campaign.delete', { id: c.id }); location.hash = '#/kampanie'; } }
      });
      return;
    }
    await refreshBoot(); vCampaign(c.id);
  }
  function downloadCSV(name, rows) { const csv0 = rows.map(r => r.map(v => { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n'); const mm = modal({ size: 'wide', title: 'Eksport CSV', sub: esc(name) + ' – ' + (rows.length - 1) + ' wierszy', body: `<textarea class="inp mono" rows="10" readonly>${esc(csv0)}</textarea>`, foot: '<button class="btn" id="cpy">Kopiuj</button><button class="btn pri" id="dl">Pobierz plik</button>' }); $('#cpy', mm).onclick = async () => { try { await navigator.clipboard.writeText(csv0); toast('Skopiowano.'); } catch (e) { $('textarea', mm).select(); toast('Zaznaczono – skopiuj Ctrl+C.'); } }; $('#dl', mm).onclick = () => downloadCSVfile(name, rows); }
  function downloadCSVfile(name, rows) { const csv = '﻿' + rows.map(r => r.map(v => { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name.replace(/[\\/:*?"<>|]/g, '_'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  /* ---------- odbiorcy kampanii (widok i edytor) ---------- */
  async function recipientsTab(T, c, inEditor) {
    let st = 'all', q = '', sel = new Set();
    const draw = async () => {
      const r = await api('recipients.list', { id: c.id, status: st, q });
      const all = await api('recipients.list', { id: c.id });
      const cnt = k => all.items.filter(e => k === 'all' ? true : k === 'active' ? ['active', 'queued', 'waiting_task'].includes(e.status) : e.status === k).length;
      T.innerHTML = `<div class="toolbar"><div class="search">${ic('search')}<input class="inp" id="rq" placeholder="Szukaj odbiorcy…" value="${esc(q)}"></div>
        <select class="inp" id="rst" style="width:auto">${[['all', 'Wszyscy'], ['pending', 'Czekają na start'], ['active', 'W sekwencji / kolejce'], ['replied', 'Odpowiedzieli'], ['finished', 'Zakończeni bez odp.'], ['bounced', 'Odbici'], ['unsub', 'Wypisani'], ['check', 'Do sprawdzenia'], ['paused', 'Wstrzymani'], ['stopped', 'Przerwani']].filter(([k]) => k === 'all' || cnt(k)).map(([k, l]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${l} (${cnt(k)})</option>`).join('')}</select>
        <span class="grow"></span>
        ${c.status !== 'stopped' && c.status !== 'finished' ? `<button class="btn pri" id="radd">${ic('plus')}Dodaj odbiorców</button>` : ''}</div>
        <div class="row wrap" id="rbulk" style="display:none;margin-bottom:.7rem;background:var(--acc-soft);padding:.5rem .7rem;border-radius:10px"><b id="rsel"></b><span class="grow"></span>${c.status === 'draft' ? `<button class="btn sm danger" data-b="remove">${ic('trash')}Usuń z kampanii</button>` : `<button class="btn sm" data-b="pause">${ic('pause')}Wstrzymaj</button><button class="btn sm" data-b="resume">${ic('play')}Wznów</button><button class="btn sm danger" data-b="stop">${ic('stop')}Przerwij</button>`}</div>
        <div class="card">${r.items.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" id="rall"></th><th>Odbiorca</th><th>Firma</th><th>Język</th><th>Status</th><th>Krok</th><th class="num">Wysłane</th><th class="num">Otw.</th><th>Następna</th><th>Skrzynka</th></tr></thead><tbody>${r.items.map(e => `<tr><td><input type="checkbox" data-e="${e.id}" ${sel.has(e.id) ? 'checked' : ''}></td><td><a href="javascript:void 0" data-p="${e.p.id}"><b>${esc([e.p.first, e.p.last].join(' ').trim() || '—')}</b></a><div class="tiny muted">${esc(e.p.email)}</div></td><td class="small">${esc(e.p.company)}<div class="tiny muted">${esc(e.p.country)}</div></td><td>${langFlag(e.lang)}</td><td>${eBadge(e.status)}${e.reason ? `<div class="tiny muted" style="max-width:220px">${esc(REASON(e.reason))}</div>` : ''}</td><td class="small">${e.sent || e.status !== 'pending' ? (e.step + 1) + ' / ' + c.steps.length : '–'}</td><td class="num">${e.sent}</td><td class="num">${e.opens || '–'}</td><td class="small nowrap">${e.nextAt && !['replied', 'bounced', 'unsub', 'finished', 'stopped'].includes(e.status) ? dt(e.nextAt) : '–'}</td><td class="tiny muted">${esc(e.mailboxEmail || '–')}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${ic('users')}<div>${all.items.length ? 'Nikt nie pasuje do filtra.' : 'Kampania nie ma jeszcze odbiorców.'}</div></div>`}</div>`;
      const upd = () => { const b = $('#rbulk', T); b.style.display = sel.size ? 'flex' : 'none'; $('#rsel', T).textContent = 'Zaznaczono: ' + sel.size; };
      $$('[data-e]', T).forEach(x => x.onchange = () => { x.checked ? sel.add(x.dataset.e) : sel.delete(x.dataset.e); upd(); });
      const ra = $('#rall', T); if (ra) ra.onchange = () => { $$('[data-e]', T).forEach(x => { x.checked = ra.checked; ra.checked ? sel.add(x.dataset.e) : sel.delete(x.dataset.e); }); upd(); };
      upd();
      $$('[data-b]', T).forEach(b => b.onclick = async () => { const a = b.dataset.b; if (a === 'remove') await api('recipients.remove', { id: c.id, eids: [...sel] }); else await api('recipients.action', { id: c.id, eids: [...sel], action: a }); sel.clear(); toast('Zapisano.'); draw(); });
      $('#rq', T).onchange = () => { q = $('#rq', T).value; draw(); };
      $('#rst', T).onchange = () => { st = $('#rst', T).value; draw(); };
      $$('[data-p]', T).forEach(a => a.onclick = () => prospectModal(a.dataset.p));
      const add = $('#radd', T); if (add) add.onclick = () => addRecipientsModal(c, draw);
    };
    await draw();
  }
  async function addRecipientsModal(c, after) {
    let q = '', tag = '', lang = '', onlyFree = true, sel = new Set(), page = 0, data = null;
    const m = modal({
      size: 'wide', title: 'Dodaj odbiorców', sub: `Wybierz kontakty z bazy prospektów albo zaimportuj plik Excel lub CSV. Język odbiorcy wybiera wersję językową wiadomości (kampania: ${c.settings.langs.map(l => l.toUpperCase()).join(', ')}).`,
      body: `<div class="seg"><button class="on" data-src="db">Z bazy prospektów</button><button data-src="csv">Import z Excela / CSV</button></div><div id="ar-b"></div>`,
      foot: `<span class="muted small grow" id="ar-info"></span><button class="btn" data-x>Anuluj</button><button class="btn pri" id="ar-ok">Dodaj zaznaczonych</button>`
    });
    const B = $('#ar-b', m);
    const drawDb = async () => {
      data = await api('prospects.list', { q, tag, lang, status: onlyFree ? 'free' : '', page });
      B.innerHTML = `<div class="toolbar" style="margin:0"><div class="search">${ic('search')}<input class="inp" id="aq" placeholder="Firma, e-mail, kraj…" value="${esc(q)}"></div><select class="inp" id="at" style="width:auto"><option value="">Każdy tag</option>${data.tags.map(t => `<option ${t === tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select class="inp" id="al" style="width:auto"><option value="">Każdy język</option>${LK.map(l => `<option value="${l}" ${l === lang ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select><label class="chk"><input type="checkbox" id="af" ${onlyFree ? 'checked' : ''}>Tylko wolni</label></div>
      <div class="row small"><button class="btn sm" id="aall">Zaznacz wszystkich pasujących (${data.total})</button><span class="muted">Zaznaczono: <b>${sel.size}</b></span></div>
      <div class="card" style="box-shadow:none"><div class="tbl-wrap" style="max-height:380px;overflow:auto"><table class="tbl"><thead><tr><th></th><th>Kontakt</th><th>Firma</th><th>Język</th><th>Status</th><th>Tagi</th></tr></thead><tbody>${data.items.map(p => `<tr><td><input type="checkbox" data-pp="${p.id}" ${sel.has(p.id) ? 'checked' : ''} ${p.st.k !== 'free' && p.st.k !== 'cooldown' && p.st.k !== 'replied' && p.st.k !== 'in_campaign' ? 'disabled' : ''}></td><td><b>${esc([p.first, p.last].join(' ').trim() || 'Kontakt ogólny')}</b><div class="tiny muted">${esc(p.email)}</div></td><td class="small">${esc(p.company)} <span class="muted">${esc(p.country)}</span></td><td>${langFlag(p.lang)}${c.settings.langs.includes(p.lang) ? '' : ` <span class="tiny muted" title="Brak tej wersji językowej – dostanie ${c.settings.defaultLang.toUpperCase()}">→${c.settings.defaultLang.toUpperCase()}</span>`}</td><td><span class="badge ${PST[p.st.k][1]}">${PST[p.st.k][0]}</span>${p.st.cname ? `<div class="tiny muted">${esc(p.st.cname)}</div>` : ''}</td><td class="tiny muted">${p.tags.map(esc).join(', ')}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Brak kontaktów.</td></tr>'}</tbody></table></div>${data.total > data.size ? `<div class="pager">${data.page * data.size + 1}–${Math.min(data.total, (data.page + 1) * data.size)} z ${data.total}<button class="btn sm" id="apv" ${page ? '' : 'disabled'}>‹</button><button class="btn sm" id="anx" ${(page + 1) * data.size >= data.total ? 'disabled' : ''}>›</button></div>` : ''}</div>`;
      $('#aq', B).onchange = e => { q = e.target.value; page = 0; drawDb(); }; $('#at', B).onchange = e => { tag = e.target.value; page = 0; drawDb(); }; $('#al', B).onchange = e => { lang = e.target.value; page = 0; drawDb(); }; $('#af', B).onchange = e => { onlyFree = e.target.checked; page = 0; drawDb(); };
      $$('[data-pp]', B).forEach(x => x.onchange = () => { x.checked ? sel.add(x.dataset.pp) : sel.delete(x.dataset.pp); info(); });
      $('#aall', B).onclick = async () => { const all = []; for (let pg = 0; pg * 50 < data.total; pg++) { const r = await api('prospects.list', { q, tag, lang, status: onlyFree ? 'free' : '', page: pg }); r.items.forEach(p => all.push(p.id)); } all.forEach(i => sel.add(i)); drawDb(); };
      const pv = $('#apv', B), nx = $('#anx', B); if (pv) pv.onclick = () => { page--; drawDb(); }; if (nx) nx.onclick = () => { page++; drawDb(); };
      info();
    };
    const info = () => { $('#ar-info', m).textContent = sel.size ? `Do dodania: ${sel.size}. Wykluczeni i już obecni w kampanii zostaną pominięci.` : ''; };
    $$('[data-src]', m).forEach(b => b.onclick = () => { $$('[data-src]', m).forEach(x => x.classList.toggle('on', x === b)); if (b.dataset.src === 'db') { $('#ar-ok', m).style.display = ''; drawDb(); } else { $('#ar-ok', m).style.display = 'none'; importUI(B, async ids => { const r = await api('recipients.add', { id: c.id, pids: ids }); toast(`Dodano ${r.added} odbiorców.` + (r.excl ? ` Pominięto wykluczonych: ${r.excl}.` : '')); m.close(); await refreshBoot(); after && after(); }); } });
    $('#ar-ok', m).onclick = async () => { if (!sel.size) return toast('Zaznacz kontakty.'); const r = await api('recipients.add', { id: c.id, pids: [...sel] }); toast(`Dodano ${r.added} odbiorców.` + (r.skipped ? ` Już w kampanii: ${r.skipped}.` : '') + (r.excl ? ` Wykluczeni: ${r.excl}.` : '')); m.close(); after && after(); };
    drawDb();
  }

  /* ---------- import CSV ---------- */
  function parseCSV(text) {
    text = text.replace(/^﻿/, ''); const first = text.split(/\r?\n/)[0] || ''; const d = [';', ',', '\t'].map(x => [x, first.split(x).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; } else if (ch === '"') q = true; else if (ch === d) { row.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim())) rows.push(row); row = []; } else f += ch; }
    row.push(f); if (row.some(x => x.trim())) rows.push(row); return rows;
  }
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
    let e = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('zip');
    let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), td = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nl));
      files[name] = { meth, csize, off }; p += 46 + nl + xl + cl;
    }
    return async name => {
      const f = files[name]; if (!f) return null;
      const st = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), raw = u8.subarray(st, st + f.csize);
      if (f.meth === 0) return td.decode(raw);
      if (f.meth !== 8) throw new Error('meth');
      return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }
  async function readXLSX(buf, idx) {
    const get = await unzip(buf), X = t => new DOMParser().parseFromString(t, 'application/xml'), L = (d, n) => [...d.getElementsByTagNameNS('*', n)];
    const wb = X(await get('xl/workbook.xml') || ''), rels = X(await get('xl/_rels/workbook.xml.rels') || '<r/>');
    const sh = L(wb, 'sheet').map(s => ({ name: s.getAttribute('name'), rid: s.getAttribute('r:id') || [...s.attributes].find(a => a.localName === 'id')?.value }));
    if (!sh.length) throw new Error('nosheet');
    if (idx < 0) {
      const at = +((L(wb, 'workbookView')[0] || { getAttribute: () => 0 }).getAttribute('activeTab') || 0);
      const order = [at, ...sh.map((_, i) => i).filter(i => i !== at)];
      for (const i of order) { const r = await readXLSX(buf, i); if (r.rows.filter(x => x.some(v => String(v).trim())).length >= 2) return r; }
      idx = at;
    }
    const cur = sh[Math.min(idx, sh.length - 1)];
    const rel = L(rels, 'Relationship').find(r => r.getAttribute('Id') === cur.rid);
    let path = rel ? rel.getAttribute('Target') : 'worksheets/sheet1.xml';
    path = path.startsWith('/') ? path.slice(1) : 'xl/' + path.replace(/^\.\//, '');
    const ssx = await get('xl/sharedStrings.xml'), ss = ssx ? L(X(ssx), 'si').map(si => L(si, 't').map(t => t.textContent).join('')) : [];
    const ws = X(await get(path) || '');
    const col = r => { let c = 0; for (const ch of r.replace(/\d+/g, '')) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
    const rows = [];
    L(ws, 'row').forEach(rw => {
      const out = []; let ci = 0;
      L(rw, 'c').forEach(c => {
        const r = c.getAttribute('r'); if (r) ci = col(r);
        const t = c.getAttribute('t'), v = L(c, 'v')[0]; let val = '';
        if (t === 's') val = v ? (ss[+v.textContent] || '') : '';
        else if (t === 'inlineStr') val = L(c, 't').map(x => x.textContent).join('');
        else if (t === 'b') val = v && v.textContent === '1' ? 'TAK' : 'NIE';
        else if (v) { val = v.textContent; if (t !== 'str' && t !== 'e' && /^-?[\d.]+(e[+-]?\d+)?$/i.test(val)) { const nmb = Number(val); if (isFinite(nmb)) val = Number.isInteger(nmb) ? BigInt(Math.round(nmb)).toString() : String(nmb); } }
        while (out.length < ci) out.push('');
        out[ci] = val; ci++;
      });
      rows.push(out);
    });
    const w = Math.max(0, ...rows.map(r => r.length));
    rows.forEach(r => { while (r.length < w) r.push(''); });
    return { rows, sheets: sh.map(s => s.name), name: cur.name };
  }
  const MAPF = [['', '— pomiń —'], ['email', 'E-mail *'], ['first', 'Imię'], ['last', 'Nazwisko'], ['title', 'Stanowisko'], ['company', 'Firma'], ['www', 'Strona www'], ['country', 'Kraj (kod, np. DE)'], ['lang', 'Język (pl/en/de/nl/ru)'], ['zwrot', 'Zwrot grzecznościowy'], ['pole1', 'Pole 1'], ['pole2', 'Pole 2'], ['pole3', 'Pole 3'], ['pole4', 'Pole 4'], ['pole5', 'Pole 5']];
  function guessMap(h) { h = h.toLowerCase(); if (/mail/.test(h)) return 'email'; if (/^(imi|first|vorname|voornaam)/.test(h)) return 'first'; if (/(nazw.*sko|last|nachname|achternaam|surname)/.test(h)) return 'last'; if (/(stanow|title|position|funktion)/.test(h)) return 'title'; if (/(firm|company|unternehmen|bedrijf|organi)/.test(h)) return 'company'; if (/(www|web|site|url)/.test(h)) return 'www'; if (/(kraj|country|land)/.test(h)) return 'country'; if (/(jęz|jez|lang|sprache)/.test(h)) return 'lang'; if (/zwrot|salut|anrede/.test(h)) return 'zwrot'; const m = h.match(/pole\s*_?([1-5])/); if (m) return 'pole' + m[1]; return ''; }
  function importUI(B, onDone) {
    B.innerHTML = `<div class="drop" id="dz">${ic('up')}<div><b>Upuść plik Excel (.xlsx) lub CSV</b> albo kliknij, aby wybrać</div><div class="tiny">Pierwszy wiersz to nagłówki kolumn. CSV: separator ; lub , (kodowanie UTF-8).</div><input type="file" id="df" accept=".xlsx,.xlsm,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden></div><div id="dmap"></div>`;
    const dz = $('#dz', B), df = $('#df', B);
    dz.onclick = () => df.click();
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]); };
    df.onchange = () => df.files[0] && read(df.files[0]);
    let buf = null;
    async function read(file) {
      if (file.size > 10 * 1024 * 1024) return toast('Plik może mieć najwyżej 10 MB.', 'bad');
      const nm = file.name.toLowerCase();
      if (/\.xls$/.test(nm)) return toast('Stary format .xls nie jest obsługiwany. Zapisz plik w Excelu jako .xlsx i spróbuj ponownie.', 'bad');
      try {
        buf = await file.arrayBuffer();
        const u = new Uint8Array(buf, 0, 4);
        if (u[0] === 0x50 && u[1] === 0x4b) { const w = await readXLSX(buf, -1); show(w.rows, w.sheets, w.name, true); }
        else show(parseCSV(new TextDecoder('utf-8').decode(buf)), null, '', false);
      } catch (e) { toast('Nie udało się odczytać pliku. Sprawdź, czy to poprawny plik .xlsx lub .csv.', 'bad'); }
      function show(rows, sheets, sheetName, xl) {
        rows = rows.filter(r => r.some(x => String(x).trim()));
        if (rows.length < 2) return toast(sheetName ? `Arkusz „${sheetName}” nie ma danych.` : 'Plik nie ma danych.', 'bad');
        const head = rows[0], data = rows.slice(1);
        $('#dmap', B).innerHTML = `<div class="alert info">${ic('info')}<div><b>${esc(file.name)}${sheetName ? ' (arkusz: ' + esc(sheetName) + ')' : ''}: ${data.length} wierszy</b>Przypisz kolumny. Język, gdy brak kolumny, ustalimy z kraju (DE/AT/CH → DE, NL/BE → NL, PL → PL, UA/KZ/BY → RU, reszta → EN).</div></div>
        ${sheets && sheets.length > 1 ? `<label class="f">Arkusz<select class="inp" id="isheet">${sheets.map((n, i) => `<option value="${i}" ${n === sheetName ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kolumna w pliku</th><th>Przykład</th><th>Pole w CRM</th></tr></thead><tbody>${head.map((h, i) => `<tr><td><b>${esc(h)}</b></td><td class="small muted">${esc((data[0] || [])[i] || '')}</td><td><select class="inp sm" data-col="${i}">${MAPF.map(([k, l]) => `<option value="${k}" ${guessMap(h) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
        <div class="grid2"><label class="f">Tagi dla importu <span class="h">oddziel przecinkiem</span><input class="inp" id="itags" placeholder="np. lokalne firmy, restauracje"></label><label class="f">Źródło danych <span class="h">wymagane przez RODO (art. 14)</span><input class="inp" id="isrc" value="Import ${xl ? 'Excel' : 'CSV'} - ${esc(file.name)}"></label></div>
        <div class="grid2"><label class="f">Podstawa kontaktu<select class="inp" id="icons"><option>uzasadniony interes</option><option>zgoda</option><option>klient / relacja handlowa</option></select></label><label class="chk" style="align-self:end"><input type="checkbox" id="iupd" checked>Aktualizuj dane istniejących kontaktów</label></div>
        <div class="row"><span class="grow"></span><button class="btn pri" id="igo">${ic('up')}Importuj ${data.length} wierszy</button></div>`;
        const sh = $('#isheet', B); if (sh) sh.onchange = async () => { try { const w = await readXLSX(buf, +sh.value); show(w.rows, w.sheets, w.name, true); } catch (e) { toast('Nie udało się odczytać arkusza.', 'bad'); } };
        $('#igo', B).onclick = async () => {
          const map = {}; $$('[data-col]', B).forEach(s => { if (s.value) map[s.dataset.col] = s.value; });
          if (!Object.values(map).includes('email')) return toast('Wskaż kolumnę z adresem e-mail.', 'bad');
          const out = data.map(r => { const o = { fields: {} }; Object.entries(map).forEach(([i, k]) => { const v = (r[i] || '').trim(); if (/^pole[1-5]$|^zwrot$/.test(k)) { if (v) o.fields[k] = v; } else o[k] = v; }); return o; });
          const res = await api('prospects.import', { rows: out, tags: $('#itags', B).value.split(',').map(s => s.trim()).filter(Boolean), source: $('#isrc', B).value, consent: $('#icons', B).value, update: $('#iupd', B).checked });
          toast(`Import: nowych ${res.added}, zaktualizowanych ${res.updated}, duplikatów ${res.dup}, błędnych adresów ${res.invalid}.`);
          onDone && onDone(res.ids, res);
        };
      }
    }
  }

  /* ================= EDYTOR KAMPANII ================= */
  const PH = [['imię', 'Imię', 'kontakt'], ['nazwisko', 'Nazwisko', 'kontakt'], ['stanowisko', 'Stanowisko', 'kontakt'], ['firma', 'Firma', 'firma'], ['www', 'Strona www', 'firma'], ['kraj', 'Kraj', 'firma'], ['zwrot', 'Zwrot grzecznościowy (auto wg języka)', 'odbiorca'], ['pole1', 'Pole 1', 'odbiorca'], ['pole2', 'Pole 2', 'odbiorca'], ['pole3', 'Pole 3', 'odbiorca'], ['pole4', 'Pole 4', 'odbiorca'], ['pole5', 'Pole 5', 'odbiorca'], ['nadawca', 'Nadawca', 'skrzynka'], ['podpis', 'Podpis', 'skrzynka']];
  async function vEditor(id) {
    loading();
    const d = await api('campaign.get', { id });
    let c = JSON.parse(JSON.stringify(d.c)); delete c.stats;
    let dirty = false, open = new Set([c.steps[0] && c.steps[0].id]), lastField = null;
    const ui = {}; // stan aktywnego wariantu/języka na krok
    crumbs([['Kampanie', '#/kampanie'], [d.c.name, '#/k/' + id], ['Edytor']]);
    const tab = APP.q.tab || 'sequence';
    const sentSteps = new Set(d.steps.map((s, i) => s.sent ? c.steps[i].id : null).filter(Boolean));
    const setDirty = v => { dirty = v; const b = $('#ed-save'); if (b) { b.disabled = !v; $('#ed-dirty').style.display = v ? '' : 'none'; } };
    leaveGuard = () => dirty;
    window.onbeforeunload = () => dirty ? true : undefined;
    const save = async (silent) => { await api('campaign.save', { id, patch: { name: c.name, steps: c.steps, settings: c.settings, workflows: c.workflows } }); setDirty(false); if (!silent) toast('Zapisano zmiany.'); };
    V().innerHTML = `<div class="ph"><div><div class="row wrap"><h1>${esc(c.name)}</h1>${cBadge(c.status)}</div><p>${c.status === 'active' ? 'Kampania działa. Zapisane zmiany treści obejmą wiadomości, które jeszcze nie wyszły – kroki z wysyłkami można pominąć, ale nie usunąć.' : 'Ułóż sekwencję, dodaj odbiorców, sprawdź podgląd i uruchom.'}</p></div><div class="acts"><a class="btn" href="#/k/${id}">Szczegóły kampanii</a></div></div>
    <div class="tabs">${[['sequence', 'Sekwencja', c.steps.length], ['recipients', 'Odbiorcy', d.c.stats.total], ['preview', 'Podgląd i test'], ['settings', 'Ustawienia'], ['launch', c.status === 'draft' ? 'Uruchomienie' : 'Kontrola', d.preflight && d.preflight.blockers.length ? d.preflight.blockers.length : '']].map(([k, l, n]) => `<a href="#/k/${id}/edytuj?tab=${k}" class="${tab === k ? 'on' : ''}">${l}${n !== undefined && n !== '' ? `<span class="c ${k === 'launch' ? 'warn' : ''}">${n}</span>` : ''}</a>`).join('')}</div>
    <div id="et"></div>
    <div class="sticky-bar" ${tab === 'recipients' || tab === 'launch' || tab === 'preview' ? 'style="display:none"' : ''}><span id="ed-dirty" class="badge warn" style="display:none">Niezapisane zmiany</span><span class="grow"></span><span class="tiny muted"><span class="kbd">Ctrl</span>+<span class="kbd">S</span> zapisuje</span><button class="btn pri" id="ed-save" disabled>${ic('check')}Zapisz</button></div>`;
    $('#ed-save').onclick = () => save();
    document.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's' && $('#ed-save')) { e.preventDefault(); if (dirty) save(); } };
    const T = $('#et');

    /* ----- sekwencja ----- */
    function drawSeq() {
      const L = c.settings.langs;
      T.innerHTML = `<div class="ed-layout"><div class="seq" id="seq">${c.steps.map((st, i) => stepHTML(st, i)).join('')}
      <div class="add-step"><button class="btn" data-add="email">${ic('mail')}Dodaj e-mail (follow-up)</button><button class="btn" data-add="task">${ic('task')}Dodaj zadanie (np. telefon)</button></div>
      ${c.steps.length > 5 ? '<div class="tiny muted center" style="margin-top:.5rem">Zalecane do 5 kroków – dłuższe sekwencje częściej trafiają do spamu i irytują odbiorców.</div>' : ''}</div>
      <aside class="editor-aside"><div class="card"><div class="card-h"><h3>Pola zmienne</h3></div><div class="card-b" style="padding:.8rem"><div class="ph-list">${PH.map(([k, l, s]) => `<button data-ins="{{${k}}}"><span>${l}<span class="tiny muted"> · ${s}</span></span><code>{{${k}}}</code></button>`).join('')}</div>
      <div class="hr" style="margin:.7rem 0"></div><div class="tiny muted"><b>Wartość zastępcza:</b> <code>{{imię|Dzień dobry}}</code> – użyta, gdy pole jest puste. Bez niej odbiorca trafi do „Do sprawdzenia”, nigdy nie wyślemy pustego pola.</div>
      <div class="sp" style="height:.5rem"></div><div class="tiny muted"><b>Warianty (spintax):</b> <code>{{warianty|zdanie A|zdanie B}}</code> – każdy odbiorca dostanie jedną wersję (zawsze tę samą). Różnicuje treść i poprawia dostarczalność.</div>
      <div class="sp" style="height:.5rem"></div><button class="btn sm" data-ins="{{warianty|wersja 1|wersja 2}}" style="width:100%">Wstaw warianty</button></div></div>
      <div class="card"><div class="card-h"><h3>Dobre praktyki</h3></div><div class="card-b tiny muted col" style="gap:.4rem"><div>• 50–120 słów w pierwszym mailu, jedno pytanie na końcu.</div><div>• Najwyżej 1–2 linki, bez załączników i obrazków.</div><div>• Follow-upy „w tym samym wątku” wyglądają jak zwykła korespondencja.</div><div>• Odpowiedź zatrzymuje sekwencję automatycznie – nie trzeba nic klikać.</div><div>• Wersje językowe: odbiorca z DE dostaje wersję DE, z brakującą – wersję domyślną (${c.settings.defaultLang.toUpperCase()}).</div></div></div></aside></div>`;
      bindSeq();
    }
    function stepHTML(st, i) {
      const isOpen = open.has(st.id), sent = sentSteps.has(st.id), L = c.settings.langs;
      const u = ui[st.id] = ui[st.id] || { v: st.variants[0] ? st.variants[0].key : 'A', l: c.settings.defaultLang };
      if (!L.includes(u.l)) u.l = c.settings.defaultLang;
      const gap = i ? `<div class="seq-gap"><span class="pill">${ic('clock')}${delayText(st.delay)}${st.type === 'email' ? ' · ' + (st.thread === 'same' ? 'w tym samym wątku' : 'nowy wątek') : ''}</span>${c.steps[i - 1].cond ? `<span class="pill" style="margin-left:.3rem;color:var(--vio)">${ic('branch')}${esc(condText(c.steps[i - 1].cond, c))}</span>` : ''}</div>` : '';
      let title = st.type === 'task' ? 'Zadanie: ' + (st.title || '(bez tytułu)') : (firstSubject(st, c) || (i ? 'Re: ' + (firstSubject(c.steps.find(s => s.type === 'email'), c) || '…') : '(bez tematu)'));
      const head = `<div class="step-h" data-tog="${st.id}"><span class="step-n ${st.type === 'task' ? 'task' : ''}">${i + 1}</span><div class="step-t"><b>${esc(title)}</b><span>${i === 0 ? 'wysyłka po aktywacji odbiorcy, w oknie wysyłki' : delayText(st.delay)}${st.type === 'email' && st.variants.length > 1 ? ' · A/B: ' + st.variants.map(v => v.key).join('/') : ''}${sent ? ' · <b>wysłany</b>' : ''}${st.skip ? ' · <b>pominięty</b>' : ''}</span></div>
        <div class="row" style="gap:.2rem" onclick="event.stopPropagation()"><button class="btn ghost icon sm" data-mv="-1" data-s="${st.id}" title="Przenieś wyżej" ${i === 0 || sent ? 'disabled' : ''}>${ic('chevU')}</button><button class="btn ghost icon sm" data-mv="1" data-s="${st.id}" title="Przenieś niżej" ${i === c.steps.length - 1 || sent ? 'disabled' : ''}>${ic('chevD')}</button><button class="btn ghost icon sm" data-skip="${st.id}" title="${st.skip ? 'Przywróć krok' : 'Pomiń krok'}">${ic('skip')}</button><button class="btn ghost icon sm" data-dup="${st.id}" title="Duplikuj">${ic('copy')}</button><button class="btn ghost icon sm danger" data-del="${st.id}" title="${sent ? 'Krok ma wysyłki – pomiń go zamiast usuwać' : 'Usuń krok'}" ${sent ? 'disabled' : ''}>${ic('trash')}</button></div>${ic(isOpen ? 'chevU' : 'chevD').replace('<svg', '<svg style="width:18px;height:18px;color:var(--muted)"')}</div>`;
      if (!isOpen) return gap + `<div class="step ${st.skip ? 'off' : ''}" data-step="${st.id}">${head}</div>`;
      let body = '';
      const delayRow = i ? `<div class="row wrap"><span class="small" style="font-weight:600">${st.type === 'task' ? 'Utwórz zadanie po' : 'Wyślij po'}</span><input class="inp sm" type="number" min="1" max="60" style="width:72px" data-f="delay.n" value="${st.delay.n}"><select class="inp sm" style="width:auto" data-f="delay.unit"><option value="days" ${st.delay.unit === 'days' ? 'selected' : ''}>dniach</option><option value="hours" ${st.delay.unit === 'hours' ? 'selected' : ''}>godzinach</option></select><label class="chk small"><input type="checkbox" data-f="delay.business" ${st.delay.business ? 'checked' : ''} ${st.delay.unit === 'hours' ? 'disabled' : ''}>tylko dni robocze (bez świąt w Polsce)</label><span class="tiny muted">od poprzedniego kroku, jeśli nikt nie odpisał</span></div>` : '';
      if (st.type === 'task') {
        body = `${delayRow}<label class="f">Tytuł zadania<input class="inp" data-f="title" value="${esc(st.title || '')}" placeholder="np. Zadzwoń do {{firma}}"></label><label class="f">Opis / skrypt rozmowy<textarea class="inp" data-f="desc" rows="3">${esc(st.desc || '')}</textarea></label><div class="alert info">${ic('info')}<div>Zadanie pojawi się na pulpicie i w kampanii. Sekwencja czeka, aż oznaczysz je jako wykonane – potem idzie dalej.</div></div>`;
      } else {
        const v = st.variants.find(x => x.key === u.v) || st.variants[0];
        const ct = v.content[u.l] || { subject: '', body: '' };
        const links = (ct.body.match(/https?:\/\//g) || []).length, words = (ct.body.replace(/\{\{[^}]+\}\}/g, ' x ').trim().match(/\S+/g) || []).length;
        const fields = [...new Set((ct.subject + ' ' + ct.body).match(/\{\{\s*([^}|]+)/g) || [])].map(x => x.replace(/\{\{\s*/, '').trim()).filter(x => x !== 'warianty');
        body = `${delayRow}
        ${i ? `<div class="row wrap"><span class="small" style="font-weight:600">Wątek</span><div class="seg"><button data-thread="same" class="${st.thread === 'same' ? 'on' : ''}">W tym samym wątku (Re:)</button><button data-thread="new" class="${st.thread === 'new' ? 'on' : ''}">Nowy wątek</button></div>${st.thread === 'same' ? `<label class="chk small"><input type="checkbox" data-f="quote" ${st.quote ? 'checked' : ''}>Cytuj poprzednią wiadomość</label>` : ''}</div>` : ''}
        <div class="row wrap" style="justify-content:space-between"><div class="var-tabs">${st.variants.map(x => `<button data-var="${x.key}" class="${x.key === u.v ? 'on' : ''} ${x.on ? '' : 'dis'}" title="Wariant ${x.key}${x.on ? '' : ' (wyłączony)'}">${x.key}</button>`).join('')}${st.variants.length < 5 ? `<button data-addvar title="Dodaj wariant do testu A/B">${ic('plus').replace('<svg', '<svg style="width:13px;height:13px"')}Wariant</button>` : ''}</div>
        ${st.variants.length > 1 ? `<div class="row small"><label class="chk"><input type="checkbox" data-varon ${v.on ? 'checked' : ''}>Wariant ${v.key} aktywny</label>${v.key !== 'A' && !sent ? `<button class="btn sm ghost danger" data-delvar>Usuń wariant</button>` : ''}</div>` : '<span class="tiny muted">Dodaj wariant B, żeby testować temat albo treść.</span>'}</div>
        ${L.length > 1 ? `<div class="var-tabs lang-tabs">${L.map(l => { const has = v.content[l] && v.content[l].body.trim(); return `<button data-lang="${l}" class="${l === u.l ? 'on' : ''} ${has ? '' : 'miss'}" title="${LANGS[l]}${has ? '' : ' – brak treści'}">${ic('globe').replace('<svg', '<svg style="width:12px;height:12px"')}${l.toUpperCase()}${l === c.settings.defaultLang ? ' ★' : ''}</button>`; }).join('')}${!(ct.body || '').trim() ? `<span class="tiny muted">Brak wersji ${u.l.toUpperCase()}.</span><select class="inp sm" data-copyfrom style="width:auto"><option value="">Skopiuj z…</option>${L.filter(l => l !== u.l && v.content[l] && v.content[l].body.trim()).map(l => `<option value="${l}">${l.toUpperCase()}</option>`).join('')}</select>` : ''}</div>` : ''}
        ${st.thread === 'same' && i ? `<div class="small muted">Temat: <b>Re: ${esc(firstSubject(c.steps.find(s => s.type === 'email'), c) || '…')}</b> <span class="tiny">(w tym samym wątku temat jest dziedziczony)</span></div>` : `<label class="f">Temat <span class="h">${(ct.subject || '').length} / 200 znaków po podstawieniu pól</span><input class="inp" data-c="subject" value="${esc(ct.subject)}" maxlength="500" placeholder="Krótki, konkretny temat – bez wykrzykników"></label>`}
        <div class="editor-wrap"><div class="editor-tb"><button data-ins="{{zwrot|${{ pl: 'Dzień dobry', de: 'Guten Tag', en: 'Hello', nl: 'Goedendag', ru: 'Здравствуйте' }[u.l]}}}">Zwrot</button><button data-ins="{{imię|}}">Imię</button><button data-ins="{{firma}}">Firma</button><button data-ins="{{podpis}}">Podpis</button><span class="sep"></span><button data-ins="{{warianty|…|…}}">Warianty</button><button data-link>${ic('link').replace('<svg', '<svg style="width:13px;height:13px;vertical-align:-2px"')} Link</button><span class="sep"></span><button data-catalog title="Wstaw link do portfolio SienickiWeb">Portfolio</button></div>
        <textarea class="inp" data-c="body" rows="12" spellcheck="true" lang="${u.l}">${esc(ct.body)}</textarea>
        <div class="editor-meta"><span>${words} słów</span><span>${ct.body.length} / 20 000 znaków</span><span class="${links > 3 ? 'w' : ''}">Linki: ${links}${links > 3 ? ' – więcej niż 3 pogarsza dostarczalność' : ''}</span><span>Pola: ${fields.length ? fields.map(esc).join(', ') : 'brak'}</span>${/\{\{\s*(imię|imie)\s*\}\}/.test(ct.body + ct.subject) ? '<span class="w">{{imię}} bez wartości zastępczej</span>' : ''}${words > 180 && i === 0 ? '<span class="w">długi pierwszy mail</span>' : ''}</div></div>`;
      }
      const others = c.steps.filter((s, j) => j > i);
      const cond = st.cond;
      body += `<div class="cond"><div class="row wrap"><b>${ic('branch').replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px;color:var(--vio)"')} Warunek po tym kroku</b><select class="inp sm" style="width:auto" data-cond="kind"><option value="">Brak – sekwencja idzie dalej po kolei</option><option value="opened" ${cond && cond.kind === 'opened' ? 'selected' : ''}>Czy otworzył wiadomość? (szacunkowo)</option><option value="clicked" ${cond && cond.kind === 'clicked' ? 'selected' : ''}>Czy kliknął link?</option><option value="field" ${cond && cond.kind === 'field' ? 'selected' : ''}>Czy pole kontaktu ma wartość?</option></select>
        ${cond && cond.kind === 'field' ? `<select class="inp sm" style="width:auto" data-cond="field">${PH.slice(0, 12).map(([k, l]) => `<option value="${k}" ${cond.field === k ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>
        ${cond ? `<div class="grid2" style="margin-top:.6rem"><label class="f">Jeśli TAK<select class="inp sm" data-cond="yes"><option value="next">Następny krok</option>${others.map(s => `<option value="${s.id}" ${cond.yes === s.id ? 'selected' : ''}>Przejdź do kroku ${c.steps.indexOf(s) + 1}</option>`).join('')}<option value="end" ${cond.yes === 'end' ? 'selected' : ''}>Zakończ sekwencję</option></select></label><label class="f">Jeśli NIE<select class="inp sm" data-cond="no"><option value="next">Następny krok</option>${others.map(s => `<option value="${s.id}" ${cond.no === s.id ? 'selected' : ''}>Przejdź do kroku ${c.steps.indexOf(s) + 1}</option>`).join('')}<option value="end" ${cond.no === 'end' ? 'selected' : ''}>Zakończ sekwencję</option></select></label></div><div class="tiny muted" style="margin-top:.4rem">Warunek sprawdzamy w chwili, gdy przychodzi czas na kolejny krok. Odpowiedź zawsze kończy sekwencję.${cond.kind === 'opened' ? ' Otwarcia są szacunkowe (Apple Mail i skanery je zawyżają) – lepiej opierać ważne decyzje na kliknięciach.' : ''}</div>` : ''}</div>`;
      return gap + `<div class="step ${st.skip ? 'off' : ''}" data-step="${st.id}">${head}<div class="step-b">${body}</div></div>`;
    }
    function bindSeq() {
      const S = id => c.steps.find(s => s.id === id);
      $$('[data-tog]', T).forEach(h => h.onclick = () => { const k = h.dataset.tog; open.has(k) ? open.delete(k) : open.add(k); drawSeq(); });
      $$('[data-mv]', T).forEach(b => b.onclick = () => { const i = c.steps.findIndex(s => s.id === b.dataset.s), j = i + +b.dataset.mv; if (j < 0 || j >= c.steps.length || sentSteps.has(c.steps[j].id)) return; [c.steps[i], c.steps[j]] = [c.steps[j], c.steps[i]]; if (c.steps[0].delay) c.steps[0].delay = { n: 0, unit: 'days', business: true }; setDirty(true); drawSeq(); });
      $$('[data-skip]', T).forEach(b => b.onclick = () => { const s = S(b.dataset.skip); s.skip = !s.skip; setDirty(true); drawSeq(); });
      $$('[data-dup]', T).forEach(b => b.onclick = () => { const i = c.steps.findIndex(s => s.id === b.dataset.dup); const cp = JSON.parse(JSON.stringify(c.steps[i])); cp.id = 's' + Math.random().toString(36).slice(2, 9); cp.cond = null; if (!cp.delay.n) cp.delay = { n: 3, unit: 'days', business: true }; c.steps.splice(i + 1, 0, cp); open.add(cp.id); setDirty(true); drawSeq(); });
      $$('[data-del]', T).forEach(b => b.onclick = async () => { const i = c.steps.findIndex(s => s.id === b.dataset.del); if (await confirmBox(`Usunąć krok ${i + 1}?`, 'Krok i jego treść (wszystkie warianty i języki) zostaną usunięte.', 'Usuń krok', true)) { c.steps.splice(i, 1); c.steps.forEach(s => { if (s.cond && (s.cond.yes === b.dataset.del || s.cond.no === b.dataset.del)) s.cond = null; }); setDirty(true); drawSeq(); } });
      $$('[data-add]', T).forEach(b => b.onclick = () => {
        if (c.steps.length >= 12) return toast('Limit 12 kroków.', 'bad');
        const id2 = 's' + Math.random().toString(36).slice(2, 9);
        const first = !c.steps.length;
        const st = b.dataset.add === 'task' ? { id: id2, type: 'task', delay: { n: 2, unit: 'days', business: true }, title: 'Zadzwoń do {{firma}}', desc: '', skip: false, cond: null, variants: [] } : { id: id2, type: 'email', delay: first ? { n: 0, unit: 'days', business: true } : { n: 3, unit: 'days', business: true }, thread: first ? 'new' : 'same', quote: !first, skip: false, cond: null, variants: [{ key: 'A', on: true, content: Object.fromEntries(c.settings.langs.map(l => [l, { subject: '', body: ({ pl: '{{zwrot|Dzień dobry}},\n\n\n\n{{podpis}}', de: '{{zwrot|Guten Tag}},\n\n\n\n{{podpis}}', en: '{{zwrot|Hello}},\n\n\n\n{{podpis}}', nl: '{{zwrot|Goedendag}},\n\n\n\n{{podpis}}', ru: '{{zwrot|Здравствуйте}},\n\n\n\n{{podpis}}' })[l] }])) }] };
        c.steps.push(st); open.add(id2); setDirty(true); drawSeq(); setTimeout(() => $(`[data-step="${id2}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      });
      $$('.step[data-step]', T).forEach(el => {
        const st = S(el.dataset.step), u = ui[st.id];
        const cur = () => { const v = st.variants.find(x => x.key === u.v) || st.variants[0]; v.content[u.l] = v.content[u.l] || { subject: '', body: '' }; return v; };
        $$('[data-f]', el).forEach(inp => inp.oninput = inp.onchange = () => {
          const path = inp.dataset.f.split('.'); let o = st; while (path.length > 1) o = o[path.shift()];
          o[path[0]] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Math.max(1, Math.min(60, +inp.value || 1)) : inp.value;
          setDirty(true); if (inp.tagName === 'SELECT' || inp.type === 'checkbox') drawSeq();
        });
        $$('[data-c]', el).forEach(inp => { inp.onfocus = () => lastField = inp; inp.oninput = () => { cur().content[u.l][inp.dataset.c] = inp.value; setDirty(true); clearTimeout(inp._t); inp._t = setTimeout(() => { const pos = inp.selectionStart; drawSeq(); const n = $(`[data-step="${st.id}"] [data-c="${inp.dataset.c}"]`, T); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 900); }; });
        $$('[data-thread]', el).forEach(b => b.onclick = () => { st.thread = b.dataset.thread; if (st.thread === 'new') st.quote = false; setDirty(true); drawSeq(); });
        $$('[data-var]', el).forEach(b => b.onclick = () => { u.v = b.dataset.var; drawSeq(); });
        $$('[data-lang]', el).forEach(b => b.onclick = () => { u.l = b.dataset.lang; drawSeq(); });
        const av = $('[data-addvar]', el); if (av) av.onclick = () => { const key = 'ABCDE'[st.variants.length]; st.variants.push({ key, on: true, content: JSON.parse(JSON.stringify(st.variants[0].content)) }); u.v = key; setDirty(true); drawSeq(); toast(`Dodano wariant ${key} – kopia wariantu A. Zmień temat lub treść, którą chcesz testować.`); };
        const vo = $('[data-varon]', el); if (vo) vo.onchange = () => { const v = cur(); if (!vo.checked && st.variants.filter(x => x.on).length === 1) { vo.checked = true; return toast('Co najmniej jeden wariant musi być aktywny.', 'bad'); } v.on = vo.checked; setDirty(true); drawSeq(); };
        const dv = $('[data-delvar]', el); if (dv) dv.onclick = () => { st.variants = st.variants.filter(x => x.key !== u.v); st.variants.forEach((x, k) => x.key = 'ABCDE'[k]); u.v = 'A'; setDirty(true); drawSeq(); };
        const cf = $('[data-copyfrom]', el); if (cf) cf.onchange = () => { if (!cf.value) return; const v = cur(); v.content[u.l] = JSON.parse(JSON.stringify(v.content[cf.value])); setDirty(true); drawSeq(); toast('Skopiowano treść – przetłumacz ją na ' + LANGS[u.l].toLowerCase() + '.'); };
        $$('[data-cond]', el).forEach(s => s.onchange = () => { const k = s.dataset.cond; if (k === 'kind') st.cond = s.value ? { kind: s.value, yes: 'next', no: 'next', field: s.value === 'field' ? 'imię' : undefined } : null; else st.cond[k] = s.value; setDirty(true); drawSeq(); });
        const ta = $('[data-c="body"]', el);
        const ins = txt => { const f = lastField && document.body.contains(lastField) && lastField.closest('.step') === el ? lastField : ta; if (!f) return; const a = f.selectionStart ?? f.value.length, b2 = f.selectionEnd ?? a; f.value = f.value.slice(0, a) + txt + f.value.slice(b2); f.focus(); f.setSelectionRange(a + txt.length, a + txt.length); f.dispatchEvent(new Event('input')); };
        $$('.editor-tb [data-ins]', el).forEach(b => b.onclick = () => ins(b.dataset.ins));
        const lk = $('[data-link]', el); if (lk) lk.onclick = async () => { const url = await promptBox('Wstaw link', 'Adres linku (https://…)', 'https://sienickiweb.pl/'); if (url) ins(url); };
        const ctl = $('[data-catalog]', el); if (ctl) ctl.onclick = () => ins('https://sienickiweb.pl/#portfolio');
      });
      $$('.editor-aside [data-ins]', T).forEach(b => b.onclick = () => { const f = lastField && document.body.contains(lastField) ? lastField : $('[data-c="body"]', T); if (!f) return toast('Otwórz krok e-mail i kliknij w treść.'); const a = f.selectionStart ?? f.value.length; f.value = f.value.slice(0, a) + b.dataset.ins + f.value.slice(f.selectionEnd ?? a); f.focus(); f.setSelectionRange(a + b.dataset.ins.length, a + b.dataset.ins.length); f.dispatchEvent(new Event('input')); });
    }

    /* ----- ustawienia ----- */
    function drawSettings() {
      const s = c.settings, mbs = APP.boot.mailboxes;
      T.innerHTML = `<div class="col" style="gap:1rem;max-width:980px">
      <div class="card"><div class="card-h"><h3>Podstawowe</h3></div><div class="card-b col"><label class="f">Nazwa kampanii<input class="inp" id="s-name" value="${esc(c.name)}" maxlength="200"></label>
      <div class="row small muted">Typ: <b>${c.kind === 'commercial' ? 'Handlowa' : 'Niehandlowa'}</b>${c.status !== 'draft' ? ' – typu nie można zmienić po uruchomieniu.' : ''}</div></div></div>
      <div class="card"><div class="card-h"><h3>Języki</h3><span class="tiny muted grow right">odbiorca dostaje wersję w swoim języku</span></div><div class="card-b col"><div class="days">${LK.map(l => `<label><input type="checkbox" data-lng="${l}" ${s.langs.includes(l) ? 'checked' : ''}>${l.toUpperCase()} · ${LANGS[l]}</label>`).join('')}</div>
      <label class="f" style="max-width:360px">Język domyślny <span class="h">dla odbiorców, których języka kampania nie ma</span><select class="inp" id="s-dl">${s.langs.map(l => `<option value="${l}" ${l === s.defaultLang ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></label></div></div>
      <div class="card"><div class="card-h"><h3>Nadawcy (skrzynki)</h3><span class="tiny muted grow right">kilka skrzynek = rotacja i większe dzienne tempo</span></div><div class="card-b col">${mbs.map(m => `<label class="opt-card ${s.mailboxes.includes(m.id) ? 'on' : ''}"><input type="checkbox" data-mb="${m.id}" ${s.mailboxes.includes(m.id) ? 'checked' : ''}><div class="grow"><b>${esc(m.name)} &lt;${esc(m.email)}&gt;</b><span>limit ${m.limits.daily}/dzień, ${m.limits.hourly}/h${m.warmup.on ? ' · rozgrzewanie tydz. ' + m.warmup.week : ''}${m.status === 'warn' ? ' · ⚠ ' + esc(m.statusNote) : ''}</span></div></label>`).join('')}<div class="tiny muted">Każdy odbiorca dostaje całą sekwencję z tej samej skrzynki (ciągłość wątku). Nowi odbiorcy są rozkładani po równo.</div></div></div>
      <div class="card"><div class="card-h"><h3>Okno wysyłki i tempo</h3></div><div class="card-b col">
        <div class="f" style="font-weight:600;font-size:12.5px">Dni wysyłki</div><div class="days">${['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((d2, k) => `<label><input type="checkbox" data-day="${k + 1}" ${s.days.includes(k + 1) ? 'checked' : ''}>${d2}</label>`).join('')}</div>
        <div class="grid3"><label class="f">Od<input class="inp" type="time" id="s-from" value="${s.from}"></label><label class="f">Do<input class="inp" type="time" id="s-to" value="${s.to}"></label><label class="f">Nowi odbiorcy dziennie <span class="h">follow-upy się nie liczą</span><input class="inp" type="number" min="1" max="500" id="s-new" value="${s.dailyNew}"></label></div>
        <label class="chk"><input type="checkbox" id="s-tz" ${s.recipientTz ? 'checked' : ''}><span>Wysyłaj w godzinach odbiorcy (strefa czasowa wg kraju) <span class="muted small">– np. 9:00 w Londynie to 10:00 w Polsce</span></span></label>
        <label class="chk"><input type="checkbox" disabled checked><span>Nie wysyłaj w polskie święta państwowe <span class="muted small">(zawsze włączone)</span></span></label>
        <label class="f" style="max-width:320px">Start kampanii <span class="h">puste = od razu po uruchomieniu</span><input class="inp" type="datetime-local" id="s-start" value="${s.startAt ? new Date(s.startAt - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ''}"></label></div></div>
      <div class="card"><div class="card-h"><h3>Reguły i ochrona</h3></div><div class="card-b col">
        <label class="chk"><input type="checkbox" id="s-comp" ${s.stopCompany ? 'checked' : ''}><span>Po odpowiedzi zatrzymaj pozostałe osoby z tej samej firmy (domeny) w tej kampanii</span></label>
        <label class="f" style="max-width:320px">Automatyczna pauza, gdy odbicia przekroczą (%)<input class="inp" type="number" min="1" max="20" step="0.5" id="s-bounce" value="${s.bounceStop}"></label>
        <label class="chk"><input type="checkbox" id="s-notify" ${s.ownerNotify ? 'checked' : ''}><span>Powiadom mnie e-mailem o każdej nowej odpowiedzi</span></label></div></div>
      <div class="card"><div class="card-h"><h3>Wypis i śledzenie</h3></div><div class="card-b col">
        <label class="chk"><input type="checkbox" id="s-unsub" ${s.unsubscribe ? 'checked' : ''} ${c.kind === 'commercial' ? 'disabled' : ''}><span>Stopka z linkiem wypisu i nagłówek List-Unsubscribe ${c.kind === 'commercial' ? '<span class="muted small">(wymagane w kampanii handlowej)</span>' : ''}</span></label>
        <label class="chk"><input type="checkbox" id="s-open" ${s.trackOpens ? 'checked' : ''}><span>Śledź otwarcia <span class="muted small">– niewidoczny piksel; wyniki szacunkowe, lekko pogarsza dostarczalność</span></span></label>
        <label class="chk"><input type="checkbox" id="s-click" ${s.trackClicks ? 'checked' : ''}><span>Śledź kliknięcia <span class="muted small">– linki przechodzą przez przekierowanie sienickiweb.pl</span></span></label>
        <label class="chk"><input type="checkbox" id="s-plain" ${s.plainOnly ? 'checked' : ''}><span>Wysyłaj tylko wersję tekstową (bez HTML) <span class="muted small">– najlepsza dostarczalność, bez śledzenia otwarć</span></span></label></div></div>
      <div class="card"><div class="card-h"><h3>Przepływy</h3><span class="tiny muted grow right">co dalej z tymi, którzy nie odpisali</span></div><div class="card-b col">${(c.workflows || []).map((w, k) => `<div class="row"><span class="grow small">Po <b>${w.days}</b> dniach roboczych przenieś do: <b>${esc((APP._camps || []).find(x => x.id === w.target)?.name || w.target)}</b></span><button class="btn sm ghost danger" data-wdel="${k}">${ic('trash')}</button></div>`).join('') || '<div class="tiny muted">Brak przepływów. Np. po zakończonej kampanii PL bez odpowiedzi – po 60 dniach dodaj do kampanii „wiosna”.</div>'}<div class="row wrap"><select class="inp sm" id="w-t" style="width:auto"></select><input class="inp sm" type="number" id="w-d" value="30" min="0" max="120" style="width:80px"><span class="small">dni roboczych</span><button class="btn sm" id="w-add">${ic('plus')}Dodaj przepływ</button></div></div></div></div>`;
      api('campaigns.list').then(r => { APP._camps = r.items; $('#w-t', T).innerHTML = r.items.filter(x => x.id !== c.id && !['stopped', 'finished'].includes(x.status)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('') || '<option value="">brak innych kampanii</option>'; });
      const upd = () => setDirty(true);
      $('#s-name', T).oninput = e => { c.name = e.target.value; upd(); };
      $$('[data-lng]', T).forEach(x => x.onchange = () => { const l = x.dataset.lng; s.langs = x.checked ? [...new Set(s.langs.concat(l))] : s.langs.filter(y => y !== l); if (!s.langs.length) { s.langs = [l]; x.checked = true; return toast('Kampania musi mieć co najmniej jeden język.', 'bad'); } if (!s.langs.includes(s.defaultLang)) s.defaultLang = s.langs[0]; upd(); drawSettings(); });
      $('#s-dl', T).onchange = e => { s.defaultLang = e.target.value; upd(); };
      $$('[data-mb]', T).forEach(x => x.onchange = () => { s.mailboxes = x.checked ? [...new Set(s.mailboxes.concat(x.dataset.mb))] : s.mailboxes.filter(y => y !== x.dataset.mb); x.closest('.opt-card').classList.toggle('on', x.checked); upd(); });
      $$('[data-day]', T).forEach(x => x.onchange = () => { const k = +x.dataset.day; s.days = x.checked ? [...new Set(s.days.concat(k))].sort() : s.days.filter(y => y !== k); upd(); });
      $('#s-from', T).onchange = e => { s.from = e.target.value; upd(); }; $('#s-to', T).onchange = e => { if (e.target.value <= s.from) { toast('Godzina końca musi być późniejsza niż początku.', 'bad'); e.target.value = s.to; return; } s.to = e.target.value; upd(); };
      $('#s-new', T).onchange = e => { s.dailyNew = Math.max(1, Math.min(500, +e.target.value || 1)); upd(); };
      $('#s-start', T).onchange = e => { s.startAt = e.target.value ? new Date(e.target.value).getTime() : null; upd(); };
      [['s-tz', 'recipientTz'], ['s-comp', 'stopCompany'], ['s-notify', 'ownerNotify'], ['s-unsub', 'unsubscribe'], ['s-open', 'trackOpens'], ['s-click', 'trackClicks'], ['s-plain', 'plainOnly']].forEach(([i, k]) => $('#' + i, T).onchange = e => { s[k] = e.target.checked; if (k === 'plainOnly' && s.plainOnly) { s.trackOpens = false; $('#s-open', T).checked = false; } upd(); });
      $('#s-bounce', T).onchange = e => { s.bounceStop = Math.max(1, Math.min(20, +e.target.value || 3)); upd(); };
      $('#w-add', T).onclick = () => { const t = $('#w-t', T).value; if (!t) return; c.workflows = (c.workflows || []).concat({ target: t, days: Math.max(0, Math.min(120, +$('#w-d', T).value || 0)), on: true }); upd(); drawSettings(); };
      $$('[data-wdel]', T).forEach(b => b.onclick = () => { c.workflows.splice(+b.dataset.wdel, 1); upd(); drawSettings(); });
    }

    /* ----- podgląd ----- */
    async function drawPreview() {
      if (dirty) await save(true);
      const rec = await api('recipients.list', { id });
      const emailSteps = c.steps;
      let sId = (emailSteps[0] || {}).id, vk = 'A', lang = c.settings.defaultLang, eid = rec.items[0] ? rec.items[0].id : '';
      T.innerHTML = `<div class="ed-layout"><div id="pv"></div><aside class="editor-aside"><div class="card"><div class="card-h"><h3>Co pokazać</h3></div><div class="card-b col">
        <label class="f">Krok<select class="inp" id="pv-s">${emailSteps.map((s, i) => `<option value="${s.id}">${i + 1}. ${s.type === 'task' ? 'Zadanie' : 'E-mail'}${s.variants.length > 1 ? ' (A/B)' : ''}</option>`).join('')}</select></label>
        <label class="f">Wariant<select class="inp" id="pv-v"></select></label>
        <label class="f">Odbiorca<select class="inp" id="pv-e"><option value="">Bez odbiorcy (wartości zastępcze)</option>${rec.items.map(e => `<option value="${e.id}" ${e.id === eid ? 'selected' : ''}>${esc(e.p.company)} – ${esc(e.p.email)} [${e.lang.toUpperCase()}]</option>`).join('')}</select></label>
        <label class="f">Język<select class="inp" id="pv-l">${c.settings.langs.map(l => `<option value="${l}">${LANGS[l]}</option>`).join('')}</select><span class="h">przy wybranym odbiorcy – jego język</span></label>
        </div></div>
        <div class="card"><div class="card-h"><h3>Wysyłka testowa</h3></div><div class="card-b col"><div class="small muted">Wiadomość z wybranego kroku trafi tylko na Twój adres <b>${esc(APP.boot.user.email)}</b> z tematem „[TEST] …”. Testy nie są śledzone.</div><button class="btn" id="pv-test">${ic('send')}Wyślij test do siebie</button></div></div></aside></div>`;
      const fillV = () => { const st = c.steps.find(s => s.id === sId); $('#pv-v', T).innerHTML = (st.variants.length ? st.variants : [{ key: 'A' }]).map(v => `<option>${v.key}</option>`).join(''); $('#pv-v', T).disabled = st.type === 'task' || st.variants.length < 2; };
      const show = async () => {
        const r = await api('campaign.preview', { id, eid, stepId: sId, variant: vk, lang: eid ? null : lang });
        if (!r) { $('#pv', T).innerHTML = '<div class="empty">Brak kroków.</div>'; return; }
        if (r.task) { $('#pv', T).innerHTML = `<div class="card card-b"><span class="badge vio">Zadanie</span><h3 style="margin:.5rem 0">${esc(r.title)}</h3><div class="muted">${esc(r.desc || '')}</div></div>`; return; }
        const hl = esc(r.body).replace(/\n/g, '\n');
        $('#pv', T).innerHTML = `${r.missing.length ? `<div class="alert bad" style="margin-bottom:.8rem">${ic('alert')}<div><b>Temu odbiorcy brakuje: ${r.missing.map(x => '{{' + esc(x) + '}}').join(', ')}</b>Wiadomość nie wyjdzie – odbiorca trafi do „Do sprawdzenia”. Uzupełnij dane albo dodaj wartość zastępczą, np. <code>{{${esc(r.missing[0])}|…}}</code>.</div></div>` : ''}${r.usedLangFallback ? `<div class="alert warn" style="margin-bottom:.8rem">${ic('globe')}<div>Brak wersji ${r.lang.toUpperCase()} tego kroku – odbiorca dostanie wersję ${c.settings.defaultLang.toUpperCase()}.</div></div>` : ''}
        <div class="mail"><div class="mail-h"><span>Od</span><span>${esc(r.from)}</span><span>Do</span><span>${esc(r.to)}</span><span>Temat</span><b>${esc(r.subject || '(brak tematu)')}</b><span>Wątek</span><span>${r.thread === 'same' ? 'w tym samym wątku' + (r.quote ? ', z cytatem poprzedniej wiadomości' : '') : 'nowy wątek'}</span></div>
        <div class="mail-b">${(r.signature ? hl.replace(esc(r.signature), '') : hl).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)}${r.signature && r.body.includes(r.signature) ? `<div class="sig">${LOGO}<div><b>${esc(r.signature.split('\n')[0])}</b><span class="small muted">${r.signature.split('\n').slice(1).map(esc).join('<br>')}</span></div></div>` : ''}${r.quote ? `<div class="muted small" style="margin-top:1rem;border-left:3px solid var(--line);padding-left:.8rem">&gt; (tu będzie cytat poprzedniej wiadomości)</div>` : ''}</div>
        ${r.foot ? `<div class="mail-foot">${esc(r.foot)}</div>` : ''}</div>`;
      };
      $('#pv-s', T).onchange = e => { sId = e.target.value; vk = 'A'; fillV(); show(); };
      $('#pv-v', T).onchange = e => { vk = e.target.value; show(); };
      $('#pv-e', T).onchange = e => { eid = e.target.value; const it = rec.items.find(x => x.id === eid); if (it) $('#pv-l', T).value = it.lang; $('#pv-l', T).disabled = !!eid; show(); };
      $('#pv-l', T).onchange = e => { lang = e.target.value; show(); };
      $('#pv-l', T).disabled = !!eid;
      $('#pv-test', T).onclick = async () => { const r = await api('campaign.test', { id, stepId: sId }); toast(r.note || 'Test wysłany.'); };
      fillV(); show();
    }

    /* ----- uruchomienie ----- */
    async function drawLaunch() {
      if (dirty) await save(true);
      const pf = await api('campaign.preflight', { id }), f = pf.forecast;
      const ck = (cls, t) => `<div class="ck ${cls}">${ic(cls === 'ok' ? 'check' : cls === 'no' ? 'x' : 'alert')}<span>${esc(t)}</span></div>`;
      T.innerHTML = `<div class="grid2" style="align-items:start"><div class="col" style="gap:1rem">
        <div class="card"><div class="card-h"><h3>Blokady</h3>${pf.blockers.length ? `<span class="badge bad">${pf.blockers.length}</span>` : '<span class="badge good">brak</span>'}</div><div class="card-b checks">${pf.blockers.length ? pf.blockers.map(b => ck('no', b)).join('') : ck('ok', 'Brak blokad – kampanię można uruchomić.')}</div></div>
        <div class="card"><div class="card-h"><h3>Ostrzeżenia</h3>${pf.warnings.length ? `<span class="badge warn">${pf.warnings.length}</span>` : ''}</div><div class="card-b checks">${pf.warnings.length ? pf.warnings.map(b => ck('wa', b)).join('') : ck('ok', 'Wszystko wygląda dobrze.')}</div></div></div>
        <div class="col" style="gap:1rem"><div class="card"><div class="card-h"><h3>Prognoza</h3><span class="tiny muted grow right">czas polski</span></div><div class="card-b col small">
          <div class="row"><span class="grow muted">Odbiorcy do wysyłki</span><b>${num(f.recipients)}</b></div>
          <div class="row"><span class="grow muted">Nowych dziennie (limit kampanii i skrzynek)</span><b>${f.perDay}</b></div>
          <div class="row"><span class="grow muted">Pierwszy krok do wszystkich</span><b>ok. ${f.daysNeeded} ${plural(f.daysNeeded, 'dzień', 'dni', 'dni')} roboczych</b></div>
          <div class="row"><span class="grow muted">Pierwsza wysyłka</span><b>${dt(f.firstSend)}</b></div>
          <div class="row"><span class="grow muted">Ostatni krok (szacunkowo)</span><b>${date(f.lastStep)}</b></div></div></div>
        ${c.status === 'draft' ? `<div class="card"><div class="card-b col"><div class="small muted">Po uruchomieniu wiadomości wychodzą stopniowo, w oknie wysyłki, z losowymi odstępami – tak jak zwykła korespondencja. Kampanię możesz wstrzymać w każdej chwili.</div><button class="btn pri" id="go" ${pf.blockers.length ? 'disabled' : ''} style="padding:.7rem">${ic('play')}Uruchom kampanię</button>${pf.blockers.length ? '<div class="tiny muted center">Usuń blokady, aby uruchomić.</div>' : ''}</div></div>` : `<div class="alert info">${ic('info')}<div>Kampania jest ${CST[c.status][0].toLowerCase()}. Ta zakładka pokazuje kontrolę jakości aktualnych treści i ustawień.</div></div>`}</div></div>`;
      const go = $('#go', T); if (go) go.onclick = async () => { if (!(await confirmBox('Uruchomić kampanię?', `${f.recipients} odbiorców zacznie dostawać wiadomości – pierwsza wysyłka ${dt(f.firstSend)}.`, 'Uruchom'))) return; await api('campaign.launch', { id }); toast('Kampania uruchomiona.'); dirty = false; await refreshBoot(); location.hash = '#/k/' + id; };
    }

    if (tab === 'sequence') drawSeq();
    if (tab === 'settings') drawSettings();
    if (tab === 'recipients') await recipientsTab(T, c, true);
    if (tab === 'preview') await drawPreview();
    if (tab === 'launch') await drawLaunch();
  }

  /* ================= ODPOWIEDZI ================= */
  function replyRow(m) {
    const p = m.p || {}; const cls = { reply: ['Odpowiedź', 'acc'], auto: ['Autoodpowiedź', ''], bounce: ['Odbicie', 'bad'] }[m.cls] || [m.cls, ''];
    return `<div class="reply ${m.cls === 'reply' && !m.read ? 'unread' : ''}" data-reply="${m.id}"><div class="av" style="background:${colorFor(p.company || m.from)}">${esc(initials(p))}</div>
      <div style="min-width:0"><div class="row wrap" style="gap:.4rem"><b>${esc([p.first, p.last].join(' ').trim() || m.from)}</b><span class="tiny muted">${esc(p.company || '')} · ${esc(m.cname || '')} · krok ${(m.step || 0) + 1}</span><span class="badge ${cls[1]}">${cls[0]}</span>${m.interest ? `<span class="badge ${INT[m.interest][1]}">${INT[m.interest][0]}</span>` : ''}${m.handled && m.cls === 'reply' ? '<span class="badge good">obsłużona</span>' : ''}</div>
      <div class="subj" style="margin-top:.2rem">${esc(m.subject)}</div><div class="snip">${esc(m.body)}</div>${m.oooUntil ? `<div class="tiny muted">Nieobecność do ${date(m.oooUntil)} – sekwencja poczeka do powrotu.</div>` : ''}</div>
      <div class="ra col" style="align-items:flex-end;gap:.4rem"><span class="tiny muted nowrap">${dt(m.at)}</span>${m.cls === 'reply' ? `<div class="int-btns">${[3, 2, 1].map(k => `<button data-int="${k}" data-id="${m.id}" class="i${k} ${m.interest === k ? 'on' : ''}">${INT[k][0]}</button>`).join('')}</div>${!m.interest && m.aiGuess ? `<span class="tiny muted">Sugestia: <b>${INT[m.aiGuess][0].toLowerCase()}</b></span>` : ''}` : ''}</div></div>`;
  }
  function bindReplyRows(root) {
    $$('[data-int]', root).forEach(b => b.onclick = async e => { e.stopPropagation(); const k = +b.dataset.int; const on = b.classList.contains('on'); await api('reply.set', { id: b.dataset.id, interest: on ? null : k }); $$(`[data-int][data-id="${b.dataset.id}"]`, root).forEach(x => x.classList.toggle('on', !on && +x.dataset.int === k)); toast(on ? 'Usunięto ocenę.' : 'Oznaczono: ' + INT[k][0].toLowerCase() + '.'); });
    $$('[data-reply]', root).forEach(r => r.onclick = () => threadModal(r.dataset.reply));
  }
  async function threadModal(id) {
    const t = await api('reply.thread', { id }); const last = t.items.filter(m => m.id === id)[0] || t.items[t.items.length - 1]; const p = t.p;
    const m = modal({
      size: 'wide', title: esc(last.subject), sub: `${esc([p.first, p.last].join(' ').trim() || p.email)} · ${esc(p.company)} · ${esc(p.email)} · ${langFlag(p.lang)} · kampania „${esc(t.c.name || '')}”`,
      body: `<div class="thread">${t.items.map(x => `<div class="msg ${x.dir === 'out' ? 'out' : ''}"><div class="mh"><b>${x.dir === 'out' ? 'Ty (' + esc(x.from) + ')' : esc(x.from)}</b><span>${dt(x.at)}</span>${x.dir === 'out' && x.step != null && !x.manual ? `<span class="badge">krok ${x.step + 1}${x.variant && x.variant !== 'A' ? ' · ' + x.variant : ''}</span>` : ''}${x.manual ? '<span class="badge info">odpowiedź ręczna</span>' : ''}${x.opens ? `<span class="badge">${ic('eye').replace('<svg', '<svg style="width:11px;height:11px"')} ${x.opens}</span>` : ''}${x.cls && x.cls !== 'reply' ? `<span class="badge">${x.cls === 'auto' ? 'autoodpowiedź' : x.cls}</span>` : ''}</div><div class="mb">${esc(x.body)}</div></div>`).join('')}</div>
      ${last.cls === 'reply' ? `<div class="int-btns" id="tint">${[3, 2, 1].map(k => `<button data-int="${k}" data-id="${last.id}" class="i${k} ${last.interest === k ? 'on' : ''}">${INT[k][0]}</button>`).join('')}</div>
      <label class="f">Twoja odpowiedź <span class="h">wyjdzie z tej samej skrzynki, w tym samym wątku</span><textarea class="inp" id="rbody" rows="6">${esc(({ pl: 'Dzień dobry,\n\ndziękuję za odpowiedź. ', de: 'Guten Tag,\n\nvielen Dank für Ihre Antwort. ', en: 'Hello,\n\nthank you for your reply. ', nl: 'Goedendag,\n\nhartelijk dank voor uw reactie. ', ru: 'Здравствуйте!\n\nСпасибо за ответ. ' })[p.lang] || '')}</textarea></label>` : ''}`,
      foot: last.cls === 'reply' ? `<button class="btn" data-pp>${ic('users')}Karta kontaktu</button><span class="grow"></span><button class="btn" id="rh">${last.handled ? 'Oznacz jako nieobsłużoną' : ic('check') + 'Obsłużona, bez odpowiedzi'}</button><button class="btn pri" id="rs">${ic('reply')}Wyślij odpowiedź</button>` : `<button class="btn" data-x>Zamknij</button>`
    });
    bindReplyRows(m);
    const pp = $('[data-pp]', m); if (pp) pp.onclick = () => { m.close(); prospectModal(p.id); };
    const rh = $('#rh', m); if (rh) rh.onclick = async () => { await api('reply.set', { id: last.id, handled: !last.handled }); m.close(); toast('Zapisano.'); await refreshBoot(); route(); };
    const rs = $('#rs', m); if (rs) rs.onclick = async () => { const b = $('#rbody', m).value.trim(); if (b.length < 5) return toast('Napisz odpowiedź.', 'bad'); await api('reply.send', { id: last.id, body: b }); m.close(); toast(window.CRM_DEMO ? 'Demo: odpowiedź zapisana w wątku (nie wysłana).' : 'Odpowiedź wysłana.'); await refreshBoot(); route(); };
    await refreshBoot();
  }
  async function vReplies() {
    crumbs([['Odpowiedzi']]); loading();
    const camps = (await api('campaigns.list')).items;
    let f = APP.q.f || 'todo', cls = '', cid = APP.q.cid || '', interest = '';
    V().innerHTML = `<div class="ph"><div><h1>Odpowiedzi</h1><p>Wszystko, co przyszło na kampanie: odpowiedzi, autoodpowiedzi i odbicia. Odpowiedź automatycznie zatrzymuje sekwencję tej osoby.</p></div></div>
    <div class="toolbar"><div class="seg" id="rf"><button data-f="todo">Do obsłużenia</button><button data-f="interested">Zainteresowani</button><button data-f="all">Wszystkie</button></div>
    <select class="inp" id="rcls" style="width:auto"><option value="">Odpowiedzi i autoodpowiedzi</option><option value="reply">Tylko odpowiedzi</option><option value="auto">Autoodpowiedzi (urlopy)</option><option value="bounce">Odbicia</option><option value="all">Wszystko</option></select>
    <select class="inp" id="rcid" style="width:auto"><option value="">Wszystkie kampanie</option>${camps.map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <select class="inp" id="rint" style="width:auto"><option value="">Każda ocena</option><option value="3">Zainteresowany</option><option value="2">Może później</option><option value="1">Niezainteresowany</option></select></div>
    <div class="card" id="rl"></div>`;
    const draw = async () => { $$('#rf button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); const r = await api('replies.list', { filter: f, cls, cid, interest }); $('#rl').innerHTML = r.items.length ? r.items.map(replyRow).join('') : `<div class="empty">${ic('inbox')}<div>${f === 'todo' ? 'Wszystko obsłużone. 🎉' : 'Brak wiadomości.'}</div></div>`; bindReplyRows($('#rl')); };
    $$('#rf button').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    $('#rcls').onchange = e => { cls = e.target.value; draw(); }; $('#rcid').onchange = e => { cid = e.target.value; draw(); }; $('#rint').onchange = e => { interest = e.target.value; draw(); };
    draw();
  }

  /* ================= DO SPRAWDZENIA ================= */
  async function vToCheck() {
    crumbs([['Do sprawdzenia']]); loading();
    const r = await api('tocheck.list');
    V().innerHTML = `<div class="ph"><div><h1>Do sprawdzenia</h1><p>Odbiorcy ze wszystkich kampanii, którzy czekają na Twoją decyzję – zamiast wysłać coś źle, system ich zatrzymał.</p></div></div>
    <div class="card">${r.items.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Odbiorca</th><th>Kampania</th><th>Powód</th><th></th></tr></thead><tbody>${r.items.map(e => `<tr><td><b>${esc([e.p.first, e.p.last].join(' ').trim() || 'Kontakt ogólny')}</b><div class="tiny muted">${esc(e.p.email)} · ${esc(e.p.company)}</div></td><td><a href="#/k/${e.cid}">${esc(e.cname)}</a></td><td><span class="badge warn">${esc(REASON(e.reason))}</span></td><td class="right nowrap">${(e.reason || '').startsWith('missing:') ? `<button class="btn sm pri" data-fix="${e.id}" data-c="${e.cid}" data-miss="${esc(e.reason.slice(8))}">Uzupełnij i wznów</button>` : ''}${e.reason !== 'excluded' ? `<button class="btn sm" data-res="${e.id}" data-c="${e.cid}">Wznów mimo to</button>` : ''} <button class="btn sm danger" data-stop="${e.id}" data-c="${e.cid}">Przerwij</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${ic('check')}<div>Nic nie czeka na decyzję.</div></div>`}</div>
    <div class="sp"></div><div class="card"><div class="card-h"><h3>Kiedy odbiorca trafia tutaj?</h3></div><div class="card-b grid2 small muted"><div>• Brakuje danych do pola w treści (np. {{imię}} bez wartości zastępczej).</div><div>• Adres lub domena jest na liście wykluczeń.</div><div>• Osoba odpowiedziała już w innej kampanii.</div><div>• Brak treści w języku odbiorcy i w języku domyślnym.</div></div></div>`;
    $$('[data-res]').forEach(b => b.onclick = async () => { await api('recipients.action', { id: b.dataset.c, eids: [b.dataset.res], action: 'resume' }); toast('Wznowiono.'); await refreshBoot(); vToCheck(); });
    $$('[data-stop]').forEach(b => b.onclick = async () => { await api('recipients.action', { id: b.dataset.c, eids: [b.dataset.stop], action: 'stop' }); toast('Przerwano.'); await refreshBoot(); vToCheck(); });
    $$('[data-fix]').forEach(b => b.onclick = () => {
      const miss = b.dataset.miss.split(',');
      const m = modal({ title: 'Uzupełnij pola odbiorcy', sub: 'Wartości zapiszą się tylko dla tej kampanii.', body: miss.map(k => `<label class="f">{{${esc(k)}}}<input class="inp" data-k="${esc(k)}"></label>`).join(''), foot: '<button class="btn" data-x>Anuluj</button><button class="btn pri" id="fx">Zapisz i wznów</button>' });
      $('#fx', m).onclick = async () => { const fields = {}; $$('[data-k]', m).forEach(i => fields[i.dataset.k] = i.value.trim()); if (Object.values(fields).some(v => !v)) return toast('Uzupełnij wszystkie pola.', 'bad'); await api('recipients.action', { id: b.dataset.c, eids: [b.dataset.fix], action: 'fields', fields }); await api('recipients.action', { id: b.dataset.c, eids: [b.dataset.fix], action: 'resume' }); m.close(); toast('Zapisano i wznowiono.'); await refreshBoot(); vToCheck(); };
    });
  }

  /* ================= PROSPEKCI ================= */
  async function vProspects() {
    crumbs([['Prospekci']]); loading();
    let q = APP.q.q || '', tag = '', lang = '', status = '', page = 0, sel = new Set();
    const draw = async () => {
      const r = await api('prospects.list', { q, tag, lang, status, page });
      V().innerHTML = `<div class="ph"><div><h1>Kontakty</h1><p>Baza firm i osób do kampanii: dane, język, tagi, źródło danych i podstawa kontaktu (RODO).</p></div><div class="acts"><button class="btn" id="psync" title="Dopisz kontakty z zakładki Kontakty w Poczcie">${ic('down')}Pobierz z Poczty</button><button class="btn" id="pimp">${ic('up')}Import Excel / CSV</button><button class="btn pri" id="padd">${ic('plus')}Dodaj kontakt</button></div></div>
      <div class="toolbar"><div class="search">${ic('search')}<input class="inp" id="pq" placeholder="Firma, osoba, e-mail, kraj…" value="${esc(q)}"></div>
      <select class="inp" id="pt" style="width:auto"><option value="">Każdy tag</option>${r.tags.map(t => `<option ${t === tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select class="inp" id="pl" style="width:auto"><option value="">Każdy język</option>${LK.map(l => `<option value="${l}" ${l === lang ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select>
      <select class="inp" id="ps" style="width:auto"><option value="">Każdy status</option>${Object.entries(PST).map(([k, v]) => `<option value="${k}" ${k === status ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
      <div class="row wrap" id="pbulk" style="display:${sel.size ? 'flex' : 'none'};margin-bottom:.7rem;background:var(--acc-soft);padding:.5rem .7rem;border-radius:10px"><b>Zaznaczono: ${sel.size}</b><span class="grow"></span><button class="btn sm pri" data-pb="camp">${ic('send')}Dodaj do kampanii</button><button class="btn sm" data-pb="tag">${ic('tag')}Dodaj tag</button><button class="btn sm" data-pb="excl">${ic('ban')}Wyklucz</button><button class="btn sm danger" data-pb="del">${ic('trash')}Usuń</button></div>
      <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" id="pall"></th><th>Kontakt</th><th>Firma</th><th>Kraj / język</th><th>Status</th><th>Tagi</th><th>Źródło</th></tr></thead><tbody>${r.items.map(p => `<tr class="click" data-pid="${p.id}"><td onclick="event.stopPropagation()"><input type="checkbox" data-ps="${p.id}" ${sel.has(p.id) ? 'checked' : ''}></td><td><b>${esc([p.first, p.last].join(' ').trim() || 'Kontakt ogólny')}</b><div class="tiny muted">${esc(p.email)}${p.title ? ' · ' + esc(p.title) : ''}</div></td><td>${esc(p.company)}<div class="tiny muted">${esc(p.www)}</div></td><td>${esc(p.country)} ${langFlag(p.lang)}</td><td><span class="badge ${PST[p.st.k][1]}">${PST[p.st.k][0]}</span>${p.st.cname ? `<div class="tiny muted">${esc(p.st.cname)}</div>` : ''}${p.st.until ? `<div class="tiny muted">do ${date(p.st.until)}</div>` : ''}</td><td class="tiny">${p.tags.map(t => `<span class="badge" style="margin:1px">${esc(t)}</span>`).join('')}</td><td class="tiny muted">${esc(p.source)}<div>${esc(p.consent)}</div></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Brak kontaktów.</td></tr>'}</tbody></table></div>
      <div class="pager">${r.total ? `${r.page * r.size + 1}–${Math.min(r.total, (r.page + 1) * r.size)} z ${r.total}` : ''}<button class="btn sm" id="pprev" ${page ? '' : 'disabled'}>‹</button><button class="btn sm" id="pnext" ${(page + 1) * r.size >= r.total ? 'disabled' : ''}>›</button></div></div>`;
      $('#pq').onchange = e => { q = e.target.value; page = 0; draw(); }; $('#pt').onchange = e => { tag = e.target.value; page = 0; draw(); }; $('#pl').onchange = e => { lang = e.target.value; page = 0; draw(); }; $('#ps').onchange = e => { status = e.target.value; page = 0; draw(); };
      $('#pprev').onclick = () => { page--; draw(); }; $('#pnext').onclick = () => { page++; draw(); };
      $$('[data-pid]').forEach(r2 => r2.onclick = () => prospectModal(r2.dataset.pid, draw));
      $$('[data-ps]').forEach(x => x.onchange = () => { x.checked ? sel.add(x.dataset.ps) : sel.delete(x.dataset.ps); $('#pbulk').style.display = sel.size ? 'flex' : 'none'; $('#pbulk b').textContent = 'Zaznaczono: ' + sel.size; });
      $('#pall').onchange = e => { $$('[data-ps]').forEach(x => { x.checked = e.target.checked; e.target.checked ? sel.add(x.dataset.ps) : sel.delete(x.dataset.ps); }); $('#pbulk').style.display = sel.size ? 'flex' : 'none'; $('#pbulk b').textContent = 'Zaznaczono: ' + sel.size; };
      const psy = $('#psync'); if (psy) psy.onclick = async () => { psy.disabled = true; try { const r = await api('contacts.sync'); toast(r.added ? 'Dopisano ' + r.added + ' kontaktów z Poczty.' : 'Wszystkie kontakty z Poczty już są w bazie.'); route(); } catch (e) { psy.disabled = false; } };
    $('#padd').onclick = () => prospectModal(null, draw);
      $('#pimp').onclick = () => { const m = modal({ size: 'wide', title: 'Import kontaktów z Excela / CSV', sub: 'Duplikaty (ten sam e-mail) są łączone, błędne adresy pomijane.', body: '<div id="ib"></div>' }); importUI($('#ib', m), () => { m.close(); draw(); }); };
      $$('[data-pb]').forEach(b => b.onclick = async () => {
        const a = b.dataset.pb, ids = [...sel];
        if (a === 'camp') { const cs = (await api('campaigns.list')).items.filter(c => !['stopped', 'finished'].includes(c.status)); const m = modal({ title: `Dodaj ${ids.length} kontaktów do kampanii`, body: `<label class="f">Kampania<select class="inp" id="tc">${cs.map(c => `<option value="${c.id}">${esc(c.name)} (${CST[c.status][0]})</option>`).join('')}</select></label>`, foot: '<button class="btn" data-x>Anuluj</button><button class="btn pri" id="tok">Dodaj</button>' }); $('#tok', m).onclick = async () => { const r2 = await api('recipients.add', { id: $('#tc', m).value, pids: ids }); m.close(); toast(`Dodano ${r2.added}.` + (r2.skipped ? ` Już w kampanii: ${r2.skipped}.` : '') + (r2.excl ? ` Wykluczeni: ${r2.excl}.` : '')); sel.clear(); draw(); }; }
        if (a === 'tag') { const t = await promptBox('Dodaj tag', 'Tag dla ' + ids.length + ' kontaktów'); if (t) { await api('prospects.tag', { ids, tag: t.trim() }); sel.clear(); draw(); } }
        if (a === 'excl') { if (await confirmBox('Wykluczyć adresy?', `${ids.length} adresów trafi na listę wykluczeń – żadna kampania do nich nie napisze.`, 'Wyklucz', true)) { const r2 = await api('prospects.list', { page: 0 }); const all = []; for (let pg = 0; pg * 50 < r2.total; pg++) (await api('prospects.list', { page: pg })).items.forEach(p => all.push(p)); await api('exclusions.add', { values: all.filter(p => ids.includes(p.id)).map(p => p.email), type: 'email', note: 'z listy prospektów' }); sel.clear(); draw(); } }
        if (a === 'del') { if (await confirmBox('Usunąć kontakty?', 'Kontakty, do których już coś wysłano, zostaną w bazie (historia wysyłek).', 'Usuń', true)) { const r2 = await api('prospects.delete', { ids }); toast(r2.kept ? `Usunięto. ${r2.kept} zostało (mają historię wysyłek).` : 'Usunięto.'); sel.clear(); draw(); } }
      });
    };
    draw();
  }
  async function prospectModal(id, after) {
    const d = id ? await api('prospect.get', { id }) : { p: { email: '', first: '', last: '', title: '', company: '', www: '', country: '', lang: 'pl', tags: [], notes: '', fields: {}, consent: 'uzasadniony interes', source: 'Ręcznie' }, enrollments: [], messages: [] };
    const p = d.p;
    const m = modal({
      size: 'wide', title: id ? esc([p.first, p.last].join(' ').trim() || p.company) : 'Nowy kontakt', sub: id ? esc(p.email) + ' · dodany ' + date(p.createdAt) : '',
      body: `<div class="grid2"><label class="f">E-mail *<input class="inp" id="pe" value="${esc(p.email)}"></label><label class="f">Firma<input class="inp" id="pc" value="${esc(p.company)}"></label></div>
      <div class="grid3"><label class="f">Imię<input class="inp" id="pf" value="${esc(p.first)}"></label><label class="f">Nazwisko<input class="inp" id="pln" value="${esc(p.last)}"></label><label class="f">Stanowisko<input class="inp" id="pti" value="${esc(p.title)}"></label></div>
      <div class="grid3"><label class="f">Strona www<input class="inp" id="pw" value="${esc(p.www)}"></label><label class="f">Kraj (kod)<input class="inp" id="pco" value="${esc(p.country)}" maxlength="2" style="text-transform:uppercase"></label><label class="f">Język korespondencji<select class="inp" id="plg">${LK.map(l => `<option value="${l}" ${l === p.lang ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></label></div>
      <div class="grid2"><label class="f">Tagi <span class="h">oddziel przecinkiem</span><input class="inp" id="ptg" value="${esc(p.tags.join(', '))}"></label><label class="f">Podstawa kontaktu<select class="inp" id="pcs">${['uzasadniony interes', 'zgoda', 'klient / relacja handlowa'].map(x => `<option ${x === p.consent ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <div class="grid2"><label class="f">Źródło danych<input class="inp" id="psrc" value="${esc(p.source)}"></label><label class="f">Pola 1–5 <span class="h">np. pole1 = interesujący gatunek</span><input class="inp" id="pfl" value="${esc(Object.entries(p.fields || {}).map(([k, v]) => k + '=' + v).join('; '))}" placeholder="pole1=mniszek; pole2=50 kg"></label></div>
      <label class="f">Notatki<textarea class="inp" id="pn" rows="2">${esc(p.notes || '')}</textarea></label>
      ${id ? `<div class="hr"></div><h3 style="font-size:14px">Kampanie</h3>${d.enrollments.length ? `<table class="tbl"><tbody>${d.enrollments.map(e => `<tr><td><a href="#/k/${e.cid}">${esc(e.cname)}</a></td><td>${eBadge(e.status)}</td><td class="small muted">wysłane ${e.sent} · krok ${e.step + 1}</td></tr>`).join('')}</tbody></table>` : '<div class="small muted">Nie był jeszcze w żadnej kampanii.</div>'}
      <h3 style="font-size:14px;margin-top:.5rem">Historia</h3><div class="tl">${d.messages.slice(0, 12).map(x => `<div class="ti"><span class="dot" style="color:${x.dir === 'out' ? 'var(--acc)' : 'var(--vio)'}">${ic(x.dir === 'out' ? 'send' : 'reply')}</span><div><b>${esc(x.subject)}</b><div class="tiny muted">${x.dir === 'out' ? 'wysłano z ' + esc(x.from) + (x.opens ? ' · otwarta ' + x.opens + '×' : '') : esc(x.cls === 'reply' ? 'odpowiedź' : x.cls === 'auto' ? 'autoodpowiedź' : 'odbicie')}</div></div><span class="tiny muted nowrap">${dt(x.at)}</span></div>`).join('') || '<div class="small muted">Brak wiadomości.</div>'}</div>` : ''}`,
      foot: `<button class="btn" data-x>Anuluj</button><button class="btn pri" id="psave">Zapisz</button>`
    });
    $('#psave', m).onclick = async () => {
      const fields = {}; $('#pfl', m).value.split(';').forEach(x => { const [k, ...v] = x.split('='); if (k && k.trim() && v.length) fields[k.trim()] = v.join('=').trim(); });
      await api('prospect.save', { p: { id: id || undefined, email: $('#pe', m).value.trim().toLowerCase(), company: $('#pc', m).value.trim(), first: $('#pf', m).value.trim(), last: $('#pln', m).value.trim(), title: $('#pti', m).value.trim(), www: $('#pw', m).value.trim(), country: $('#pco', m).value.trim().toUpperCase(), lang: $('#plg', m).value, tags: $('#ptg', m).value.split(',').map(s => s.trim()).filter(Boolean), consent: $('#pcs', m).value, source: $('#psrc', m).value.trim(), notes: $('#pn', m).value, fields } });
      m.close(); toast('Zapisano kontakt.'); after && after();
    };
  }

  /* ================= WYKLUCZENIA ================= */
  async function vExclusions() {
    crumbs([['Wykluczenia']]); loading();
    let q = '', reason = '';
    const draw = async () => {
      const r = await api('exclusions.list', { q, reason });
      $('#xl').innerHTML = r.items.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Adres / domena</th><th>Rodzaj</th><th>Powód</th><th>Dodano</th><th></th></tr></thead><tbody>${r.items.map(x => `<tr><td><b>${esc(x.value)}</b>${x.note ? `<div class="tiny muted">${esc(x.note)}</div>` : ''}</td><td>${x.type === 'domain' ? '<span class="badge info">Domena</span>' : '<span class="badge">E-mail</span>'}</td><td><span class="badge ${(XR[x.reason] || ['', ''])[1]}">${(XR[x.reason] || [x.reason])[0]}</span></td><td class="small">${dt(x.at)}<div class="tiny muted">${x.auto ? 'automatycznie' : 'ręcznie'}</div></td><td class="right">${x.reason === 'manual' || x.reason === 'bounce' ? `<button class="btn sm ghost" data-xr="${x.id}">Zdejmij</button>` : '<span class="tiny muted" title="Wypisu i żądań RODO nie zdejmujemy">trwałe</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Lista jest pusta.</div>';
      $$('[data-xr]').forEach(b => b.onclick = async () => { if (await confirmBox('Zdjąć wykluczenie?', 'Kampanie będą mogły znów pisać na ten adres.', 'Zdejmij')) { await api('exclusions.remove', { id: b.dataset.xr }); draw(); } });
    };
    V().innerHTML = `<div class="ph"><div><h1>Wykluczenia</h1><p>Wspólna lista adresów i domen, do których żadna kampania nie pisze. Wypisy i odbicia trafiają tu automatycznie.</p></div><div class="acts"><button class="btn pri" id="xadd">${ic('plus')}Dodaj adresy lub domeny</button></div></div>
    <div class="toolbar"><div class="search">${ic('search')}<input class="inp" id="xq" placeholder="Szukaj adresu lub domeny…"></div><select class="inp" id="xr" style="width:auto"><option value="">Każdy powód</option>${Object.entries(XR).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div><div class="card" id="xl"></div>`;
    $('#xq').oninput = e => { q = e.target.value; clearTimeout(draw._t); draw._t = setTimeout(draw, 250); }; $('#xr').onchange = e => { reason = e.target.value; draw(); };
    $('#xadd').onclick = () => { const m = modal({ title: 'Dodaj wykluczenia', sub: 'Jeden adres lub domena w wierszu. Domena (np. firma.de) blokuje wszystkie adresy w tej domenie.', body: '<textarea class="inp" id="xv" rows="6" placeholder="biuro@firma.pl\nkonkurencja.de"></textarea><label class="f">Notatka<input class="inp" id="xn" placeholder="np. konkurencja, prośba telefoniczna"></label>', foot: '<button class="btn" data-x>Anuluj</button><button class="btn pri" id="xok">Dodaj</button>' }); $('#xok', m).onclick = async () => { const r = await api('exclusions.add', { values: $('#xv', m).value.split(/[\n,;]+/), note: $('#xn', m).value }); m.close(); toast(`Dodano ${r.added}.`); draw(); }; };
    draw();
  }

  /* ================= SKRZYNKI ================= */
  async function vMailboxes() {
    crumbs([['Skrzynki']]); loading(); await refreshBoot();
    const mbs = APP.boot.mailboxes;
    V().innerHTML = `<div class="ph"><div><h1>Skrzynki nadawcze</h1><p>Skrzynki, z których wychodzą kampanie, ich limity, rozgrzewanie i podpis. Odpowiedzi wykrywamy przez IMAP w folderze Odebrane.</p></div><div class="acts"><button class="btn pri" id="madd">${ic('plus')}Dodaj skrzynkę</button></div></div>
    <div class="col" style="gap:1rem">${mbs.map(m => `<div class="card"><div class="card-h"><div class="av" style="background:${colorFor(m.email)}">${esc(m.email[0].toUpperCase())}</div><div class="grow"><h3>${esc(m.email)}</h3><div class="tiny muted">${esc(m.name)} · SMTP ${esc(m.host)}:${m.port} · IMAP ${esc(m.imap || 'brak')}</div></div>${m.paused ? '<span class="badge warn">Wstrzymana</span>' : m.breaker === 'open' ? '<span class="badge bad">Bezpiecznik otwarty</span>' : m.status === 'warn' ? '<span class="badge warn">Uwaga</span>' : m.status === 'error' ? '<span class="badge bad">Błąd</span>' : '<span class="badge good">Gotowa</span>'}</div>
      <div class="card-b grid4 small">
        <div class="gauge"><span class="muted">Dziś</span><b style="font-size:1.2rem">${m.usage.d} / ${m.limits.daily}</b><div class="bar"><i style="width:${Math.min(100, m.usage.d / m.limits.daily * 100)}%"></i></div></div>
        <div class="gauge"><span class="muted">Ta godzina</span><b style="font-size:1.2rem">${m.usage.h} / ${m.limits.hourly}</b><div class="bar"><i style="width:${Math.min(100, m.usage.h / m.limits.hourly * 100)}%"></i></div></div>
        <div><span class="muted">Rozgrzewanie</span><div><b>${m.warmup.on ? 'tydzień ' + m.warmup.week + ' z 5' : 'wyłączone'}</b></div><div class="tiny muted">${m.warmup.on ? 'limit rośnie co tydzień: 20 → 35 → 50 → 70 → 100/dzień' : 'pełny limit ' + m.daily + '/dzień'}</div></div>
        <div><span class="muted">Bezpiecznik</span><div><b>${m.breaker === 'open' ? 'Otwarty' : 'Zamknięty'}</b></div><div class="tiny muted">zatrzymuje skrzynkę po serii błędów serwera lub odbić</div></div></div>
      ${m.statusNote ? `<div style="padding:0 1.1rem 1rem"><div class="alert warn">${ic('alert')}<div>${esc(m.statusNote)}</div></div></div>` : ''}${m.imapErr ? `<div style="padding:0 1.1rem 1rem"><div class="alert bad">${ic('alert')}<div><b>IMAP – odpowiedzi nie są wykrywane</b>${esc(m.imapErr)}</div></div></div>` : ''}${!window.CRM_DEMO ? `<div class="tiny muted" style="padding:0 1.1rem .8rem">Ostatnie sprawdzenie skrzynki: ${m.lastSync ? rel(m.lastSync) : 'jeszcze nie'}</div>` : ''}
      <div class="card-b row wrap" style="border-top:1px solid var(--line);padding:.7rem 1.1rem"><button class="btn sm" data-me="${m.id}">${ic('edit')}Ustawienia i podpis</button><button class="btn sm" data-mt="${m.id}">${ic('zap')}Testuj połączenie</button>${m.breaker === 'open' ? `<button class="btn sm" data-mr="${m.id}">Zamknij bezpiecznik</button>` : ''}${window.CRM_DEMO ? '' : `<button class="btn sm ghost danger" data-md="${m.id}">${ic('trash')}Usuń</button>`}<span class="grow"></span><label class="row small" style="gap:.5rem">Wysyłka z tej skrzynki<span class="toggle"><input type="checkbox" data-mp="${m.id}" ${m.paused ? '' : 'checked'}><i></i></span></label></div></div>`).join('')}</div>
    <div class="sp"></div>
    <div class="card"><div class="card-h"><h3>Dostarczalność domeny sienickiweb.pl</h3></div><div class="card-b checks small">
      <div class="ck wa">${ic('alert')}<span><b>SPF</b> – rekord domeny musi obejmować serwery OVH (include:mx.ovh.com). Sprawdź w Cloudflare.</span></div>
      <div class="ck wa">${ic('alert')}<span><b>DKIM</b> – podpis włączany w panelu OVH dla MX Plan (rekordy CNAME w Cloudflare). Bez DKIM część maili trafi do spamu.</span></div>
      <div class="ck wa">${ic('alert')}<span><b>DMARC</b> – zalecany rekord <code>v=DMARC1; p=none; rua=mailto:kontakt@sienickiweb.pl</code>.</span></div>
      <div class="ck ok">${ic('check')}<span>Limity i odstępy między wiadomościami są losowe (2–6 min) – wysyłka wygląda jak zwykła korespondencja.</span></div></div></div>`;
    $$('[data-mp]').forEach(x => x.onchange = async () => { await api('mailbox.toggle', { id: x.dataset.mp, paused: !x.checked }); toast(x.checked ? 'Wysyłka włączona.' : 'Skrzynka wstrzymana – jej odbiorcy czekają.'); vMailboxes(); });
    $$('[data-mt]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await api('mailbox.test', { id: b.dataset.mt }); const okS = /OK/.test(r.smtp), okI = /OK/.test(r.imap); modal({ title: 'Test połączenia', body: `<div class="alert ${okS ? 'good' : 'bad'}">${ic(okS ? 'check' : 'alert')}<div><b>SMTP (wysyłka)</b>${esc(r.smtp)}</div></div><div class="alert ${okI ? 'good' : 'bad'}">${ic(okI ? 'check' : 'alert')}<div><b>IMAP (odpowiedzi)</b>${esc(r.imap)}</div></div>`, foot: '<button class="btn" data-x>Zamknij</button>' }); } finally { b.disabled = false; vMailboxes(); } });
    $$('[data-mr]').forEach(b => b.onclick = async () => { await api('mailbox.resetBreaker', { id: b.dataset.mr }); vMailboxes(); });
    $$('[data-me]').forEach(b => b.onclick = () => mailboxModal(mbs.find(m => m.id === b.dataset.me)));
    $$('[data-md]').forEach(b => b.onclick = async () => { if (await confirmBox('Usunąć skrzynkę?', 'Skrzynka zniknie z CRM (poczta w niej zostaje). Kampanie, które jej używają, trzeba przełączyć na inną.', 'Usuń', true)) { await api('mailbox.delete', { id: b.dataset.md }); vMailboxes(); } });
    $('#madd').onclick = () => mailboxModal(null);
  }
  function mailboxModal(mb) {
    const m0 = mb || { email: '', name: 'Patryk Sienicki – SienickiWeb', host: 'smtp.mail.ovh.net', port: 465, secure: 'ssl', user: '', imap: 'ssl0.ovh.net', imapPort: 993, daily: 50, hourly: 10, warmup: { on: true, week: 1 }, signature: '' };
    const m = modal({
      size: 'wide', title: mb ? 'Skrzynka ' + esc(mb.email) : 'Nowa skrzynka nadawcza', sub: 'Hasło zapisuje się zaszyfrowane na serwerze i nie jest nigdy pokazywane.',
      body: `<div class="grid2"><label class="f">Adres e-mail<input class="inp" id="me" value="${esc(m0.email)}"></label><label class="f">Nazwa nadawcy<input class="inp" id="mn" value="${esc(m0.name)}"></label></div>
      <div class="grid4"><label class="f">Serwer SMTP<input class="inp" id="mh" value="${esc(m0.host)}"></label><label class="f">Port<input class="inp" id="mpo" type="number" value="${m0.port}"></label><label class="f">Szyfrowanie<select class="inp" id="msec"><option value="ssl" ${m0.secure === 'ssl' ? 'selected' : ''}>SSL (465)</option><option value="tls" ${m0.secure === 'tls' ? 'selected' : ''}>STARTTLS (587)</option></select></label><label class="f">Login<input class="inp" id="mu" value="${esc(m0.user)}"></label></div>
      <div class="grid4"><label class="f">Hasło<input class="inp" id="mpw" type="password" placeholder="${mb ? '•••••••• (bez zmian)' : ''}" autocomplete="new-password"></label><label class="f">Serwer IMAP<input class="inp" id="mi" value="${esc(m0.imap)}"></label><label class="f">Port IMAP<input class="inp" id="mip" type="number" value="${m0.imapPort}"></label><span></span></div>
      <div class="grid4"><label class="f">Limit dzienny<input class="inp" id="md" type="number" min="1" max="500" value="${m0.daily}"></label><label class="f">Limit na godzinę<input class="inp" id="mhr" type="number" min="1" max="100" value="${m0.hourly}"></label><label class="chk" style="align-self:end"><input type="checkbox" id="mw" ${m0.warmup.on ? 'checked' : ''}>Rozgrzewanie</label><label class="f">Tydzień rozgrzewania<input class="inp" id="mwk" type="number" min="1" max="5" value="${m0.warmup.week}"></label></div>
      <label class="f">Podpis <span class="h">wstawiany w miejscu {{podpis}}</span><textarea class="inp" id="msig" rows="4">${esc(m0.signature)}</textarea></label>
      <div class="alert info">${ic('info')}<div><b>Wskazówki</b>Gmail: SMTP smtp.gmail.com, 465 SSL, IMAP imap.gmail.com 993, hasło = hasło aplikacji Google (nie zwykłe hasło). Nowa skrzynka: zacznij od rozgrzewania (tydzień 1 = 20 maili dziennie). Uwaga: serwery CBA blokują połączenia z serwera strony.</div></div>`,
      foot: '<button class="btn" data-x>Anuluj</button><button class="btn pri" id="mok">Zapisz skrzynkę</button>'
    });
    $('#mok', m).onclick = async () => { const em = $('#me', m).value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return toast('Podaj poprawny adres.', 'bad'); await api('mailbox.save', { m: { id: mb && mb.id, email: em, name: $('#mn', m).value, host: $('#mh', m).value, port: +$('#mpo', m).value, secure: $('#msec', m).value, user: $('#mu', m).value, imap: $('#mi', m).value, imapPort: +$('#mip', m).value, daily: +$('#md', m).value, hourly: +$('#mhr', m).value, warmup: { on: $('#mw', m).checked, week: +$('#mwk', m).value || 1 }, signature: $('#msig', m).value, pass: $('#mpw', m).value || undefined } }); m.close(); toast('Zapisano skrzynkę.'); vMailboxes(); };
  }

  /* ================= USTAWIENIA ================= */
  async function vSettings() {
    crumbs([['Ustawienia']]); await refreshBoot();
    const s = JSON.parse(JSON.stringify(APP.boot.settings));
    const d = await api('dashboard');
    let fl = 'pl';
    V().innerHTML = `<div class="ph"><div><h1>Ustawienia kampanii</h1><p>Zasady wysyłki całej firmy, teksty prawne i adresy.</p></div></div>
    <div class="col" style="gap:1rem;max-width:980px">
    <div class="card"><div class="card-h"><h3>Hamulec</h3>${s.brake ? '<span class="badge bad">WŁĄCZONY</span>' : '<span class="badge good">wysyłka działa</span>'}</div><div class="card-b row wrap"><div class="grow small muted">Natychmiast zatrzymuje wszystkie kampanie wszystkich skrzynek (np. po błędzie w treści). Kampanie nie wznowią się same.</div><button class="btn ${s.brake ? 'pri' : 'danger'}" id="brake">${s.brake ? ic('play') + 'Zwolnij hamulec' : ic('stop') + 'Zatrzymaj całą wysyłkę'}</button></div></div>
    ${window.CRM_DEMO ? '' : (() => { const m = APP.boot.meta || {}; const age = m.lastTick ? (Date.now() - (APP.boot.now - (APP.boot.now - m.lastTick))) : null; const ok = m.lastTick && APP.boot.now - m.lastTick < 5 * 60e3; return `<div class="card"><div class="card-h"><h3>Silnik wysyłki</h3>${ok ? '<span class="badge good">działa</span>' : '<span class="badge bad">nie działa</span>'}</div><div class="card-b col small"><div>Ostatnie uruchomienie: <b>${m.lastTick ? dt(m.lastTick) + ' (' + rel(m.lastTick) + ')' : 'nigdy'}</b> · sprawdzanie skrzynek: <b>${m.lastImap ? rel(m.lastImap) : 'nigdy'}</b></div><div class="mono muted" style="white-space:pre-wrap">${esc(m.tickInfo || '')}</div>${ok ? '' : '<div class="alert bad">' + ic('alert') + '<div>Silnik uruchamia zadanie cron co minutę. Jeśli nie działa, kampanie nie wysyłają i odpowiedzi nie są wykrywane.</div></div>'}<div><button class="btn sm" id="engrun">${ic('refresh')}Uruchom teraz (skrzynki + wysyłka)</button></div></div></div>`; })()}
    <div class="card"><div class="card-h"><h3>Adresy</h3></div><div class="card-b grid2"><label class="f">Adres CRM dla linków w mailach <span class="h">wypis, śledzenie - zwykle https://sienickiweb.pl</span><input class="inp" id="opb" value="${esc(s.publicBase || '')}"></label><label class="f">Testy i powiadomienia o odpowiedziach wysyłaj na<input class="inp" id="ote" value="${esc(s.testEmail || '')}"></label></div></div>
    ${d.alerts.length ? `<div class="card"><div class="card-h"><h3>Alerty</h3></div><div class="card-b">${d.alerts.map(a => `<div class="alert ${a.sev === 'warn' ? 'warn' : 'bad'}">${ic('alert')}<div class="grow"><b>${esc(a.text)}</b><span class="tiny muted">${dt(a.at)}</span></div><button class="btn sm" data-ack="${a.id}">Potwierdź</button></div>`).join('')}</div></div>` : ''}
    <div class="card"><div class="card-h"><h3>Granice dla wszystkich kampanii</h3></div><div class="card-b grid4"><label class="f">Najwcześniej<input class="inp" type="time" id="of" value="${s.orgFrom}"></label><label class="f">Najpóźniej<input class="inp" type="time" id="ot" value="${s.orgTo}"></label><label class="f">Domyślny próg odbić (%)<input class="inp" type="number" id="ob" value="${s.bounceStop}" min="1" max="20" step="0.5"></label><label class="f">Karencja po kampanii (dni) <span class="h">zanim ta sama osoba trafi do kolejnej</span><input class="inp" type="number" id="oc" value="${s.cooldownDays}" min="0" max="365"></label></div></div>
    <div class="card"><div class="card-h"><h3>Stopka prawna i wypis</h3><span class="tiny muted grow right">dołączana do kampanii handlowych</span></div><div class="card-b col"><div class="var-tabs lang-tabs" id="fl">${LK.map(l => `<button data-fl="${l}" class="${l === fl ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</div><textarea class="inp" id="ft" rows="3"></textarea><div class="tiny muted">{{wypis}} zamienia się na link do strony wypisu na sienickiweb.pl – kliknięcie od razu dodaje adres do wykluczeń. W nagłówku wiadomości dodajemy też List-Unsubscribe (jedno kliknięcie w Gmailu i Outlooku).</div>
      <div class="grid2"><label class="f">Firma (administrator danych)<input class="inp" id="oco" value="${esc(s.company)}"></label><label class="f">NIP<input class="inp" id="onip" value="${esc(s.nip)}"></label></div></div></div>
    <div class="card" hidden><div class="card-h"><h3>Integracja ze stroną</h3></div><div class="card-b col"><label class="chk"><input type="checkbox" id="osf" ${s.siteForm ? 'checked' : ''}><span>Zapytania z formularza na stronie dodawaj do prospektów <span class="muted small">(z językiem strony, z której przyszły – podstawa: zgoda/zapytanie klienta)</span></span></label><label class="f" style="max-width:360px">Tag dla kontaktów z formularza<input class="inp" id="ost" value="${esc(s.siteFormTag)}"></label><div class="tiny muted">Osoba, która sama napisała przez formularz, nie dostanie kampanii „zimnej” – tylko te, do których ją ręcznie dodasz.</div></div></div>
    <div class="row"><span class="grow"></span><button class="btn pri" id="osave">${ic('check')}Zapisz ustawienia</button></div></div>`;
    const ft = $('#ft'); const fill = () => { ft.value = s.footer[fl] || ''; $$('#fl button').forEach(b => b.classList.toggle('on', b.dataset.fl === fl)); };
    ft.oninput = () => s.footer[fl] = ft.value; $$('#fl button').forEach(b => b.onclick = () => { fl = b.dataset.fl; fill(); }); fill();
    $('#brake').onclick = async () => { if (!s.brake && !(await confirmBox('Zatrzymać całą wysyłkę?', 'Wszystkie kampanie przestaną wysyłać, dopóki nie zwolnisz hamulca.', 'Zatrzymaj', true))) return; await api('settings.save', { s: { brake: !s.brake } }); toast(s.brake ? 'Hamulec zwolniony.' : 'Wysyłka zatrzymana.'); vSettings(); };
    $$('[data-ack]').forEach(b => b.onclick = async () => { await api('alert.ack', { id: b.dataset.ack }); vSettings(); });
    const er = $('#engrun'); if (er) er.onclick = async () => { er.disabled = true; er.textContent = 'Pracuję…'; try { const r = await api('engine.run'); modal({ title: 'Silnik uruchomiony', body: `<div class="small"><b>Skrzynki:</b><div class="mono">${(r.imap || []).map(esc).join('<br>') || '–'}</div><div class="sp"></div><b>Wysyłka:</b><div class="mono">${esc(r.tick)}</div></div>`, foot: '<button class="btn" data-x>OK</button>' }); } finally { await refreshBoot(); vSettings(); } };
    $('#osave').onclick = async () => { Object.assign(s, { orgFrom: $('#of').value, orgTo: $('#ot').value, bounceStop: +$('#ob').value, cooldownDays: +$('#oc').value, company: $('#oco').value, nip: $('#onip').value, siteForm: $('#osf').checked, siteFormTag: $('#ost').value }); if ($('#opb')) { s.publicBase = $('#opb').value.trim(); s.testEmail = $('#ote').value.trim(); } delete s.brake; await api('settings.save', { s }); toast('Zapisano ustawienia.'); refreshBoot(); };
  }

  /* ================= start ================= */
  let pollT = null;
  async function start(afterLogin) {
    try { const t = localStorage.getItem('sw_admin_theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { }
    if (!window.CRM_DEMO && !afterLogin) { const s = await (await fetch('../../api/mail.php?action=crm&a=' + 'session', { method: 'GET', credentials: 'same-origin' })).json().catch(() => ({})); if (!s.logged) return loginScreen(); CSRF = s.csrf; }
    shell();
    $('#view').innerHTML = window.CRM_DEMO ? '<div class="empty">Przygotowuję dane przykładowe (symulacja 2 tygodni wysyłki)…</div>' : '<div class="empty">Wczytywanie…</div>';
    await refreshBoot();
    clearInterval(pollT);
    pollT = setInterval(async () => { if (document.hidden || !$('#nav')) return; const c = APP.boot.counts; await refreshBoot(); const n = APP.boot.counts; if (n.unhandled > c.unhandled) toast('Nowa odpowiedź na kampanię!'); }, 60e3);
    route();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start()); else start();
})();
