
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ICON = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = '../api/mail.php', AUTH = '../api/admin.php';
  const S = { csrf: '', boot: null, folder: 'INBOX', page: 1, q: '', filter: '', list: null, sel: new Set(), open: null, contacts: null, showImg: {} };
  try { S.showImg = JSON.parse(localStorage.getItem('sw_mail_img') || '{}'); } catch (e) {}

  const ERR = {
    login: 'Sesja wygasła, zaloguj się ponownie.', csrf: 'Odśwież stronę i spróbuj ponownie.', limit: 'Osiągnięto godzinowy limit wysyłki. Spróbuj za kilka minut.',
    no_recipients: 'Dodaj co najmniej jednego odbiorcę.', smtp: 'Serwer poczty odrzucił wysyłkę.', email: 'Nieprawidłowy adres e-mail.', exists: 'Taki kontakt już istnieje.',
    locked: 'Tej kampanii nie można już edytować.', subject: 'Uzupełnij temat wiadomości.', type: 'Nieobsługiwany typ pliku.', too_big: 'Plik jest za duży.', server: 'Błąd serwera.',
  };
  async function api(action, data, opt = {}) {
    const isForm = data instanceof FormData;
    const r = await fetch(API + '?action=' + action + (opt.qs ? '&' + new URLSearchParams(opt.qs) : ''), {
      method: data ? 'POST' : 'GET', credentials: 'same-origin',
      headers: Object.assign({ 'X-CSRF': S.csrf }, data && !isForm ? { 'Content-Type': 'application/json' } : {}),
      body: data ? (isForm ? data : JSON.stringify(data)) : undefined,
    });
    let j; try { j = await r.json(); } catch (e) { j = { ok: false, error: 'server', detail: 'HTTP ' + r.status }; }
    if (j.error === 'login') { showLogin(); throw new Error('login'); }
    if (!j.ok && !opt.quiet) toast((ERR[j.error] || 'Błąd: ' + j.error) + (j.detail && j.error !== 'login' ? ' (' + j.detail + ')' : ''), 'bad');
    if (!j.ok) { const e = new Error(j.error); e.data = j; throw e; }
    return j;
  }
  function toast(msg, kind) {
    const t = $('#toast'); t.innerHTML = ICON(kind === 'bad' ? 'x' : 'check') + '<span>' + esc(msg) + '</span>';
    t.style.background = kind === 'bad' ? 'var(--bad)' : ''; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), kind === 'bad' ? 6000 : 2800);
  }
  function modal(title, body, foot, opt = {}) {
    const m = $('#modal'), c = $('#modalCard');
    c.className = 'modal-card' + (opt.wide ? ' wide' : '');
    c.innerHTML = `<div class="mc-h"><h3>${title}</h3><button class="ib" data-close>${ICON('x')}</button></div><div class="mc-b">${body}</div>${foot ? `<div class="mc-f">${foot}</div>` : ''}`;
    m.classList.add('open');
    const close = () => { m.classList.remove('open'); opt.onClose && opt.onClose(); };
    c.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
    m.onclick = e => { if (e.target === m) close(); };
    return { el: c, close };
  }
  function confirmBox(title, text, okLabel = 'Usuń', danger = true) {
    return new Promise(res => {
      const m = modal(title, `<p>${text}</p>`, `<button class="b b-ghost" data-close>Anuluj</button><button class="b ${danger ? 'b-danger' : 'b-pri'}" id="cfOk">${okLabel}</button>`, { onClose: () => res(false) });
      $('#cfOk').onclick = () => { res(true); m.close(); };
    });
  }
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  function fmtDate(iso, long) {
    if (!iso) return ''; const d = new Date(iso), n = new Date();
    if (long) return d.toLocaleString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    if (n - d < 6 * 864e5) return d.toLocaleDateString('pl-PL', { weekday: 'short' }) + ' ' + d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
  }
  const COLS = ['#3b5bff', '#17a35a', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#e5484d', '#2a2fd6'];
  function avatar(name, email) {
    const s = (name || email || '?').trim(); const ini = s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?';
    let h = 0; for (const ch of (email || s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `<span class="avc" style="background:${COLS[h % COLS.length]}">${esc(ini)}</span>`;
  }
  const who = a => a ? (a.name || a.email) : '';
  async function uploadImg(file) {
    const fd = new FormData(); fd.append('file', file); fd.append('kind', 'img');
    toast('Wgrywam obrazek…');
    try { const j = await api('upload', fd); toast('Obrazek wgrany'); return j.url; } catch (e) { return null; }
  }
  function gallery(cb) {
    const m = modal('Galeria obrazków', '<div class="loading"><span class="spin"></span>Wczytuję…</div>', `<button class="b b-ghost" id="galUp">${ICON('upload')}Wgraj nowy</button><button class="b b-ghost" data-close>Zamknij</button>`, { wide: true });
    $('#galUp').onclick = () => RTE.pickFile('image/*', async f => { const u = await uploadImg(f); if (u) { m.close(); cb(u); } });
    api('images').then(j => {
      $('.mc-b', m.el).innerHTML = j.images.length ? `<div class="gal">${j.images.map(i => `<button style="background-image:url('${esc(i.url)}')" data-u="${esc(i.url)}"></button>`).join('')}</div>`
        : `<div class="empty"><div class="ei">${ICON('image')}</div><h4>Galeria jest pusta</h4><p>Wgraj pierwszy obrazek – logo, zdjęcie produktu, baner.</p></div>`;
      $$('.gal button', m.el).forEach(b => b.onclick = () => { m.close(); cb(b.dataset.u); });
    });
  }
  const RTEopts = (extra = {}) => Object.assign({ upload: uploadImg, gallery }, extra);

  function showLogin() {
    $('#boot').hidden = true; $('#app').hidden = true; $('#login').hidden = false; setTimeout(() => $('#lPass').focus(), 50);
    fetch(AUTH + '?action=me', { credentials: 'same-origin' }).then(r => r.json()).then(me => {
      if (me.setup) { $('#login p').innerHTML = '<b>Pierwsze logowanie.</b> Ustaw hasło (min. 10 znaków) – będzie też hasłem do panelu strony.'; $('#lBtn').textContent = 'Ustaw hasło i wejdź'; }
    }).catch(() => {});
  }
  $('#loginForm').onsubmit = async e => {
    e.preventDefault(); $('#loginErr').textContent = ''; $('#lBtn').disabled = true;
    try {
      const me = await (await fetch(AUTH + '?action=me', { credentials: 'same-origin' })).json();
      const r = await fetch(AUTH + '?action=login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF': me.csrf }, body: JSON.stringify({ user: $('#lUser').value.trim(), pass: $('#lPass').value }) });
      const j = await r.json();
      if (!j.ok) { $('#loginErr').textContent = { auth: 'Nieprawidłowy login lub hasło.', rate: 'Za dużo prób. Odczekaj 15 minut.', weak: 'Hasło musi mieć min. 10 znaków.' }[j.error] || 'Nie udało się zalogować.'; return; }
      $('#lPass').value = ''; $('#login').hidden = true; start();
    } finally { $('#lBtn').disabled = false; }
  };
  $('#logout').onclick = async () => { await fetch(AUTH + '?action=logout', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF': S.csrf } }); location.reload(); };
  $('#themeBtn').onclick = () => { const d = document.documentElement; d.dataset.mode = d.dataset.mode === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('sw_admin_theme', d.dataset.mode); } catch (e) {} };
  $('#burger').onclick = () => document.body.classList.toggle('nav-open');
  $('#scrim').onclick = () => document.body.classList.remove('nav-open');

  async function start() {
    try { S.boot = await api('boot', null, { quiet: true }); }
    catch (e) { if (e.message === 'login') return; $('#boot').innerHTML = '<span>Nie udało się wczytać poczty: ' + esc(e.message) + '</span>'; return; }
    S.csrf = S.boot.csrf || S.csrf;
    $('#boot').hidden = true; $('#login').hidden = true; $('#app').hidden = false;
    $('#meMail').textContent = S.boot.email || 'skrzynka nieskonfigurowana';
    const w = $('#warnBar');
    if (!S.boot.configured) { w.hidden = false; w.innerHTML = ICON('info') + '<span>Skrzynka nie jest jeszcze podłączona (brak pliku <b>api/mail-config.php</b>). Kontakty i kampanie działają, wysyłka ruszy po konfiguracji.</span>'; }
    else if (!S.boot.imap) { w.hidden = false; w.innerHTML = ICON('info') + '<span>Na serwerze brakuje rozszerzenia PHP IMAP – skrzynka odbiorcza nie zadziała.</span>'; }
    else if (S.boot.imap_error) { w.hidden = false; w.innerHTML = ICON('info') + '<span>Nie mogę połączyć się ze skrzynką: ' + esc(S.boot.imap_error) + '</span>'; }
    else w.hidden = true;
    renderNav(); renderLimit(S.boot.limit);
    if (!location.hash) location.hash = '#poczta';
    route();
    clearInterval(S.poll); S.poll = setInterval(refreshCounts, 60000);
  }
  async function refreshCounts() {
    try { const b = await api('boot', null, { quiet: true }); S.boot.folders = b.folders; S.boot.limit = b.limit; renderNav(); renderLimit(b.limit);
      if (S.view === 'poczta' && !S.q && S.page === 1 && !document.hidden) loadList(true); } catch (e) {}
  }
  function renderLimit(l) {
    if (!l) return; const p = Math.min(100, Math.round(l.used / Math.max(1, l.max) * 100));
    $('#limitBox').innerHTML = `<div class="row"><span>Wysłane w tej godzinie</span><span class="grow"></span><b>${l.used} / ${l.max}</b></div><div class="bar"><i class="${p > 80 ? 'hot' : ''}" style="width:${p}%"></i></div>`;
  }
  const FICON = { inbox: 'inbox', sent: 'send', drafts: 'doc', junk: 'spam', trash: 'trash', custom: 'list' };
  function renderNav() {
    const h = location.hash;
    const fl = (S.boot.folders || []).length ? S.boot.folders : [{ id: 'INBOX', role: 'inbox', label: 'Odebrane', unread: 0 }];
    $('#nav').innerHTML = `<a href="#start" class="${h === '#start' ? 'on' : ''}">${ICON('home')}Pulpit</a>
      <h6>Skrzynka</h6>${fl.map(f => `<a href="#poczta/${encodeURIComponent(f.id)}" class="${S.view === 'poczta' && S.folder === f.id ? 'on' : ''}">${ICON(FICON[f.role] || 'list')}${esc(f.label)}${f.unread && f.role !== 'trash' && f.role !== 'sent' ? `<span class="cnt${f.role === 'junk' ? ' dim' : ''}">${f.unread}</span>` : ''}</a>`).join('')}
      <h6>Marketing</h6>
      <a href="#kampanie" class="${/^#(kampanie|kampania|raport)/.test(h) ? 'on' : ''}">${ICON('megaphone')}Kampanie</a>
      <a href="#kontakty" class="${h === '#kontakty' ? 'on' : ''}">${ICON('users')}Kontakty<span class="cnt dim">${S.boot.contacts || 0}</span></a>
      <a href="#szablony" class="${h === '#szablony' ? 'on' : ''}">${ICON('grid')}Szablony</a>
      <h6>Konto</h6>
      <a href="#podpisy" class="${h === '#podpisy' ? 'on' : ''}">${ICON('sig')}Podpisy</a>
      <a href="#ustawienia" class="${h === '#ustawienia' ? 'on' : ''}">${ICON('cog')}Ustawienia</a>`;
    const un = fl.find(f => f.role === 'inbox')?.unread || 0;
    document.title = (un ? `(${un}) ` : '') + 'Poczta – SienickiWeb';
  }
  function setTop(title, sub, actions) { $('#pgTitle').textContent = title; $('#pgSub').textContent = sub || ''; $('#topAct').innerHTML = actions || ''; }
  const view = () => $('#view');
  const ROUTES = {};
  function route() {
    document.body.classList.remove('nav-open');
    const [r, ...rest] = location.hash.slice(1).split('/');
    const arg = decodeURIComponent(rest.join('/'));
    S.view = r || 'poczta';
    (ROUTES[S.view] || ROUTES.poczta)(arg);
    renderNav();
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  $('#composeBtn').onclick = () => compose();

  ROUTES.start = async () => {
    setTop('Pulpit', 'Poczta i kampanie w jednym miejscu', `<button class="b b-pri" onclick="location.hash='#kampania/new'">${ICON('megaphone')}Nowa kampania</button>`);
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję…</div>';
    const d = await api('dashboard');
    const inbox = (S.boot.folders || []).find(f => f.role === 'inbox') || { unread: 0, total: 0 };
    const t = d.totals || {}; const s = +t.s || 0;
    const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
    const days = []; for (let i = 13; i >= 0; i--) { const dt = new Date(Date.now() - i * 864e5); const k = dt.toISOString().slice(0, 10); days.push({ k, n: +(d.days.find(x => x.d === k)?.n || 0), l: dt.getDate() }); }
    const mx = Math.max(1, ...days.map(x => x.n));
    const hour = new Date().getHours();
    view().innerHTML = `
      <div class="hero-p"><div class="grow"><h2>${hour < 12 ? 'Dzień dobry' : hour < 18 ? 'Cześć' : 'Dobry wieczór'}, Patryk 👋</h2><p>${inbox.unread ? `Masz <b>${inbox.unread}</b> nieprzeczytanych wiadomości.` : 'Skrzynka jest ogarnięta – brak nieprzeczytanych.'} Limit wysyłki: ${d.limit.used}/${d.limit.max} w tej godzinie.</p></div>
        <a class="b b-lime" href="#poczta">${ICON('inbox')}Odebrane</a><button class="b b-ghost" id="dCompose">${ICON('pen')}Napisz</button></div>
      <div class="kpis">
        <div class="kpi"><span class="ki">${ICON('inbox')}</span><b>${inbox.unread}</b><span>nieprzeczytane (z ${inbox.total})</span></div>
        <div class="kpi"><span class="ki">${ICON('users')}</span><b>${d.active}</b><span>aktywne kontakty${d.unsub ? ` · ${d.unsub} wypisanych` : ''}</span></div>
        <div class="kpi"><span class="ki">${ICON('send')}</span><b>${s}</b><span>maili z kampanii</span></div>
        <div class="kpi lime"><span class="ki">${ICON('trend')}</span><b>${pct(+t.o || 0, s)}%</b><span>średnia otwieralność · ${pct(+t.c || 0, s)}% kliknięć</span></div>
      </div>
      <div class="cols">
        <div class="card"><div class="card-h"><h3 class="grow">Ostatnie kampanie</h3><a class="lnk" href="#kampanie">Wszystkie →</a></div>
          ${d.last.length ? d.last.map(c => `<div class="cl-row" data-id="${c.id}"><div><b>${esc(c.name)}</b><br><span class="st-badge ${c.status}">${stLabel(c.status)}</span></div>
            <span>${c.sent}/${c.total}<small>wysłane</small></span><span>${pct(c.opened, c.sent)}%<small>otwarcia</small></span><span>${pct(c.clicked, c.sent)}%<small>kliknięcia</small></span></div>`).join('')
          : `<div class="empty"><div class="ei">${ICON('megaphone')}</div><h4>Pierwsza kampania czeka</h4><p>Wybierz szablon, dodaj kontakty i wyślij newsletter albo ofertę.</p><a class="b b-pri" href="#kampania/new">Utwórz kampanię</a></div>`}
        </div>
        <div class="card"><div class="card-h"><h3 class="grow">Wysyłki z kampanii – 14 dni</h3></div>
          <div class="bars14">${days.map(x => `<div title="${x.k}: ${x.n}"><i style="height:${Math.round(x.n / mx * 100)}%"></i><small>${x.l}</small></div>`).join('')}</div>
          <div class="checks" style="margin-top:14px">
            <div class="chk"><span class="ci ${S.boot.configured && !S.boot.imap_error ? 'ok' : 'warn'}">${ICON(S.boot.configured && !S.boot.imap_error ? 'check' : 'info')}</span><div>Skrzynka ${esc(S.boot.email)}<small>${S.boot.configured && !S.boot.imap_error ? 'połączona przez IMAP/SMTP OVH' : 'wymaga konfiguracji'}</small></div></div>
            <div class="chk"><span class="ci ${d.worker && Date.now() - new Date(d.worker) < 5 * 60e3 ? 'ok' : 'warn'}">${ICON(d.worker ? 'check' : 'info')}</span><div>Wysyłka kampanii w tle<small>${d.worker ? 'ostatnio aktywna ' + fmtDate(d.worker) : 'jeszcze nie uruchomiona'}</small></div></div>
            <div class="chk"><span class="ci ok">${ICON('shield')}</span><div>Wypisy i zgody<small>każdy mail kampanii ma link „Wypisz się” i nagłówek List-Unsubscribe</small></div></div>
          </div></div>
      </div>`;
    $('#dCompose').onclick = () => compose();
    $$('.cl-row').forEach(r => r.onclick = () => location.hash = '#raport/' + r.dataset.id);
  };
  const stLabel = s => ({ draft: 'Szkic', scheduled: 'Zaplanowana', sending: 'Wysyłanie', sent: 'Wysłana', paused: 'Wstrzymana' }[s] || s);

  ROUTES.poczta = folder => {
    const f = folder || (S.folder && S.boot.folders?.some(x => x.id === S.folder) ? S.folder : 'INBOX');
    if (f !== S.folder) { S.page = 1; S.q = ''; S.filter = ''; S.open = null; }
    S.folder = f; S.sel.clear();
    const fo = (S.boot.folders || []).find(x => x.id === f);
    setTop(fo ? fo.label : f, S.boot.email, `<button class="ib" id="refBtn" title="Odśwież">${ICON('refresh')}</button>`);
    $('#refBtn').onclick = () => { refreshCounts(); loadList(); };
    view().innerHTML = `<div class="mail${S.open ? ' reading' : ''}" id="mail">
      <section class="ml"><div class="ml-h">
        <label class="search">${ICON('search')}<input id="mq" placeholder="Szukaj w ${esc(fo ? fo.label.toLowerCase() : 'folderze')}…" value="${esc(S.q)}"></label>
        <div class="ml-tools"><input type="checkbox" id="mAll" title="Zaznacz wszystkie" style="accent-color:var(--acc);width:16px;height:16px">
          <span id="mTools" class="row" style="gap:6px"></span><span class="grow"></span>
          <button class="chip${!S.filter ? ' on' : ''}" data-f="">Wszystkie</button><button class="chip${S.filter === 'unread' ? ' on' : ''}" data-f="unread">Nieprzeczytane</button><button class="chip${S.filter === 'flagged' ? ' on' : ''}" data-f="flagged">${ICON('star')}</button></div>
      </div><div class="ml-b" id="mlist"><div style="padding:12px;display:grid;gap:8px">${'<div class="skel"></div>'.repeat(6)}</div></div><div class="ml-f" id="mfoot"></div></section>
      <section class="mr" id="reader"><div class="mr-empty"><div class="empty"><div class="ei">${ICON('mail')}</div><h4>Wybierz wiadomość</h4><p>Kliknij wiadomość z listy, żeby ją przeczytać.</p></div></div></section></div>`;
    let t; $('#mq').oninput = e => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value.trim(); S.page = 1; loadList(); }, 400); };
    $$('.ml-tools .chip').forEach(b => b.onclick = () => { S.filter = b.dataset.f; S.page = 1; $$('.ml-tools .chip').forEach(x => x.classList.toggle('on', x === b)); loadList(); });
    $('#mAll').onchange = e => { S.sel = new Set(e.target.checked ? (S.list?.items || []).map(m => m.uid) : []); paintList(); };
    loadList();
    if (S.open && S.open.folder === f) openMsg(S.open.uid);
  };
  async function loadList(silent) {
    if (!S.boot.configured || S.boot.imap_error || !S.boot.imap) { $('#mlist').innerHTML = `<div class="empty"><div class="ei">${ICON('info')}</div><h4>Skrzynka niedostępna</h4><p>${esc(S.boot.imap_error || 'Brak konfiguracji skrzynki na serwerze.')}</p></div>`; return; }
    const folder = S.folder;
    try { const j = await api('list', null, { qs: { folder, page: S.page, q: S.q, filter: S.filter }, quiet: silent }); if (folder !== S.folder) return; S.list = j; paintList(); }
    catch (e) { if (!silent) $('#mlist').innerHTML = `<div class="empty"><h4>Nie udało się wczytać listy</h4><p>${esc(e.data?.detail || e.message)}</p></div>`; }
  }
  function paintList() {
    const L = S.list; if (!L || !$('#mlist')) return;
    const isSent = /sent|wys/i.test(S.folder) || (S.boot.folders || []).find(f => f.id === S.folder)?.role === 'sent' || (S.boot.folders || []).find(f => f.id === S.folder)?.role === 'drafts';
    $('#mlist').innerHTML = L.items.length ? L.items.map(m => {
      const p = isSent ? (m.to[0] ? 'Do: ' + who(m.to[0]) : '(brak odbiorcy)') : who(m.from);
      return `<div class="mrow${m.seen ? '' : ' unread'}${S.open && S.open.uid === m.uid ? ' on' : ''}" data-uid="${m.uid}">
        <input type="checkbox" ${S.sel.has(m.uid) ? 'checked' : ''}><span class="who">${esc(p)}</span><time>${fmtDate(m.date)}</time>
        <span class="sub">${m.answered ? ICON('reply') : ''}${esc(m.subject)}</span>${m.flagged ? `<span class="st">${ICON('star')}</span>` : ''}</div>`;
    }).join('') : `<div class="empty"><div class="ei">${ICON(S.q ? 'search' : 'inbox')}</div><h4>${S.q || S.filter ? 'Nic nie znaleziono' : 'Pusto'}</h4><p>${S.q ? 'Spróbuj innej frazy.' : 'W tym folderze nie ma wiadomości.'}</p></div>`;
    $('#mfoot').innerHTML = `<span>${L.total} wiadomości</span><span class="grow"></span>${L.pages > 1 ? `<button class="ib sm" id="pPrev" ${L.page <= 1 ? 'disabled' : ''}>${ICON('left')}</button><span>${L.page} / ${L.pages}</span><button class="ib sm" id="pNext" ${L.page >= L.pages ? 'disabled' : ''}>${ICON('right')}</button>` : ''}`;
    if ($('#pPrev')) { $('#pPrev').onclick = () => { S.page--; loadList(); }; $('#pNext').onclick = () => { S.page++; loadList(); }; }
    $$('.mrow').forEach(r => {
      const uid = +r.dataset.uid;
      r.querySelector('input').onclick = e => { e.stopPropagation(); e.target.checked ? S.sel.add(uid) : S.sel.delete(uid); paintTools(); };
      r.onclick = () => openMsg(uid);
    });
    paintTools();
  }
  function paintTools() {
    const n = S.sel.size, roles = S.boot.folders || [];
    const role = roles.find(f => f.id === S.folder)?.role;
    $('#mTools').innerHTML = n ? `<button class="ib sm" data-a="read" title="Oznacz jako przeczytane">${ICON('check')}</button><button class="ib sm" data-a="unread" title="Oznacz jako nieprzeczytane">${ICON('unread')}</button>
      ${role !== 'junk' ? `<button class="ib sm" data-a="junk" title="Do spamu">${ICON('spam')}</button>` : `<button class="ib sm" data-a="inbox" title="To nie spam">${ICON('inbox')}</button>`}
      <button class="ib sm" data-a="trash" title="${role === 'trash' ? 'Usuń na zawsze' : 'Do kosza'}">${ICON('trash')}</button><small class="muted">${n}</small>` : '';
    $$('#mTools [data-a]').forEach(b => b.onclick = () => bulk(b.dataset.a, [...S.sel]));
  }
  async function bulk(a, uids) {
    if (!uids.length) return;
    const role = (S.boot.folders || []).find(f => f.id === S.folder)?.role;
    if (a === 'trash' && role === 'trash' && !(await confirmBox('Usunąć na zawsze?', `Wiadomości (${uids.length}) zostaną trwale usunięte.`))) return;
    if (a === 'read' || a === 'unread') await api('flag', { folder: S.folder, uids, flag: 'seen', value: a === 'read' });
    else await api('move', { folder: S.folder, uids, to: a });
    if (['trash', 'junk', 'inbox'].includes(a)) { if (S.open && uids.includes(S.open.uid)) { S.open = null; $('#mail')?.classList.remove('reading'); $('#reader').innerHTML = `<div class="mr-empty"><div class="empty"><div class="ei">${ICON('check')}</div><h4>Gotowe</h4></div></div>`; } toast(a === 'trash' ? 'Przeniesiono do kosza' : a === 'junk' ? 'Oznaczono jako spam' : 'Przeniesiono do Odebranych'); }
    S.sel.clear(); $('#mAll') && ($('#mAll').checked = false); loadList(); refreshCounts();
  }
  async function openMsg(uid) {
    S.open = { folder: S.folder, uid }; $('#mail')?.classList.add('reading');
    $$('.mrow').forEach(r => r.classList.toggle('on', +r.dataset.uid === uid));
    const rd = $('#reader'); rd.innerHTML = '<div class="loading"><span class="spin"></span>Otwieram…</div>';
    let j; try { j = await api('read', null, { qs: { folder: S.folder, uid } }); } catch (e) { rd.innerHTML = `<div class="empty"><h4>Nie udało się otworzyć</h4><p>${esc(e.data?.detail || '')}</p></div>`; return; }
    const m = j.message; S.msg = m;
    const row = S.list?.items.find(x => x.uid === uid); if (row && !row.seen) { row.seen = true; paintList(); refreshCounts(); }
    const f = m.from[0] || { name: '', email: '' };
    const role = (S.boot.folders || []).find(x => x.id === S.folder)?.role;
    const remote = /<img[^>]+src=["']?https?:/i.test(m.html) || /url\(\s*['"]?https?:/i.test(m.html);
    const allow = S.showImg[f.email] || S.showImg['*'];
    rd.innerHTML = `<div class="mr-bar">
        <button class="ib sm hide-desk" id="rBack" title="Wróć">${ICON('left')}</button>
        <button class="b b-ghost b-sm" data-a="reply">${ICON('reply')}Odpowiedz</button>
        ${m.to.length + m.cc.length > 1 ? `<button class="b b-ghost b-sm" data-a="all">${ICON('reply')}Wszystkim</button>` : ''}
        <button class="b b-ghost b-sm" data-a="fwd">${ICON('forward')}Przekaż</button><span class="sep"></span>
        <button class="ib sm" data-a="star" title="Oznacz gwiazdką" style="${m.flagged ? 'color:#f5b301' : ''}">${ICON('star')}</button>
        <button class="ib sm" data-a="unread" title="Oznacz jako nieprzeczytane">${ICON('unread')}</button>
        ${role === 'junk' ? `<button class="ib sm" data-a="inbox" title="To nie spam">${ICON('inbox')}</button>` : `<button class="ib sm" data-a="junk" title="Spam">${ICON('spam')}</button>`}
        <button class="ib sm" data-a="trash" title="Usuń">${ICON('trash')}</button><span class="grow"></span>
        <button class="ib sm" data-a="print" title="Drukuj">${ICON('printer')}</button></div>
      <div class="mr-scroll"><div class="mr-head"><h2>${esc(m.subject || '(bez tematu)')}</h2>
        <div class="mr-from">${avatar(f.name, f.email)}<div class="grow"><b>${esc(f.name || f.email)}</b> <small>${esc(f.email)}</small>
          <small>do: ${esc(m.to.map(who).join(', ') || '—')}${m.cc.length ? ' · dw: ' + esc(m.cc.map(who).join(', ')) : ''}</small></div>
          <small class="muted" style="text-align:right">${fmtDate(m.date, true)}</small></div>
        ${f.email && f.email !== S.boot.email ? (j.contact ? `<div><span class="mr-ct">${ICON('users')}W kontaktach${j.contact.tags ? ' · ' + esc(j.contact.tags) : ''}${j.contact.status !== 'active' ? ' · ' + esc(j.contact.status) : ''}</span></div>`
          : `<div><button class="mr-ct" id="addCt">${ICON('plus')}Dodaj nadawcę do kontaktów</button></div>`) : ''}
      </div>
      ${remote && !allow ? `<div class="imgs-note">${ICON('eyeoff')}<span class="grow">Obrazy z internetu są ukryte, żeby nadawca nie wiedział, że otworzyłeś maila.</span><button class="lnk" id="imgOnce">Pokaż</button><button class="lnk" id="imgAlways">Zawsze od tego nadawcy</button></div>` : ''}
      <div class="mr-body"><iframe id="mframe" sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin" title="Treść wiadomości"></iframe></div>
      ${m.attachments.length ? `<div class="atts">${m.attachments.map(a => `<a class="att" href="${API}?action=att&folder=${encodeURIComponent(S.folder)}&uid=${uid}&part=${a.part}" download>${ICON('clip')}<span><b>${esc(a.name)}</b><small>${fmtSize(a.size)}</small></span></a>`).join('')}</div>` : ''}
      <div class="quick-reply" id="qReply">${ICON('reply')}Kliknij, żeby odpowiedzieć ${esc(f.name || f.email)}…</div></div>`;
    renderFrame(m, remote && !allow);
    $('#rBack').onclick = () => { S.open = null; $('#mail').classList.remove('reading'); };
    $('#qReply').onclick = () => compose(replyData(m, 'reply'));
    if ($('#imgOnce')) { $('#imgOnce').onclick = () => { renderFrame(m, false); $('.imgs-note').remove(); }; $('#imgAlways').onclick = () => { S.showImg[f.email] = 1; localStorage.setItem('sw_mail_img', JSON.stringify(S.showImg)); renderFrame(m, false); $('.imgs-note').remove(); }; }
    if ($('#addCt')) $('#addCt').onclick = () => contactModal({ email: f.email, name: f.name, tags: 'klient' }, () => openMsg(uid));
    $$('.mr-bar [data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'reply' || a === 'all' || a === 'fwd') return compose(replyData(m, a));
      if (a === 'star') { m.flagged = !m.flagged; await api('flag', { folder: S.folder, uids: [uid], flag: 'flagged', value: m.flagged }); b.style.color = m.flagged ? '#f5b301' : ''; if (row) { row.flagged = m.flagged; paintList(); } return; }
      if (a === 'unread') { await api('flag', { folder: S.folder, uids: [uid], flag: 'seen', value: false }); if (row) row.seen = false; S.open = null; $('#mail').classList.remove('reading'); paintList(); refreshCounts(); return; }
      if (a === 'print') { const fr = $('#mframe'); fr.contentWindow.print(); return; }
      bulk(a, [uid]);
    });
  }
  function renderFrame(m, block) {
    const fr = $('#mframe'); if (!fr) return;
    const body = m.html ? m.html : '<pre style="white-space:pre-wrap;font:15px/1.6 Segoe UI,Roboto,Arial,sans-serif;margin:0">' + esc(m.text) + '</pre>';
    const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data: ${block ? '' : 'https:'}; img-src data: ${block ? '' : 'https: http:'};`;
    fr.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank">
      <style>html,body{margin:0;padding:8px;font:15px/1.6 'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d2133;word-wrap:break-word;background:#fff}img{max-width:100%;height:auto}blockquote{border-left:3px solid #d6dae8;margin:8px 0;padding-left:12px;color:#5b627a}table{max-width:100%}</style></head><body>${body}</body></html>`;
    fr.onload = () => { try { const d = fr.contentDocument; const fit = () => fr.style.height = Math.max(300, d.documentElement.scrollHeight + 10) + 'px'; fit(); setTimeout(fit, 400); setTimeout(fit, 1500); d.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; }); } catch (e) {} };
  }
  function quoteBlock(m) {
    const f = m.from[0] || {};
    const inner = m.html ? RTE.clean(m.html.replace(/<(head|style)[^>]*>[\s\S]*?<\/\1>/gi, '')) : esc(m.text).replace(/\n/g, '<br>');
    return `<p><br></p><p style="color:#636a85">${fmtDate(m.date, true)}, ${esc(f.name || f.email)} &lt;${esc(f.email)}&gt; napisał(a):</p><blockquote style="border-left:3px solid #d6dae8;margin:0;padding-left:12px;color:#5b627a">${inner}</blockquote>`;
  }
  function replyData(m, mode) {
    const me = (S.boot.email || '').toLowerCase();
    const sub = m.subject || '';
    if (mode === 'fwd') {
      const f = m.from[0] || {};
      return { subject: /^(fwd?|pd):/i.test(sub) ? sub : 'Fwd: ' + sub, html: `<p><br></p><p>---------- Przekazana wiadomość ----------<br>Od: ${esc(f.name)} &lt;${esc(f.email)}&gt;<br>Data: ${fmtDate(m.date, true)}<br>Temat: ${esc(sub)}<br>Do: ${esc(m.to.map(a => a.email).join(', '))}</p>` + (m.html ? RTE.clean(m.html) : esc(m.text).replace(/\n/g, '<br>')), fwdNote: m.attachments.length };
    }
    const base = (m.reply_to.length ? m.reply_to : m.from);
    let to = base, cc = [];
    if (mode === 'all') { to = base; cc = [...m.to, ...m.cc].filter(a => a.email !== me && !base.some(b => b.email === a.email)); }
    if ((m.from[0]?.email || '') === me) to = m.to;
    return { to, cc, subject: /^(re|odp):/i.test(sub) ? sub : 'Re: ' + sub, html: quoteBlock(m), in_reply_to: m.message_id, references: m.references, reply_folder: S.folder, reply_uid: m.uid };
  }

  let C = null;
  function compose(d = {}) {
    if (C && C.dirty() && !confirm('Masz otwartą nieskończoną wiadomość. Zastąpić ją nową?')) { $('#composer').classList.remove('min'); return; }
    const box = $('#composer'); box.hidden = false; box.className = 'composer';
    const sigs = S.boot.signatures || []; const defSig = sigs.find(s => +s.is_default) || sigs[0];
    box.innerHTML = `<div class="cp-h" id="cpHead"><b id="cpTitle">${esc(d.subject || 'Nowa wiadomość')}</b>
        <button class="ib" data-w="min" title="Zwiń">${ICON('minus')}</button><button class="ib" data-w="max" title="Powiększ">${ICON('layout')}</button><button class="ib" data-w="close" title="Zamknij">${ICON('x')}</button></div>
      <div class="cp-f"><div class="cp-line"><label>Do</label><div class="tokens" id="tkTo"></div><button class="lnk" id="ccTog">DW / UDW</button></div>
        <div class="cp-line" id="ccLine" hidden><label>DW</label><div class="tokens" id="tkCc"></div></div>
        <div class="cp-line" id="bccLine" hidden><label>UDW</label><div class="tokens" id="tkBcc"></div></div>
        <div class="cp-line"><label>Temat</label><input id="cpSub" value="${esc(d.subject || '')}" placeholder="O czym piszesz?"></div></div>
      <div class="cp-b"><div id="cpEd"></div>${d.fwdNote ? `<small class="muted">Załączniki z przekazywanej wiadomości (${d.fwdNote}) pobierz z oryginału i dołącz ponownie.</small>` : ''}<div class="cp-atts" id="cpAtts"></div></div>
      <div class="cp-foot"><button class="b b-pri" id="cpSend">${ICON('send')}Wyślij</button>
        <button class="ib" id="cpAtt" title="Dołącz plik">${ICON('clip')}</button>
        <select id="cpSig" title="Podpis"><option value="">Bez podpisu</option>${sigs.map(s => `<option value="${s.id}" ${defSig && s.id === defSig.id ? 'selected' : ''}>✍ ${esc(s.name)}</option>`).join('')}</select>
        <span class="grow"></span><small class="muted" id="cpState"></small><button class="ib" id="cpDraft" title="Zapisz szkic">${ICON('doc')}</button><button class="ib" id="cpDel" title="Odrzuć">${ICON('trash')}</button></div>`;
    const sigHtml = id => { const s = sigs.find(x => String(x.id) === String(id)); return s ? `<div class="sw-sig"><p>--</p>${s.html}</div>` : ''; };
    const startHtml = (d.html && d.html.startsWith('<p><br></p>') ? '<p><br></p>' + sigHtml(defSig?.id) + d.html.slice(11) : (d.html || '<p><br></p>' + sigHtml(defSig?.id)));
    const ed = RTE.create($('#cpEd'), RTEopts({ html: startHtml, placeholder: 'Treść wiadomości…' }));
    const to = tokenInput($('#tkTo'), d.to || []), cc = tokenInput($('#tkCc'), d.cc || []), bcc = tokenInput($('#tkBcc'), d.bcc || []);
    if ((d.cc || []).length || (d.bcc || []).length) { $('#ccLine').hidden = false; $('#bccLine').hidden = false; }
    const atts = [];
    const initial = JSON.stringify([ed.html, $('#cpSub').value]);
    C = { dirty: () => JSON.stringify([ed.html, $('#cpSub').value]) !== initial || to.get().length > (d.to || []).length || atts.length, draftUid: d.draft_uid || 0 };
    const close = () => { box.hidden = true; box.innerHTML = ''; C = null; };
    $('#ccTog').onclick = () => { $('#ccLine').hidden = !$('#ccLine').hidden; $('#bccLine').hidden = $('#ccLine').hidden; };
    $('#cpSub').oninput = e => $('#cpTitle').textContent = e.target.value || 'Nowa wiadomość';
    $('#cpHead').onclick = e => { const b = e.target.closest('[data-w]'); const w = b ? b.dataset.w : (box.classList.contains('min') ? 'min' : null); if (!w) return;
      if (w === 'min') box.classList.toggle('min'); if (w === 'max') { box.classList.remove('min'); box.classList.toggle('max'); }
      if (w === 'close') { if (C.dirty() && !confirm('Zamknąć bez wysyłania? Możesz też zapisać szkic.')) return; close(); } };
    $('#cpSig').onchange = e => { const cur = ed.area.querySelector('.sw-sig'); const h = sigHtml(e.target.value); if (cur) { if (h) cur.outerHTML = h; else cur.remove(); } else if (h) ed.area.insertAdjacentHTML('beforeend', h); };
    const paintAtts = () => $('#cpAtts').innerHTML = atts.map((a, i) => `<span class="att">${a.up ? '<span class="spin"></span>' : ICON('clip')}<span><b>${esc(a.name)}</b><small>${fmtSize(a.size)}</small></span><button class="ib sm" data-i="${i}">${ICON('x')}</button></span>`).join('');
    $('#cpAtts').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { atts.splice(+b.dataset.i, 1); paintAtts(); } };
    const addFiles = files => files.forEach(async f => {
      if (f.size > 20 * 1048576) return toast(f.name + ': plik większy niż 20 MB', 'bad');
      const a = { name: f.name, size: f.size, up: true }; atts.push(a); paintAtts();
      const fd = new FormData(); fd.append('file', f); fd.append('kind', 'att');
      try { const j = await api('upload', fd); a.id = j.id; a.up = false; } catch (e) { atts.splice(atts.indexOf(a), 1); }
      paintAtts();
    });
    $('#cpAtt').onclick = () => RTE.pickFile('', addFiles, true);
    box.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); };
    box.ondrop = e => { const fs = [...e.dataTransfer.files].filter(f => !f.type.startsWith('image/') || !e.target.closest('.ed-area')); if (fs.length) { e.preventDefault(); addFiles(fs); } };
    const payload = () => ({ to: to.get(), cc: cc.get(), bcc: bcc.get(), subject: $('#cpSub').value.trim(), html: ed.html,
      attachments: atts.filter(a => a.id).map(a => ({ id: a.id, name: a.name })), in_reply_to: d.in_reply_to || '', references: d.references || '',
      reply_folder: d.reply_folder || '', reply_uid: d.reply_uid || 0, draft_uid: C.draftUid });
    $('#cpSend').onclick = async () => {
      const p = payload();
      if (!p.to.length && !p.cc.length && !p.bcc.length) { toast('Dodaj odbiorcę', 'bad'); $('#tkTo input').focus(); return; }
      if (atts.some(a => a.up)) return toast('Poczekaj, aż wgrają się załączniki', 'bad');
      if (!p.subject && !(await confirmBox('Wysłać bez tematu?', 'Wiadomość nie ma tematu.', 'Wyślij', false))) return;
      if (!p.attachments.length && /załącz|w załączniku|attach/i.test(ed.text) && !(await confirmBox('Brak załącznika?', 'W treści piszesz o załączniku, ale nic nie dołączyłeś.', 'Wyślij mimo to', false))) return;
      $('#cpSend').disabled = true; $('#cpState').textContent = 'Wysyłam…';
      try { const j = await api('send', p); toast('Wiadomość wysłana ✓'); close(); S.boot.limit.used = S.boot.limit.max - j.left; renderLimit(S.boot.limit); if (S.view === 'poczta') loadList(true); }
      catch (e) { $('#cpSend').disabled = false; $('#cpState').textContent = ''; }
    };
    $('#cpDraft').onclick = async () => { $('#cpState').textContent = 'Zapisuję…'; try { await api('draft', payload()); C.draftUid = 0; $('#cpState').textContent = 'Szkic zapisany ' + new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); } catch (e) { $('#cpState').textContent = ''; } };
    $('#cpDel').onclick = async () => { if (!C.dirty() || await confirmBox('Odrzucić wiadomość?', 'Treść zostanie utracona.', 'Odrzuć')) close(); };
    setTimeout(() => (to.get().length ? (d.subject ? ed.focus('start') : $('#cpSub').focus()) : $('#tkTo input').focus()), 60);
  }
  window.SWcompose = compose;

  async function ensureContacts() { if (!S.contacts) { try { const j = await api('contacts', null, { quiet: true }); S.contacts = j.contacts; S.tags = j.tags; } catch (e) { S.contacts = []; } } return S.contacts; }
  function tokenInput(host, init) {
    let list = [...init];
    host.innerHTML = '<input autocomplete="off" spellcheck="false">';
    const inp = host.querySelector('input'); let ac = null, sel = 0, hits = [];
    const valid = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
    const paint = () => { host.querySelectorAll('.tok').forEach(t => t.remove()); list.forEach((a, i) => inp.insertAdjacentHTML('beforebegin', `<span class="tok${valid(a.email) ? '' : ' bad'}" title="${esc(a.email)}">${esc(a.name || a.email)}<button type="button" data-i="${i}">${ICON('x')}</button></span>`)); };
    const add = s => { s.split(/[,;\s]+/).forEach(x => { x = x.trim().replace(/^<|>$/g, ''); if (!x) return; const m = x.match(/^(.*)<(.+)>$/); const a = m ? { name: m[1].trim(), email: m[2].trim().toLowerCase() } : { name: '', email: x.toLowerCase() };
      if (!list.some(l => l.email === a.email)) { const c = (S.contacts || []).find(c => c.email === a.email); list.push(c ? { name: c.name, email: c.email } : a); } }); inp.value = ''; paint(); closeAc(); };
    const closeAc = () => { ac && ac.remove(); ac = null; };
    const showAc = async () => {
      const v = inp.value.trim().toLowerCase(); await ensureContacts(); closeAc(); if (v.length < 1) return;
      hits = S.contacts.filter(c => c.status === 'active' && !list.some(l => l.email === c.email) && (c.email.includes(v) || (c.name || '').toLowerCase().includes(v) || (c.company || '').toLowerCase().includes(v))).slice(0, 7);
      const tagHits = (S.tags || []).filter(t => t.tag.includes(v)).slice(0, 3);
      if (!hits.length && !tagHits.length) return;
      sel = 0; ac = document.createElement('div'); ac.className = 'ac';
      ac.innerHTML = hits.map((c, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'on' : ''}"><b>${esc(c.name || c.email)}</b><small>${esc(c.email)}${c.company ? ' · ' + esc(c.company) : ''}</small></button>`).join('')
        + tagHits.map(t => `<button type="button" data-tag="${esc(t.tag)}"><b>${ICON('tag')} Grupa: ${esc(t.tag)}</b><small>${t.n} kontaktów – dodaj wszystkich (lepiej do UDW lub kampanii)</small></button>`).join('');
      host.appendChild(ac);
      ac.onmousedown = e => { e.preventDefault(); const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tag) { S.contacts.filter(c => c.status === 'active' && c.tags.split(',').includes(b.dataset.tag)).forEach(c => { if (!list.some(l => l.email === c.email)) list.push({ name: c.name, email: c.email }); }); inp.value = ''; paint(); closeAc(); return; }
        const c = hits[+b.dataset.i]; list.push({ name: c.name, email: c.email }); inp.value = ''; paint(); closeAc(); inp.focus(); };
    };
    inp.addEventListener('input', () => { if (/[,;]$/.test(inp.value)) add(inp.value); else showAc(); });
    inp.addEventListener('keydown', e => {
      if (ac && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const bs = $$('button', ac); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle('on', i === sel)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { if (ac) { e.preventDefault(); $$('button', ac)[sel].dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return; } if (inp.value.trim()) { e.preventDefault(); add(inp.value); } }
      if (e.key === 'Backspace' && !inp.value && list.length) { list.pop(); paint(); }
      if (e.key === 'Escape') closeAc();
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (inp.value.trim()) add(inp.value); closeAc(); }, 150));
    inp.addEventListener('paste', () => setTimeout(() => { if (/[,;\s]/.test(inp.value.trim())) add(inp.value); }));
    host.addEventListener('click', e => { const b = e.target.closest('.tok button'); if (b) { list.splice(+b.dataset.i, 1); paint(); } else inp.focus(); });
    paint(); ensureContacts();
    return { get: () => { if (inp.value.trim()) add(inp.value); return list.filter(a => valid(a.email)); } };
  }

  const CT = { q: '', tag: '', status: '', sel: new Set() };
  ROUTES.kontakty = async () => {
    setTop('Kontakty', 'Baza odbiorców kampanii i podpowiedzi przy pisaniu', `<button class="b b-ghost" id="ctExp">${ICON('download')}<span class="hide-s">Eksport CSV</span></button><button class="b b-ghost" id="ctImp">${ICON('upload')}Import</button><button class="b b-pri" id="ctAdd">${ICON('plus')}Dodaj</button>`);
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję kontakty…</div>';
    S.contacts = null; await ensureContacts();
    $('#ctAdd').onclick = () => contactModal({}, ROUTES.kontakty);
    $('#ctImp').onclick = importModal;
    $('#ctExp').onclick = () => {
      const rows = [['email', 'imie_nazwisko', 'firma', 'tagi', 'status', 'zgoda', 'dodany']].concat(S.contacts.map(c => [c.email, c.name, c.company, c.tags, c.status, c.consent, (c.created || '').slice(0, 10)]));
      const csv = '﻿' + rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'kontakty-sienickiweb-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    };
    paintContacts();
  };
  function paintContacts() {
    const all = S.contacts;
    if (!all.length) { view().innerHTML = `<div class="card"><div class="empty"><div class="ei">${ICON('users')}</div><h4>Brak kontaktów</h4><p>Zaimportuj listę z pliku CSV/Excel albo dodaj pierwszą osobę ręcznie.<br>Wysyłaj kampanie tylko do osób, które zgodziły się na kontakt.</p><div class="row"><button class="b b-ghost" id="e1">${ICON('upload')}Importuj CSV</button><button class="b b-pri" id="e2">${ICON('plus')}Dodaj kontakt</button></div></div></div>`;
      $('#e1').onclick = importModal; $('#e2').onclick = () => contactModal({}, ROUTES.kontakty); return; }
    const q = CT.q.toLowerCase();
    const rows = all.filter(c => (!q || (c.email + ' ' + c.name + ' ' + c.company + ' ' + c.tags).toLowerCase().includes(q)) && (!CT.tag || c.tags.split(',').includes(CT.tag)) && (!CT.status || c.status === CT.status));
    const cnt = st => all.filter(c => c.status === st).length;
    view().innerHTML = `<div class="kpis"><div class="kpi"><span class="ki">${ICON('users')}</span><b>${all.length}</b><span>wszystkie kontakty</span></div>
        <div class="kpi"><span class="ki">${ICON('check')}</span><b>${cnt('active')}</b><span>aktywne (dostają kampanie)</span></div>
        <div class="kpi"><span class="ki">${ICON('out')}</span><b>${cnt('unsubscribed')}</b><span>wypisane</span></div>
        <div class="kpi"><span class="ki">${ICON('tag')}</span><b>${(S.tags || []).length}</b><span>grup (tagów)</span></div></div>
      <div class="card"><div class="ct-bar"><label class="search">${ICON('search')}<input id="ctq" placeholder="Szukaj po e-mailu, imieniu, firmie, tagu…" value="${esc(CT.q)}"></label>
        <select class="chip" id="ctSt"><option value="">Każdy status</option><option value="active" ${CT.status === 'active' ? 'selected' : ''}>Aktywne</option><option value="unsubscribed" ${CT.status === 'unsubscribed' ? 'selected' : ''}>Wypisane</option><option value="bounced" ${CT.status === 'bounced' ? 'selected' : ''}>Błędne adresy</option></select></div>
        <div class="chips" style="margin-top:12px"><button class="chip${!CT.tag ? ' on' : ''}" data-t="">Wszystkie grupy</button>${(S.tags || []).map(t => `<button class="chip${CT.tag === t.tag ? ' on' : ''}" data-t="${esc(t.tag)}">${esc(t.tag)} <small class="muted">${t.n}</small></button>`).join('')}</div>
        <div id="bulkBar"></div>
        <div class="tbl-w"><table class="tbl big"><thead><tr><th style="width:30px"><input type="checkbox" id="ctAll"></th><th>Kontakt</th><th>Firma</th><th>Grupy</th><th>Aktywność</th><th>Status</th></tr></thead>
        <tbody>${rows.slice(0, 500).map(c => `<tr class="click" data-id="${c.id}"><td><input type="checkbox" ${CT.sel.has(c.id) ? 'checked' : ''}></td>
          <td><div class="row" style="flex-wrap:nowrap;gap:10px">${avatar(c.name, c.email)}<div><b>${esc(c.name || '—')}</b><br><small>${esc(c.email)}</small></div></div></td>
          <td>${esc(c.company || '')}</td><td>${c.tags ? c.tags.split(',').map(t => `<span class="tagp">${esc(t)}</span>`).join('') : '<small>—</small>'}</td>
          <td><small>${c.last_sent ? 'ostatni mail ' + fmtDate(c.last_sent) : 'nic nie wysłano'}${+c.opens ? ' · otworzył ' + c.opens + '×' : ''}${+c.clicks ? ' · kliknął' : ''}</small></td>
          <td><span class="dot-s ${c.status}"></span><small>${{ active: 'aktywny', unsubscribed: 'wypisany', bounced: 'błędny adres' }[c.status]}</small></td></tr>`).join('')}</tbody></table></div>
        ${rows.length > 500 ? `<p class="muted" style="margin-top:10px">Pokazano 500 z ${rows.length}. Zawęź wyszukiwanie.</p>` : ''}${!rows.length ? '<div class="empty"><h4>Brak wyników</h4></div>' : ''}</div>`;
    let t; $('#ctq').oninput = e => { clearTimeout(t); t = setTimeout(() => { CT.q = e.target.value; paintContacts(); $('#ctq').focus(); $('#ctq').setSelectionRange(99, 99); }, 250); };
    $('#ctSt').onchange = e => { CT.status = e.target.value; paintContacts(); };
    $$('[data-t]').forEach(b => b.onclick = () => { CT.tag = b.dataset.t; paintContacts(); });
    $('#ctAll').onchange = e => { CT.sel = new Set(e.target.checked ? rows.map(r => +r.id) : []); paintContacts(); };
    $$('tbody tr').forEach(tr => { const id = +tr.dataset.id;
      tr.querySelector('input').onclick = e => { e.stopPropagation(); e.target.checked ? CT.sel.add(id) : CT.sel.delete(id); paintBulk(); };
      tr.onclick = () => contactModal(S.contacts.find(c => +c.id === id), ROUTES.kontakty); });
    paintBulk();
  }
  function paintBulk() {
    const n = CT.sel.size, b = $('#bulkBar'); if (!b) return;
    b.innerHTML = n ? `<div class="bulk" style="margin-top:12px"><span>Zaznaczono: ${n}</span><span class="grow"></span>
      <button class="b" data-b="mail">${ICON('pen')}Napisz (UDW)</button><button class="b" data-b="tag">${ICON('tag')}Dodaj do grupy</button><button class="b" data-b="untag">Usuń z grupy</button>
      <button class="b" data-b="unsub">Oznacz jako wypisane</button><button class="b" data-b="del">${ICON('trash')}Usuń</button></div>` : '';
    $$('[data-b]', b).forEach(x => x.onclick = async () => {
      const ids = [...CT.sel], a = x.dataset.b;
      if (a === 'mail') return compose({ bcc: S.contacts.filter(c => CT.sel.has(+c.id)).map(c => ({ name: c.name, email: c.email })) });
      if (a === 'tag' || a === 'untag') {
        const m = modal(a === 'tag' ? 'Dodaj do grupy' : 'Usuń z grupy', `<label class="f"><span>Nazwa grupy (tag)</span><input id="tgIn" list="tgList" placeholder="np. klienci, newsletter, 2026-targi"><datalist id="tgList">${(S.tags || []).map(t => `<option value="${esc(t.tag)}">`).join('')}</datalist></label>`, `<button class="b b-ghost" data-close>Anuluj</button><button class="b b-pri" id="tgOk">Zapisz</button>`);
        $('#tgIn').focus(); $('#tgOk').onclick = async () => { const tag = $('#tgIn').value.trim(); if (!tag) return; await api('contacts_tag', { ids, tag, op: a === 'tag' ? 'add' : 'remove' }); m.close(); toast('Zapisano'); CT.sel.clear(); ROUTES.kontakty(); };
        return;
      }
      if (a === 'unsub') { await api('contacts_status', { ids, status: 'unsubscribed' }); toast('Oznaczono jako wypisane'); }
      if (a === 'del') { if (!(await confirmBox('Usunąć kontakty?', `Usuniesz ${ids.length} kontaktów. Statystyki kampanii zostaną.`))) return; await api('contacts_delete', { ids }); toast('Usunięto'); }
      CT.sel.clear(); ROUTES.kontakty();
    });
  }
  function contactModal(c, after) {
    c = c || {};
    const m = modal(c.id ? 'Edytuj kontakt' : 'Nowy kontakt', `<div class="grid2"><label class="f"><span>E-mail *</span><input id="cE" type="email" value="${esc(c.email)}"></label><label class="f"><span>Imię i nazwisko</span><input id="cN" value="${esc(c.name)}" placeholder="Jan Kowalski"></label></div>
      <div class="grid2"><label class="f"><span>Firma</span><input id="cF" value="${esc(c.company)}"></label><label class="f"><span>Grupy (tagi, po przecinku)</span><input id="cT" value="${esc(c.tags)}" placeholder="klienci, newsletter"></label></div>
      <div class="grid2"><label class="f"><span>Status</span><select id="cS"><option value="active">Aktywny – dostaje kampanie</option><option value="unsubscribed" ${c.status === 'unsubscribed' ? 'selected' : ''}>Wypisany</option><option value="bounced" ${c.status === 'bounced' ? 'selected' : ''}>Błędny adres</option></select></label>
      <label class="f"><span>Źródło zgody</span><input id="cZ" value="${esc(c.consent)}" placeholder="np. formularz na stronie, rozmowa 12.03"></label></div>
      <label class="f"><span>Notatki</span><textarea id="cO" rows="3">${esc(c.notes)}</textarea></label>
      ${c.id ? `<p class="muted" style="font-size:13px">Dodany ${fmtDate(c.created, true)}${c.last_sent ? ' · ostatni mail ' + fmtDate(c.last_sent, true) : ''} · otwarcia: ${c.opens || 0} · kliknięcia: ${c.clicks || 0}</p>` : ''}`,
      `${c.id ? `<button class="b b-ghost" id="cDel" style="color:var(--bad)">${ICON('trash')}Usuń</button><button class="b b-ghost" id="cMail">${ICON('pen')}Napisz</button>` : ''}<span class="grow"></span><button class="b b-ghost" data-close>Anuluj</button><button class="b b-pri" id="cOk">Zapisz</button>`);
    $('#cE').focus();
    $('#cOk').onclick = async () => {
      try { await api('contact_save', { contact: { id: c.id, email: $('#cE').value, name: $('#cN').value, company: $('#cF').value, tags: $('#cT').value, status: $('#cS').value, consent: $('#cZ').value, notes: $('#cO').value } }); }
      catch (e) { return; }
      m.close(); toast('Kontakt zapisany'); S.contacts = null; S.boot.contacts = (S.boot.contacts || 0) + (c.id ? 0 : 1); renderNav(); after && after();
    };
    if (c.id) { $('#cDel').onclick = async () => { if (await confirmBox('Usunąć kontakt?', esc(c.email))) { await api('contacts_delete', { ids: [c.id] }); m.close(); S.contacts = null; after && after(); } };
      $('#cMail').onclick = () => { m.close(); compose({ to: [{ name: c.name, email: c.email }] }); }; }
  }
  function parseCSV(txt) {
    txt = txt.replace(/^﻿/, '').trim(); if (!txt) return [];
    const first = txt.split(/\r?\n/)[0]; const sep = [';', ',', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cur = '', qd = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (qd) { if (ch === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') qd = false; else cur += ch; }
      else if (ch === '"') qd = true; else if (ch === sep) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    row.push(cur.trim()); rows.push(row);
    return rows.filter(r => r.some(Boolean));
  }
  function importModal() {
    let rows = [], map = {};
    const m = modal('Import kontaktów', `<p class="muted">Wgraj plik CSV (z Excela: <i>Zapisz jako → CSV</i>) albo wklej listę adresów. Pierwszy wiersz może zawierać nagłówki.</p>
      <div class="drop" id="drop">${ICON('upload')}<br><b>Przeciągnij plik CSV tutaj</b> albo kliknij, żeby wybrać</div>
      <textarea class="csv" id="csvT" placeholder="email;imię;firma&#10;jan@firma.pl;Jan Kowalski;Firma Sp. z o.o.&#10;anna@example.com;Anna"></textarea>
      <div id="impMap"></div>
      <div class="grid2"><label class="f"><span>Dodaj wszystkich do grupy</span><input id="impTag" placeholder="np. newsletter, targi-2026"></label><label class="f"><span>Źródło zgody</span><input id="impSrc" placeholder="np. formularz na stronie, wizytówki z targów"></label></div>
      <label class="legal"><input type="checkbox" id="impUpd"><span>Aktualizuj istniejące kontakty (dopisz grupy, uzupełnij imię i firmę)</span></label>
      <label class="legal"><input type="checkbox" id="impOk"><span><b>Te osoby zgodziły się na otrzymywanie ode mnie wiadomości</b> (np. newslettera, ofert). Wysyłanie informacji handlowych bez zgody jest niezgodne z prawem.</span></label>`,
      `<button class="b b-ghost" data-close>Anuluj</button><button class="b b-pri" id="impGo" disabled>Importuj</button>`, { wide: true });
    const drop = $('#drop');
    drop.onclick = () => RTE.pickFile('.csv,.txt,text/csv', f => readFile(f));
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('drag'); }; drop.ondragleave = () => drop.classList.remove('drag');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) readFile(f); };
    function readFile(f) { const r = new FileReader(); r.onload = () => { let t = r.result; if (/�/.test(t)) { const r2 = new FileReader(); r2.onload = () => { $('#csvT').value = r2.result; parse(); }; r2.readAsText(f, 'windows-1250'); return; } $('#csvT').value = t; parse(); }; r.readAsText(f, 'utf-8'); }
    function parse() {
      const data = parseCSV($('#csvT').value); if (!data.length) { $('#impMap').innerHTML = ''; rows = []; check(); return; }
      const hasHead = !data[0].some(v => /@/.test(v));
      const head = hasHead ? data[0] : data[0].map((_, i) => 'Kolumna ' + (i + 1));
      rows = hasHead ? data.slice(1) : data;
      const guess = (re) => head.findIndex(h => re.test(h.toLowerCase()));
      const emailCol = head.findIndex((h, i) => /mail/.test(h.toLowerCase())) >= 0 ? guess(/mail/) : Math.max(0, data[hasHead ? 1 : 0]?.findIndex(v => /@/.test(v)) ?? 0);
      map = { email: emailCol, name: guess(/imi|nazw|name|osoba/), company: guess(/firm|company|organ/), tags: guess(/tag|grup/) };
      const opt = k => `<select data-m="${k}"><option value="-1">— pomiń —</option>${head.map((h, i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>`;
      $('#impMap').innerHTML = `<b>Dopasuj kolumny</b> <small class="muted">· znaleziono ${rows.length} wierszy</small><div class="map" style="margin-top:8px">
        <label class="f"><span>E-mail *</span>${opt('email')}</label><label class="f"><span>Imię i nazwisko</span>${opt('name')}</label><label class="f"><span>Firma</span>${opt('company')}</label><label class="f"><span>Grupy</span>${opt('tags')}</label></div>
        <div class="tbl-w"><table class="tbl"><tbody>${rows.slice(0, 4).map(r => `<tr><td>${esc(r[map.email] || '')}</td><td>${esc(r[map.name] || '')}</td><td>${esc(r[map.company] || '')}</td></tr>`).join('')}</tbody></table></div>`;
      $$('[data-m]').forEach(s => s.onchange = () => { map[s.dataset.m] = +s.value; check(); });
      check();
    }
    function check() { $('#impGo').disabled = !(rows.length && map.email >= 0 && $('#impOk').checked); }
    $('#csvT').oninput = () => { clearTimeout(parse.t); parse.t = setTimeout(parse, 300); };
    $('#impOk').onchange = check;
    $('#impGo').onclick = async () => {
      const out = rows.map(r => ({ email: r[map.email] || '', name: map.name >= 0 ? r[map.name] : '', company: map.company >= 0 ? r[map.company] : '', tags: map.tags >= 0 ? r[map.tags] : '' }));
      $('#impGo').disabled = true; $('#impGo').innerHTML = '<span class="spin"></span>Importuję…';
      try {
        const j = await api('contacts_import', { rows: out, tags: $('#impTag').value, consent: $('#impSrc').value, update: $('#impUpd').checked });
        m.close(); toast(`Dodano ${j.added}, zaktualizowano ${j.updated}, pominięto ${j.skipped}${j.invalid ? ', błędnych adresów: ' + j.invalid : ''}`);
        S.contacts = null; S.boot.contacts += j.added; renderNav(); if (S.view === 'kontakty') ROUTES.kontakty();
      } catch (e) { $('#impGo').disabled = false; $('#impGo').textContent = 'Importuj'; }
    };
  }

  const SIG_TPL = [
    { n: 'Klasyczny', h: `<p><b>Patryk Sienicki</b><br>SienickiWeb – strony internetowe z panelem admina</p><p style="color:#636a85">tel. <a href="tel:+48881477952">+48 881 477 952</a><br><a href="https://sienickiweb.pl">sienickiweb.pl</a> · <a href="mailto:kontakt@sienickiweb.pl">kontakt@sienickiweb.pl</a></p>` },
    { n: 'Z logo', h: `<table cellpadding="0" cellspacing="0"><tbody><tr><td style="padding-right:14px;vertical-align:top"><img src="https://sienickiweb.pl/img/logo-icon.png" width="56" alt="SienickiWeb" style="width:56px"></td><td style="border-left:3px solid #3b5bff;padding-left:14px;vertical-align:top"><b style="font-size:16px">Patryk Sienicki</b><br><span style="color:#636a85">Strony internetowe · SienickiWeb</span><br><a href="tel:+48881477952">+48 881 477 952</a> · <a href="https://sienickiweb.pl">sienickiweb.pl</a></td></tr></tbody></table>` },
    { n: 'Krótki', h: `<p>Pozdrawiam,<br><b>Patryk</b> · <a href="https://sienickiweb.pl">SienickiWeb</a></p>` },
  ];
  ROUTES.podpisy = () => {
    setTop('Podpisy', 'Dodawane automatycznie na końcu wiadomości i w kampaniach (blok „Podpis”)', `<button class="b b-pri" id="sgNew">${ICON('plus')}Nowy podpis</button>`);
    const sigs = S.boot.signatures || [];
    let cur = sigs.find(s => +s.is_default) || sigs[0] || null;
    const paint = () => {
      view().innerHTML = `<div class="cols"><div class="card"><div class="card-h"><h3 class="grow">${cur ? 'Edytuj podpis' : 'Nowy podpis'}</h3></div>
          <div class="grid2"><label class="f"><span>Nazwa</span><input id="sgN" value="${esc(cur?.name || 'Mój podpis')}"></label><label class="legal" style="align-self:end"><input type="checkbox" id="sgD" ${!cur || +cur.is_default ? 'checked' : ''}><span>Domyślny podpis</span></label></div>
          <div style="margin:14px 0 8px" class="row"><b class="grow">Treść</b><small class="muted">Wklej logo albo przeciągnij obrazek. Obrazki są hostowane na sienickiweb.pl.</small></div>
          <div id="sgEd"></div>
          <div style="margin-top:14px"><b>Zacznij od gotowca</b><div class="sig-tpls" style="margin-top:8px">${SIG_TPL.map((t, i) => `<button data-t="${i}"><b>${t.n}</b><div style="transform:scale(.8);transform-origin:0 0">${t.h}</div></button>`).join('')}</div></div>
          <div class="row end" style="margin-top:16px">${cur ? `<button class="b b-ghost" id="sgDel" style="color:var(--bad)">${ICON('trash')}Usuń</button>` : ''}<span class="grow"></span><button class="b b-pri" id="sgSave">Zapisz podpis</button></div></div>
        <div class="card"><div class="card-h"><h3 class="grow">Twoje podpisy</h3></div><div class="sig-list">${sigs.length ? sigs.map(s => `<div class="sig-i${cur && s.id === cur.id ? ' on' : ''}" data-id="${s.id}">${ICON('sig')}<b>${esc(s.name)}</b>${+s.is_default ? '<span class="badge acc">domyślny</span>' : ''}</div>`).join('') : '<p class="muted">Nie masz jeszcze podpisu.</p>'}</div>
          <h4 style="margin:18px 0 8px">Podgląd</h4><div class="sig-pv" id="sgPv"></div></div></div>`;
      const ed = RTE.create($('#sgEd'), RTEopts({ html: cur ? cur.html : SIG_TPL[0].h, placeholder: 'Imię, stanowisko, telefon, logo…', onChange: h => $('#sgPv').innerHTML = RTE.clean(h) }));
      $('#sgPv').innerHTML = RTE.clean(ed.html);
      $$('.sig-tpls button').forEach(b => b.onclick = () => { ed.html = SIG_TPL[+b.dataset.t].h; $('#sgPv').innerHTML = RTE.clean(ed.html); });
      $$('.sig-i').forEach(x => x.onclick = () => { cur = sigs.find(s => String(s.id) === x.dataset.id); paint(); });
      $('#sgSave').onclick = async () => { const j = await api('sig_save', { signature: { id: cur?.id, name: $('#sgN').value, html: ed.html, is_default: $('#sgD').checked } }); S.boot.signatures = j.signatures; toast('Podpis zapisany'); ROUTES.podpisy(); };
      if ($('#sgDel')) $('#sgDel').onclick = async () => { if (await confirmBox('Usunąć podpis?', esc(cur.name))) { const j = await api('sig_delete', { id: cur.id }); S.boot.signatures = j.signatures; ROUTES.podpisy(); } };
    };
    $('#sgNew').onclick = () => { cur = null; paint(); };
    paint();
  };

  ROUTES.ustawienia = () => {
    const p = S.boot.prefs;
    setTop('Ustawienia', 'Nadawca, wygląd kampanii i limit wysyłki');
    view().innerHTML = `<div class="cols"><div class="card"><div class="card-h"><h3 class="grow">Nadawca i wysyłka</h3></div>
        <div style="display:flex;flex-direction:column;gap:14px">
        <label class="f"><span>Nazwa nadawcy (widoczna u odbiorcy)</span><input id="pF" value="${esc(p.from_name)}"></label>
        <label class="f"><span>Limit wysyłki na godzinę <small>(OVH MX Plan pozwala ~200/h; zostaw zapas)</small></span><input id="pL" type="number" min="10" max="190" value="${p.hourly_limit}"></label>
        <p class="muted" style="font-size:13px">Kampanie wysyłają się równomiernie w tle: ok. ${Math.ceil(p.hourly_limit / 60)} maile na minutę. 1000 odbiorców ≈ ${Math.ceil(1000 / p.hourly_limit)} h. Zwykłe maile wliczają się do tego samego limitu.</p>
        <label class="f"><span>Stopka kampanii (dane firmy – wymagane prawem)</span><textarea id="pFt" rows="3">${esc(p.footer)}</textarea></label>
        <label class="f"><span>Dlaczego odbiorca dostaje maila</span><input id="pR" value="${esc(p.reason)}"></label></div></div>
      <div class="card"><div class="card-h"><h3 class="grow">Wygląd kampanii (domyślny)</h3></div><div style="display:flex;flex-direction:column;gap:14px">
        <div class="grid2"><label class="f"><span>Kolor marki</span><input id="pB" type="color" value="${esc(p.brand)}"></label><label class="f"><span>Kolor tła maila</span><input id="pG" type="color" value="${esc(p.bg)}"></label></div>
        <label class="f"><span>Logo (adres obrazka)</span><div class="imgf"><span class="th" id="pLth" style="background-image:url('${esc(p.logo)}')"></span><input id="pLo" value="${esc(p.logo)}" placeholder="https://sienickiweb.pl/img/mail/logo.png"><button class="b b-ghost b-sm" id="pLup">${ICON('upload')}</button></div></label>
        <div class="checks"><div class="chk"><span class="ci ok">${ICON('shield')}</span><div>SPF dla domeny<small>v=spf1 include:mx.ovh.com ~all – ustawione w Cloudflare</small></div></div>
        <div class="chk"><span class="ci ok">${ICON('check')}</span><div>Wypisy jednym kliknięciem<small>nagłówki List-Unsubscribe (wymagane przez Gmail i Yahoo)</small></div></div>
        <div class="chk"><span class="ci warn">${ICON('info')}</span><div>DKIM<small>włącz w panelu OVH (E-maile → DKIM) i dodaj rekordy w Cloudflare – lepsza dostarczalność</small></div></div></div></div></div></div>
      <div class="row end"><button class="b b-pri" id="pSave">Zapisz ustawienia</button></div>`;
    $('#pLup').onclick = () => RTE.pickFile('image/*', async f => { const u = await uploadImg(f); if (u) { $('#pLo').value = u; $('#pLth').style.backgroundImage = `url('${u}')`; } });
    $('#pSave').onclick = async () => { const j = await api('prefs_save', { prefs: { from_name: $('#pF').value, hourly_limit: +$('#pL').value, footer: $('#pFt').value, reason: $('#pR').value, brand: $('#pB').value, bg: $('#pG').value, logo: $('#pLo').value } }); S.boot.prefs = j.prefs; S.boot.limit.max = j.prefs.hourly_limit; renderLimit(S.boot.limit); toast('Zapisano'); };
  };

  window.SW = { $, $$, ICON, esc, api, toast, modal, confirmBox, fmtDate, fmtSize, avatar, setTop, view, ROUTES, S, uploadImg, gallery, RTEopts, stLabel, ensureContacts, renderLimit, compose };

  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').classList.contains('open')) $('#modal').classList.remove('open'); });
  addEventListener('DOMContentLoaded', () => {});
  setTimeout(start);
})();
