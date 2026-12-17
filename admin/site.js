
(() => {
  const A = window.SWA, { $, $$, esc, ic, st, toast, DS } = A, X = window.SWC, nf = X.nf;
  const B = () => A.biz;
  const sDef = () => {
    const s = st.content.settings;
    s.sections = Object.assign({ oferta: true, portfolio: true, panel: true, proces: true, brief: true, faq: true }, s.sections || {});
    s.announce = Object.assign({ on: false, text: {}, link: '', tone: 'acc' }, s.announce || {});
    s.maintenance = Object.assign({ on: false, text: {} }, s.maintenance || {});
    if (!s.defaultTheme) s.defaultTheme = 'light';
    if (s.analytics === undefined) s.analytics = true;
    return s;
  };

  async function pgDash() {
    const s = sDef(), b = B();
    const view = $('#view');
    view.innerHTML = `<div class="card"><div class="empty">${ic('home')}<p>Wczytuję…</p></div></div>`;
    let stat = null, prev = null;
    try {
      const r = await A.statsLoad(60), cut = new Date(r.to.getTime() - 29 * 864e5);
      stat = A.statsCompute(r.ev, cut, r.to);
      prev = A.statsCompute(r.ev, r.from, new Date(cut.getTime() - 864e5));
    } catch (e) {}
    if (st.page !== 'pulpit') return;
    const unread = st.messages.filter(m => m.status === 'new');
    const fin = b.fin, y = new Date().getFullYear(), q = Math.floor(new Date().getMonth() / 3) + 1;
    const qSum = fin.entries.filter(e => +e.date.slice(0, 4) === y && b.qOf(e.date) === q).reduce((a, e) => a + +e.amount, 0), lim = +fin.limit || 10813.5, lp = qSum / lim * 100;
    const open = b.crm.clients.filter(c => !['won', 'lost'].includes(c.stage));
    const todo = b.tasks.filter(t => !t.done && t.due && b.daysTo(t.due) <= 0);
    const follow = open.filter(c => c.next && c.next.date && b.daysTo(c.next.date) <= 1);
    const v7 = stat ? stat.ser.visitors.slice(-7).reduce((a, x) => a + x, 0) : 0, v7p = stat ? stat.ser.visitors.slice(-14, -7).reduce((a, x) => a + x, 0) : 0;
    const d7 = v7p ? (v7 - v7p) / v7p * 100 : 0;
    const log = (await DS.get('log', [])).slice(0, 7);
    const sample = A.statsSample();
    const checks = [
      [!!s.email && !!s.phone, 'Dane kontaktowe', s.email && s.phone ? 'E-mail i telefon ustawione' : 'Uzupełnij e-mail i telefon', 'ustawienia'],
      [!!s.endpoint, 'Wysyłka formularza', s.endpoint ? 'Przez serwer – wiadomości trafiają do panelu' : 'Formularz otwiera pocztę klienta – po wgraniu włącz contact.php', 'ustawienia'],
      [s.analytics !== false, 'Statystyki', s.analytics !== false ? 'Zbierane bez ciasteczek' : 'Wyłączone', 'wyglad'],
      [!s.maintenance.on, 'Przerwa techniczna', s.maintenance.on ? 'WŁĄCZONA – odwiedzający nie widzą strony!' : 'Wyłączona – strona działa normalnie', 'wyglad'],
      [!A.isDirty(), 'Publikacja', A.isDirty() ? 'Masz nieopublikowane zmiany' : 'Wszystko opublikowane', null]
    ];
    view.innerHTML = `
      <div class="hello"><div><h2>${greet()}, Patryk 👋</h2><p>${esc(new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${unread.length ? `<b>${unread.length}</b> ${unread.length === 1 ? 'nowa wiadomość' : 'nowe wiadomości'}` : 'brak nowych wiadomości'}${todo.length ? ` · <b>${todo.length}</b> ${todo.length === 1 ? 'zadanie na dziś' : 'zadań na dziś'}` : ''}</p></div>
        <label class="sw avail"><input type="checkbox" id="avSw" ${s.available ? 'checked' : ''}><i></i><span id="avTxt">${s.available ? 'Dostępny – przyjmuję projekty' : 'Zajęty'}</span></label></div>
      <div class="kpis k5">
        <a class="kpi kc" href="#statystyki"><span class="kt">${ic('users')}Odwiedzający (7 dni)</span><b>${nf(v7)}</b>${v7p ? `<span class="dl ${d7 >= 0 ? 'up' : 'down'}">${d7 >= 0 ? '▲' : '▼'} ${nf(Math.abs(d7), 0)}%</span>` : ''}${stat ? X.spark(stat.ser.visitors.slice(-14)) : ''}</a>
        <a class="kpi kc" href="#wiadomosci"><span class="kt">${ic('mail')}Wiadomości</span><b>${unread.length}</b><span class="dl">nowych · ${st.messages.length} łącznie</span></a>
        <a class="kpi kc" href="#finanse"><span class="kt">${ic('wallet')}Przychód Q${q}</span><b>${b.zl(qSum)}</b><div class="mini lim ${lp > 100 ? 'over' : lp > 80 ? 'near' : ''}"><i style="width:${Math.min(100, lp)}%"></i></div><span class="dl">${nf(lp, 0)}% limitu ${b.zl(lim)}</span></a>
        <a class="kpi kc" href="#klienci"><span class="kt">${ic('users')}Otwarte szanse</span><b>${open.length}</b><span class="dl">${b.zl(open.reduce((a, c) => a + (+c.value || 0), 0))} w lejku</span></a>
        <a class="kpi kc" href="#zadania"><span class="kt">${ic('tasks')}Zadania</span><b>${todo.length}</b><span class="dl ${todo.some(t => b.daysTo(t.due) < 0) ? 'down' : ''}">na dziś i zaległe</span></a>
      </div>
      <div class="cols">
        <div class="card"><div class="card-h"><div class="grow"><h3>Ruch na stronie – 30 dni</h3><p>${sample ? '<span class="badge warn">dane przykładowe</span> ' : ''}${stat ? `${nf(stat.totals.visits)} wizyt · ${nf(stat.totals.conv)} zapytań · konwersja ${nf(stat.totals.cr, 1)}%` : ''}</p></div><a class="b b-ghost b-sm" href="#statystyki">Szczegóły</a></div><div class="fig" id="dChart"></div>
          ${stat ? `<div class="dash-src">${stat.sources.slice(0, 4).map(x => `<span><b>${nf(x.value / Math.max(1, stat.totals.visits) * 100, 0)}%</b>${esc(x.label)}</span>`).join('')}</div>` : ''}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Do zrobienia</h3><p>Zadania i kontakty z klientami</p></div><a class="b b-ghost b-sm" href="#zadania">Wszystkie</a></div>
          <div class="todo">${[...todo.map(t => ({ k: 't', id: t.id, title: t.title, d: t.due })), ...follow.map(c => ({ k: 'c', id: c.id, title: (c.next.text || 'Kontakt') + ' – ' + c.name, d: c.next.date }))].sort((a, b2) => a.d.localeCompare(b2.d)).slice(0, 7).map(x => { const d = b.daysTo(x.d); return `<button class="todo-i" data-k="${x.k}" data-id="${x.id}"><span class="ci ${d < 0 ? 'bad' : d === 0 ? 'warn' : 'ok'}">${ic(x.k === 't' ? 'tasks' : 'users')}</span><div><b>${esc(x.title)}</b><small>${d < 0 ? 'zaległe ' + -d + ' d' : d === 0 ? 'dziś' : 'jutro'}</small></div></button>`; }).join('') || `<div class="empty">${ic('check')}<p>Nic pilnego. Dobra robota!</p></div>`}</div></div>
      </div>
      <div class="g3">
        <div class="card"><div class="card-h"><div class="grow"><h3>Ostatnie wiadomości</h3></div><a class="b b-ghost b-sm" href="#wiadomosci">Skrzynka</a></div>
          <div class="mlist">${[...st.messages].sort((a, b2) => b2.date.localeCompare(a.date)).slice(0, 3).map(m => `<button class="mi ${m.status === 'new' ? 'unread' : ''}" data-msg="${esc(m.id)}"><span class="r1"><b>${esc(m.name)}</b><time>${esc(A.ago(m.date))}</time></span><p>${esc(m.message)}</p></button>`).join('') || `<div class="empty">${ic('mail')}<p>Brak wiadomości</p></div>`}</div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Lejek sprzedaży</h3></div><a class="b b-ghost b-sm" href="#klienci">Klienci</a></div>
          ${X.bars(b.STAGES.map(([id, n, col]) => ({ label: n, value: b.crm.clients.filter(c => c.stage === id).length, icon: `<i class="sq" style="background:${col}"></i>` })), { pct: false, empty: 'Brak klientów' })}</div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Kontrola strony</h3></div></div>
          <div class="checks">${checks.map(([ok, t, d, link]) => `<div class="chk"><span class="ci ${ok ? 'ok' : 'warn'}">${ic(ok ? 'check' : 'info')}</span><div><b>${esc(t)}</b><small>${esc(d)}</small></div>${!ok && link ? `<a href="#${link}">Ustaw</a>` : ''}${!ok && !link ? '<button class="lnk" id="dashPub">Opublikuj</button>' : ''}</div>`).join('')}</div></div>
      </div>
      <div class="cols">
        <div class="card"><div class="card-h"><div class="grow"><h3>Ostatnia aktywność</h3></div><a class="b b-ghost b-sm" href="#dziennik">Dziennik</a></div>
          <div class="hist">${log.map(l => `<div class="hrow"><span class="hi">${ic(l.i || 'info')}</span><div><b>${esc(l.x)}</b><small>${esc(l.d)}${l.d ? ' · ' : ''}${esc(A.ago(l.t))}</small></div></div>`).join('') || `<div class="empty">${ic('list')}<p>Tu pojawią się Twoje działania w panelu</p></div>`}</div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Szybkie akcje</h3><p>albo naciśnij <kbd>Ctrl K</kbd></p></div></div>
          <div class="quick">${[['qc', 'users', 'Nowy klient'], ['qq', 'doc', 'Nowa wycena'], ['qf', 'wallet', 'Dodaj sprzedaż'], ['qt', 'tasks', 'Nowe zadanie'], ['qp', 'grid', 'Dodaj projekt'], ['qa', 'layout', 'Pasek ogłoszeń']].map(([id, i, n]) => `<button data-q="${id}">${ic(i)}${n}</button>`).join('')}</div></div>
      </div>`;
    if (stat) X.line($('#dChart'), { labels: stat.ser.visitors.map((_, i) => new Date(Date.now() - (29 - i) * 864e5).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })), series: [{ name: 'Odwiedzający', data: stat.ser.visitors, area: true }, { name: 'Zapytania', data: stat.ser.conv, color: '#10b981' }] });
    $('#avSw').addEventListener('change', e => { s.available = e.target.checked; $('#avTxt').textContent = s.available ? 'Dostępny – przyjmuję projekty' : 'Zajęty'; A.touch(); A.log('clock', s.available ? 'Status: dostępny' : 'Status: zajęty'); });
    $$('[data-msg]').forEach(x => x.addEventListener('click', () => A.openMsg(x.dataset.msg)));
    $$('.todo-i').forEach(x => x.addEventListener('click', () => x.dataset.k === 't' ? b.editTask(x.dataset.id) : b.editClient(x.dataset.id)));
    $$('[data-q]').forEach(x => x.addEventListener('click', () => quick(x.dataset.q)));
    const dp = $('#dashPub'); if (dp) dp.addEventListener('click', A.publish);
  }
  const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Dobranoc' : h < 12 ? 'Dzień dobry' : h < 18 ? 'Cześć' : 'Dobry wieczór'; };
  function quick(k) {
    const b = B();
    ({ qc: () => b.editClient(null), qq: () => b.editQuote(null), qf: () => b.editIncome(null), qt: () => b.editTask(null), qp: () => { location.hash = '#portfolio'; setTimeout(() => A.editProject(null), 60); }, qa: () => { location.hash = '#wyglad'; } })[k]();
  }

  let annLang = 'pl';
  function pgLook() {
    const s = sDef();
    const SEC = [['oferta', 'Oferta'], ['portfolio', 'Portfolio'], ['panel', 'Panel admina'], ['proces', 'Jak pracuję (z licznikami)'], ['brief', 'Szybki brief'], ['faq', 'FAQ']];
    const tone = { acc: ['Niebieski', '#3b5bff', '#fff'], lime: ['Limonkowy', '#c8f65a', '#1b2300'], dark: ['Ciemny', '#0d1020', '#fff'], warn: ['Pomarańczowy', '#f59e0b', '#1a1405'] };
    const at = s.announce.text[annLang] || '';
    $('#view').innerHTML = `
      <div class="cols">
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card"><div class="card-h"><div class="grow"><h3>Pasek ogłoszeń</h3><p>Wąski pasek nad menu, np. „Promocja w grudniu: −20% na landing page”</p></div><label class="sw"><input type="checkbox" id="anOn" ${s.announce.on ? 'checked' : ''}><i></i></label></div>
            <div class="ann-prev" style="background:${tone[s.announce.tone][1]};color:${tone[s.announce.tone][2]}">${esc(at || s.announce.text.pl || 'Tu pojawi się treść ogłoszenia')}${s.announce.link ? ' →' : ''}</div>
            <div class="ltabs" style="margin:14px 0 10px">${A.LANGS.map(l => `<button data-al="${l.code}" class="${annLang === l.code ? 'on' : ''}">${window.flag(l.code)}${l.code.toUpperCase()}${s.announce.text[l.code] ? '<i></i>' : ''}</button>`).join('')}</div>
            <label class="f"><span>Treść (${esc(A.LANGS.find(l => l.code === annLang).name)})${annLang !== 'pl' ? ' <small>– puste = wersja polska</small>' : ''}</span><input id="anTxt" maxlength="140" value="${esc(at)}" placeholder="np. Wolne terminy od stycznia – zarezerwuj już teraz"></label>
            <div class="grid2" style="margin-top:12px"><label class="f"><span>Link (opcjonalnie)</span><input id="anLink" value="${esc(s.announce.link)}" placeholder="#kontakt lub https://…"></label><label class="f"><span>Kolor</span><select id="anTone">${Object.entries(tone).map(([k, v]) => `<option value="${k}" ${s.announce.tone === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Sekcje na stronie</h3><p>Ukryj sekcje, których teraz nie potrzebujesz – zostaną w panelu</p></div></div>
            <div class="sec-list">${SEC.map(([k, n]) => `<label class="sw"><input type="checkbox" data-sec="${k}" ${s.sections[k] ? 'checked' : ''}><i></i><span>${n}</span></label>`).join('')}</div>
            <p class="muted-s" style="margin-top:10px">Nagłówek i Kontakt są zawsze widoczne.</p></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card ${s.maintenance.on ? 'danger-card' : ''}"><div class="card-h"><div class="grow"><h3>Przerwa techniczna</h3><p>Odwiedzający zobaczą planszę „Strona w przebudowie” z Twoim e-mailem i telefonem. Ty po zalogowaniu do panelu widzisz normalną stronę.</p></div><label class="sw"><input type="checkbox" id="mtOn" ${s.maintenance.on ? 'checked' : ''}><i></i></label></div>
            <label class="f"><span>Komunikat (PL)</span><input id="mtTxt" value="${esc(s.maintenance.text.pl || '')}" placeholder="Strona w przebudowie – wracamy wkrótce."></label></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Domyślny motyw strony</h3><p>Co widzi nowy odwiedzający (każdy może potem przełączyć)</p></div></div>
            <div class="seg">${[['light', 'Jasny'], ['dark', 'Ciemny'], ['auto', 'Jak w systemie']].map(([k, n]) => `<button data-th="${k}" class="${s.defaultTheme === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
          <div class="card"><div class="card-h"><div class="grow"><h3>Statystyki</h3><p>Własne statystyki bez ciasteczek i bez Google Analytics</p></div></div>
            <label class="sw"><input type="checkbox" id="anaOn" ${s.analytics !== false ? 'checked' : ''}><i></i><span>Zbieraj statystyki odwiedzin</span></label>
            <label class="sw" style="margin-top:12px"><input type="checkbox" id="meOff" ${localStorage.getItem('sw_notrack') === '1' ? 'checked' : ''}><i></i><span>Nie licz moich wizyt w tej przeglądarce</span></label>
            <p class="muted-s" style="margin-top:10px">Pomijane są też boty oraz osoby z włączonym „Do Not Track” / „Global Privacy Control”.</p></div>
        </div>
      </div>`;
    const t = () => { A.touch(); };
    $('#anOn').addEventListener('change', e => { s.announce.on = e.target.checked; t(); pgLook(); });
    $('#anTxt').addEventListener('input', e => { if (e.target.value.trim()) s.announce.text[annLang] = e.target.value; else delete s.announce.text[annLang]; $('.ann-prev').textContent = e.target.value || s.announce.text.pl || 'Tu pojawi się treść ogłoszenia'; t(); });
    $('#anLink').addEventListener('input', e => { s.announce.link = e.target.value.trim(); t(); });
    $('#anTone').addEventListener('change', e => { s.announce.tone = e.target.value; t(); pgLook(); });
    $$('[data-al]').forEach(b => b.addEventListener('click', () => { annLang = b.dataset.al; pgLook(); }));
    $$('[data-sec]').forEach(c => c.addEventListener('change', () => { s.sections[c.dataset.sec] = c.checked; t(); A.log('layout', (c.checked ? 'Pokazano' : 'Ukryto') + ' sekcję', c.dataset.sec); }));
    $('#mtOn').addEventListener('change', e => { if (e.target.checked && !confirm('Włączyć przerwę techniczną? Po opublikowaniu odwiedzający nie zobaczą strony.')) { e.target.checked = false; return; } s.maintenance.on = e.target.checked; t(); A.log('info', 'Przerwa techniczna: ' + (s.maintenance.on ? 'włączona' : 'wyłączona')); pgLook(); });
    $('#mtTxt').addEventListener('input', e => { s.maintenance.text.pl = e.target.value; t(); });
    $$('[data-th]').forEach(b => b.addEventListener('click', () => { s.defaultTheme = b.dataset.th; t(); pgLook(); }));
    $('#anaOn').addEventListener('change', e => { s.analytics = e.target.checked; t(); });
    $('#meOff').addEventListener('change', e => { try { localStorage.setItem('sw_notrack', e.target.checked ? '1' : '0'); } catch (x) {} toast(e.target.checked ? 'Twoje wizyty nie będą liczone' : 'Twoje wizyty będą liczone'); });
  }

  let seoLang = 'pl', kw = '';
  function pgSeo() {
    const D = A.D.i18n, T = st.content.texts;
    const get = (l, k) => { const o = T[l]; if (o && k in o) return o[k]; let v = A.C.getPath(D[l], k); if (v === undefined) v = A.C.getPath(D.en, k); return v; };
    const title = get(seoLang, 'meta.title') || '', desc = get(seoLang, 'meta.desc') || '';
    const tl = title.length, dl = desc.length;
    const host = location.protocol.startsWith('http') && !/claude|localhost|127\.0/.test(location.hostname) ? location.hostname : 'sienickiweb.pl';
    const strip = v => (Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : Object.values(x).join(' ')).join(' ') : String(v || '')).replace(/<[^>]+>/g, '');
    const places = [['meta.title', 'Tytuł strony (Google)'], ['meta.desc', 'Opis w Google'], ['hero.t1', 'Nagłówek'], ['hero.rot', 'Słowa w nagłówku'], ['hero.sub', 'Opis pod nagłówkiem'], ['svc.title', 'Tytuł oferty'], ['svc.items', 'Usługi'], ['faq.items', 'FAQ']];
    $('#view').innerHTML = `
      <div class="card"><div class="tx-top"><div class="ltabs">${A.LANGS.map(l => `<button data-sl="${l.code}" class="${seoLang === l.code ? 'on' : ''}">${window.flag(l.code)}${l.code.toUpperCase()}</button>`).join('')}</div><a class="b b-ghost b-sm" href="#teksty" id="seoEdit">${ic('edit')}Edytuj tytuł i opis</a></div></div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Podgląd w Google</h3><p>Tak może wyglądać wynik wyszukiwania</p></div></div>
          <div class="serp"><div class="serp-u"><span class="fav"><svg><use href="#logo"/></svg></span><div><b>SienickiWeb</b><small>https://${esc(host)}</small></div></div><h4>${esc(title.length > 62 ? title.slice(0, 60) + '…' : title)}</h4><p>${esc(desc.length > 160 ? desc.slice(0, 157) + '…' : desc)}</p></div>
          <div class="meter-row"><span>Tytuł: <b>${tl}</b> znaków</span><div class="mini ${tl < 30 || tl > 60 ? 'near' : ''}"><i style="width:${Math.min(100, tl / 60 * 100)}%"></i></div><small>${tl < 30 ? 'za krótki' : tl > 60 ? 'za długi – Google utnie' : 'w sam raz (30–60)'}</small></div>
          <div class="meter-row"><span>Opis: <b>${dl}</b> znaków</span><div class="mini ${dl < 70 || dl > 160 ? 'near' : ''}"><i style="width:${Math.min(100, dl / 160 * 100)}%"></i></div><small>${dl < 70 ? 'za krótki' : dl > 160 ? 'za długi – Google utnie' : 'w sam raz (70–160)'}</small></div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Podgląd przy udostępnianiu</h3><p>Facebook, Messenger, WhatsApp, LinkedIn</p></div></div>
          <div class="og"><img src="../img/og.png" alt=""><div><small>${esc(host.toUpperCase())}</small><b>${esc(title)}</b><p>${esc(desc)}</p></div></div></div>
      </div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Sprawdzenie słowa kluczowego</h3><p>Czy fraza, po której chcesz być znaleziony, jest na stronie</p></div></div>
          <div class="search" style="margin-bottom:14px">${ic('search')}<input id="kw" placeholder="np. strony internetowe Lublin" value="${esc(kw)}"></div>
          <div class="checks">${kw ? places.map(([k, n]) => { const has = strip(get(seoLang, k)).toLowerCase().includes(kw.toLowerCase()); return `<div class="chk"><span class="ci ${has ? 'ok' : 'warn'}">${ic(has ? 'check' : 'x')}</span><div><b>${n}</b><small>${has ? 'zawiera frazę' : 'brak frazy'}</small></div></div>`; }).join('') : '<p class="muted-s">Wpisz frazę, np. nazwę miasta i usługę.</p>'}</div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Lista kontrolna</h3></div></div><div class="checks" id="seoChecks"><p class="muted-s">Sprawdzam…</p></div></div>
      </div>`;
    $$('[data-sl]').forEach(b => b.addEventListener('click', () => { seoLang = b.dataset.sl; pgSeo(); }));
    $('#seoEdit').addEventListener('click', () => { A.st.txLang = seoLang; A.st.txSec = 'seo'; });
    $('#kw').addEventListener('change', e => { kw = e.target.value.trim(); pgSeo(); });
    (async () => {
      const head = async u => { try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch (e) { return false; } };
      const [sm, rb] = await Promise.all([head('../sitemap.xml'), head('../robots.txt')]);
      const https = location.protocol === 'https:';
      const items = [[tl >= 30 && tl <= 60, 'Długość tytułu', `${tl} znaków`], [dl >= 70 && dl <= 160, 'Długość opisu', `${dl} znaków`], [true, 'Obrazek do udostępniania', 'img/og.png (1200×630)'], [true, 'Ikona strony (favicon)', 'logo.svg + PNG'], [sm, 'Mapa strony', sm ? 'sitemap.xml jest dostępna' : 'brak sitemap.xml'], [rb, 'robots.txt', rb ? 'plik jest dostępny' : 'brak pliku'], [https, 'HTTPS', https ? 'połączenie szyfrowane' : 'włącz certyfikat SSL na hostingu'], [true, 'Wersja mobilna', 'strona jest responsywna'], [true, 'Szybkość', 'zdjęcia WebP, czcionki z własnego serwera']];
      const el = $('#seoChecks'); if (el) el.innerHTML = items.map(([ok, t, d]) => `<div class="chk"><span class="ci ${ok ? 'ok' : 'warn'}">${ic(ok ? 'check' : 'info')}</span><div><b>${t}</b><small>${esc(d)}</small></div></div>`).join('') + '<p class="muted-s" style="margin-top:10px">Po wgraniu dodaj stronę do Google Search Console i zgłoś sitemap.xml.</p>';
    })();
  }

  let logQ = '';
  async function pgLog() {
    const L = (await DS.get('log', [])).filter(l => !logQ || (l.x + ' ' + l.d).toLowerCase().includes(logQ.toLowerCase()));
    const byDay = {}; L.forEach(l => { const k = new Date(l.t).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }); (byDay[k] = byDay[k] || []).push(l); });
    $('#view').innerHTML = `<div class="card tb-row"><div class="search" style="margin:0;flex:1">${ic('search')}<input id="lQ" placeholder="Szukaj w dzienniku…" value="${esc(logQ)}"></div><button class="b b-danger b-sm" id="lClr">${ic('trash')}Wyczyść</button></div>
      ${Object.entries(byDay).map(([d, list]) => `<div class="card"><div class="card-h"><div class="grow"><h3>${esc(d)}</h3></div><span class="badge">${list.length}</span></div><div class="hist">${list.map(l => `<div class="hrow"><span class="hi">${ic(l.i || 'info')}</span><div><b>${esc(l.x)}</b><small>${esc(l.d)}</small></div><time class="muted-s">${esc(new Date(l.t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }))}</time></div>`).join('')}</div></div>`).join('') || `<div class="card"><div class="empty">${ic('list')}<p>Dziennik jest pusty – zapisują się tu publikacje, zmiany klientów, wycen, finansów i zadań.</p></div></div>`}`;
    $('#lQ').addEventListener('change', e => { logQ = e.target.value; pgLog(); });
    $('#lClr').addEventListener('click', async () => { if (!confirm('Wyczyścić dziennik aktywności?')) return; await DS.set('log', []); pgLog(); });
  }

  const baseSet = A.base.ustawienia;
  A.pages.ustawienia = () => {
    baseSet();
    const col = $$('#view .cols > div')[1]; if (!col) return;
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = `<div class="card-h"><div class="grow"><h3>Więcej ustawień</h3><p>Pasek ogłoszeń, sekcje, przerwa techniczna i statystyki</p></div></div><a class="b b-ghost" href="#wyglad">${ic('layout')}Wygląd i sekcje</a>`;
    col.prepend(c);
  };

  let cmdSel = 0, cmdItems = [];
  function cmdOpen() { $('#cmd').hidden = false; $('#cmdIn').value = ''; cmdRender(''); setTimeout(() => $('#cmdIn').focus(), 20); }
  function cmdClose() { $('#cmd').hidden = true; }
  function cmdRender(q) {
    const b = B(), ql = q.toLowerCase().trim(), m = s => !ql || String(s).toLowerCase().includes(ql);
    const pages = [...$$('#nav a')].map(a => ({ g: 'Strony', i: a.querySelector('use') ? a.querySelector('use').getAttribute('href').slice(3) : 'home', t: a.textContent.replace(/\d+$/, '').trim(), run: () => { location.hash = a.getAttribute('href'); } }));
    const acts = [['users', 'Nowy klient', () => b.editClient(null)], ['doc', 'Nowa wycena', () => b.editQuote(null)], ['wallet', 'Dodaj sprzedaż do ewidencji', () => b.editIncome(null)], ['tasks', 'Nowe zadanie', () => b.editTask(null)], ['grid', 'Dodaj projekt do portfolio', () => quick('qp')], ['rocket', 'Opublikuj zmiany', () => A.publish()], ['clock', 'Przełącz: dostępny / zajęty', () => { const s = st.content.settings; s.available = !s.available; A.touch(); toast(s.available ? 'Dostępny' : 'Zajęty'); A.renderPage(); }], ['eye', 'Otwórz stronę', () => window.open('/', '_blank')]].map(([i, t, run]) => ({ g: 'Akcje', i, t, run }));
    const msgs = st.messages.filter(x => ql && m(x.name + ' ' + x.email + ' ' + x.message)).slice(0, 5).map(x => ({ g: 'Wiadomości', i: 'mail', t: x.name, s: x.message.slice(0, 60), run: () => A.openMsg(x.id) }));
    const cls = b.crm.clients.filter(c => ql && m(c.name + ' ' + c.company + ' ' + c.email)).slice(0, 5).map(c => ({ g: 'Klienci', i: 'users', t: c.name, s: c.company || c.email, run: () => b.editClient(c.id) }));
    const qs = b.quotes.items.filter(q => ql && m(q.no + ' ' + q.client.name)).slice(0, 4).map(q => ({ g: 'Wyceny', i: 'doc', t: q.no, s: q.client.name + ' – ' + b.zl2(b.qTotal(q)), run: () => b.editQuote(q.id) }));
    const pr = st.content.portfolio.filter(p => ql && m(p.name + ' ' + p.url)).slice(0, 4).map((p, i) => ({ g: 'Portfolio', i: 'grid', t: p.name, s: p.url, run: () => { location.hash = '#portfolio'; setTimeout(() => A.editProject(st.content.portfolio.indexOf(p)), 60); } }));
    cmdItems = [...pages.filter(x => m(x.t)), ...acts.filter(x => m(x.t)), ...msgs, ...cls, ...qs, ...pr];
    cmdSel = Math.min(cmdSel, Math.max(0, cmdItems.length - 1));
    let g = '';
    $('#cmdList').innerHTML = cmdItems.map((x, i) => { const h = x.g !== g ? `<h6>${x.g}</h6>` : ''; g = x.g; return h + `<button class="${i === cmdSel ? 'on' : ''}" data-ci="${i}">${ic(x.i)}<span>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</span></button>`; }).join('') || '<p class="muted-s" style="padding:16px">Nic nie znaleziono</p>';
    $$('#cmdList [data-ci]').forEach(bt => bt.addEventListener('click', () => { cmdClose(); cmdItems[+bt.dataset.ci].run(); }));
  }
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !$('#app').hidden) { e.preventDefault(); $('#cmd').hidden ? cmdOpen() : cmdClose(); return; }
    if ($('#cmd').hidden) return;
    if (e.key === 'Escape') cmdClose();
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdSel = Math.min(cmdItems.length - 1, cmdSel + 1); cmdRender($('#cmdIn').value); }
    if (e.key === 'ArrowUp') { e.preventDefault(); cmdSel = Math.max(0, cmdSel - 1); cmdRender($('#cmdIn').value); }
    if (e.key === 'Enter' && cmdItems[cmdSel]) { e.preventDefault(); const it = cmdItems[cmdSel]; cmdClose(); it.run(); }
  });
  $('#cmdIn').addEventListener('input', e => { cmdSel = 0; cmdRender(e.target.value); });
  $('#cmdBtn').addEventListener('click', cmdOpen);
  $('#cmd').addEventListener('mousedown', e => { if (e.target.id === 'cmd') cmdClose(); });

  function notes() {
    const b = B(); if (!b || !b.crm) return [];
    const out = [];
    if (A.bellExtra) { try { out.push(...A.bellExtra()); } catch (e) {} }
    st.messages.filter(m => m.status === 'new' && !m.call).forEach(m => out.push({ i: 'mail', t: 'Nowa wiadomość: ' + m.name, s: A.ago(m.date), run: () => A.openMsg(m.id) }));
    b.tasks.filter(t => !t.done && t.due && b.daysTo(t.due) <= 0).forEach(t => out.push({ i: 'tasks', t: t.title, s: b.daysTo(t.due) < 0 ? 'zaległe' : 'na dziś', bad: b.daysTo(t.due) < 0, run: () => b.editTask(t.id) }));
    b.crm.clients.filter(c => !['won', 'lost'].includes(c.stage) && c.next && c.next.date && b.daysTo(c.next.date) <= 0).forEach(c => out.push({ i: 'users', t: (c.next.text || 'Kontakt') + ' – ' + c.name, s: b.daysTo(c.next.date) < 0 ? 'zaległe' : 'dziś', bad: b.daysTo(c.next.date) < 0, run: () => b.editClient(c.id) }));
    const y = new Date().getFullYear(), q = Math.floor(new Date().getMonth() / 3) + 1, sum = b.fin.entries.filter(e => +e.date.slice(0, 4) === y && b.qOf(e.date) === q).reduce((a, e) => a + +e.amount, 0);
    if (sum > b.fin.limit * .8) out.push({ i: 'wallet', t: sum > b.fin.limit ? 'Przekroczony limit przychodu!' : 'Zbliżasz się do limitu przychodu', s: nf(sum / b.fin.limit * 100, 0) + '% w Q' + q, bad: sum > b.fin.limit, run: () => { location.hash = '#finanse'; } });
    if (A.isDirty()) out.push({ i: 'rocket', t: 'Masz nieopublikowane zmiany', s: 'kliknij, aby opublikować', run: () => A.publish() });
    if (st.content && st.content.settings.maintenance && st.content.settings.maintenance.on) out.push({ i: 'info', t: 'Przerwa techniczna jest włączona', s: 'strona niewidoczna dla odwiedzających', bad: true, run: () => { location.hash = '#wyglad'; } });
    return out;
  }
  function bellRender() {
    const N = notes(); $('#bellDot').hidden = !N.length;
    document.title = (N.filter(n => n.i === 'mail' || n.i === 'calendar').length ? `(${N.filter(n => n.i === 'mail' || n.i === 'calendar').length}) ` : '') + document.title.replace(/^\(\d+\) /, '');
    $('#bellPanel').innerHTML = `<h6>Powiadomienia</h6>` + (N.map((n, i) => `<button data-n="${i}" class="${n.bad ? 'bad' : ''}">${ic(n.i)}<span>${esc(n.t)}<small>${esc(n.s)}</small></span></button>`).join('') || '<p class="muted-s" style="padding:14px">Brak powiadomień</p>');
    $$('#bellPanel [data-n]').forEach(b => b.addEventListener('click', () => { $('#bellPanel').hidden = true; N[+b.dataset.n].run(); }));
  }
  $('#bellBtn').addEventListener('click', e => { e.stopPropagation(); bellRender(); $('#bellPanel').hidden = !$('#bellPanel').hidden; });
  document.addEventListener('click', e => { if (!e.target.closest('.bellw')) $('#bellPanel').hidden = true; });
  A.onEnter.push(async () => {
    setTimeout(bellRender, 300);
    setInterval(bellRender, 30000);
    if (st.mode === 'server') setInterval(async () => {
      try {
        const r = await A.api('msgs'), before = new Set(st.messages.map(m => m.id));
        const fresh = r.messages.filter(m => !before.has(m.id));
        if (fresh.length) { st.messages = r.messages; if (A.onNewMsgs) { try { A.onNewMsgs(fresh); } catch (e) {} } A.renderNav(); bellRender(); const cl = fresh.find(m => m.call); toast(cl ? `Nowa rezerwacja rozmowy: ${cl.name}, ${cl.call.date.split('-').reverse().join('.')} ${cl.call.time}` : `Nowa wiadomość od ${fresh[0].name}`); if (st.page === 'wiadomosci' || st.page === 'pulpit' || st.page === 'rozmowy') A.renderPage(); }
      } catch (e) {}
    }, 30000);
  });
  addEventListener('hashchange', () => setTimeout(bellRender, 50));

  Object.assign(A.pages, { pulpit: pgDash, wyglad: pgLook, seo: pgSeo, dziennik: pgLog });
})();
