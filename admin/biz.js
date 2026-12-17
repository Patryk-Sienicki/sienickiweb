
(() => {
  const A = window.SWA, { $, $$, esc, ic, st, toast, DS, clone } = A, X = window.SWC, nf = X.nf;
  const zl = n => nf(n, 2).replace(/,00$/, '') + ' zł';
  const zl2 = n => nf(n, 2) + ' zł';
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dPL = s => s ? new Date(s + (s.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const daysTo = s => s ? Math.round((new Date(s + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5) : null;

  function modal(html, wide) {
    const M = $('#modal'), card = $('#modalCard');
    card.className = 'modal-card' + (wide ? ' wide' : ''); card.innerHTML = html;
    M.classList.add('open'); M.scrollTop = 0;
    const close = () => { M.classList.remove('open'); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    $$('[data-x]', card).forEach(b => b.addEventListener('click', close));
    return { card, close };
  }
  A.modal = modal;
  const val = (card, sel) => { const el = $(sel, card); return el ? el.value.trim() : ''; };

  const STAGES = [['new', 'Nowy', '#a3a8c3'], ['talk', 'W rozmowie', '#3b5bff'], ['quote', 'Wycena wysłana', '#f59e0b'], ['won', 'Wygrany', '#10b981'], ['lost', 'Przegrany', '#ef4444']];
  const SOURCES = ['Formularz na stronie', 'Telefon', 'Polecenie', 'Facebook', 'Instagram', 'Google', 'Znajomi', 'Inne'];
  const DEF_CATALOG = [
    { name: 'Strona wizytówka (jedna strona)', unit: 'szt.', price: 600 },
    { name: 'Strona firmowa (do 5 podstron)', unit: 'szt.', price: 1000 },
    { name: 'Landing page', unit: 'szt.', price: 400 },
    { name: 'Panel admina do edycji treści', unit: 'szt.', price: 300 },
    { name: 'Dodatkowa wersja językowa', unit: 'język', price: 100 },
    { name: 'Konfiguracja hostingu, domeny i poczty', unit: 'usł.', price: 100 },
    { name: 'Projekt logo', unit: 'szt.', price: 200 },
    { name: 'Opieka techniczna', unit: 'mies.', price: 50 }
  ];
  let CRM, Q, FIN, TASKS;
  A.onEnter.push(async () => {
    CRM = await DS.get('crm', { clients: st.mode === 'demo' ? sampleClients() : [] });
    Q = await DS.get('quotes', { items: [], seq: {}, catalog: DEF_CATALOG, catalogSample: true });
    FIN = await DS.get('finance', { entries: st.mode === 'demo' ? sampleFin() : [], limit: 10813.5, limitYear: 2026 });
    TASKS = await DS.get('tasks', st.mode === 'demo' ? sampleTasks() : []);
    badges();
  });
  const saveCRM = () => { DS.set('crm', CRM); badges(); };
  const saveQ = () => DS.set('quotes', Q);
  const saveFIN = () => DS.set('finance', FIN);
  const saveTASKS = () => { DS.set('tasks', TASKS); badges(); };
  function badges() {
    const od = TASKS.filter(t => !t.done && t.due && daysTo(t.due) < 0).length, due = TASKS.filter(t => !t.done && t.due && daysTo(t.due) <= 0).length;
    A.badges.zadania = due ? { n: due, warn: od > 0 } : null;
    const fol = CRM.clients.filter(c => !['won', 'lost'].includes(c.stage) && c.next && c.next.date && daysTo(c.next.date) <= 0).length;
    A.badges.klienci = fol ? { n: fol, warn: true } : null;
    A.renderNav();
  }
  function sampleClients() {
    const d = n => { const x = new Date(Date.now() + n * 864e5); return x.toISOString().slice(0, 10); };
    return [
      { id: 'c1', sample: true, name: 'Anna Nowak', company: 'Kwiaciarnia Bukiet', email: 'anna@przyklad.pl', phone: '+48 600 000 001', stage: 'talk', value: 900, source: 'Formularz na stronie', next: { date: d(0), text: 'Wysłać propozycję układu strony' }, notes: [{ t: new Date(Date.now() - 864e5).toISOString(), x: 'Chce galerię bukietów i formularz zamówień. Budżet ok. 800–1000 zł.' }], created: new Date(Date.now() - 2 * 864e5).toISOString() },
      { id: 'c2', sample: true, name: 'Jonas Becker', company: 'Becker Holz', email: 'jonas@example.de', phone: '', stage: 'quote', value: 1100, source: 'Google', next: { date: d(2), text: 'Zapytać o decyzję w sprawie wyceny' }, notes: [], created: new Date(Date.now() - 6 * 864e5).toISOString() },
      { id: 'c3', sample: true, name: 'Marek Wiśniewski', company: 'Warsztat Auto-Serwis', email: 'marek@przyklad.pl', phone: '+48 600 000 003', stage: 'new', value: 600, source: 'Instagram', next: { date: d(-1), text: 'Oddzwonić' }, notes: [], created: new Date(Date.now() - 864e5).toISOString() },
      { id: 'c4', sample: true, name: 'HS Farm', company: 'HS Farm', email: 'kontakt@example.com', phone: '', stage: 'won', value: 1000, source: 'Polecenie', next: null, notes: [{ t: new Date(Date.now() - 20 * 864e5).toISOString(), x: 'Strona oddana, 5 języków.' }], created: new Date(Date.now() - 40 * 864e5).toISOString() },
      { id: 'c5', sample: true, name: 'Piekarnia Kłos', company: 'Piekarnia Kłos', email: 'piekarnia@przyklad.pl', phone: '', stage: 'lost', value: 500, source: 'Facebook', next: null, notes: [{ t: new Date(Date.now() - 9 * 864e5).toISOString(), x: 'Wybrali gotowy kreator stron.' }], created: new Date(Date.now() - 15 * 864e5).toISOString() }
    ];
  }
  function sampleFin() {
    const y = new Date().getFullYear(), m = new Date().getMonth() + 1, d = (mm, dd) => `${y}-${String(Math.max(1, mm)).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    return [
      { id: 'f1', date: d(m - 4, 12), desc: 'Strona serwera Minecraft (przykład)', doc: '', amount: 600, paidDate: d(m - 4, 14), paidAmount: 600, clientId: '' },
      { id: 'f2', date: d(m - 2, 3), desc: 'Strona firmowa z panelem (przykład)', doc: 'R/2026/02', amount: 1000, paidDate: d(m - 2, 5), paidAmount: 1000, clientId: 'c4' },
      { id: 'f3', date: d(m - 1, 18), desc: 'Landing page (przykład)', doc: '', amount: 400, paidDate: d(m - 1, 20), paidAmount: 400, clientId: '' },
      { id: 'f4', date: d(m, 2), desc: 'Panel admina – rozbudowa (przykład)', doc: '', amount: 300, paidDate: '', paidAmount: '', clientId: '' }
    ];
  }
  function sampleTasks() {
    const d = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    return [
      { id: 't1', title: 'Oddzwonić do Marka (warsztat)', due: d(-1), prio: 'high', clientId: 'c3', done: false },
      { id: 't2', title: 'Wysłać Annie propozycję układu strony', due: d(0), prio: 'high', clientId: 'c1', done: false },
      { id: 't3', title: 'Zrobić zrzuty nowego projektu do portfolio', due: d(3), prio: 'normal', done: false },
      { id: 't4', title: 'Odnowić domenę sienickiweb.pl', due: d(20), prio: 'normal', done: false },
      { id: 't5', title: 'Wgrać stronę na hosting', due: '', prio: 'low', done: true, doneAt: new Date().toISOString() }
    ];
  }

  const K = { view: 'kanban', q: '' };
  function pgClients() {
    const C = CRM.clients, q = K.q.toLowerCase();
    const list = C.filter(c => !q || [c.name, c.company, c.email, c.phone].join(' ').toLowerCase().includes(q));
    const open = C.filter(c => !['won', 'lost'].includes(c.stage)), won = C.filter(c => c.stage === 'won'), lost = C.filter(c => c.stage === 'lost');
    const sum = a => a.reduce((s, c) => s + (+c.value || 0), 0);
    $('#view').innerHTML = `
      <div class="kpis">
        <div class="kpi"><span class="ki">${ic('users')}</span><b>${open.length}</b><span>otwartych szans · ${zl(sum(open))}</span></div>
        <div class="kpi"><span class="ki">${ic('check')}</span><b>${won.length}</b><span>wygranych · ${zl(sum(won))}</span></div>
        <div class="kpi"><span class="ki">${ic('trend')}</span><b>${won.length + lost.length ? nf(won.length / (won.length + lost.length) * 100, 0) : 0}%</b><span>skuteczność (wygrane / zamknięte)</span></div>
        <div class="kpi"><span class="ki">${ic('wallet')}</span><b>${won.length ? zl(sum(won) / won.length) : '–'}</b><span>średnia wartość zlecenia</span></div>
      </div>
      <div class="card tb-row">
        <div class="search" style="margin:0;flex:1;min-width:220px">${ic('search')}<input id="kQ" placeholder="Szukaj klienta…" value="${esc(K.q)}"></div>
        <div class="seg"><button data-v="kanban" class="${K.view === 'kanban' ? 'on' : ''}">Tablica</button><button data-v="list" class="${K.view === 'list' ? 'on' : ''}">Lista</button></div>
        <button class="b b-pri" id="kAdd">${ic('plus')}Dodaj klienta</button>
      </div>
      ${K.view === 'kanban' ? `<div class="kanban">${STAGES.map(([id, n, col]) => { const cs = list.filter(c => c.stage === id); return `<div class="kcol" data-stage="${id}"><div class="kcol-h"><i style="background:${col}"></i><b>${n}</b><span>${cs.length}</span><em>${zl(sum(cs))}</em></div><div class="kcol-b">${cs.map(card).join('') || '<p class="kempty">Przeciągnij tutaj</p>'}</div></div>`; }).join('')}</div>`
        : `<div class="card"><div class="tbl-w"><table class="tbl big"><thead><tr><th>Klient</th><th>Etap</th><th>Wartość</th><th>Następny krok</th><th>Źródło</th><th>Dodano</th></tr></thead><tbody>${list.map(c => { const sg = STAGES.find(s => s[0] === c.stage); return `<tr class="click" data-c="${c.id}"><td><b>${esc(c.name)}</b><br><small>${esc(c.company || c.email || '')}</small></td><td><span class="badge" style="background:${sg[2]}22;color:${sg[2]}">${sg[1]}</span></td><td>${zl(+c.value || 0)}</td><td>${c.next && c.next.date ? nextBadge(c.next) : '–'}</td><td>${esc(c.source || '')}</td><td>${esc(dPL((c.created || '').slice(0, 10)))}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted-s">Brak klientów</td></tr>'}</tbody></table></div></div>`}`;
    $('#kQ').addEventListener('input', e => { K.q = e.target.value; const p = e.target.selectionStart; pgClients(); const i = $('#kQ'); i.focus(); i.setSelectionRange(p, p); });
    $$('.seg button').forEach(b => b.addEventListener('click', () => { K.view = b.dataset.v; pgClients(); }));
    $('#kAdd').addEventListener('click', () => editClient(null));
    $$('[data-c]').forEach(el => el.addEventListener('click', e => { if (e.target.closest('[data-mv]')) return; editClient(el.dataset.c); }));
    $$('[data-mv]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const c = C.find(x => x.id === b.dataset.c2), i = STAGES.findIndex(s => s[0] === c.stage), j = Math.max(0, Math.min(STAGES.length - 1, i + +b.dataset.mv)); setStage(c, STAGES[j][0]); }));

    $$('.kcard').forEach(el => { el.draggable = true; el.addEventListener('dragstart', e => { e.dataTransfer.setData('text', el.dataset.c); el.classList.add('drag'); }); el.addEventListener('dragend', () => el.classList.remove('drag')); });
    $$('.kcol').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); const c = C.find(x => x.id === e.dataTransfer.getData('text')); if (c && c.stage !== col.dataset.stage) setStage(c, col.dataset.stage); });
    });
  }
  function nextBadge(n) { const d = daysTo(n.date); return `<span class="badge ${d < 0 ? 'bad' : d === 0 ? 'warn' : ''}">${ic('calendar')}${d < 0 ? 'zaległe ' + -d + ' d' : d === 0 ? 'dziś' : d === 1 ? 'jutro' : esc(dPL(n.date))}</span> <small>${esc(n.text || '')}</small>`; }
  function card(c) {
    return `<div class="kcard" data-c="${c.id}"><div class="kc-h"><b>${esc(c.name)}</b>${c.value ? `<span>${zl(+c.value)}</span>` : ''}</div>${c.company && c.company !== c.name ? `<small>${esc(c.company)}</small>` : ''}${c.next && c.next.date && !['won', 'lost'].includes(c.stage) ? `<div class="kc-n">${nextBadge(c.next)}</div>` : ''}<div class="kc-f"><span>${esc(c.source || '')}</span>${c.sample ? '<span class="badge">przykład</span>' : ''}<span class="kc-mv"><button class="ib sm" data-mv="-1" data-c2="${c.id}" title="Poprzedni etap">${ic('up')}</button><button class="ib sm" data-mv="1" data-c2="${c.id}" title="Następny etap">${ic('down')}</button></span></div></div>`;
  }
  function setStage(c, stage) {
    const prev = c.stage; c.stage = stage;
    (c.notes = c.notes || []).unshift({ t: new Date().toISOString(), x: `Etap: ${STAGES.find(s => s[0] === prev)[1]} → ${STAGES.find(s => s[0] === stage)[1]}`, sys: true });
    saveCRM(); A.log('users', 'Zmiana etapu klienta', `${c.name}: ${STAGES.find(s => s[0] === stage)[1]}`);
    if (st.page === 'klienci') pgClients();
    if (stage === 'won' && c.value) setTimeout(() => { if (confirm(`Wygrany! Dodać ${zl(+c.value)} od „${c.name}” do ewidencji sprzedaży?`)) editIncome(null, { desc: 'Wykonanie strony – ' + (c.company || c.name), amount: +c.value, clientId: c.id }); }, 120);
  }
  function editClient(id, preset) {
    const isNew = !id, c = isNew ? Object.assign({ id: uid('c'), name: '', company: '', email: '', phone: '', www: '', stage: 'new', value: '', source: 'Formularz na stronie', next: { date: '', text: '' }, notes: [], created: new Date().toISOString() }, preset || {}) : clone(CRM.clients.find(x => x.id === id));
    c.next = c.next || { date: '', text: '' };
    const msgs = st.messages.filter(m => c.email && m.email === c.email), qs = Q.items.filter(q => q.clientId === c.id), fin = FIN.entries.filter(f => f.clientId === c.id), tk = TASKS.filter(t => t.clientId === c.id && !t.done);
    const { card: M, close } = modal(`
      <div class="mc-h"><h3>${isNew ? 'Nowy klient' : esc(c.name)}</h3>${!isNew ? `<a class="b b-ghost b-sm" href="mailto:${esc(c.email)}">${ic('mail')}E-mail</a>` : ''}<button class="ib" data-x>${ic('x')}</button></div>
      <div class="mc-b">
        <div class="grid2"><label class="f"><span>Imię i nazwisko / nazwa</span><input id="cN" value="${esc(c.name)}"></label><label class="f"><span>Firma</span><input id="cCo" value="${esc(c.company)}"></label></div>
        <div class="grid3"><label class="f"><span>E-mail</span><input id="cE" type="email" value="${esc(c.email)}"></label><label class="f"><span>Telefon</span><input id="cP" value="${esc(c.phone)}"></label><label class="f"><span>Strona www</span><input id="cW" value="${esc(c.www || '')}"></label></div>
        <div class="grid3"><label class="f"><span>Etap</span><select id="cS">${STAGES.map(s => `<option value="${s[0]}" ${c.stage === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select></label><label class="f"><span>Wartość zlecenia (zł)</span><input id="cV" type="number" min="0" step="50" value="${esc(c.value)}"></label><label class="f"><span>Skąd przyszedł</span><select id="cSrc">${SOURCES.map(s => `<option ${c.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
        <div class="grid2"><label class="f"><span>Następny krok – data</span><input id="cND" type="date" value="${esc(c.next.date)}"></label><label class="f"><span>Następny krok – co zrobić</span><input id="cNT" value="${esc(c.next.text)}" placeholder="np. Zadzwonić w sprawie wyceny"></label></div>
        ${!isNew ? `<div class="linked">
          <div><b>${ic('mail')}Wiadomości (${msgs.length})</b>${msgs.map(m => `<button class="lnk" data-open-msg="${esc(m.id)}">${esc(dPL(m.date.slice(0, 10)))} – ${esc(m.message.slice(0, 50))}…</button>`).join('') || '<small>brak</small>'}</div>
          <div><b>${ic('doc')}Wyceny (${qs.length})</b>${qs.map(q => `<button class="lnk" data-open-q="${q.id}">${esc(q.no)} – ${zl(qTotal(q))}</button>`).join('') || '<small>brak</small>'}</div>
          <div><b>${ic('wallet')}Przychody (${fin.length})</b>${fin.map(f => `<small>${esc(dPL(f.date))} – ${zl2(f.amount)}</small>`).join('') || '<small>brak</small>'}</div>
          <div><b>${ic('tasks')}Zadania (${tk.length})</b>${tk.map(t => `<small>${esc(t.title)}</small>`).join('') || '<small>brak</small>'}</div>
        </div>
        <div class="f"><span>Notatki</span><div class="note-add"><textarea id="cNote" rows="2" placeholder="Dodaj notatkę z rozmowy…"></textarea><button class="b b-ghost b-sm" id="cNoteAdd">${ic('plus')}Dodaj</button></div>
          <div class="timeline">${(c.notes || []).map(n => `<div class="${n.sys ? 'sys' : ''}"><small>${esc(new Date(n.t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small><p>${esc(n.x)}</p></div>`).join('') || '<small class="muted-s">Brak notatek</small>'}</div></div>` : ''}
      </div>
      <div class="mc-f">${!isNew ? `<button class="b b-danger" id="cDel">${ic('trash')}Usuń</button><span style="flex:1"></span><button class="b b-ghost" id="cTask">${ic('tasks')}Zadanie</button><button class="b b-ghost" id="cQuote">${ic('doc')}Wycena</button>` : '<span style="flex:1"></span>'}<button class="b b-pri" id="cSave">${ic('check')}${isNew ? 'Dodaj klienta' : 'Zapisz'}</button></div>`);
    const read = () => { c.name = val(M, '#cN'); c.company = val(M, '#cCo'); c.email = val(M, '#cE'); c.phone = val(M, '#cP'); c.www = val(M, '#cW'); c.value = +val(M, '#cV') || 0; c.source = val(M, '#cSrc'); c.next = { date: val(M, '#cND'), text: val(M, '#cNT') }; return c; };
    const commit = () => {
      read(); if (!c.name) { toast('Podaj nazwę klienta'); return false; }
      const stage = val(M, '#cS');
      const i = CRM.clients.findIndex(x => x.id === c.id);
      if (i < 0) { c.stage = stage; CRM.clients.unshift(c); A.log('users', 'Dodano klienta', c.name); } else { const old = CRM.clients[i].stage; CRM.clients[i] = c; if (old !== stage) { c.stage = old; setStage(c, stage); return true; } }
      saveCRM(); return true;
    };
    $('#cSave', M).addEventListener('click', () => { if (commit()) { close(); if (st.page === 'klienci') pgClients(); toast('Zapisano klienta'); } });
    if (!isNew) {
      $('#cNoteAdd', M).addEventListener('click', () => { const t = val(M, '#cNote'); if (!t) return; read(); c.notes.unshift({ t: new Date().toISOString(), x: t }); const i = CRM.clients.findIndex(x => x.id === c.id); CRM.clients[i] = c; saveCRM(); editClient(c.id); });
      $('#cDel', M).addEventListener('click', () => { if (!confirm(`Usunąć klienta „${c.name}”?`)) return; CRM.clients = CRM.clients.filter(x => x.id !== c.id); saveCRM(); A.log('trash', 'Usunięto klienta', c.name); close(); pgClients(); });
      $('#cQuote', M).addEventListener('click', () => { if (commit()) editQuote(null, c); });
      $('#cTask', M).addEventListener('click', () => { if (commit()) editTask(null, { clientId: c.id, title: c.next.text || 'Kontakt: ' + c.name, due: c.next.date || today() }); });
      $$('[data-open-msg]', M).forEach(b => b.addEventListener('click', () => { close(); A.openMsg(b.dataset.openMsg); }));
      $$('[data-open-q]', M).forEach(b => b.addEventListener('click', () => editQuote(b.dataset.openQ)));
    }
  }

  A.msgActions = m => { const ex = CRM && CRM.clients.find(c => c.email && c.email === m.email); return ex ? `<button class="b b-ghost" data-mk-open="${ex.id}">${ic('users')}Karta klienta</button>` : `<button class="b b-ghost" data-mk="${esc(m.id)}">${ic('users')}Dodaj do klientów</button>`; };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-mk]'), o = e.target.closest('[data-mk-open]');
    if (o) editClient(o.dataset.mkOpen);
    if (a) { const m = st.messages.find(x => x.id === a.dataset.mk); if (!m) return; const B = (m.budget || '').match(/(\d[\d\s]*)\D+(\d[\d\s]*)/); editClient(null, { name: m.name, company: m.company, email: m.email, phone: m.phone, source: 'Formularz na stronie', value: B ? +B[2].replace(/\s/g, '') : '', notes: [{ t: m.date, x: 'Zapytanie: ' + m.message + (m.brief ? '\n' + m.brief : '') + (m.budget ? '\nBudżet: ' + m.budget : '') }], next: { date: today(), text: 'Odpowiedzieć na zapytanie' } }); }
  });

  const QS = { draft: ['Szkic', ''], sent: ['Wysłana', 'acc'], accepted: ['Zaakceptowana', 'ok'], rejected: ['Odrzucona', 'bad'] };
  const qSub = q => q.items.reduce((s, i) => s + (+i.qty || 0) * (+i.price || 0), 0);
  const qTotal = q => Math.round(qSub(q) * (1 - (+q.discount || 0) / 100) * 100) / 100;
  let qFilter = 'all';
  function pgQuotes() {
    const L = Q.items.filter(q => qFilter === 'all' || q.status === qFilter).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const acc = Q.items.filter(q => q.status === 'accepted'), sent = Q.items.filter(q => q.status === 'sent');
    $('#view').innerHTML = `
      <div class="kpis">
        <div class="kpi"><span class="ki">${ic('doc')}</span><b>${Q.items.length}</b><span>wycen łącznie</span></div>
        <div class="kpi"><span class="ki">${ic('send')}</span><b>${sent.length}</b><span>czeka na decyzję · ${zl(sent.reduce((s, q) => s + qTotal(q), 0))}</span></div>
        <div class="kpi"><span class="ki">${ic('check')}</span><b>${acc.length}</b><span>zaakceptowanych · ${zl(acc.reduce((s, q) => s + qTotal(q), 0))}</span></div>
        <div class="kpi"><span class="ki">${ic('trend')}</span><b>${acc.length + Q.items.filter(q => q.status === 'rejected').length ? nf(acc.length / (acc.length + Q.items.filter(q => q.status === 'rejected').length) * 100, 0) + '%' : '–'}</b><span>akceptacja wycen</span></div>
      </div>
      <div class="cols">
        <div class="card"><div class="card-h"><div class="grow"><h3>Wyceny</h3><p>Kliknij, aby edytować, wydrukować albo wysłać</p></div><button class="b b-pri" id="qAdd">${ic('plus')}Nowa wycena</button></div>
          <div class="mfilter">${[['all', 'Wszystkie'], ...Object.entries(QS).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button class="chip ${qFilter === k ? 'on' : ''}" data-qf="${k}">${n}</button>`).join('')}</div>
          <div class="tbl-w"><table class="tbl big"><thead><tr><th>Numer</th><th>Klient</th><th>Data</th><th>Wartość</th><th>Status</th></tr></thead><tbody>${L.map(q => `<tr class="click" data-q="${q.id}"><td><b>${esc(q.no)}</b></td><td>${esc(q.client.name)}<br><small>${esc(q.client.company || '')}</small></td><td>${esc(dPL(q.date))}</td><td><b>${zl2(qTotal(q))}</b></td><td><span class="badge ${QS[q.status][1]}">${QS[q.status][0]}</span></td></tr>`).join('') || `<tr><td colspan="5"><div class="empty">${ic('doc')}<p>Brak wycen. Utwórz pierwszą – możesz też z karty klienta.</p></div></td></tr>`}</tbody></table></div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Cennik usług</h3><p>Gotowe pozycje do szybkiego dodawania w wycenach</p></div></div>
          ${Q.catalogSample ? '<p class="warn-note">Ceny poniżej są przykładowe – zmień je na swoje.</p>' : ''}
          <div class="listed" id="catList">${Q.catalog.map((c, i) => `<div class="li-row cat"><b>${i + 1}</b><div class="fs"><label class="f"><input data-cn="${i}" value="${esc(c.name)}"></label><div class="grid2 tight"><label class="f"><input data-cp="${i}" type="number" min="0" step="10" value="${c.price}"></label><label class="f"><input data-cu="${i}" value="${esc(c.unit)}" placeholder="jedn."></label></div></div><button class="ib sm" data-cd="${i}">${ic('trash')}</button></div>`).join('')}</div>
          <button class="b b-ghost b-sm" id="catAdd" style="margin-top:10px">${ic('plus')}Dodaj pozycję</button></div>
      </div>`;
    $('#qAdd').addEventListener('click', () => editQuote(null));
    $$('[data-qf]').forEach(b => b.addEventListener('click', () => { qFilter = b.dataset.qf; pgQuotes(); }));
    $$('[data-q]').forEach(r => r.addEventListener('click', () => editQuote(r.dataset.q)));
    const upd = () => { Q.catalogSample = false; saveQ(); };
    $$('[data-cn]').forEach(i => i.addEventListener('input', () => { Q.catalog[+i.dataset.cn].name = i.value; upd(); }));
    $$('[data-cp]').forEach(i => i.addEventListener('input', () => { Q.catalog[+i.dataset.cp].price = +i.value || 0; upd(); }));
    $$('[data-cu]').forEach(i => i.addEventListener('input', () => { Q.catalog[+i.dataset.cu].unit = i.value; upd(); }));
    $$('[data-cd]').forEach(b => b.addEventListener('click', () => { Q.catalog.splice(+b.dataset.cd, 1); upd(); pgQuotes(); }));
    $('#catAdd').addEventListener('click', () => { Q.catalog.push({ name: 'Nowa usługa', unit: 'szt.', price: 0 }); upd(); pgQuotes(); });
  }
  function nextNo() { const d = new Date(), y = d.getFullYear(); Q.seq[y] = (Q.seq[y] || 0) + 1; return `W/${y}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(Q.seq[y]).padStart(3, '0')}`; }
  function editQuote(id, client) {
    const isNew = !id, s = st.content.settings;
    const q = isNew ? { id: uid('q'), no: '', date: today(), valid: 14, status: 'draft', clientId: client ? client.id : '', client: client ? { name: client.name, company: client.company || '', email: client.email || '', phone: client.phone || '' } : { name: '', company: '', email: '', phone: '' }, items: [{ name: '', qty: 1, unit: 'szt.', price: 0 }], discount: 0, terms: 'Płatność przelewem: 50% zaliczki przed rozpoczęciem prac, 50% po oddaniu strony.', notes: 'Czas realizacji: do 14 dni od otrzymania materiałów.' } : clone(Q.items.find(x => x.id === id));
    const draw = () => {
      const { card: M, close } = modal(`
        <div class="mc-h"><h3>${isNew ? 'Nowa wycena' : 'Wycena ' + esc(q.no)}</h3><span class="badge ${QS[q.status][1]}">${QS[q.status][0]}</span><button class="ib" data-x>${ic('x')}</button></div>
        <div class="mc-b">
          <div class="grid3"><label class="f"><span>Klient z listy</span><select id="qC"><option value="">— wpisz ręcznie —</option>${CRM.clients.map(c => `<option value="${c.id}" ${q.clientId === c.id ? 'selected' : ''}>${esc(c.name)}${c.company && c.company !== c.name ? ' – ' + esc(c.company) : ''}</option>`).join('')}</select></label><label class="f"><span>Data</span><input id="qD" type="date" value="${esc(q.date)}"></label><label class="f"><span>Ważna (dni)</span><input id="qV" type="number" min="1" value="${esc(q.valid)}"></label></div>
          <div class="grid2"><label class="f"><span>Nazwa klienta</span><input id="qCN" value="${esc(q.client.name)}"></label><label class="f"><span>Firma</span><input id="qCC" value="${esc(q.client.company)}"></label></div>
          <div class="grid2"><label class="f"><span>E-mail klienta</span><input id="qCE" value="${esc(q.client.email)}"></label><label class="f"><span>Status</span><select id="qS">${Object.entries(QS).map(([k, v]) => `<option value="${k}" ${q.status === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div>
          <div class="f"><span>Pozycje</span>
            <div class="qitems">${q.items.map((it, i) => `<div class="qi"><input data-in="${i}" value="${esc(it.name)}" placeholder="Usługa" list="qCat"><input data-iq="${i}" type="number" min="0" step="1" value="${it.qty}"><input data-iu="${i}" value="${esc(it.unit)}"><input data-ip="${i}" type="number" min="0" step="10" value="${it.price}"><b data-is="${i}">${zl2((+it.qty || 0) * (+it.price || 0))}</b><button class="ib sm" data-id="${i}">${ic('trash')}</button></div>`).join('')}
              <datalist id="qCat">${Q.catalog.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
              <div class="qi-h"><span>usługa</span><span>ilość</span><span>jedn.</span><span>cena zł</span><span>razem</span><span></span></div></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="b b-ghost b-sm" id="qAddI">${ic('plus')}Pusta pozycja</button><select id="qFromCat" class="b b-ghost b-sm"><option value="">+ z cennika…</option>${Q.catalog.map((c, i) => `<option value="${i}">${esc(c.name)} – ${zl(c.price)}</option>`).join('')}</select></div></div>
          <div class="grid2"><label class="f"><span>Rabat (%)</span><input id="qDisc" type="number" min="0" max="100" value="${esc(q.discount)}"></label><div class="qsum"><span>Suma: <b id="qSub">${zl2(qSub(q))}</b></span><span>Do zapłaty: <b id="qTot">${zl2(qTotal(q))}</b></span></div></div>
          <label class="f"><span>Warunki płatności</span><textarea id="qT" rows="2">${esc(q.terms)}</textarea></label>
          <label class="f"><span>Uwagi</span><textarea id="qN" rows="2">${esc(q.notes)}</textarea></label>
        </div>
        <div class="mc-f">${!isNew ? `<button class="b b-danger" id="qDel">${ic('trash')}</button>` : ''}<span style="flex:1"></span><button class="b b-ghost" id="qPrev">${ic('eye')}Podgląd / druk</button><button class="b b-pri" id="qSave">${ic('check')}Zapisz</button></div>`, true);
      const read = () => {
        q.date = val(M, '#qD'); q.valid = +val(M, '#qV') || 14; q.status = val(M, '#qS'); q.discount = Math.min(100, Math.max(0, +val(M, '#qDisc') || 0));
        q.clientId = val(M, '#qC'); q.client = { name: val(M, '#qCN'), company: val(M, '#qCC'), email: val(M, '#qCE'), phone: q.client.phone || '' }; q.terms = val(M, '#qT'); q.notes = val(M, '#qN');
      };
      const recalc = () => { $$('[data-is]', M).forEach(b => { const it = q.items[+b.dataset.is]; b.textContent = zl2((+it.qty || 0) * (+it.price || 0)); }); read(); $('#qSub', M).textContent = zl2(qSub(q)); $('#qTot', M).textContent = zl2(qTotal(q)); };
      $$('[data-in]', M).forEach(i => i.addEventListener('input', () => { const it = q.items[+i.dataset.in]; it.name = i.value; const cat = Q.catalog.find(c => c.name === i.value); if (cat && !+it.price) { it.price = cat.price; it.unit = cat.unit; read(); draw(); } }));
      $$('[data-iq]', M).forEach(i => i.addEventListener('input', () => { q.items[+i.dataset.iq].qty = +i.value || 0; recalc(); }));
      $$('[data-iu]', M).forEach(i => i.addEventListener('input', () => { q.items[+i.dataset.iu].unit = i.value; }));
      $$('[data-ip]', M).forEach(i => i.addEventListener('input', () => { q.items[+i.dataset.ip].price = +i.value || 0; recalc(); }));
      $$('[data-id]', M).forEach(b => b.addEventListener('click', () => { read(); q.items.splice(+b.dataset.id, 1); if (!q.items.length) q.items.push({ name: '', qty: 1, unit: 'szt.', price: 0 }); draw(); }));
      $('#qDisc', M).addEventListener('input', recalc);
      $('#qAddI', M).addEventListener('click', () => { read(); q.items.push({ name: '', qty: 1, unit: 'szt.', price: 0 }); draw(); });
      $('#qFromCat', M).addEventListener('change', e => { if (e.target.value === '') return; read(); const c = Q.catalog[+e.target.value]; const empty = q.items.findIndex(i => !i.name && !+i.price); const row = { name: c.name, qty: 1, unit: c.unit, price: c.price }; if (empty >= 0) q.items[empty] = row; else q.items.push(row); draw(); });
      $('#qC', M).addEventListener('change', e => { const c = CRM.clients.find(x => x.id === e.target.value); if (c) { read(); q.clientId = c.id; q.client = { name: c.name, company: c.company || '', email: c.email || '', phone: c.phone || '' }; draw(); } });
      const save = () => {
        read(); if (!q.client.name) { toast('Podaj klienta'); return false; }
        q.items = q.items.filter(i => i.name || +i.price);
        if (!q.items.length) { toast('Dodaj przynajmniej jedną pozycję'); q.items.push({ name: '', qty: 1, unit: 'szt.', price: 0 }); return false; }
        if (!q.no) q.no = nextNo();
        const i = Q.items.findIndex(x => x.id === q.id), old = i >= 0 ? Q.items[i].status : null;
        if (i < 0) Q.items.unshift(clone(q)); else Q.items[i] = clone(q);
        saveQ(); A.log('doc', i < 0 ? 'Utworzono wycenę' : 'Zmieniono wycenę', `${q.no} – ${q.client.name} – ${zl2(qTotal(q))}`);
        const cl = CRM.clients.find(c => c.id === q.clientId);
        if (cl && q.status === 'sent' && ['new', 'talk'].includes(cl.stage)) { cl.value = qTotal(q); setStage(cl, 'quote'); }
        if (q.status === 'accepted' && old !== 'accepted') { if (cl && cl.stage !== 'won') { cl.value = qTotal(q); cl.stage = 'quote'; setStage(cl, 'won'); } else if (!cl) setTimeout(() => { if (confirm('Dodać kwotę wyceny do ewidencji sprzedaży?')) editIncome(null, { desc: 'Wycena ' + q.no + ' – ' + q.client.name, amount: qTotal(q) }); }, 120); }
        return true;
      };
      $('#qSave', M).addEventListener('click', () => { if (save()) { close(); if (st.page === 'wyceny') pgQuotes(); toast('Zapisano wycenę ' + q.no); } });
      $('#qPrev', M).addEventListener('click', () => { if (save()) preview(q, s); });
      const del = $('#qDel', M); if (del) del.addEventListener('click', () => { if (!confirm('Usunąć wycenę ' + q.no + '?')) return; Q.items = Q.items.filter(x => x.id !== q.id); saveQ(); close(); pgQuotes(); });
    };
    draw();
  }
  function quoteText(q, s) {
    const lines = [`WYCENA ${q.no}`, `Data: ${dPL(q.date)} · ważna ${q.valid} dni`, '', `Dla: ${q.client.name}${q.client.company ? ' – ' + q.client.company : ''}`, '', ...q.items.map((i, k) => `${k + 1}. ${i.name} – ${i.qty} ${i.unit} × ${zl2(i.price)} = ${zl2(i.qty * i.price)}`), ''];
    if (+q.discount) lines.push(`Rabat: ${q.discount}%`);
    lines.push(`Do zapłaty: ${zl2(qTotal(q))}`, '', q.terms, q.notes, '', `${s.owner || 'Patryk Sienicki'} · SienickiWeb`, `${s.email} · ${s.phone}`, 'Sprzedawca zwolniony podmiotowo z VAT (art. 113 ust. 1 ustawy o VAT).');
    return lines.filter(l => l != null).join('\n');
  }
  function preview(q, s) {
    const { card: M } = modal(`
      <div class="mc-h no-print"><h3>Podgląd wyceny ${esc(q.no)}</h3><button class="ib" data-x>${ic('x')}</button></div>
      <div class="mc-b"><div class="doc" id="printDoc">
        <div class="doc-h"><div><svg class="doc-logo"><use href="#logo"/></svg><b>sienicki<span>web</span></b></div><div class="doc-no"><small>WYCENA</small><b>${esc(q.no)}</b><span>${esc(dPL(q.date))}</span></div></div>
        <div class="doc-p"><div><small>Wykonawca</small><b>${esc(s.owner || 'Patryk Sienicki')}</b><span>SienickiWeb – działalność nierejestrowana</span><span>${esc(s.email)} · ${esc(s.phone)}</span></div><div><small>Klient</small><b>${esc(q.client.name)}</b>${q.client.company ? `<span>${esc(q.client.company)}</span>` : ''}${q.client.email ? `<span>${esc(q.client.email)}</span>` : ''}</div></div>
        <table class="doc-t"><thead><tr><th>#</th><th>Usługa</th><th>Ilość</th><th>Cena</th><th>Wartość</th></tr></thead><tbody>${q.items.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.name)}</td><td>${nf(i.qty)} ${esc(i.unit)}</td><td>${zl2(i.price)}</td><td>${zl2(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
        <div class="doc-s">${+q.discount ? `<span>Suma: ${zl2(qSub(q))}</span><span>Rabat ${q.discount}%: −${zl2(qSub(q) - qTotal(q))}</span>` : ''}<b>Do zapłaty: ${zl2(qTotal(q))}</b></div>
        <div class="doc-n">${q.terms ? `<p><b>Warunki:</b> ${esc(q.terms)}</p>` : ''}${q.notes ? `<p><b>Uwagi:</b> ${esc(q.notes)}</p>` : ''}<p>Wycena ważna ${q.valid} dni od daty wystawienia. Sprzedawca zwolniony podmiotowo z VAT (art. 113 ust. 1 ustawy o VAT) – kwoty bez VAT.</p></div>
      </div></div>
      <div class="mc-f no-print"><button class="b b-ghost" id="pCopy">${ic('copy')}Kopiuj jako tekst</button><a class="b b-ghost" href="mailto:${esc(q.client.email)}?subject=${encodeURIComponent('Wycena ' + q.no + ' – SienickiWeb')}&body=${encodeURIComponent(quoteText(q, s))}">${ic('mail')}Wyślij e-mailem</a><button class="b b-pri" id="pPrint">${ic('printer')}Drukuj / PDF</button></div>`, true);
    $('#pCopy', M).addEventListener('click', () => navigator.clipboard && navigator.clipboard.writeText(quoteText(q, s)).then(() => toast('Skopiowano treść wyceny'), () => {}));
    $('#pPrint', M).addEventListener('click', () => { try { window.print(); } catch (e) { toast('Drukowanie działa po wgraniu panelu na hosting'); } });
  }

  const FS = { year: new Date().getFullYear(), q: Math.floor(new Date().getMonth() / 3) + 1 };
  const qOf = d => Math.floor((+d.slice(5, 7) - 1) / 3) + 1;
  function pgFinance() {
    const E = FIN.entries.filter(e => +e.date.slice(0, 4) === FS.year).sort((a, b) => a.date.localeCompare(b.date));
    const inQ = E.filter(e => qOf(e.date) === FS.q), qSum = inQ.reduce((s, e) => s + +e.amount, 0), lim = +FIN.limit || 10813.5;
    const p = qSum / lim * 100, left = lim - qSum;
    const months = Array(12).fill(0); E.forEach(e => months[+e.date.slice(5, 7) - 1] += +e.amount);
    const quarters = [1, 2, 3, 4].map(k => E.filter(e => qOf(e.date) === k).reduce((s, e) => s + +e.amount, 0));
    const unpaid = FIN.entries.filter(e => !e.paidDate), yearSum = E.reduce((s, e) => s + +e.amount, 0);
    const curM = new Date().getFullYear() === FS.year ? new Date().getMonth() + 1 : 12;
    let run = 0;
    $('#view').innerHTML = `
      <div class="card limit ${p > 100 ? 'over' : p > 80 ? 'near' : ''}">
        <div class="lim-top"><div><small>Limit działalności nierejestrowanej · ${FS.year}</small><h3>Q${FS.q} ${FS.year}: ${zl2(qSum)} <span>z ${zl2(lim)}</span></h3></div>
          <div class="chips">${[1, 2, 3, 4].map(k => `<button class="chip ${FS.q === k ? 'on' : ''}" data-fq="${k}">Q${k}</button>`).join('')}<select id="fY" class="b b-ghost b-sm">${[FS.year - 1, FS.year, FS.year + 1].map(y => `<option ${y === FS.year ? 'selected' : ''}>${y}</option>`).join('')}</select></div></div>
        <div class="lim-bar"><i style="width:${Math.min(100, p)}%"></i><span style="left:80%"></span></div>
        <div class="lim-info"><b>${nf(p, 1)}% limitu</b><span>${left >= 0 ? `Możesz jeszcze zarobić <b>${zl2(left)}</b> w tym kwartale.` : `<b>Limit przekroczony o ${zl2(-left)}.</b> Masz 7 dni na rejestrację firmy w CEIDG.`}</span>${p > 80 && p <= 100 ? '<span class="warn-note">Zbliżasz się do limitu – większe płatności rozważ w kolejnym kwartale (liczy się data sprzedaży).</span>' : ''}</div>
      </div>
      <div class="kpis">
        <div class="kpi"><span class="ki">${ic('wallet')}</span><b>${zl(yearSum)}</b><span>przychód w ${FS.year}</span></div>
        <div class="kpi"><span class="ki">${ic('trend')}</span><b>${zl(yearSum / curM)}</b><span>średnio na miesiąc</span></div>
        <div class="kpi"><span class="ki">${ic('clock')}</span><b>${zl(unpaid.reduce((s, e) => s + +e.amount, 0))}</b><span>niezapłacone (${unpaid.length})</span></div>
        <div class="kpi"><span class="ki">${ic('doc')}</span><b>${E.length}</b><span>sprzedaży w ${FS.year}</span></div>
      </div>
      <div class="g2">
        <div class="card"><div class="card-h"><div class="grow"><h3>Przychód w kwartałach</h3><p>Czerwona linia = limit kwartalny</p></div></div><div class="fig sm" id="fQ"></div></div>
        <div class="card"><div class="card-h"><div class="grow"><h3>Przychód w miesiącach</h3></div></div><div class="fig sm" id="fM"></div></div>
      </div>
      <div class="card"><div class="card-h"><div class="grow"><h3>Ewidencja sprzedaży – Q${FS.q} ${FS.year}</h3><p>Uproszczona ewidencja dla działalności nierejestrowanej: data, opis, kwota i suma narastająco w kwartale</p></div><button class="b b-ghost b-sm" id="fCsv">${ic('copy')}CSV</button><button class="b b-pri" id="fAdd">${ic('plus')}Dodaj sprzedaż</button></div>
        <div class="tbl-w"><table class="tbl big"><thead><tr><th>Lp.</th><th>Data sprzedaży</th><th>Opis / nr dokumentu</th><th>Kwota</th><th>Narastająco w kwartale</th><th>Zapłata</th><th></th></tr></thead><tbody>${inQ.map((e, i) => { run += +e.amount; return `<tr><td>${i + 1}</td><td>${esc(dPL(e.date))}</td><td><b>${esc(e.desc)}</b>${e.doc ? `<br><small>${esc(e.doc)}</small>` : ''}</td><td>${zl2(e.amount)}</td><td>${zl2(run)}${run > lim ? ' <span class="badge bad">ponad limit</span>' : ''}</td><td>${e.paidDate ? `<span class="badge ok">${esc(dPL(e.paidDate))}</span>` : `<button class="b b-ghost b-sm" data-paid="${e.id}">Oznacz zapłatę</button>`}</td><td><button class="ib sm" data-fe="${e.id}">${ic('edit')}</button></td></tr>`; }).join('') || `<tr><td colspan="7"><div class="empty">${ic('wallet')}<p>Brak sprzedaży w tym kwartale</p></div></td></tr>`}</tbody></table></div></div>
      <div class="card"><div class="card-h"><div class="grow"><h3>Ustawienia limitu</h3><p>Od 2026 r. limit to 225% płacy minimalnej na kwartał (przy 4806 zł = 10 813,50 zł). Zaktualizuj, gdy zmieni się płaca minimalna.</p></div></div>
        <div class="grid3"><label class="f"><span>Limit kwartalny (zł)</span><input id="fLim" type="number" step="0.01" value="${lim}"></label><label class="f"><span>Płaca minimalna (zł) – przelicz</span><input id="fMin" type="number" step="1" placeholder="np. 4806"></label><div class="f"><span>&nbsp;</span><button class="b b-ghost" id="fCalc">Przelicz × 225%</button></div></div>
        <p class="muted-s" style="margin-top:10px">To pomoc w pilnowaniu limitu, nie porada podatkowa. Przychód z działalności nierejestrowanej wykazujesz w rocznym PIT-36.</p></div>`;
    X.cols($('#fQ'), { labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: quarters, limit: lim, limitLabel: 'limit ' + zl(lim), colors: quarters.map(v => v > lim ? '#ef4444' : v > lim * .8 ? '#f59e0b' : '#3b5bff'), fmt: zl });
    X.cols($('#fM'), { labels: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'], values: months, color: '#8b5cf6', fmt: zl });
    $$('[data-fq]').forEach(b => b.addEventListener('click', () => { FS.q = +b.dataset.fq; pgFinance(); }));
    $('#fY').addEventListener('change', e => { FS.year = +e.target.value; pgFinance(); });
    $('#fAdd').addEventListener('click', () => editIncome(null));
    $$('[data-fe]').forEach(b => b.addEventListener('click', () => editIncome(b.dataset.fe)));
    $$('[data-paid]').forEach(b => b.addEventListener('click', () => { const e = FIN.entries.find(x => x.id === b.dataset.paid); e.paidDate = today(); e.paidAmount = e.amount; saveFIN(); pgFinance(); toast('Zapisano zapłatę'); }));
    $('#fLim').addEventListener('change', e => { FIN.limit = +e.target.value || 10813.5; saveFIN(); pgFinance(); });
    $('#fCalc').addEventListener('click', () => { const m = +$('#fMin').value; if (!m) return toast('Wpisz płacę minimalną'); FIN.limit = Math.round(m * 2.25 * 100) / 100; saveFIN(); pgFinance(); toast('Nowy limit: ' + zl2(FIN.limit)); });
    $('#fCsv').addEventListener('click', () => { let r = 0; const t = ['Lp;Data;Opis;Dokument;Kwota;Narastajaco;Data zaplaty;Kwota zaplaty', ...inQ.map((e, i) => { r += +e.amount; return [i + 1, e.date, e.desc, e.doc || '', String(e.amount).replace('.', ','), String(r.toFixed(2)).replace('.', ','), e.paidDate || '', e.paidAmount ? String(e.paidAmount).replace('.', ',') : ''].join(';'); })].join('\n'); navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('Skopiowano ewidencję – wklej do Excela'), () => {}); });
  }
  function editIncome(id, preset) {
    const isNew = !id, e = isNew ? Object.assign({ id: uid('f'), date: today(), desc: '', doc: '', amount: '', paidDate: '', paidAmount: '', clientId: '' }, preset || {}) : clone(FIN.entries.find(x => x.id === id));
    const { card: M, close } = modal(`
      <div class="mc-h"><h3>${isNew ? 'Nowa sprzedaż' : 'Edycja sprzedaży'}</h3><button class="ib" data-x>${ic('x')}</button></div>
      <div class="mc-b">
        <div class="grid2"><label class="f"><span>Data sprzedaży (wykonania usługi)</span><input id="eD" type="date" value="${esc(e.date)}"></label><label class="f"><span>Kwota (zł)</span><input id="eA" type="number" step="0.01" min="0" value="${esc(e.amount)}"></label></div>
        <label class="f"><span>Opis</span><input id="eDs" value="${esc(e.desc)}" placeholder="np. Strona firmowa dla …"></label>
        <div class="grid2"><label class="f"><span>Nr rachunku / faktury <small>(opcjonalnie)</small></span><input id="eDoc" value="${esc(e.doc)}"></label><label class="f"><span>Klient</span><select id="eC"><option value="">—</option>${CRM.clients.map(c => `<option value="${c.id}" ${e.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
        <div class="grid2"><label class="f"><span>Data zapłaty</span><input id="ePD" type="date" value="${esc(e.paidDate)}"></label><label class="f"><span>Kwota zapłaty</span><input id="ePA" type="number" step="0.01" value="${esc(e.paidAmount)}"></label></div>
        <p class="muted-s" id="eWarn"></p>
      </div>
      <div class="mc-f">${!isNew ? `<button class="b b-danger" id="eDel">${ic('trash')}Usuń</button>` : ''}<span style="flex:1"></span><button class="b b-pri" id="eSave">${ic('check')}Zapisz</button></div>`);
    const warn = () => { const d = val(M, '#eD'), a = +val(M, '#eA') || 0; if (!d) return; const y = +d.slice(0, 4), q = qOf(d); const s = FIN.entries.filter(x => x.id !== e.id && +x.date.slice(0, 4) === y && qOf(x.date) === q).reduce((t, x) => t + +x.amount, 0) + a; $('#eWarn', M).innerHTML = `Po dodaniu: Q${q} ${y} = <b>${zl2(s)}</b> (${nf(s / FIN.limit * 100, 1)}% limitu)${s > FIN.limit ? ' – <b style="color:var(--bad)">przekroczenie limitu!</b>' : ''}`; };
    $('#eD', M).addEventListener('input', warn); $('#eA', M).addEventListener('input', warn); warn();
    $('#eSave', M).addEventListener('click', () => {
      e.date = val(M, '#eD'); e.amount = Math.round((+val(M, '#eA') || 0) * 100) / 100; e.desc = val(M, '#eDs'); e.doc = val(M, '#eDoc'); e.clientId = val(M, '#eC'); e.paidDate = val(M, '#ePD'); e.paidAmount = +val(M, '#ePA') || (e.paidDate ? e.amount : '');
      if (!e.date || !e.amount || !e.desc) return toast('Uzupełnij datę, kwotę i opis');
      const i = FIN.entries.findIndex(x => x.id === e.id); if (i < 0) FIN.entries.push(e); else FIN.entries[i] = e;
      saveFIN(); A.log('wallet', i < 0 ? 'Dodano sprzedaż' : 'Zmieniono sprzedaż', `${e.desc} – ${zl2(e.amount)}`); close();
      if (st.page === 'finanse') { FS.year = +e.date.slice(0, 4); FS.q = qOf(e.date); pgFinance(); }
      toast('Zapisano w ewidencji');
    });
    const d = $('#eDel', M); if (d) d.addEventListener('click', () => { if (!confirm('Usunąć ten wpis z ewidencji?')) return; FIN.entries = FIN.entries.filter(x => x.id !== e.id); saveFIN(); close(); pgFinance(); });
  }

  let showDone = false;
  const PRIO = { high: ['Pilne', 'bad'], normal: ['Normalne', ''], low: ['Niskie', ''] };
  function pgTasks() {
    const open = TASKS.filter(t => !t.done), done = TASKS.filter(t => t.done);
    const grp = [['Zaległe', t => t.due && daysTo(t.due) < 0], ['Dziś', t => t.due && daysTo(t.due) === 0], ['Jutro', t => t.due && daysTo(t.due) === 1], ['W tym tygodniu', t => t.due && daysTo(t.due) > 1 && daysTo(t.due) <= 7], ['Później', t => t.due && daysTo(t.due) > 7], ['Bez terminu', t => !t.due]];
    const row = t => { const cl = CRM.clients.find(c => c.id === t.clientId); const d = daysTo(t.due); return `<div class="task ${t.done ? 'done' : ''}" data-t="${t.id}"><button class="tchk" data-tc="${t.id}">${t.done ? ic('check') : ''}</button><div class="tt"><b>${esc(t.title)}</b><small>${t.due ? `<span class="${!t.done && d < 0 ? 'bad-t' : ''}">${ic('calendar')}${esc(dPL(t.due))}</span>` : ''}${cl ? `<span>${ic('users')}${esc(cl.name)}</span>` : ''}${t.prio !== 'normal' ? `<span class="badge ${PRIO[t.prio][1]}">${PRIO[t.prio][0]}</span>` : ''}</small></div><button class="ib sm" data-te="${t.id}">${ic('edit')}</button></div>`; };
    $('#view').innerHTML = `
      <div class="card"><form class="tadd" id="tAdd"><input id="tTitle" placeholder="Nowe zadanie, np. „Wysłać wycenę do Anny”" maxlength="140"><input id="tDue" type="date" value="${today()}"><select id="tPrio"><option value="normal">Normalne</option><option value="high">Pilne</option><option value="low">Niskie</option></select><button class="b b-pri" type="submit">${ic('plus')}Dodaj</button></form></div>
      <div class="tgroups">${grp.map(([n, f]) => { const L = open.filter(f).sort((a, b) => (a.due || '').localeCompare(b.due || '')); return L.length ? `<div class="card"><div class="card-h"><div class="grow"><h3>${n} <span class="badge ${n === 'Zaległe' ? 'bad' : ''}">${L.length}</span></h3></div></div>${L.map(row).join('')}</div>` : ''; }).join('') || `<div class="card"><div class="empty">${ic('tasks')}<p>Wszystko zrobione 🎉</p></div></div>`}
      ${done.length ? `<div class="card"><button class="b b-ghost b-sm" id="tShow">${showDone ? 'Ukryj' : 'Pokaż'} zrobione (${done.length})</button>${showDone ? '<div style="margin-top:12px">' + done.map(row).join('') + '</div><button class="b b-danger b-sm" id="tClear" style="margin-top:10px">' + ic('trash') + 'Usuń zrobione</button>' : ''}</div>` : ''}</div>`;
    $('#tAdd').addEventListener('submit', e => { e.preventDefault(); const t = $('#tTitle').value.trim(); if (!t) return; TASKS.push({ id: uid('t'), title: t, due: $('#tDue').value, prio: $('#tPrio').value, done: false, created: new Date().toISOString() }); saveTASKS(); pgTasks(); $('#tTitle').focus(); });
    $$('[data-tc]').forEach(b => b.addEventListener('click', () => { const t = TASKS.find(x => x.id === b.dataset.tc); t.done = !t.done; t.doneAt = t.done ? new Date().toISOString() : null; if (t.done) A.log('check', 'Zrobione zadanie', t.title); saveTASKS(); pgTasks(); }));
    $$('[data-te]').forEach(b => b.addEventListener('click', () => editTask(b.dataset.te)));
    const sh = $('#tShow'); if (sh) sh.addEventListener('click', () => { showDone = !showDone; pgTasks(); });
    const cl = $('#tClear'); if (cl) cl.addEventListener('click', () => { TASKS = TASKS.filter(t => !t.done); saveTASKS(); pgTasks(); });
  }
  function editTask(id, preset) {
    const isNew = !id, t = isNew ? Object.assign({ id: uid('t'), title: '', due: today(), prio: 'normal', clientId: '', done: false, created: new Date().toISOString() }, preset || {}) : clone(TASKS.find(x => x.id === id));
    const { card: M, close } = modal(`
      <div class="mc-h"><h3>${isNew ? 'Nowe zadanie' : 'Edycja zadania'}</h3><button class="ib" data-x>${ic('x')}</button></div>
      <div class="mc-b"><label class="f"><span>Co zrobić</span><input id="xT" value="${esc(t.title)}"></label>
        <div class="grid3"><label class="f"><span>Termin</span><input id="xD" type="date" value="${esc(t.due)}"></label><label class="f"><span>Priorytet</span><select id="xP">${Object.entries(PRIO).map(([k, v]) => `<option value="${k}" ${t.prio === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label><label class="f"><span>Klient</span><select id="xC"><option value="">—</option>${CRM.clients.map(c => `<option value="${c.id}" ${t.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div></div>
      <div class="mc-f">${!isNew ? `<button class="b b-danger" id="xDel">${ic('trash')}Usuń</button>` : ''}<span style="flex:1"></span><button class="b b-pri" id="xSave">${ic('check')}Zapisz</button></div>`);
    $('#xSave', M).addEventListener('click', () => { t.title = val(M, '#xT'); t.due = val(M, '#xD'); t.prio = val(M, '#xP'); t.clientId = val(M, '#xC'); if (!t.title) return toast('Wpisz treść zadania'); const i = TASKS.findIndex(x => x.id === t.id); if (i < 0) TASKS.push(t); else TASKS[i] = t; saveTASKS(); close(); if (st.page === 'zadania') pgTasks(); toast('Zapisano zadanie'); });
    const d = $('#xDel', M); if (d) d.addEventListener('click', () => { TASKS = TASKS.filter(x => x.id !== t.id); saveTASKS(); close(); pgTasks(); });
  }

  Object.assign(A.pages, { klienci: pgClients, wyceny: pgQuotes, finanse: pgFinance, zadania: pgTasks });
  A.biz = {
    get crm() { return CRM; }, get quotes() { return Q; }, get fin() { return FIN; }, get tasks() { return TASKS; },
    STAGES, qTotal, zl, zl2, daysTo, dPL, today, qOf, editClient, editQuote, editIncome, editTask
  };
})();
