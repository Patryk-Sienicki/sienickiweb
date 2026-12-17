
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, cls = 'i') => `<svg class="${cls}"><use href="#i-${n}"/></svg>`;
  const C = window.SWContent, D = C.DEFAULTS, clone = C.clone;
  const LANGS = D.site.langs;
  const API = '../api/admin.php';
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const CATS = { biz: 'Firmy', b2b: 'B2B / sklepy', game: 'Gaming' };

  const st = { mode: null, csrf: '', content: null, published: '', messages: [], history: [], page: 'pulpit', txLang: 'pl', txSec: 'hero', mSel: null, mFilter: 'all', mQ: '' };

  function defaultPortfolio() {
    return D.site.portfolio.map(p => {
      const text = {};
      LANGS.forEach(l => { const it = D.i18n[l.code].pf.items[p.id]; if (it && it.d) text[l.code] = clone(it); });
      return Object.assign(clone(p), { hidden: false, text });
    });
  }
  function blank() {
    return { v: 1, settings: { email: D.site.email, phone: D.site.phone, owner: D.site.owner, available: true, budget: clone(D.site.budget || [500, 800, 1000]), stats: clone(D.site.stats || { products: 2500, hours: 24 }), endpoint: D.site.endpoint || '', turnstileKey: D.site.turnstileKey || '' }, portfolio: defaultPortfolio(), texts: {} };
  }
  function normalize(c) {
    const b = blank();
    if (!c || typeof c !== 'object') return b;
    return { v: 1, settings: Object.assign(b.settings, c.settings || {}), portfolio: Array.isArray(c.portfolio) && c.portfolio.length ? c.portfolio : b.portfolio, texts: c.texts || {} };
  }
  const isDirty = () => JSON.stringify(st.content) !== st.published;
  function touch() {
    $('#publishBtn').disabled = !isDirty();
    $('#publishBtn').classList.toggle('dirty', isDirty());
    ls.set(st.mode === 'demo' ? 'sw_demo_draft' : 'sw_admin_draft', st.content);
    if (st.page === 'pulpit') { const c = $('#chkDirty'); if (c) renderPage(); }
  }

  async function api(action, data, form) {
    const opt = { method: data || form ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'Accept': 'application/json', 'X-CSRF': st.csrf } };
    if (form) opt.body = form;
    else if (data) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(data); }
    const r = await fetch(API + '?action=' + action, opt);
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('json')) throw new Error('noapi');
    const j = await r.json();
    if (!r.ok || j.ok === false) { const e = new Error(j.error || 'error'); e.status = r.status; throw e; }
    return j;
  }

  async function boot() {
    try {
      const me = await api('me');
      st.mode = 'server'; st.csrf = me.csrf || '';
      if (me.user) return enter();
      showLogin(me.setup);
    } catch (e) {
      st.mode = 'demo';
      if (sessionStorage.getItem('sw_demo_auth')) return enter();
      showLogin(false);
    }
  }
  function showLogin(setup) {
    $('#login').hidden = false; $('#app').hidden = true;
    if (st.mode === 'demo') $('#loginInfo').innerHTML = '<b>Tryb podglądu</b> – serwer z panelem nie jest jeszcze podłączony. Wpisz dowolne hasło, żeby zobaczyć panel.';
    if (setup) { $('#loginInfo').textContent = 'Pierwsze uruchomienie – ustaw hasło do panelu (min. 10 znaków).'; $('#lPassL').textContent = 'Nowe hasło'; $('#lBtn').textContent = 'Ustaw hasło i zaloguj'; $('#lPass').autocomplete = 'new-password'; }
    setTimeout(() => $('#lPass').focus(), 50);
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pass = $('#lPass').value, user = $('#lUser').value.trim();
    $('#loginErr').textContent = '';
    if (st.mode === 'demo') { if (!pass) return; sessionStorage.setItem('sw_demo_auth', '1'); return enter(); }
    try {
      $('#lBtn').disabled = true;
      const r = await api('login', { user, pass });
      st.csrf = r.csrf; enter();
    } catch (err) {
      $('#loginErr').textContent = err.status === 429 ? 'Za dużo prób. Spróbuj za kilka minut.' : err.message === 'weak' ? 'Hasło musi mieć min. 10 znaków.' : 'Nieprawidłowy login lub hasło.';
    } finally { $('#lBtn').disabled = false; }
  });
  $('#logout').addEventListener('click', async () => {
    if (isDirty() && !confirm('Masz nieopublikowane zmiany. Wylogować mimo to? (szkic zostanie zachowany)')) return;
    if (st.mode === 'demo') sessionStorage.removeItem('sw_demo_auth'); else { try { await api('logout', {}); } catch (e) {} }
    location.reload();
  });

  async function enter() {
    $('#login').hidden = true; $('#app').hidden = false;
    $('#demoNote').hidden = st.mode !== 'demo';
    $('#meMode').textContent = st.mode === 'demo' ? 'tryb podglądu' : 'administrator';
    if (st.mode === 'demo') {
      const live = ls.get('sw_demo_live', null);
      st.published = JSON.stringify(normalize(live));
      st.content = normalize(ls.get('sw_demo_draft', null) || live);
      st.messages = ls.get('sw_demo_msgs', null) || sampleMessages();
      ls.set('sw_demo_msgs', st.messages);
      st.history = ls.get('sw_demo_hist', []);
    } else {
      const r = await api('load');
      st.published = JSON.stringify(normalize(r.content));
      const draft = ls.get('sw_admin_draft', null);
      st.content = normalize(draft && confirmDraft(draft, r.content) ? draft : r.content);
      st.messages = r.messages || [];
      st.history = r.history || [];
    }
    if (st.mode === 'demo' && !localStorage.getItem('sw_demo_events')) ls.set('sw_demo_events', []);
    try { if (localStorage.getItem('sw_notrack') == null) localStorage.setItem('sw_notrack', '1'); localStorage.setItem('sw_is_admin', '1'); } catch (e) {}
    for (const f of SWA.onEnter) await f();
    renderNav(); route(); touch();
  }
  function confirmDraft(draft, server) {
    if (JSON.stringify(normalize(draft)) === JSON.stringify(normalize(server))) return false;
    return confirm('Znaleziono niezapisany szkic zmian z poprzedniej sesji. Wczytać go?');
  }
  function sampleMessages() {
    const now = Date.now(), h = 3600e3;
    return [
      { id: 's1', sample: true, date: new Date(now - 2 * h).toISOString(), status: 'new', name: 'Anna Nowak', email: 'anna@przyklad.pl', phone: '+48 600 000 001', company: 'Kwiaciarnia Bukiet', budget: '500 – 800 zł', lang: 'pl', brief: 'Rodzaj: Strona firmowa\nFunkcje: Panel admina, Formularz / rezerwacje\nTermin: W ciągu miesiąca', message: 'Dzień dobry, potrzebuję prostej strony dla kwiaciarni z galerią bukietów i formularzem zamówień. Czy da się dodać panel do zmiany zdjęć?' },
      { id: 's2', sample: true, date: new Date(now - 26 * h).toISOString(), status: 'read', name: 'Jonas Becker', email: 'jonas@example.de', phone: '', company: 'becker-holz.de', budget: '800 – 1000 PLN', lang: 'de', brief: '', message: 'Hallo, wir brauchen eine zweisprachige Website (DE/PL) für unsere Tischlerei. Was würde das kosten?' },
      { id: 's3', sample: true, date: new Date(now - 74 * h).toISOString(), status: 'done', name: 'Marek Wiśniewski', email: 'marek@przyklad.pl', phone: '+48 600 000 003', company: '', budget: 'Nie wiem – doradź', lang: 'pl', brief: 'Rodzaj: Strona firmowa\nFunkcje: Formularz / rezerwacje, Panel admina', message: 'Dzień dobry, prowadzę warsztat samochodowy i potrzebuję strony z cennikiem i rezerwacją terminów. Do kiedy dałby Pan radę?' }
    ];
  }

  const PAGES = [
    { g: 'Przegląd' },
    { id: 'pulpit', n: 'Pulpit', i: 'home', sub: 'Najważniejsze rzeczy w jednym miejscu' },
    { id: 'statystyki', n: 'Statystyki', i: 'chart', sub: 'Ruch na stronie, źródła, urządzenia i konwersje' },
    { id: 'wiadomosci', n: 'Wiadomości', i: 'mail', sub: 'Zapytania z formularza kontaktowego' },
    { id: 'rozmowy', n: 'Rozmowy', i: 'calendar', sub: 'Rozmowy umówione przez stronę: potwierdzanie, terminy i przypomnienia' },
    { g: 'Biznes' },
    { id: 'klienci', n: 'Klienci', i: 'users', sub: 'Lejek sprzedaży – od zapytania do realizacji' },
    { id: 'wyceny', n: 'Wyceny', i: 'doc', sub: 'Oferty dla klientów z pozycjami i sumą' },
    { id: 'finanse', n: 'Finanse', i: 'wallet', sub: 'Ewidencja sprzedaży i limit działalności nierejestrowanej' },
    { id: 'zadania', n: 'Zadania', i: 'tasks', sub: 'Terminy i rzeczy do zrobienia' },
    { g: 'Strona' },
    { id: 'portfolio', n: 'Portfolio', i: 'grid', sub: 'Projekty, zrzuty ekranu i opisy' },
    { id: 'teksty', n: 'Teksty', i: 'text', sub: 'Wszystkie napisy na stronie w 9 językach' },
    { id: 'wyglad', n: 'Wygląd i sekcje', i: 'layout', sub: 'Pasek ogłoszeń, widoczne sekcje, przerwa techniczna' },
    { id: 'seo', n: 'SEO', i: 'search', sub: 'Jak strona wygląda w Google i przy udostępnianiu' },
    { id: 'ustawienia', n: 'Ustawienia', i: 'cog', sub: 'Kontakt, formularz, statystyki i bezpieczeństwo' },
    { g: 'System' },
    { id: 'dziennik', n: 'Dziennik aktywności', i: 'list', sub: 'Co i kiedy zmieniono w panelu' },
    { id: 'historia', n: 'Historia wersji', i: 'clock', sub: 'Opublikowane wersje – możesz wrócić do każdej' }
  ];
  function renderNav() {
    const unread = st.messages.filter(m => m.status === 'new').length;
    $('#nav').innerHTML = PAGES.map(p => p.g ? `<h6>${p.g}</h6>` : `<a href="#${p.id}" class="${st.page === p.id ? 'on' : ''}">${ic(p.i)}${p.n}${p.id === 'wiadomosci' && unread ? `<span class="cnt">${unread}</span>` : ''}${SWA.badges[p.id] ? `<span class="cnt ${SWA.badges[p.id].warn ? 'warn' : ''}">${SWA.badges[p.id].n}</span>` : ''}</a>`).join('');
  }
  function route() {
    const id = (location.hash || '#pulpit').slice(1);
    st.page = PAGES.some(p => p.id === id) ? id : 'pulpit';
    const p = PAGES.find(x => x.id === st.page);
    $('#pgTitle').textContent = p.n; $('#pgSub').textContent = p.sub;
    document.title = p.n + ' – Panel SienickiWeb';
    renderNav(); renderPage(); document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  $('#burger').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
  const PAGEFN = { pulpit: pgDash, wiadomosci: pgMsgs, portfolio: pgPf, teksty: pgTexts, ustawienia: pgSet, historia: pgHist };
  function renderPage() { const fn = SWA.pages[st.page] || PAGEFN[st.page]; if (fn) fn(); }

  const root = document.documentElement;
  function themeIcon() { $('#themeBtn use').setAttribute('href', root.dataset.mode === 'dark' ? '#i-sun' : '#i-moon'); }
  $('#themeBtn').addEventListener('click', () => { root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('sw_admin_theme', root.dataset.mode); } catch (e) {} themeIcon(); });
  themeIcon();
  let tT;
  function toast(m) { const t = $('#toast'); t.innerHTML = ic('check') + esc(m); t.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('show'), 2400); }
  addEventListener('beforeunload', e => { if (st.content && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  $('#publishBtn').addEventListener('click', publish);
  async function publish() {
    if (!isDirty()) return;
    const btn = $('#publishBtn'); btn.disabled = true;
    const label = describeChanges();
    try {
      if (st.mode === 'demo') {
        if (!ls.set('sw_demo_live', st.content)) { toast('Za mało miejsca w przeglądarce (za duże zdjęcia w trybie podglądu)'); btn.disabled = false; return; }
        st.history.unshift({ id: 'h' + Date.now(), date: new Date().toISOString(), label, content: clone(st.content) });
        st.history = st.history.slice(0, 15);
        if (!ls.set('sw_demo_hist', st.history)) { st.history = st.history.slice(0, 3); ls.set('sw_demo_hist', st.history); }
      } else {
        const r = await api('save', { content: st.content, label });
        st.history = r.history || st.history;
      }
      st.published = JSON.stringify(st.content);
      ls.del(st.mode === 'demo' ? 'sw_demo_draft' : 'sw_admin_draft');
      touch(); toast('Opublikowano – zmiany są już na stronie'); SWA.log('rocket', 'Opublikowano stronę', label);
      if (st.page === 'historia' || st.page === 'pulpit') renderPage();
    } catch (e) { toast('Nie udało się zapisać: ' + e.message); btn.disabled = false; }
  }
  function describeChanges() {
    const a = JSON.parse(st.published || '{}'), b = st.content, out = [];
    if (JSON.stringify(a.settings) !== JSON.stringify(b.settings)) out.push('ustawienia');
    if (JSON.stringify(a.portfolio) !== JSON.stringify(b.portfolio)) out.push('portfolio');
    if (JSON.stringify(a.texts) !== JSON.stringify(b.texts)) out.push('teksty');
    return out.length ? 'Zmieniono: ' + out.join(', ') : 'Publikacja';
  }

  async function msgOp(id, op) {
    const m = st.messages.find(x => x.id === id); if (!m) return;
    if (op === 'delete') { st.messages = st.messages.filter(x => x.id !== id); SWA.log('trash', 'Usunięto wiadomość', m.name); } else { if (op === 'done') SWA.log('check', 'Wiadomość oznaczona jako zrobiona', m.name); m.status = op; }
    if (st.mode === 'demo') ls.set('sw_demo_msgs', st.messages);
    else { try { await api('msg', { id, op }); } catch (e) { toast('Błąd zapisu wiadomości'); } }
    renderNav();
  }
  const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const ago = iso => { const s = (Date.now() - new Date(iso)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' min temu'; if (s < 86400) return Math.round(s / 3600) + ' godz. temu'; const d = Math.round(s / 86400); return d === 1 ? 'wczoraj' : d + ' dni temu'; };

  function pgDash() {
    const c = st.content, s = c.settings;
    const unread = st.messages.filter(m => m.status === 'new').length;
    const vis = c.portfolio.filter(p => !p.hidden).length;
    const textsCount = Object.values(c.texts).reduce((a, o) => a + Object.keys(o || {}).length, 0);
    const checks = [
      [!!s.email, 'Adres e-mail', s.email || 'Brak adresu – klienci nie mają jak napisać', 'ustawienia'],
      [!!s.phone, 'Numer telefonu', s.phone || 'Brak numeru', 'ustawienia'],
      [!!s.endpoint, 'Wysyłka formularza', s.endpoint ? 'Formularz wysyła wiadomości przez serwer (contact.php)' : 'Formularz otwiera pocztę klienta – po wgraniu na hosting włącz contact.php', 'ustawienia'],
      [!!s.turnstileKey, 'Cloudflare Turnstile', s.turnstileKey ? 'Dodatkowa ochrona przed botami włączona' : 'Działa suwak i pułapki na boty; Turnstile opcjonalnie po wgraniu', 'ustawienia'],
      [vis > 0, 'Portfolio', `${vis} z ${c.portfolio.length} projektów widocznych`, 'portfolio'],
      [!isDirty(), 'Publikacja', isDirty() ? 'Masz nieopublikowane zmiany' : 'Wszystko opublikowane', null]
    ];
    const recent = [...st.messages].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
    $('#view').innerHTML = `
      <div class="kpis">
        <a class="kpi" href="#wiadomosci"><span class="ki">${ic('mail')}</span><b>${unread}</b><span>nowych wiadomości · ${st.messages.length} łącznie</span></a>
        <a class="kpi" href="#portfolio"><span class="ki">${ic('grid')}</span><b>${vis}</b><span>projektów w portfolio</span></a>
        <a class="kpi" href="#teksty"><span class="ki">${ic('globe')}</span><b>${LANGS.length}</b><span>języków · ${textsCount} zmienionych tekstów</span></a>
        <div class="kpi lime"><span class="ki">${ic('clock')}</span><b id="avTxt">${s.available ? 'Dostępny' : 'Zajęty'}</b>
          <label class="sw"><input type="checkbox" id="avSw" ${s.available ? 'checked' : ''}><i></i><span>plakietka na stronie</span></label></div>
      </div>
      <div class="cols">
        <div class="card"><div class="card-h"><div class="grow"><h3>Ostatnie wiadomości</h3><p>Zapytania z formularza kontaktowego</p></div><a class="b b-ghost b-sm" href="#wiadomosci">Wszystkie</a></div>
          <div class="mlist">${recent.length ? recent.map(msgItem).join('') : `<div class="empty">${ic('mail')}<p>Brak wiadomości</p></div>`}</div></div>
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card"><div class="card-h"><div class="grow"><h3>Kontrola strony</h3><p>Co działa, a co warto ustawić</p></div></div>
            <div class="checks">${checks.map(([ok, t, d, link], i) => `<div class="chk" ${i === 5 ? 'id="chkDirty"' : ''}><span class="ci ${ok ? 'ok' : 'warn'}">${ic(ok ? 'check' : 'info')}</span><div><b>${esc(t)}</b><small>${esc(d)}</small></div>${!ok && link ? `<a href="#${link}">Ustaw</a>` : ''}${i === 5 && !ok ? '<button class="lnk" id="dashPub">Opublikuj</button>' : ''}</div>`).join('')}</div></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Szybkie akcje</h3></div></div>
            <div class="quick"><button id="qaAdd">${ic('plus')}Dodaj projekt</button><a href="#teksty">${ic('edit')}Edytuj teksty</a><a href="#ustawienia">${ic('phone')}Dane kontaktowe</a><a href="/" target="_blank" rel="noopener">${ic('eye')}Podgląd strony</a></div></div>
        </div>
      </div>`;
    $('#avSw').addEventListener('change', e => { s.available = e.target.checked; $('#avTxt').textContent = s.available ? 'Dostępny' : 'Zajęty'; touch(); });
    $('#qaAdd').addEventListener('click', () => { location.hash = '#portfolio'; setTimeout(() => editProject(null), 50); });
    const dp = $('#dashPub'); if (dp) dp.addEventListener('click', publish);
    $$('.mi', $('#view')).forEach(b => b.addEventListener('click', () => { st.mSel = b.dataset.id; location.hash = '#wiadomosci'; }));
  }
  function msgItem(m) {
    const stB = m.status === 'new' ? '<span class="badge new">Nowa</span>' : m.status === 'done' ? '<span class="badge ok">Zrobione</span>' : '';
    return `<button class="mi ${m.status === 'new' ? 'unread' : ''} ${st.mSel === m.id ? 'on' : ''}" data-id="${esc(m.id)}">
      <span class="r1"><b>${esc(m.name)}</b>${stB}<time>${esc(ago(m.date))}</time></span>
      <p>${esc(m.message)}</p>
      <span class="tags">${m.budget ? `<span class="badge acc">${esc(m.budget)}</span>` : ''}${m.brief ? '<span class="badge">brief</span>' : ''}${m.sample ? '<span class="badge">przykład</span>' : ''}${m.lang && m.lang !== 'pl' ? `<span class="badge">${esc(m.lang.toUpperCase())}</span>` : ''}</span>
    </button>`;
  }

  function pgMsgs() {
    const F = { all: 'Wszystkie', new: 'Nowe', read: 'Przeczytane', done: 'Zrobione' };
    const q = st.mQ.toLowerCase();
    const list = [...st.messages].sort((a, b) => b.date.localeCompare(a.date))
      .filter(m => st.mFilter === 'all' || m.status === st.mFilter)
      .filter(m => !q || [m.name, m.email, m.company, m.message, m.phone].join(' ').toLowerCase().includes(q));
    if (!st.mSel && list[0]) st.mSel = list[0].id;
    $('#view').innerHTML = `<div class="msgs">
      <div>
        <div class="search">${ic('search')}<input id="mQ" placeholder="Szukaj: imię, e-mail, treść…" value="${esc(st.mQ)}"></div>
        <div class="mfilter">${Object.entries(F).map(([k, v]) => `<button class="chip ${st.mFilter === k ? 'on' : ''}" data-f="${k}">${v} <small>${k === 'all' ? st.messages.length : st.messages.filter(m => m.status === k).length}</small></button>`).join('')}</div>
        <div class="mlist" id="mList">${list.length ? list.map(msgItem).join('') : `<div class="empty">${ic('mail')}<p>Brak wiadomości w tym widoku</p></div>`}</div>
      </div>
      <div class="card mview" id="mView"></div>
    </div>`;
    $('#mQ').addEventListener('input', e => { st.mQ = e.target.value; const pos = e.target.selectionStart; pgMsgs(); const i = $('#mQ'); i.focus(); i.setSelectionRange(pos, pos); });
    $$('.mfilter .chip').forEach(b => b.addEventListener('click', () => { st.mFilter = b.dataset.f; st.mSel = null; pgMsgs(); }));
    $$('#mList .mi').forEach(b => b.addEventListener('click', () => { st.mSel = b.dataset.id; pgMsgs(); if (innerWidth < 1180) $('#mView').scrollIntoView({ behavior: 'smooth' }); }));
    renderMsg();
  }
  function renderMsg() {
    const m = st.messages.find(x => x.id === st.mSel), v = $('#mView');
    if (!m) { v.innerHTML = `<div class="empty">${ic('mail')}<p>Wybierz wiadomość z listy</p></div>`; return; }
    if (m.status === 'new') { msgOp(m.id, 'read'); setTimeout(() => { const el = $(`.mi[data-id="${CSS.escape(m.id)}"]`); if (el) { el.classList.remove('unread'); const bd = $('.badge.new', el); if (bd) bd.remove(); } }, 0); }
    const subj = encodeURIComponent('Re: Twoje zapytanie – SienickiWeb');
    const tel = (m.phone || '').replace(/[^+\d]/g, '');
    v.innerHTML = `
      <div class="mhead"><span class="av">${esc((m.name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())}</span>
        <div class="who"><h3>${esc(m.name)}</h3><a href="mailto:${esc(m.email)}">${esc(m.email)}</a>${m.phone ? `<a href="tel:${esc(tel)}">${esc(m.phone)}</a>` : ''}</div>
        <span class="badge">${esc(fmtDate(m.date))}</span></div>
      <div class="mmeta"><div><small>Budżet</small><b>${esc(m.budget || '—')}</b></div><div><small>Firma / strona</small><b>${esc(m.company || '—')}</b></div><div><small>Język strony</small><b>${esc((m.lang || 'pl').toUpperCase())}</b></div></div>
      ${m.brief ? `<div class="mbrief"><b>Dołączony brief</b>${esc(m.brief)}</div>` : ''}
      <div class="mbody">${esc(m.message)}</div>
      <div class="macts">
        <a class="b b-acc" href="mailto:${esc(m.email)}?subject=${subj}">${ic('reply')}Odpowiedz</a>
        ${m.phone ? `<a class="b b-ghost" href="tel:${esc(tel)}">${ic('phone')}Zadzwoń</a>` : ''}
        <button class="b b-ghost" id="mCopy">${ic('copy')}Kopiuj e-mail</button>
        <button class="b b-ghost" id="mDone">${ic('check')}${m.status === 'done' ? 'Przywróć' : 'Oznacz jako zrobione'}</button>
        <button class="b b-ghost" id="mUnread">${ic('mail')}Nieprzeczytana</button>
        ${SWA.msgActions ? SWA.msgActions(m) : ''}
        <button class="b b-danger" id="mDel">${ic('trash')}Usuń</button>
      </div>`;
    $('#mCopy').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(m.email).then(() => toast('Skopiowano adres'), () => {}); });
    $('#mDone').addEventListener('click', async () => { await msgOp(m.id, m.status === 'done' ? 'read' : 'done'); pgMsgs(); toast(m.status === 'done' ? 'Oznaczono jako zrobione' : 'Przywrócono'); });
    $('#mUnread').addEventListener('click', async () => { await msgOp(m.id, 'new'); st.mSel = null; pgMsgs(); });
    $('#mDel').addEventListener('click', async () => { if (!confirm(`Usunąć wiadomość od ${m.name}?`)) return; await msgOp(m.id, 'delete'); st.mSel = null; pgMsgs(); toast('Usunięto wiadomość'); });
  }

  function pgPf() {
    const P = st.content.portfolio;
    $('#view').innerHTML = `
      <div class="card"><div class="card-h"><div class="grow"><h3>Projekty (${P.length})</h3><p>Kolejność tutaj = kolejność na stronie. Pierwszy projekt pokazuje się też w okienku na górze strony.</p></div><button class="b b-pri" id="pfAdd">${ic('plus')}Dodaj projekt</button></div>
      <div class="plist">${P.map((p, i) => {
        const d = (p.text && (p.text.pl || p.text.en) || {}).d || '';
        const langs = Object.keys(p.text || {}).filter(l => p.text[l] && p.text[l].d).length;
        return `<div class="pi ${p.hidden ? 'off' : ''}" data-i="${i}">
          <div class="ord"><button class="ib sm" data-a="up" ${i === 0 ? 'disabled' : ''} title="W górę">${ic('up')}</button><button class="ib sm" data-a="down" ${i === P.length - 1 ? 'disabled' : ''} title="W dół">${ic('down')}</button></div>
          <div class="th">${p.img ? `<img src="${esc(imgSrc(p.img))}" alt="" loading="lazy">` : ''}</div>
          <div><h4>${esc(p.name)} <span class="badge">${esc(CATS[p.cat] || p.cat)}</span>${p.hidden ? '<span class="badge warn">ukryty</span>' : ''}${langs < LANGS.length ? `<span class="badge" title="Brakujące języki pokażą wersję angielską lub polską">${langs}/${LANGS.length} jęz.</span>` : ''}</h4><p>${esc(d)}</p></div>
          <div class="pa"><button class="ib" data-a="vis" title="${p.hidden ? 'Pokaż' : 'Ukryj'}">${ic(p.hidden ? 'eyeoff' : 'eye')}</button><button class="ib" data-a="edit" title="Edytuj">${ic('edit')}</button><button class="ib" data-a="del" title="Usuń">${ic('trash')}</button></div>
        </div>`;
      }).join('')}</div></div>`;
    $('#pfAdd').addEventListener('click', () => editProject(null));
    $$('.pi').forEach(row => row.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const i = +row.dataset.i, a = b.dataset.a;
      if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [P[i], P[j]] = [P[j], P[i]]; touch(); pgPf(); }
      if (a === 'vis') { P[i].hidden = !P[i].hidden; touch(); pgPf(); toast(P[i].hidden ? 'Projekt ukryty' : 'Projekt widoczny'); }
      if (a === 'edit') editProject(i);
      if (a === 'del' && confirm(`Usunąć projekt „${P[i].name}” z portfolio?`)) { P.splice(i, 1); touch(); pgPf(); toast('Usunięto projekt'); }
    }));
  }
  const imgSrc = s => /^(data:|https?:|\/)/.test(s) ? s : '../' + s;

  function editProject(i) {
    const isNew = i == null;
    const p = isNew ? { id: 'p' + Date.now().toString(36), name: '', year: new Date().getFullYear(), cat: 'biz', url: '', live: '', img: '', w: 1600, h: 1000, imgM: '', wM: 780, hM: 1600, hl: 1, hidden: false, text: {} } : clone(st.content.portfolio[i]);
    let lang = 'pl';
    const tx = l => (p.text[l] = p.text[l] || { d: '', tags: [] });
    const M = $('#modal'), card = $('#modalCard');
    function draw() {
      const t = p.text[lang] || { d: '', tags: [] };
      const fb = !t.d && lang !== 'pl' ? ((p.text.en && p.text.en.d) ? 'Brak tłumaczenia – strona pokaże wersję angielską.' : 'Brak tłumaczenia – strona pokaże wersję polską.') : '';
      card.innerHTML = `
        <div class="mc-h"><h3>${isNew ? 'Nowy projekt' : 'Edycja: ' + esc(p.name)}</h3><button class="ib" data-x>${ic('x')}</button></div>
        <div class="mc-b">
          <div class="grid3">
            <label class="f"><span>Nazwa projektu</span><input data-k="name" value="${esc(p.name)}" placeholder="np. HS Farm" maxlength="60"></label>
            <label class="f"><span>Rok</span><input data-k="year" type="number" value="${esc(p.year)}" min="2015" max="2100"></label>
            <label class="f"><span>Kategoria</span><select data-k="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${p.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          </div>
          <div class="grid2">
            <label class="f"><span>Adres w pasku okna <small>(np. hsfarm.eu)</small></span><input data-k="url" value="${esc(p.url)}" maxlength="80"></label>
            <label class="f"><span>Link „Zobacz na żywo” <small>(opcjonalnie)</small></span><input data-k="live" type="url" value="${esc(p.live)}" placeholder="https://…"></label>
          </div>
          <div class="grid2">
            ${upBox('img', 'Zrzut strony – komputer', 'Cała strona, szer. ok. 1440–1600 px')}
            ${upBox('imgM', 'Zrzut strony – telefon', 'Cała strona w wersji mobilnej (opcjonalnie)')}
          </div>
          ${upBox('admin', 'Zrzut panelu admina', 'Opcjonalnie – na stronie pojawi się przełącznik „Strona / Panel”')}
          <div class="f"><span>Opis i tagi</span>
            <div class="ltabs">${LANGS.map(l => `<button type="button" data-l="${l.code}" class="${l.code === lang ? 'on' : ''}">${flag(l.code)}${l.code.toUpperCase()}${p.text[l.code] && p.text[l.code].d ? '<i></i>' : ''}</button>`).join('')}</div>
          </div>
          <label class="f"><span>Opis (${esc(LANGS.find(l => l.code === lang).name)})</span><textarea data-t="d" rows="3" maxlength="400" placeholder="${esc(fb || 'Krótki opis projektu – 1–2 zdania')}">${esc(t.d)}</textarea>${fb ? `<span class="ph">${esc(fb)}</span>` : ''}</label>
          <div class="f"><span>Tagi <small>– Enter dodaje tag, pierwszy jest wyróżniony na zielono</small></span><div class="tagin" id="tagin">${(t.tags || []).map((g, j) => `<span>${esc(g)}<button type="button" data-rm="${j}">${ic('x')}</button></span>`).join('')}<input id="tagIn" placeholder="Dodaj tag…" maxlength="30"></div></div>
          <label class="sw"><input type="checkbox" data-k="hidden" ${p.hidden ? 'checked' : ''}><i></i>Ukryj na stronie (zostaje w panelu)</label>
        </div>
        <div class="mc-f"><button class="b b-ghost" data-x>Anuluj</button><button class="b b-pri" id="pSave">${ic('check')}${isNew ? 'Dodaj projekt' : 'Zapisz zmiany'}</button></div>`;
      bind();
    }
    function upBox(k, title, hint) {
      const src = p[k];
      return `<label class="upl" data-up="${k}"><span class="th">${src ? `<img src="${esc(imgSrc(src))}" alt="">` : ''}</span><div><b>${title}</b><small>${src ? 'Kliknij lub upuść plik, aby zmienić' : hint}</small></div><span class="b b-ghost b-sm">${ic('upload')}${src ? 'Zmień' : 'Wybierz'}</span><input type="file" accept="image/png,image/jpeg,image/webp"></label>`;
    }
    function bind() {
      $$('[data-x]', card).forEach(b => b.addEventListener('click', close));
      $$('[data-k]', card).forEach(el => el.addEventListener('input', () => { const k = el.dataset.k; p[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value; }));
      $$('[data-k=hidden],[data-k=cat]', card).forEach(el => el.addEventListener('change', () => { p[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; }));
      $('[data-t=d]', card).addEventListener('input', e => { tx(lang).d = e.target.value; });
      $$('.ltabs button', card).forEach(b => b.addEventListener('click', () => { lang = b.dataset.l; draw(); }));
      const ti = $('#tagIn');
      ti.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ',') && ti.value.trim()) { e.preventDefault(); const t = tx(lang); t.tags = t.tags || []; t.tags.push(ti.value.trim()); draw(); $('#tagIn').focus(); } if (e.key === 'Backspace' && !ti.value && (p.text[lang] || {}).tags?.length) { tx(lang).tags.pop(); draw(); $('#tagIn').focus(); } });
      $$('[data-rm]', card).forEach(b => b.addEventListener('click', e => { e.preventDefault(); tx(lang).tags.splice(+b.dataset.rm, 1); draw(); }));
      $$('[data-up]', card).forEach(box => {
        const inp = $('input', box), k = box.dataset.up;
        const handle = async file => {
          if (!file) return;
          $('small', box).textContent = 'Wgrywanie…';
          try {
            const kind = k === 'imgM' ? 'mobile' : k === 'admin' ? 'admin' : 'desktop';
            const r = await uploadImage(file, kind, p.id);
            p[k] = r.src;
            if (k === 'img') { p.w = r.w; p.h = r.h; } if (k === 'imgM') { p.wM = r.w; p.hM = r.h; }
            draw(); toast('Zdjęcie dodane');
          } catch (err) { $('small', box).textContent = 'Błąd: ' + err.message; }
        };
        inp.addEventListener('change', () => handle(inp.files[0]));
        box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drag'); });
        box.addEventListener('dragleave', () => box.classList.remove('drag'));
        box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drag'); handle(e.dataTransfer.files[0]); });
      });
      $('#pSave').addEventListener('click', () => {
        const ti2 = $('#tagIn'); if (ti2 && ti2.value.trim()) { const t = tx(lang); t.tags = t.tags || []; t.tags.push(ti2.value.trim()); }
        if (!p.name.trim()) { toast('Podaj nazwę projektu'); $('[data-k=name]', card).focus(); return; }
        if (!p.img) { toast('Dodaj zrzut strony (komputer)'); return; }
        if (!(p.text.pl && p.text.pl.d) && !(p.text.en && p.text.en.d)) { toast('Dodaj opis przynajmniej po polsku'); return; }
        Object.keys(p.text).forEach(l => { if (!p.text[l].d && !(p.text[l].tags || []).length) delete p.text[l]; });
        if (!p.imgM) { delete p.imgM; }
        if (!p.admin) delete p.admin;
        if (isNew) st.content.portfolio.unshift(p); else st.content.portfolio[i] = p;
        SWA.log('grid', isNew ? 'Dodano projekt' : 'Zmieniono projekt', p.name);
        touch(); close(); pgPf(); toast(isNew ? 'Dodano projekt – opublikuj, aby pokazać go na stronie' : 'Zapisano zmiany projektu');
      });
    }
    function close() { M.classList.remove('open'); document.removeEventListener('keydown', onKey); }
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    draw(); M.classList.add('open'); M.scrollTop = 0;
    setTimeout(() => { const n = $('[data-k=name]', card); if (isNew && n) n.focus(); }, 60);
  }
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') $('#modal').classList.remove('open'); });

  async function uploadImage(file, kind, id) {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('dozwolone: PNG, JPG, WebP');
    if (st.mode === 'server') {
      if (file.size > 20 * 1024 * 1024) throw new Error('plik większy niż 20 MB');
      const fd = new FormData(); fd.append('file', file); fd.append('kind', kind); fd.append('id', id);
      const r = await api('upload', null, fd);
      return { src: r.path, w: r.w, h: r.h };
    }

    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('nie udało się wczytać obrazu')); im.src = url; });
    const W = kind === 'mobile' ? 480 : kind === 'admin' ? 1100 : 900;
    const scale = Math.min(1, W / img.naturalWidth);
    let w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    const maxH = kind === 'admin' ? 900 : 7000; if (h > maxH) h = maxH;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
    URL.revokeObjectURL(url);
    let src = cv.toDataURL('image/webp', .7);
    if (!src.startsWith('data:image/webp')) src = cv.toDataURL('image/jpeg', .72);
    return { src, w, h };
  }

  const SECTIONS = [
    { id: 'hero', n: 'Nagłówek', f: [['hero.badge', 'Plakietka „przyjmuję projekty”'], ['hero.t1', 'Tytuł – pierwsza linia'], ['hero.rot', 'Zmieniające się słowa w tytule', 'list'], ['hero.sub', 'Opis pod tytułem', 'area'], ['hero.cta1', 'Przycisk 1'], ['hero.cta2', 'Przycisk 2'], ['hero.p1', 'Punkt 1'], ['hero.p2', 'Punkt 2'], ['hero.p3', 'Punkt 3']] },
    { id: 'svc', n: 'Oferta', f: [['svc.title', 'Tytuł sekcji', 'html'], ['svc.lead', 'Wstęp', 'area'], ['svc.items', 'Usługi (6 kart)', 'items', { t: 'Nazwa', d: 'Opis' }], ['svc.wide', 'Ciemny pasek – tytuł'], ['svc.wideD', 'Ciemny pasek – opis', 'area']] },
    { id: 'pf', n: 'Portfolio', f: [['pf.title', 'Tytuł sekcji', 'html'], ['pf.lead', 'Wstęp', 'area']] },
    { id: 'adm', n: 'Panel admina', f: [['adm.title', 'Tytuł sekcji', 'html'], ['adm.lead', 'Wstęp', 'area'], ['adm.items', 'Funkcje (4)', 'items', { t: 'Nazwa', d: 'Opis' }]] },
    { id: 'pr', n: 'Jak pracuję', f: [['pr.title', 'Tytuł sekcji'], ['pr.lead', 'Wstęp', 'area'], ['pr.steps', 'Kroki (5)', 'items', { t: 'Krok', d: 'Opis' }]] },
    { id: 'br', n: 'Szybki brief', f: [['br.title', 'Tytuł sekcji', 'html'], ['br.lead', 'Wstęp', 'area'], ['br.k1', 'Atut 1'], ['br.k1d', 'Atut 1 – opis'], ['br.k2', 'Atut 2'], ['br.k2d', 'Atut 2 – opis']] },
    { id: 'faq', n: 'FAQ', f: [['faq.title', 'Tytuł sekcji'], ['faq.lead', 'Wstęp', 'area'], ['faq.items', 'Pytania i odpowiedzi', 'items', { q: 'Pytanie', a: 'Odpowiedź' }, true]] },
    { id: 'ct', n: 'Kontakt i stopka', f: [['ct.title', 'Tytuł sekcji kontakt'], ['ct.lead', 'Wstęp', 'area'], ['ct.i1', 'Informacja 1'], ['ct.i2', 'Informacja 2'], ['ft.tag', 'Opis w stopce', 'area'], ['ft.legal', 'Nota prawna w stopce', 'area']] },
    { id: 'seo', n: 'SEO', f: [['meta.title', 'Tytuł strony (karta przeglądarki i Google)'], ['meta.desc', 'Opis w wynikach Google', 'area']] }
  ];
  const defVal = (l, k) => { let v = C.getPath(D.i18n[l], k); if (v === undefined) v = C.getPath(D.i18n.en, k); if (v === undefined) v = C.getPath(D.i18n.pl, k); return v; };
  const curVal = (l, k) => { const o = st.content.texts[l]; return o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : defVal(l, k); };
  function setVal(l, k, v) {
    const T = st.content.texts;
    if (JSON.stringify(v) === JSON.stringify(defVal(l, k))) { if (T[l]) { delete T[l][k]; if (!Object.keys(T[l]).length) delete T[l]; } }
    else { T[l] = T[l] || {}; T[l][k] = v; }
    touch();
  }
  const changedCount = l => Object.keys(st.content.texts[l] || {}).length;

  function pgTexts() {
    const sec = SECTIONS.find(s => s.id === st.txSec), l = st.txLang;
    $('#view').innerHTML = `
      <div class="card">
        <div class="tx-top"><div class="ltabs">${LANGS.map(x => `<button data-l="${x.code}" class="${x.code === l ? 'on' : ''}">${flag(x.code)}${x.code.toUpperCase()}${changedCount(x.code) ? '<i></i>' : ''}</button>`).join('')}</div>
        <span class="hint">Edytujesz: <b>${esc(LANGS.find(x => x.code === l).name)}</b> · zmienione pola są podświetlone · <code>&lt;em&gt;</code> = kolorowe słowo w tytule</span></div>
      </div>
      <div class="tabs">${SECTIONS.map(s => `<button data-s="${s.id}" class="${s.id === sec.id ? 'on' : ''}">${s.n}</button>`).join('')}</div>
      <div class="card tx-sec" id="txSec">${sec.f.map(fieldHtml).join('')}</div>`;
    $$('.ltabs button', $('#view')).forEach(b => b.addEventListener('click', () => { st.txLang = b.dataset.l; pgTexts(); }));
    $$('.tabs button').forEach(b => b.addEventListener('click', () => { st.txSec = b.dataset.s; pgTexts(); }));
    bindFields();
  }
  function fieldHtml([k, label, type, sub, addable]) {
    const l = st.txLang, v = curVal(l, k), ch = st.content.texts[l] && Object.prototype.hasOwnProperty.call(st.content.texts[l], k);
    const head = `<span>${esc(label)}${ch ? `<button class="reset" data-reset="${k}">${ic('undo')} przywróć domyślne</button>` : ''}</span>`;
    if (type === 'list') {
      return `<div class="f ${ch ? 'changed' : ''}" data-key="${k}">${head}<div class="listed">${(v || []).map((w, i) => `<div class="li-row"><b>${i + 1}</b><label class="f"><input data-li="${i}" value="${esc(w)}"></label><button class="ib sm" data-del="${i}" title="Usuń">${ic('trash')}</button></div>`).join('')}</div><button class="b b-ghost b-sm" data-add style="align-self:flex-start">${ic('plus')}Dodaj</button></div>`;
    }
    if (type === 'items') {
      const keys = Object.keys(sub);
      return `<div class="f ${ch ? 'changed' : ''}" data-key="${k}">${head}<div class="listed">${(v || []).map((it, i) => `<div class="li-row"><b>${i + 1}</b><div class="fs">${keys.map(kk => `<label class="f"><span>${sub[kk]}</span>${kk === 'd' || kk === 'a' ? `<textarea rows="2" data-ii="${i}" data-kk="${kk}">${esc(it[kk])}</textarea>` : `<input data-ii="${i}" data-kk="${kk}" value="${esc(it[kk])}">`}</label>`).join('')}</div>${addable ? `<div style="display:flex;flex-direction:column;gap:4px"><button class="ib sm" data-mv="${i}:-1" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button><button class="ib sm" data-mv="${i}:1" ${i === v.length - 1 ? 'disabled' : ''}>${ic('down')}</button><button class="ib sm" data-del="${i}">${ic('trash')}</button></div>` : ''}</div>`).join('')}</div>${addable ? `<button class="b b-ghost b-sm" data-add style="align-self:flex-start">${ic('plus')}Dodaj pytanie</button>` : ''}</div>`;
    }
    const dv = defVal(l, k);
    const input = type === 'area' ? `<textarea data-v rows="3">${esc(v)}</textarea>` : `<input data-v value="${esc(v)}">`;
    return `<label class="f ${ch ? 'changed' : ''}" data-key="${k}">${head}${input}${ch ? `<span class="ph">Domyślnie: ${esc(String(dv).replace(/<[^>]+>/g, ''))}</span>` : ''}</label>`;
  }
  function bindFields() {
    const sec = $('#txSec'), l = st.txLang;
    const refresh = () => { const y = scrollY; pgTexts(); scrollTo(0, y); };
    $$('[data-key]', sec).forEach(box => {
      const k = box.dataset.key;
      const single = $('[data-v]', box);
      if (single) {
        single.addEventListener('input', () => { setVal(l, k, single.value); box.classList.toggle('changed', !!(st.content.texts[l] && k in st.content.texts[l])); });
        single.addEventListener('change', refresh);
      }
      $$('[data-li]', box).forEach(inp => inp.addEventListener('input', () => { const arr = clone(curVal(l, k)); arr[+inp.dataset.li] = inp.value; setVal(l, k, arr); }));
      $$('[data-ii]', box).forEach(inp => inp.addEventListener('input', () => { const arr = clone(curVal(l, k)); arr[+inp.dataset.ii][inp.dataset.kk] = inp.value; setVal(l, k, arr); }));
      $$('[data-ii],[data-li]', box).forEach(inp => inp.addEventListener('change', refresh));
      $$('[data-del]', box).forEach(b => b.addEventListener('click', e => { e.preventDefault(); const arr = clone(curVal(l, k)); if (arr.length <= 1) return toast('Musi zostać przynajmniej jeden element'); arr.splice(+b.dataset.del, 1); setVal(l, k, arr); refresh(); }));
      $$('[data-mv]', box).forEach(b => b.addEventListener('click', e => { e.preventDefault(); const [i, d] = b.dataset.mv.split(':').map(Number); const arr = clone(curVal(l, k)); [arr[i], arr[i + d]] = [arr[i + d], arr[i]]; setVal(l, k, arr); refresh(); }));
      const add = $('[data-add]', box);
      if (add) add.addEventListener('click', e => { e.preventDefault(); const arr = clone(curVal(l, k)); arr.push(typeof arr[0] === 'string' ? '' : Object.fromEntries(Object.keys(arr[0]).map(x => [x, '']))); setVal(l, k, arr); refresh(); });
      const rs = $('[data-reset]', box);
      if (rs) rs.addEventListener('click', e => { e.preventDefault(); setVal(l, k, defVal(l, k)); refresh(); toast('Przywrócono domyślny tekst'); });
    });
  }

  function pgSet() {
    const s = st.content.settings;
    $('#view').innerHTML = `
      <div class="cols">
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card"><div class="card-h"><div class="grow"><h3>Dane kontaktowe</h3><p>Pokazują się w sekcji Kontakt, w stopce i w oknie po wysłaniu formularza</p></div></div>
            <div class="grid2"><label class="f"><span>E-mail</span><input data-s="email" type="email" value="${esc(s.email)}"></label><label class="f"><span>Telefon</span><input data-s="phone" value="${esc(s.phone)}"></label></div>
            <label class="f" style="margin-top:14px"><span>Imię i nazwisko (administrator danych)</span><input data-s="owner" value="${esc(s.owner || '')}"></label></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Dostępność</h3><p>Plakietka w nagłówku strony</p></div></div>
            <label class="sw"><input type="checkbox" data-s="available" ${s.available ? 'checked' : ''}><i></i><span id="avL">${s.available ? 'Dostępny – przyjmuję nowe projekty' : 'Zajęty – pokaże się pomarańczowa plakietka'}</span></label>
            <p class="hint" style="margin-top:10px">Tekst obok plakietki zmienisz w <a href="#teksty" style="color:var(--acc);font-weight:700">Teksty → Nagłówek</a>.</p></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Budżet w formularzu</h3><p>Progi w zł – z nich powstają przyciski, np. „do 500 zł”, „500 – 800 zł”, „powyżej 1000 zł”</p></div></div>
            <div class="listed" id="budList">${s.budget.map((b, i) => `<div class="li-row"><b>${i + 1}</b><label class="f"><input type="number" min="1" step="50" data-b="${i}" value="${b}"></label><button class="ib sm" data-bdel="${i}">${ic('trash')}</button></div>`).join('')}</div>
            <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="b b-ghost b-sm" id="budAdd">${ic('plus')}Dodaj próg</button><span class="hint" id="budPrev"></span></div></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Liczniki w sekcji „Jak pracuję”</h3><p>Liczba projektów liczy się sama z portfolio</p></div></div>
            <div class="grid2"><label class="f"><span>Produktów w największym katalogu</span><input type="number" data-stat="products" value="${esc(s.stats.products)}"></label><label class="f"><span>Godzin na odpowiedź</span><input type="number" data-stat="hours" value="${esc(s.stats.hours)}"></label></div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card"><div class="card-h"><div class="grow"><h3>Formularz kontaktowy</h3><p>Jak wysyłane są wiadomości</p></div></div>
            <label class="f"><span>Sposób wysyłki</span><select data-s="endpoint"><option value="" ${!s.endpoint ? 'selected' : ''}>Otwórz pocztę klienta (bez serwera)</option><option value="contact.php" ${s.endpoint === 'contact.php' ? 'selected' : ''}>Wysyłka przez serwer – contact.php (zalecane)</option></select></label>
            <p class="hint" style="margin:10px 0 14px">Przy wysyłce przez serwer wiadomości trafiają na Twój e-mail i do zakładki <b>Wiadomości</b> w panelu.</p>
            <label class="f"><span>Cloudflare Turnstile – klucz witryny <small>(opcjonalnie)</small></span><input data-s="turnstileKey" value="${esc(s.turnstileKey)}" placeholder="0x4AAAAAAA…"></label>
            <p class="hint" style="margin-top:8px">Klucz tajny wpisuje się w pliku <code>contact.php</code> na serwerze.</p></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Bezpieczeństwo</h3><p>Hasło do panelu</p></div>${ic('key')}</div>
            ${st.mode === 'demo' ? '<p class="hint">W trybie podglądu nie ma hasła. Po wgraniu na hosting przy pierwszym wejściu do panelu ustawisz własne hasło.</p>' : `
            <div class="grid2"><label class="f"><span>Obecne hasło</span><input type="password" id="pOld" autocomplete="current-password"></label><label class="f"><span>Nowe hasło (min. 10 znaków)</span><input type="password" id="pNew" autocomplete="new-password"></label></div>
            <button class="b b-ghost b-sm" id="pSet" style="margin-top:12px">${ic('key')}Zmień hasło</button>`}</div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Kopia zapasowa</h3><p>Cała zawartość strony jako tekst JSON</p></div></div>
            <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="b b-ghost b-sm" id="exp">${ic('copy')}Kopiuj kopię</button><button class="b b-ghost b-sm" id="imp">${ic('upload')}Wczytaj kopię</button><button class="b b-danger b-sm" id="rst">${ic('undo')}Przywróć wszystko do domyślnych</button></div>
            <label class="f" id="impBox" hidden style="margin-top:12px"><span>Wklej kopię i kliknij „Wczytaj”</span><textarea id="impTxt" rows="5"></textarea><button class="b b-pri b-sm" id="impGo" style="align-self:flex-start;margin-top:8px">Wczytaj</button></label></div>
        </div>
      </div>`;
    const v = $('#view');
    $$('[data-s]', v).forEach(el => el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => {
      s[el.dataset.s] = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (el.dataset.s === 'available') $('#avL').textContent = el.checked ? 'Dostępny – przyjmuję nowe projekty' : 'Zajęty – pokaże się pomarańczowa plakietka';
      touch();
    }));
    $$('[data-stat]', v).forEach(el => el.addEventListener('input', () => { s.stats[el.dataset.stat] = Math.max(0, +el.value || 0); touch(); }));
    const budPrev = () => { const B = [...s.budget].sort((a, b) => a - b); const L = ['do ' + B[0] + ' zł']; for (let i = 0; i < B.length - 1; i++) L.push(B[i] + ' – ' + B[i + 1] + ' zł'); L.push('powyżej ' + B[B.length - 1] + ' zł'); $('#budPrev').textContent = 'Podgląd: ' + L.join(' · '); };
    budPrev();
    $$('[data-b]', v).forEach(el => el.addEventListener('input', () => { s.budget[+el.dataset.b] = Math.max(1, +el.value || 1); budPrev(); touch(); }));
    $$('[data-b]', v).forEach(el => el.addEventListener('change', () => { s.budget.sort((a, b) => a - b); pgSet(); }));
    $$('[data-bdel]', v).forEach(b => b.addEventListener('click', () => { if (s.budget.length <= 1) return toast('Zostaw przynajmniej jeden próg'); s.budget.splice(+b.dataset.bdel, 1); touch(); pgSet(); }));
    $('#budAdd').addEventListener('click', () => { s.budget.push((s.budget[s.budget.length - 1] || 500) + 500); touch(); pgSet(); });
    $('#exp').addEventListener('click', () => { const t = JSON.stringify(st.content, null, 2); navigator.clipboard ? navigator.clipboard.writeText(t).then(() => toast('Skopiowano kopię zapasową'), () => toast('Nie udało się skopiować')) : 0; });
    $('#imp').addEventListener('click', () => { $('#impBox').hidden = !$('#impBox').hidden; });
    $('#impGo').addEventListener('click', e => { e.preventDefault(); try { st.content = normalize(JSON.parse($('#impTxt').value)); touch(); pgSet(); toast('Wczytano kopię – opublikuj, aby zastosować'); } catch (err) { toast('To nie jest poprawna kopia (JSON)'); } });
    $('#rst').addEventListener('click', () => { if (!confirm('Przywrócić wszystkie teksty, portfolio i ustawienia do wersji domyślnej? Zmiana będzie widoczna po publikacji.')) return; st.content = blank(); touch(); pgSet(); toast('Przywrócono domyślne – kliknij Opublikuj'); });
    const ps = $('#pSet');
    if (ps) ps.addEventListener('click', async () => {
      try { await api('password', { old: $('#pOld').value, pass: $('#pNew').value }); toast('Hasło zmienione'); $('#pOld').value = $('#pNew').value = ''; }
      catch (e) { toast(e.message === 'weak' ? 'Nowe hasło musi mieć min. 10 znaków' : 'Nieprawidłowe obecne hasło'); }
    });
  }

  function pgHist() {
    const H = st.history;
    $('#view').innerHTML = `<div class="card"><div class="card-h"><div class="grow"><h3>Opublikowane wersje</h3><p>Ostatnie ${st.mode === 'demo' ? 15 : 30} publikacji. „Wczytaj” przenosi wersję do edycji – potem ją opublikuj.</p></div></div>
      <div class="hist">${H.length ? H.map((h, i) => `<div class="hrow"><span class="hi">${ic(i === 0 ? 'rocket' : 'clock')}</span><div><b>${esc(h.label || 'Publikacja')}</b>${i === 0 ? ' <span class="badge ok">aktualna</span>' : ''}<small>${esc(new Date(h.date).toLocaleString('pl-PL'))}</small></div>${i > 0 ? `<button class="b b-ghost b-sm" data-h="${esc(h.id)}">${ic('undo')}Wczytaj</button>` : ''}</div>`).join('') : `<div class="empty">${ic('clock')}<p>Jeszcze nic nie opublikowano. Każda publikacja pojawi się tutaj.</p></div>`}</div></div>`;
    $$('[data-h]').forEach(b => b.addEventListener('click', async () => {
      if (isDirty() && !confirm('Nieopublikowane zmiany zostaną zastąpione. Kontynuować?')) return;
      let h = H.find(x => x.id === b.dataset.h);
      if (st.mode === 'server' && !h.content) { const r = await api('version&id=' + encodeURIComponent(h.id)); h = Object.assign({}, h, { content: r.content }); }
      st.content = normalize(clone(h.content)); touch(); toast('Wczytano wersję – kliknij Opublikuj, aby ją przywrócić');
    }));
  }

  const DS = {
    cache: {},
    async get(key, def) {
      if (key in this.cache) return this.cache[key];
      let v = null;
      if (st.mode === 'demo') v = ls.get('sw_demo_' + key, null);
      else { try { v = (await api('data&key=' + key)).value; } catch (e) { v = null; } }
      this.cache[key] = v == null ? clone(def) : v;
      return this.cache[key];
    },
    async set(key, v) {
      this.cache[key] = v;
      if (st.mode === 'demo') { if (!ls.set('sw_demo_' + key, v)) toast('Za mało miejsca w przeglądarce'); }
      else { try { await api('data&key=' + key, { value: v }); } catch (e) { toast('Błąd zapisu: ' + e.message); } }
    }
  };
  window.SWA = Object.assign(window.SWA || {}, {
    st, $, $$, esc, ic, toast, ls, api, clone, touch, renderNav, renderPage, isDirty, publish, msgOp, LANGS, D, C, CATS, imgSrc, fmtDate, ago, DS,
    pages: {}, badges: {}, onEnter: [], base: PAGEFN,
    async log(icon, text, detail) {
      const L = await DS.get('log', []);
      L.unshift({ t: new Date().toISOString(), i: icon, x: text, d: detail || '' });
      L.length = Math.min(L.length, 400);
      DS.set('log', L);
    },
    openMsg(id) { st.mSel = id; location.hash = '#wiadomosci'; if (st.page === 'wiadomosci') renderPage(); },
    editProject, boot
  });
})();
