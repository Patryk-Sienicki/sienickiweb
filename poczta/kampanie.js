
(function () {
  const { $, $$, ICON, esc, api, toast, modal, confirmBox, fmtDate, setTop, view, ROUTES, S, uploadImg, gallery, RTEopts, stLabel } = window.SW;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  const BT = {
    logo: { n: 'Logo', i: 'logo2', d: () => ({ src: '', text: 'SienickiWeb', width: 180, align: 'center' }) },
    hero: { n: 'Baner', i: 'image', d: () => ({ src: '', alt: '' }) },
    heading: { n: 'Nagłówek', i: 'heading', d: () => ({ text: 'Cześć {{imie|}}!', size: 'l', align: 'left' }) },
    text: { n: 'Tekst', i: 'text', d: () => ({ html: '<p>Napisz tutaj treść wiadomości…</p>', align: 'left' }) },
    button: { n: 'Przycisk', i: 'btn', d: () => ({ text: 'Sprawdź ofertę', url: 'https://sienickiweb.pl', align: 'center', color: '' }) },
    image: { n: 'Obraz', i: 'image', d: () => ({ src: '', url: '', alt: '', width: 528, radius: 12, caption: '', align: 'center' }) },
    cols: { n: '2 kolumny', i: 'cols', d: () => ({ cols: [{ title: 'Pierwsza', html: 'Krótki opis.', src: '' }, { title: 'Druga', html: 'Krótki opis.', src: '' }] }) },
    quote: { n: 'Opinia', i: 'quote', d: () => ({ text: 'Świetna współpraca, strona gotowa szybciej niż myślałem!', author: '— Jan, właściciel sklepu' }) },
    divider: { n: 'Linia', i: 'minus', d: () => ({}) },
    spacer: { n: 'Odstęp', i: 'drag', d: () => ({ height: 24 }) },
    social: { n: 'Social media', i: 'share', d: () => ({ facebook: '', instagram: '', linkedin: '', www: 'https://sienickiweb.pl' }) },
    signature: { n: 'Podpis', i: 'sig', d: () => ({}) },
  };
  const B = (type, extra = {}) => Object.assign({ type, id: Math.random().toString(36).slice(2, 9) }, BT[type].d(), extra);
  const STARTERS = [
    { n: 'Newsletter', s: 'Nowości od SienickiWeb', p: 'Co nowego w tym miesiącu', d: () => ({ blocks: [B('logo'), B('heading', { text: 'Cześć {{imie|}}! Oto nowości 👋' }), B('text', { html: '<p>W tym miesiącu skończyłem kilka nowych realizacji i dodałem do panelu admina rzeczy, o które pytaliście najczęściej.</p>' }), B('image'), B('cols'), B('button', { text: 'Zobacz portfolio', url: 'https://sienickiweb.pl/#portfolio' }), B('divider'), B('signature')] }) },
    { n: 'Oferta / promocja', s: '{{imie|Hej}}, mam dla Ciebie ofertę', p: 'Strona z panelem admina w promocyjnej cenie', d: () => ({ blocks: [B('logo'), B('hero'), B('heading', { text: 'Nowa strona dla Twojej firmy – w tym miesiącu taniej', align: 'center' }), B('text', { html: '<p>Cześć {{imie|}},</p><p>do końca miesiąca robię strony z panelem admina w specjalnej cenie. W pakiecie:</p><ul><li>projekt dopasowany do marki</li><li>panel do samodzielnej edycji</li><li>SSL, hosting i wsparcie</li></ul>' }), B('button', { text: 'Odbierz wycenę', url: 'https://sienickiweb.pl/#kontakt' }), B('quote'), B('signature')] }) },
    { n: 'Zaproszenie', s: 'Zaproszenie: {{nazwa}}', p: 'Zarezerwuj termin', d: () => ({ blocks: [B('logo'), B('heading', { text: 'Zapraszam na bezpłatną konsultację', align: 'center' }), B('text', { html: '<p style="text-align:center">30 minut online – przejrzymy Twoją obecną stronę i powiem, co poprawić, żeby przynosiła więcej klientów.</p>', align: 'center' }), B('button', { text: 'Wybieram termin', url: 'https://sienickiweb.pl/#kontakt' }), B('spacer'), B('signature')] }) },
    { n: 'Zwykły mail', s: '', p: '', d: () => ({ blocks: [B('text', { html: '<p>Cześć {{imie|}},</p><p>…</p>' }), B('signature')] }) },
  ];

  ROUTES.kampanie = async () => {
    setTop('Kampanie', 'Mailingi, newslettery i oferty do Twoich kontaktów', `<button class="b b-pri" onclick="location.hash='#kampania/new'">${ICON('plus')}Nowa kampania</button>`);
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję…</div>';
    const j = await api('campaigns');
    const list = j.campaigns;
    if (!list.length) {
      view().innerHTML = `<div class="card"><div class="empty"><div class="ei">${ICON('megaphone')}</div><h4>Pierwsza kampania</h4><p style="max-width:520px">Kampania to jeden mail wysłany do wielu kontaktów naraz – każdy dostaje go osobno, z imieniem w treści i linkiem do wypisania.<br>Wysyłka idzie w tle, w tempie bezpiecznym dla skrzynki OVH.</p><a class="b b-pri" href="#kampania/new">${ICON('plus')}Utwórz kampanię</a></div></div>`;
      return;
    }
    const tot = list.reduce((a, c) => (a.s += +c.sent, a.o += +c.opened, a.c += +c.clicked, a), { s: 0, o: 0, c: 0 });
    view().innerHTML = `<div class="kpis"><div class="kpi"><span class="ki">${ICON('megaphone')}</span><b>${list.length}</b><span>kampanii</span></div>
      <div class="kpi"><span class="ki">${ICON('send')}</span><b>${tot.s}</b><span>wysłanych maili</span></div>
      <div class="kpi"><span class="ki">${ICON('eye')}</span><b>${pct(tot.o, tot.s)}%</b><span>otwarć</span></div>
      <div class="kpi lime"><span class="ki">${ICON('trend')}</span><b>${pct(tot.c, tot.s)}%</b><span>kliknięć</span></div></div>
      <div class="camp-grid">${list.map(c => `<div class="camp" data-id="${c.id}" data-st="${c.status}"><div class="row"><span class="st-badge ${c.status}">${stLabel(c.status)}</span><span class="grow"></span><small class="muted">${fmtDate(c.finished_at || c.started_at || c.scheduled_at || c.updated)}</small></div>
        <div><h4>${esc(c.name)}</h4><div class="sub">${esc(c.subject || 'bez tematu')}</div></div>
        ${c.status === 'draft' ? `<p class="muted" style="font-size:13px">Szkic – dokończ i wyślij.</p>` : `<div class="pbar"><i class="ok" style="width:${pct(+c.sent, +c.total)}%"></i></div>
        <div class="nums"><div><b>${c.sent}/${c.total}</b><small>wysłane</small></div><div><b>${pct(+c.opened, +c.sent)}%</b><small>otwarcia</small></div><div><b>${pct(+c.clicked, +c.sent)}%</b><small>kliknięcia</small></div></div>`}</div>`).join('')}</div>`;
    $$(".camp").forEach(x => x.onclick = () => location.hash = (x.dataset.st === 'draft' ? '#kampania/' : '#raport/') + x.dataset.id);
  };

  let K = null;
  ROUTES.kampania = async arg => {
    const tplId = (location.hash.match(/tpl=(\d+)/) || [])[1];
    if (arg === 'new' || arg.startsWith('new')) {
      if (tplId) { const t = (await api('templates')).templates.find(x => String(x.id) === tplId); if (t) return openBuilder({ name: t.name, subject: t.subject, preheader: t.preheader, design: JSON.parse(t.design || '{}') }); }
      return pickStart();
    }
    if (arg.startsWith('tpl-')) {
      const t = (await api('templates')).templates.find(x => 'tpl-' + x.id === arg);
      if (!t) return location.hash = '#szablony';
      return openBuilder({ name: t.name, subject: t.subject, preheader: t.preheader, design: JSON.parse(t.design || '{}') }, { tpl: t.id });
    }
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję kampanię…</div>';
    const j = await api('camp_get', null, { qs: { id: arg } });
    if (j.campaign.status !== 'draft') return location.hash = '#raport/' + arg;
    openBuilder(j.campaign);
  };
  async function pickStart() {
    setTop('Nowa kampania', 'Wybierz punkt startowy – wszystko zmienisz w kreatorze');
    let saved = []; try { saved = (await api('templates')).templates; } catch (e) {}
    view().innerHTML = `<div class="card"><div class="card-h"><h3 class="grow">Gotowe układy</h3></div><div class="tpl-start" id="ts1">
        ${STARTERS.map((s, i) => `<button class="tpl" data-s="${i}"><div class="th"><iframe data-pv="s${i}" tabindex="-1"></iframe></div><div class="tb"><b>${s.n}</b><small>${esc(s.p || 'pusta wiadomość z podpisem')}</small></div></button>`).join('')}
        <button class="tpl blank" data-s="blank"><div class="th">${ICON('plus')}</div><div class="tb"><b>Od zera</b><small>Pusty kreator</small></div></button></div></div>
      ${saved.length ? `<div class="card"><div class="card-h"><h3 class="grow">Twoje szablony</h3><a class="lnk" href="#szablony">Zarządzaj →</a></div><div class="tpl-start">${saved.map(t => `<button class="tpl" data-t="${t.id}"><div class="th"><iframe data-pv="t${t.id}" tabindex="-1"></iframe></div><div class="tb"><b>${esc(t.name)}</b><small>${esc(t.subject || '')}</small></div></button>`).join('')}</div></div>` : ''}`;
    STARTERS.forEach((s, i) => thumb($(`[data-pv=s${i}]`), { design: s.d(), subject: s.s, preheader: s.p }));
    saved.forEach(t => thumb($(`[data-pv=t${t.id}]`), { design: JSON.parse(t.design || '{}'), subject: t.subject }));
    $$('[data-s]').forEach(b => b.onclick = () => { const s = STARTERS[+b.dataset.s]; openBuilder(s ? { name: s.n + ' ' + new Date().toLocaleDateString('pl-PL'), subject: s.s, preheader: s.p, design: s.d() } : { name: 'Kampania ' + new Date().toLocaleDateString('pl-PL'), design: { blocks: [B('logo'), B('text'), B('signature')] } }); });
    $$('[data-t]').forEach(b => b.onclick = () => { const t = saved.find(x => String(x.id) === b.dataset.t); openBuilder({ name: t.name, subject: t.subject, preheader: t.preheader, design: JSON.parse(t.design || '{}') }); });
  }
  async function thumb(fr, camp) { if (!fr) return; try { const j = await api('preview', { campaign: camp }, { quiet: true }); fr.srcdoc = j.html; } catch (e) {} }

  function openBuilder(c, opt = {}) {
    K = { c: Object.assign({ id: 0, name: '', subject: '', preheader: '', from_name: '', track_opens: 1, track_clicks: 1, audience: { mode: 'all' }, design: { blocks: [] } }, c), step: opt.step || 1, openId: null, dirty: false, tpl: opt.tpl || 0, mob: false };
    K.c.design = K.c.design || { blocks: [] }; K.c.design.blocks = (K.c.design.blocks || []).map(b => Object.assign({ id: Math.random().toString(36).slice(2, 9) }, b));
    K.c.audience = K.c.audience || { mode: 'all' };
    if (opt.tpl) { K.step = 1; }
    paintBuilder();
    addEventListener('beforeunload', guard);
  }
  function guard(e) { if (K && K.dirty) { e.preventDefault(); e.returnValue = ''; } }
  const markDirty = () => { K.dirty = true; $('#kSave') && ($('#kSave').innerHTML = ICON('check') + 'Zapisz'); schedulePreview(); };

  function paintBuilder() {
    const isTpl = !!K.tpl;
    setTop(isTpl ? 'Edycja szablonu' : (K.c.id ? 'Edycja kampanii' : 'Nowa kampania'), K.c.name,
      `<button class="b b-ghost" id="kSave">${ICON('check')}${K.dirty ? 'Zapisz' : 'Zapisano'}</button>${isTpl ? '' : `<button class="b b-pri" id="kNext">${K.step < 4 ? 'Dalej' : 'Wyślij'}${ICON('right')}</button>`}`);
    const steps = isTpl ? [] : [['Treść', 1], ['Odbiorcy', 2], ['Ustawienia', 3], ['Test i wysyłka', 4]];
    view().innerHTML = `${steps.length ? `<div class="steps">${steps.map(([n, i]) => `<button data-step="${i}" class="${K.step === i ? 'on' : ''}${K.step > i ? ' done' : ''}"><em>${K.step > i ? '✓' : i}</em>${n}</button>`).join('')}</div>` : ''}<div id="kBody"></div>`;
    $$('[data-step]').forEach(b => b.onclick = () => { K.step = +b.dataset.step; paintBuilder(); });
    $('#kSave').onclick = () => save(true);
    if ($('#kNext')) $('#kNext').onclick = () => { if (K.step < 4) { K.step++; paintBuilder(); } else startSend(); };
    ({ 1: stepContent, 2: stepAudience, 3: stepSettings, 4: stepSend })[K.step]();
  }
  async function save(show) {
    if (K.tpl) {
      await api('tpl_save', { template: { id: K.tpl, name: K.c.name, subject: K.c.subject, preheader: K.c.preheader, design: K.c.design } });
      K.dirty = false; if (show) toast('Szablon zapisany'); if ($('#kSave')) $('#kSave').innerHTML = ICON('check') + 'Zapisano'; return;
    }
    const j = await api('camp_save', { campaign: K.c });
    if (!K.c.id) { K.c.id = j.id; history.replaceState(null, '', '#kampania/' + j.id); }
    K.dirty = false; if ($('#kSave')) $('#kSave').innerHTML = ICON('check') + 'Zapisano'; if (show) toast('Kampania zapisana');
  }
  setInterval(() => { if (K && K.dirty && S.view === 'kampania' && K.c.id) save(false).catch(() => {}); }, 30000);

  function stepContent() {
    const d = K.c.design;
    $('#kBody').innerHTML = `<div class="builder"><div class="blocks">
        <div class="card" style="padding:16px"><div class="grid2"><label class="f"><span>Temat wiadomości</span><input id="kSub" value="${esc(K.c.subject)}" placeholder="np. {{imie|Hej}}, mam dla Ciebie coś nowego"></label>
          <label class="f"><span>Zajawka <small>(szary tekst po temacie w skrzynce)</small></span><input id="kPre" value="${esc(K.c.preheader)}" placeholder="Krótkie zdanie zachęcające do otwarcia"></label></div>
          <div class="row" style="margin-top:12px"><span class="muted" style="font-size:13px">Kolory:</span><label class="row" style="gap:6px;font-size:13px">marka <input type="color" id="kBr" value="${esc(d.brand || S.boot.prefs.brand)}"></label><label class="row" style="gap:6px;font-size:13px">tło <input type="color" id="kBg" value="${esc(d.bg || S.boot.prefs.bg)}"></label>
          <span class="grow"></span><span class="vars" title="Wstaw do tematu">${['{{imie|}}', '{{firma}}'].map(v => `<button data-var="${v}">${v}</button>`).join('')}</span></div></div>
        <div id="blkList" class="blocks"></div>
        <div class="card" style="padding:16px"><b style="font-size:14px">Dodaj blok</b><div class="addb" style="margin-top:10px">${Object.entries(BT).map(([k, v]) => `<button data-add="${k}">${ICON(v.i)}${v.n}</button>`).join('')}</div></div>
      </div>
      <div class="pv"><div class="pv-bar"><div class="inbox-pre grow"><span class="avc" style="background:#3b5bff">SW</span><div><b id="pvFrom">${esc(K.c.from_name || S.boot.prefs.from_name)}</b><span><b style="display:inline;color:var(--ink)" id="pvSub">${esc(K.c.subject || 'Temat wiadomości')}</b> – <span style="display:inline" id="pvPre">${esc(K.c.preheader)}</span></span></div></div>
        <div class="ali"><button id="pvD" class="${K.mob ? '' : 'on'}" title="Komputer">${ICON('desktop')}</button><button id="pvM" class="${K.mob ? 'on' : ''}" title="Telefon">${ICON('mobile')}</button></div></div>
        <div class="pv-frame${K.mob ? ' mob' : ''}" id="pvF"><iframe id="pvIf" title="Podgląd"></iframe></div><small class="muted" id="pvNote"></small></div></div>`;
    $('#kSub').oninput = e => { K.c.subject = e.target.value; $('#pvSub').textContent = e.target.value || 'Temat wiadomości'; markDirty(); };
    $('#kPre').oninput = e => { K.c.preheader = e.target.value; $('#pvPre').textContent = e.target.value; markDirty(); };
    $('#kBr').oninput = e => { d.brand = e.target.value; markDirty(); };
    $('#kBg').oninput = e => { d.bg = e.target.value; markDirty(); };
    $$('[data-var]').forEach(b => b.onclick = () => { const i = $('#kSub'); const p = i.selectionStart ?? i.value.length; i.value = i.value.slice(0, p) + b.dataset.var + i.value.slice(p); i.dispatchEvent(new Event('input')); i.focus(); });
    $$('[data-add]').forEach(b => b.onclick = () => { const nb = B(b.dataset.add); d.blocks.push(nb); K.openId = nb.id; paintBlocks(); markDirty(); setTimeout(() => $(`[data-id="${nb.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); });
    $('#pvD').onclick = () => { K.mob = false; $('#pvF').classList.remove('mob'); $('#pvD').classList.add('on'); $('#pvM').classList.remove('on'); };
    $('#pvM').onclick = () => { K.mob = true; $('#pvF').classList.add('mob'); $('#pvM').classList.add('on'); $('#pvD').classList.remove('on'); };
    paintBlocks(); preview();
  }
  function blkSummary(b) {
    const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return { logo: b.src ? 'obrazek' : b.text, hero: b.src ? 'obrazek ustawiony' : 'dodaj obrazek', heading: b.text, text: strip(b.html), button: b.text + ' → ' + (b.url || ''), image: b.src ? (b.alt || 'obrazek') : 'dodaj obrazek',
      cols: (b.cols || []).map(c => c.title).join(' | '), quote: b.text, divider: '', spacer: b.height + ' px', social: Object.keys(b).filter(k => ['facebook', 'instagram', 'linkedin', 'tiktok', 'youtube', 'www'].includes(k) && b[k]).join(', '),
      signature: (S.boot.signatures || []).length ? 'domyślny podpis' : 'brak podpisu – dodaj w zakładce Podpisy' }[b.type] || '';
  }
  function paintBlocks() {
    const d = K.c.design, host = $('#blkList');
    host.innerHTML = d.blocks.map((b, i) => `<div class="blk${K.openId === b.id ? ' open' : ''}" data-id="${b.id}" draggable="false">
      <div class="blk-h"><span class="hd" title="Przeciągnij">${ICON('drag')}</span><span class="bi">${ICON(BT[b.type]?.i || 'doc')}</span><div class="grow"><b>${BT[b.type]?.n || b.type}</b><small>${esc(blkSummary(b))}</small></div>
        <button class="ib" data-m="up" title="W górę" ${i === 0 ? 'disabled' : ''}>${ICON('up')}</button><button class="ib" data-m="down" title="W dół" ${i === d.blocks.length - 1 ? 'disabled' : ''}>${ICON('down')}</button>
        <button class="ib" data-m="dup" title="Duplikuj">${ICON('dup')}</button><button class="ib" data-m="del" title="Usuń">${ICON('trash')}</button></div>
      ${K.openId === b.id ? '<div class="blk-b"></div>' : ''}</div>`).join('') || `<div class="card"><div class="empty"><h4>Pusta wiadomość</h4><p>Dodaj bloki poniżej.</p></div></div>`;
    $$('.blk', host).forEach(el => {
      const id = el.dataset.id, i = d.blocks.findIndex(b => b.id === id), b = d.blocks[i];
      el.querySelector('.blk-h').onclick = e => {
        const m = e.target.closest('[data-m]')?.dataset.m;
        if (!m) { K.openId = K.openId === id ? null : id; paintBlocks(); return; }
        e.stopPropagation();
        if (m === 'up' && i > 0) [d.blocks[i - 1], d.blocks[i]] = [d.blocks[i], d.blocks[i - 1]];
        if (m === 'down' && i < d.blocks.length - 1) [d.blocks[i + 1], d.blocks[i]] = [d.blocks[i], d.blocks[i + 1]];
        if (m === 'dup') { const c = JSON.parse(JSON.stringify(b)); c.id = Math.random().toString(36).slice(2, 9); d.blocks.splice(i + 1, 0, c); }
        if (m === 'del') d.blocks.splice(i, 1);
        paintBlocks(); markDirty();
      };
      const hd = el.querySelector('.hd');
      hd.onmousedown = () => el.draggable = true;
      el.ondragstart = e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); el.classList.add('dragging'); };
      el.ondragend = () => { el.draggable = false; el.classList.remove('dragging'); };
      el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
      el.ondragleave = () => el.classList.remove('over');
      el.ondrop = e => { e.preventDefault(); el.classList.remove('over'); const from = d.blocks.findIndex(x => x.id === e.dataTransfer.getData('text/plain')); const to = d.blocks.findIndex(x => x.id === id); if (from < 0 || from === to) return; const [x] = d.blocks.splice(from, 1); d.blocks.splice(to, 0, x); paintBlocks(); markDirty(); };
      if (K.openId === id) blkEditor(el.querySelector('.blk-b'), b);
    });
  }
  const alignSel = (b, cb) => `<div class="ali">${['left', 'center', 'right'].map(a => `<button type="button" data-al="${a}" class="${(b.align || 'left') === a ? 'on' : ''}" title="${a}">${ICON({ left: 'al', center: 'ac', right: 'ar' }[a])}</button>`).join('')}</div>`;
  function imgField(label, val) { return `<label class="f"><span>${label}</span><div class="imgf"><span class="th" style="background-image:url('${esc(val)}')"></span><input data-k="src" value="${esc(val)}" placeholder="https://… albo wgraj"><button type="button" class="b b-ghost b-sm" data-up>${ICON('upload')}</button><button type="button" class="b b-ghost b-sm" data-gal>${ICON('image')}</button></div></label>`; }
  function blkEditor(host, b) {
    const t = b.type; let h = '';
    if (t === 'logo') h = `${imgField('Logo (puste = nazwa tekstem)', b.src || '')}<div class="grid2"><label class="f"><span>Tekst zamiast logo</span><input data-k="text" value="${esc(b.text)}"></label><label class="f"><span>Szerokość logo (px)</span><input data-k="width" type="number" min="40" max="560" value="${b.width || 160}"></label></div>${alignSel(b)}`;
    if (t === 'hero') h = `${imgField('Obraz na całą szerokość (najlepiej 1200×600)', b.src || '')}<label class="f"><span>Opis obrazka (alt)</span><input data-k="alt" value="${esc(b.alt)}"></label>`;
    if (t === 'heading') h = `<label class="f"><span>Tekst</span><textarea data-k="text" rows="2">${esc(b.text)}</textarea></label><div class="row"><select data-k="size" class="chip"><option value="l" ${b.size === 'l' ? 'selected' : ''}>Duży</option><option value="m" ${b.size === 'm' ? 'selected' : ''}>Średni</option><option value="s" ${b.size === 's' ? 'selected' : ''}>Mały</option></select>${alignSel(b)}</div>`;
    if (t === 'text') h = `<div data-rte></div>${alignSel(b)}`;
    if (t === 'button') h = `<div class="grid2"><label class="f"><span>Napis</span><input data-k="text" value="${esc(b.text)}"></label><label class="f"><span>Link</span><input data-k="url" value="${esc(b.url)}" placeholder="https://"></label></div><div class="row"><label class="row" style="gap:6px;font-size:13px">kolor <input type="color" data-k="color" value="${esc(b.color || K.c.design.brand || S.boot.prefs.brand)}"></label>${alignSel(b)}</div>`;
    if (t === 'image') h = `${imgField('Obraz', b.src || '')}<div class="grid2"><label class="f"><span>Link po kliknięciu</span><input data-k="url" value="${esc(b.url)}" placeholder="https://"></label><label class="f"><span>Podpis pod obrazkiem</span><input data-k="caption" value="${esc(b.caption)}"></label></div>
      <div class="grid2"><label class="f"><span>Szerokość (max 528 px)</span><input type="number" data-k="width" min="40" max="528" value="${b.width || 528}"></label><label class="f"><span>Zaokrąglenie</span><input type="number" data-k="radius" min="0" max="40" value="${b.radius ?? 12}"></label></div>${alignSel(b)}`;
    if (t === 'cols') h = [0, 1].map(i => `<div style="padding:10px;border-radius:12px;background:var(--bg)"><b style="font-size:13px">Kolumna ${i + 1}</b>
      <div class="imgf" style="margin:8px 0"><span class="th" style="background-image:url('${esc(b.cols[i].src)}')"></span><input data-c="${i}" data-ck="src" value="${esc(b.cols[i].src)}" placeholder="obrazek (opcjonalnie)"><button type="button" class="b b-ghost b-sm" data-cup="${i}">${ICON('upload')}</button></div>
      <label class="f"><span>Tytuł</span><input data-c="${i}" data-ck="title" value="${esc(b.cols[i].title)}"></label><label class="f" style="margin-top:8px"><span>Tekst</span><textarea data-c="${i}" data-ck="html" rows="3">${esc(b.cols[i].html)}</textarea></label></div>`).join('');
    if (t === 'quote') h = `<label class="f"><span>Cytat</span><textarea data-k="text" rows="3">${esc(b.text)}</textarea></label><label class="f"><span>Autor</span><input data-k="author" value="${esc(b.author)}"></label>`;
    if (t === 'spacer') h = `<label class="f"><span>Wysokość: <b id="spv">${b.height}</b> px</span><input type="range" data-k="height" min="4" max="120" value="${b.height}"></label>`;
    if (t === 'divider') h = `<p class="muted">Cienka linia oddzielająca sekcje.</p>`;
    if (t === 'social') h = `<div class="grid2">${['www', 'facebook', 'instagram', 'linkedin', 'tiktok', 'youtube'].map(k => `<label class="f"><span>${k === 'www' ? 'Strona' : k[0].toUpperCase() + k.slice(1)}</span><input data-k="${k}" value="${esc(b[k] || '')}" placeholder="https://"></label>`).join('')}</div>`;
    if (t === 'signature') h = `<p class="muted">Wstawia Twój domyślny podpis. ${(S.boot.signatures || []).length ? '' : '<b>Nie masz jeszcze podpisu</b> – '}<a class="lnk" href="#podpisy">${(S.boot.signatures || []).length ? 'Edytuj podpis' : 'utwórz go'}</a>.</p>`;
    host.innerHTML = h;
    $$('[data-k]', host).forEach(inp => inp.addEventListener('input', () => {
      let v = inp.value; if (inp.type === 'number' || inp.type === 'range') v = +v;
      b[inp.dataset.k] = v; if (inp.dataset.k === 'height') $('#spv').textContent = v;
      if (inp.dataset.k === 'src') inp.previousElementSibling.style.backgroundImage = `url('${v}')`;
      updSummary(b); markDirty();
    }));
    $$('[data-c]', host).forEach(inp => inp.addEventListener('input', () => { b.cols[+inp.dataset.c][inp.dataset.ck] = inp.value; if (inp.dataset.ck === 'src') inp.previousElementSibling.style.backgroundImage = `url('${inp.value}')`; updSummary(b); markDirty(); }));
    $$('[data-al]', host).forEach(x => x.onclick = () => { b.align = x.dataset.al; $$('[data-al]', host).forEach(y => y.classList.toggle('on', y === x)); markDirty(); });
    const setSrc = (u, inp) => { if (!u) return; inp.value = u; inp.dispatchEvent(new Event('input')); };
    $$('[data-up]', host).forEach(x => x.onclick = () => RTE.pickFile('image/*', async f => setSrc(await uploadImg(f), $('[data-k=src]', host))));
    $$('[data-gal]', host).forEach(x => x.onclick = () => gallery(u => setSrc(u, $('[data-k=src]', host))));
    $$('[data-cup]', host).forEach(x => x.onclick = () => RTE.pickFile('image/*', async f => setSrc(await uploadImg(f), $(`[data-c="${x.dataset.cup}"][data-ck=src]`, host))));
    if (t === 'text') RTE.create($('[data-rte]', host), RTEopts({ html: b.html, vars: true, small: true, placeholder: 'Treść…', onChange: v => { b.html = v; updSummary(b); markDirty(); } }));
  }
  function updSummary(b) { const s = $(`.blk[data-id="${b.id}"] .blk-h small`); if (s) s.textContent = blkSummary(b); }
  let pvT;
  function schedulePreview() { clearTimeout(pvT); pvT = setTimeout(preview, 500); }
  async function preview() {
    const fr = $('#pvIf'); if (!fr) return;
    try {
      const j = await api('preview', { campaign: K.c }, { quiet: true });
      const y = fr.contentWindow ? fr.contentWindow.scrollY : 0;
      fr.srcdoc = j.html; fr.onload = () => { try { fr.contentWindow.scrollTo(0, y); fr.contentDocument.querySelectorAll('a').forEach(a => a.addEventListener('click', e => e.preventDefault())); } catch (e) {} };
      $('#pvNote').textContent = 'Podgląd dla: ' + (j.sample.name || j.sample.email) + ' · linki w podglądzie nie są aktywne';
    } catch (e) {}
  }

  async function stepAudience() {
    const a = K.c.audience; a.tags = a.tags || []; a.exclude = a.exclude || [];
    await window.SW.ensureContacts(); const tags = S.tags || [];
    $('#kBody').innerHTML = `<div class="cols"><div class="card"><div class="card-h"><h3 class="grow">Do kogo wysłać?</h3></div>
        <div class="aud"><label><input type="radio" name="am" value="all" ${a.mode !== 'tags' ? 'checked' : ''}><b>Wszystkie aktywne kontakty</b><small>Każdy, kto się nie wypisał</small></label>
          <label><input type="radio" name="am" value="tags" ${a.mode === 'tags' ? 'checked' : ''}><b>Wybrane grupy</b><small>Kontakty z zaznaczonymi tagami</small></label>
          <label onclick="location.hash='#kontakty'"><input type="radio" disabled><b>Zarządzaj kontaktami</b><small>Import, grupy, wypisy →</small></label></div>
        <div id="amTags" style="margin-top:16px" ${a.mode === 'tags' ? '' : 'hidden'}><b style="font-size:14px">Wyślij do grup:</b><div class="tagpick" style="margin-top:8px">${tags.map(t => `<button data-tag="${esc(t.tag)}" class="${a.tags.includes(t.tag) ? 'on' : ''}">${esc(t.tag)} · ${t.n}</button>`).join('') || '<span class="muted">Brak grup – dodaj tagi kontaktom.</span>'}</div></div>
        <div style="margin-top:16px"><b style="font-size:14px">Pomiń osoby z grup:</b><div class="tagpick" style="margin-top:8px">${tags.map(t => `<button data-ex="${esc(t.tag)}" class="${a.exclude.includes(t.tag) ? 'ex' : ''}">${esc(t.tag)}</button>`).join('') || '<span class="muted">—</span>'}</div></div></div>
      <div class="card"><div class="card-h"><h3 class="grow">Odbiorcy</h3></div><div class="bigcount" id="aCnt">…</div><p class="muted" id="aInfo"></p><div id="aSample" style="margin-top:12px"></div></div></div>`;
    const recount = async () => {
      const j = await api('audience', { audience: a });
      $('#aCnt').textContent = j.count;
      const lim = S.boot.prefs.hourly_limit;
      $('#aInfo').innerHTML = `z ${j.active} aktywnych kontaktów · wysyłka potrwa ok. <b>${j.count <= lim ? Math.max(1, Math.ceil(j.count / Math.ceil(lim / 60))) + ' min' : (j.count / lim).toFixed(1).replace('.', ',') + ' h'}</b>`;
      $('#aSample').innerHTML = j.sample.map(s => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap">${window.SW.avatar(s.name, s.email)}<div><b>${esc(s.name || s.email)}</b><br><small class="muted">${esc(s.email)}</small></div></div>`).join('') + (j.count > j.sample.length ? `<p class="muted" style="margin-top:8px">…i ${j.count - j.sample.length} więcej</p>` : '');
      if (!j.count) $('#aSample').innerHTML = `<div class="empty"><h4>Nikt nie spełnia warunków</h4><p><a class="lnk" href="#kontakty">Dodaj lub zaimportuj kontakty</a></p></div>`;
    };
    $$('[name=am]').forEach(r => r.onchange = () => { a.mode = r.value; $('#amTags').hidden = a.mode !== 'tags'; markDirty(); recount(); });
    $$('[data-tag]').forEach(b => b.onclick = () => { const t = b.dataset.tag; a.tags = a.tags.includes(t) ? a.tags.filter(x => x !== t) : [...a.tags, t]; b.classList.toggle('on'); markDirty(); recount(); });
    $$('[data-ex]').forEach(b => b.onclick = () => { const t = b.dataset.ex; a.exclude = a.exclude.includes(t) ? a.exclude.filter(x => x !== t) : [...a.exclude, t]; b.classList.toggle('ex'); markDirty(); recount(); });
    recount();
  }

  function stepSettings() {
    $('#kBody').innerHTML = `<div class="cols"><div class="card"><div class="card-h"><h3 class="grow">Ustawienia kampanii</h3></div><div style="display:flex;flex-direction:column;gap:14px">
        <label class="f"><span>Nazwa kampanii <small>(widzisz tylko Ty)</small></span><input id="sN" value="${esc(K.c.name)}"></label>
        <label class="f"><span>Nadawca</span><input id="sF" value="${esc(K.c.from_name)}" placeholder="${esc(S.boot.prefs.from_name)}"></label>
        <label class="f"><span>Temat</span><input id="sS" value="${esc(K.c.subject)}"></label>
        <label class="f"><span>Zajawka</span><input id="sP" value="${esc(K.c.preheader)}"></label>
        <label class="legal"><input type="checkbox" id="sO" ${K.c.track_opens ? 'checked' : ''}><span><b>Śledź otwarcia</b> – niewidoczny piksel. Apple Mail i część skrzynek zawyża ten wynik.</span></label>
        <label class="legal"><input type="checkbox" id="sC" ${K.c.track_clicks ? 'checked' : ''}><span><b>Śledź kliknięcia</b> – linki prowadzą przez sienickiweb.pl, zanim przekierują dalej.</span></label></div></div>
      <div class="card"><div class="card-h"><h3 class="grow">Dobre praktyki</h3></div><div class="checklist" id="sChk"></div>
        <div class="row" style="margin-top:16px"><button class="b b-ghost" id="sTpl">${ICON('grid')}Zapisz jako szablon</button></div></div></div>`;
    const bind = (id, k, cb) => $(id).oninput = e => { K.c[k] = e.target.value; markDirty(); cb && cb(); };
    bind('#sN', 'name'); bind('#sF', 'from_name'); bind('#sS', 'subject', chk); bind('#sP', 'preheader', chk);
    $('#sO').onchange = e => { K.c.track_opens = e.target.checked ? 1 : 0; markDirty(); };
    $('#sC').onchange = e => { K.c.track_clicks = e.target.checked ? 1 : 0; markDirty(); };
    $('#sTpl').onclick = async () => { const j = await api('tpl_save', { template: { name: K.c.name, subject: K.c.subject, preheader: K.c.preheader, design: K.c.design } }); toast('Zapisano jako szablon'); };
    function chk() { $('#sChk').innerHTML = checks().map(c => `<div><span class="ci ${c.s}">${ICON(c.s === 'ok' ? 'check' : c.s === 'bad' ? 'x' : 'info')}</span><span>${c.t}</span></div>`).join(''); }
    chk();
  }
  function checks() {
    const d = K.c.design, bl = d.blocks || [], sub = K.c.subject || '';
    const hasImg = bl.some(b => ['image', 'hero'].includes(b.type) && b.src), txt = bl.filter(b => ['text', 'heading', 'quote', 'cols'].includes(b.type)).length;
    return [
      { s: sub.trim() ? (sub.length > 70 ? 'warn' : 'ok') : 'bad', t: sub.trim() ? (sub.length > 70 ? `Temat ma ${sub.length} znaków – na telefonie się utnie (najlepiej do 50–60).` : 'Temat ustawiony') : 'Brak tematu' },
      { s: K.c.preheader ? 'ok' : 'warn', t: K.c.preheader ? 'Zajawka ustawiona' : 'Dodaj zajawkę – zwiększa otwieralność' },
      { s: /\{\{/.test(sub + JSON.stringify(bl)) ? 'ok' : 'warn', t: /\{\{/.test(sub + JSON.stringify(bl)) ? 'Personalizacja (imię) użyta' : 'Użyj {{imie|}} w temacie lub treści – maile z imieniem otwiera się chętniej' },
      { s: bl.some(b => b.type === 'button' || /href/.test(b.html || '')) ? 'ok' : 'warn', t: bl.some(b => b.type === 'button') ? 'Jest wezwanie do działania (przycisk)' : 'Dodaj przycisk z jednym jasnym celem' },
      { s: hasImg && !txt ? 'bad' : 'ok', t: hasImg && !txt ? 'Sam obrazek bez tekstu często ląduje w spamie' : 'Proporcja tekstu i obrazków OK' },
      { s: /(darmow|gratis|100%|!!!|\$\$\$|PROMOCJA)/.test(sub) ? 'warn' : 'ok', t: /(darmow|gratis|100%|!!!|\$\$\$|PROMOCJA)/.test(sub) ? 'Temat zawiera słowa często filtrowane jako spam' : 'Temat bez typowych „spamowych” słów' },
      { s: 'ok', t: 'Stopka z danymi firmy i linkiem do wypisania dodawana automatycznie' },
    ];
  }

  async function stepSend() {
    if (K.dirty || !K.c.id) await save(false);
    const j = await api('audience', { audience: K.c.audience });
    const ch = checks(); const bad = ch.filter(c => c.s === 'bad');
    const lim = S.boot.prefs.hourly_limit;
    $('#kBody').innerHTML = `<div class="cols"><div class="card"><div class="card-h"><h3 class="grow">Podsumowanie</h3></div>
        <div class="row" style="align-items:flex-start;gap:20px"><div><div class="bigcount">${j.count}</div><p class="muted">odbiorców</p></div>
          <div class="grow"><p><b>Temat:</b> ${esc(K.c.subject || '—')}</p><p><b>Nadawca:</b> ${esc(K.c.from_name || S.boot.prefs.from_name)} &lt;${esc(S.boot.email)}&gt;</p>
          <p><b>Czas wysyłki:</b> ok. ${j.count <= lim ? Math.max(1, Math.ceil(j.count / Math.ceil(lim / 60))) + ' min' : (j.count / lim).toFixed(1).replace('.', ',') + ' h'} (limit ${lim}/h)</p></div></div>
        <div class="checklist" style="margin-top:14px">${ch.map(c => `<div><span class="ci ${c.s}">${ICON(c.s === 'ok' ? 'check' : c.s === 'bad' ? 'x' : 'info')}</span><span>${c.t}</span></div>`).join('')}</div></div>
      <div style="display:flex;flex-direction:column;gap:20px">
        <div class="card"><div class="card-h"><h3 class="grow">1. Wyślij test do siebie</h3></div><p class="muted" style="font-size:13.5px">Sprawdź, jak mail wygląda w Gmailu i na telefonie, zanim pójdzie do wszystkich.</p>
          <div class="row" style="margin-top:10px"><input id="tTo" class="grow" style="height:42px;border-radius:12px;border:1.5px solid var(--line);padding:0 12px;background:var(--surface)" value="${esc(localStorage.getItem('sw_test_to') || S.boot.email)}"><button class="b b-ghost" id="tGo">${ICON('send')}Wyślij test</button></div></div>
        <div class="card"><div class="card-h"><h3 class="grow">2. Wyślij kampanię</h3></div>
          <div class="aud" style="grid-template-columns:1fr 1fr"><label><input type="radio" name="when" value="now" checked><b>Teraz</b><small>Start w ciągu minuty</small></label><label><input type="radio" name="when" value="later"><b>Zaplanuj</b><small>Wybierz dzień i godzinę</small></label></div>
          <input type="datetime-local" id="wDt" hidden style="margin-top:10px;height:42px;border-radius:12px;border:1.5px solid var(--line);padding:0 12px;background:var(--surface);width:100%">
          <label class="legal" style="margin-top:12px"><input type="checkbox" id="wOk"><span>Odbiorcy zgodzili się na wiadomości ode mnie, a mail zawiera prawdziwe dane nadawcy.</span></label>
          <button class="b b-pri b-wide" id="wGo" style="margin-top:12px;height:50px" ${bad.length || !j.count ? 'disabled' : ''}>${ICON('send')}Wyślij do ${j.count} odbiorców</button>
          ${bad.length ? '<p class="muted" style="margin-top:8px;color:var(--bad)">Popraw czerwone punkty, żeby wysłać.</p>' : ''}</div></div></div>`;
    $('#tGo').onclick = async () => { const to = $('#tTo').value; localStorage.setItem('sw_test_to', to); $('#tGo').disabled = true; try { await api('camp_test', { campaign: K.c, to }); toast('Test wysłany na ' + to); } finally { $('#tGo').disabled = false; } };
    $$('[name=when]').forEach(r => r.onchange = () => { $('#wDt').hidden = r.value !== 'later' || !r.checked; const n = new Date(Date.now() + 3600e3); n.setMinutes(0); $('#wDt').value = new Date(n - n.getTimezoneOffset() * 60e3).toISOString().slice(0, 16); });
    $('#wOk').onchange = () => {};
    $('#wGo').onclick = startSend;
    $('#kNext').innerHTML = 'Wyślij' + ICON('send');
  }
  async function startSend() {
    if (K.step !== 4) { K.step = 4; return paintBuilder(); }
    if (!$('#wOk').checked) { toast('Potwierdź zgodę odbiorców', 'bad'); $('#wOk').closest('label').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; }
    const later = $('[name=when]:checked').value === 'later';
    const when = later ? $('#wDt').value : '';
    if (later && (!when || new Date(when) < new Date())) return toast('Wybierz przyszłą datę', 'bad');
    if (!(await confirmBox(later ? 'Zaplanować kampanię?' : 'Wysłać kampanię?', later ? `Wysyłka ruszy ${new Date(when).toLocaleString('pl-PL')}.` : 'Maile zaczną wychodzić w ciągu minuty. Możesz wstrzymać wysyłkę w raporcie.', later ? 'Zaplanuj' : 'Wyślij teraz', false))) return;
    await save(false);
    const j = await api('camp_start', { id: K.c.id, when: when ? new Date(when).toISOString() : '' });
    K.dirty = false; removeEventListener('beforeunload', guard);
    toast(j.status === 'scheduled' ? 'Kampania zaplanowana' : `Wysyłka ruszyła – ${j.total} odbiorców`);
    location.hash = '#raport/' + K.c.id;
  }

  let repT;
  ROUTES.raport = async id => {
    clearTimeout(repT);
    const j = await api('camp_get', null, { qs: { id } });
    const c = j.campaign, R = j.recipients;
    const sent = R.filter(r => r.status === 'sent').length, failed = R.filter(r => r.status === 'failed').length, queued = R.filter(r => r.status === 'queued').length;
    const opened = R.filter(r => +r.opens > 0).length, clicked = R.filter(r => +r.clicks > 0).length, uns = R.filter(r => r.unsub_at).length;
    const lim = j.limit.max, perMin = Math.ceil(lim / 60);
    setTop(c.name, c.subject, `${c.status === 'sending' || c.status === 'scheduled' ? `<button class="b b-ghost" data-a="pause">${ICON('pause')}Wstrzymaj</button>` : ''}${c.status === 'paused' ? `<button class="b b-pri" data-a="resume">${ICON('play')}Wznów</button><button class="b b-ghost" data-a="cancel">Zakończ</button>` : ''}
      ${failed && c.status !== 'sending' ? `<button class="b b-ghost" data-a="retry">${ICON('refresh')}Ponów błędne</button>` : ''}<button class="b b-ghost" data-a="dup">${ICON('dup')}Duplikuj</button><button class="ib" data-a="del" title="Usuń">${ICON('trash')}</button>`);
    const flt = ROUTES.raport.f || '';
    const rows = R.filter(r => !flt || (flt === 'opened' ? +r.opens > 0 : flt === 'clicked' ? +r.clicks > 0 : flt === 'unsub' ? r.unsub_at : r.status === flt));
    view().innerHTML = `
      ${c.status === 'scheduled' ? `<div class="card" style="display:flex;gap:12px;align-items:center">${ICON('clock')}<b>Zaplanowana na ${new Date(c.scheduled_at).toLocaleString('pl-PL')}</b></div>` : ''}
      ${['sending', 'paused'].includes(c.status) ? `<div class="card"><div class="row"><span class="st-badge ${c.status}">${stLabel(c.status)}</span><b>${sent} z ${c.total}</b><span class="grow"></span><small class="muted">${queued ? `zostało ${queued} · ok. ${queued <= perMin * 60 ? Math.ceil(queued / perMin) + ' min' : (queued / lim).toFixed(1).replace('.', ',') + ' h'}` : 'kończę…'}</small></div>
        <div class="pbar" style="margin-top:10px;height:12px"><i class="ok" style="width:${pct(sent, c.total)}%"></i><i class="bad" style="width:${pct(failed, c.total)}%"></i></div>
        <small class="muted" style="display:block;margin-top:8px">Wysyłka idzie w tle (ok. ${perMin}/min) – możesz zamknąć tę stronę.</small></div>` : ''}
      <div class="rep-k">
        <div class="kpi"><span class="ki">${ICON('send')}</span><b>${sent}</b><small>wysłane z ${c.total}</small></div>
        <div class="kpi"><span class="ki">${ICON('eye')}</span><b>${pct(opened, sent)}%</b><small>otwarcia (${opened})</small></div>
        <div class="kpi lime"><span class="ki">${ICON('trend')}</span><b>${pct(clicked, sent)}%</b><small>kliknięcia (${clicked})</small></div>
        <div class="kpi"><span class="ki">${ICON('out')}</span><b>${uns}</b><small>wypisy</small></div>
        <div class="kpi"><span class="ki">${ICON('x')}</span><b>${failed}</b><small>błędy</small></div></div>
      <div class="cols"><div class="card"><div class="card-h"><h3 class="grow">Odbiorcy</h3><div class="chips">${[['', 'Wszyscy'], ['opened', 'Otworzyli'], ['clicked', 'Kliknęli'], ['queued', 'W kolejce'], ['failed', 'Błędy'], ['unsub', 'Wypisani']].map(([k, n]) => `<button class="chip${flt === k ? ' on' : ''}" data-f="${k}">${n}</button>`).join('')}</div></div>
          <div class="tbl-w"><table class="tbl"><thead><tr><th>Odbiorca</th><th>Status</th><th>Otwarcia</th><th>Kliknięcia</th></tr></thead><tbody>${rows.slice(0, 400).map(r => `<tr><td><b>${esc(r.name || r.email)}</b><br><small>${esc(r.email)}</small></td>
            <td>${{ sent: '<span class="badge ok">wysłany</span>', queued: '<span class="badge">w kolejce</span>', failed: `<span class="badge bad" title="${esc(r.error)}">błąd</span>`, skipped: `<span class="badge" title="${esc(r.error)}">pominięty</span>`, cancelled: '<span class="badge">anulowany</span>' }[r.status] || r.status}${r.unsub_at ? ' <span class="badge warn">wypisał się</span>' : ''}<br><small>${r.sent_at ? fmtDate(r.sent_at) : ''}</small></td>
            <td>${+r.opens ? `<b>${r.opens}×</b><br><small>${fmtDate(r.opened_at)}</small>` : '<small>—</small>'}</td><td>${+r.clicks ? `<b>${r.clicks}×</b><br><small>${fmtDate(r.clicked_at)}</small>` : '<small>—</small>'}</td></tr>`).join('')}</tbody></table></div>
          ${rows.length > 400 ? `<p class="muted">Pokazano 400 z ${rows.length}</p>` : ''}${failed ? `<p class="muted" style="margin-top:10px;font-size:13px">Najedź na „błąd”, żeby zobaczyć powód. Błędne adresy oznacz w kontaktach jako „błędny adres”.</p>` : ''}</div>
        <div style="display:flex;flex-direction:column;gap:20px">
          <div class="card"><div class="card-h"><h3 class="grow">Skuteczność</h3></div><div class="row" style="gap:18px;flex-wrap:nowrap"><div class="ring" style="--p:${pct(opened, sent)}"><div><span><b>${pct(opened, sent)}%</b><small>otwarć</small></span></div></div>
            <div class="grow"><p style="font-size:13.5px">Typowa otwieralność w Polsce to ok. 20–35%. Kliknięcia 2–5%.</p><p class="muted" style="font-size:12.5px;margin-top:6px">Otwarcia są szacunkowe – część programów blokuje obrazki, a Apple Mail otwiera wszystko automatycznie.</p></div></div></div>
          <div class="card"><div class="card-h"><h3 class="grow">Kliknięte linki</h3></div>${(c.links || []).length ? (c.links || []).map((u, i) => { const l = j.links.find(x => +x.link === i); return `<div class="cl-row" style="grid-template-columns:1fr 70px;cursor:default"><div style="word-break:break-all;font-size:13px">${esc(u)}</div><span>${l ? l.u : 0}<small>osób</small></span></div>`; }).join('') : '<p class="muted">Brak linków w treści.</p>'}</div>
          <div class="card"><div class="card-h"><h3 class="grow">Podgląd</h3><button class="b b-ghost b-sm" id="rPv">${ICON('eye')}Otwórz</button></div><p class="muted" style="font-size:13px">Wysłano: ${c.started_at ? fmtDate(c.started_at, true) : '—'}${c.finished_at ? ' · zakończono ' + fmtDate(c.finished_at, true) : ''}</p></div></div></div>`;
    $$('[data-f]').forEach(b => b.onclick = () => { ROUTES.raport.f = b.dataset.f; ROUTES.raport(id); });
    $('#rPv').onclick = async () => { const p = await api('preview', { campaign: { subject: c.subject, preheader: c.preheader, design: c.design, audience: c.audience } }); const m = modal(esc(c.subject), '<iframe style="width:100%;height:70vh;border:0;border-radius:12px;background:#eef1f8"></iframe>', '', { wide: true }); $('iframe', m.el).srcdoc = p.html; };
    $$('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'del') { if (!(await confirmBox('Usunąć kampanię?', 'Znikną też jej statystyki.'))) return; await api('camp_delete', { id }); location.hash = '#kampanie'; return; }
      if (a === 'dup') { const r = await api('camp_duplicate', { id }); location.hash = '#kampania/' + r.id; return; }
      if (a === 'cancel' && !(await confirmBox('Zakończyć wysyłkę?', 'Pozostali odbiorcy z kolejki nie dostaną maila.', 'Zakończ'))) return;
      await api('camp_' + a, { id }); toast({ pause: 'Wstrzymano', resume: 'Wznowiono', cancel: 'Zakończono', retry: 'Ponawiam błędne' }[a]); ROUTES.raport(id);
    });
    if (['sending', 'scheduled'].includes(c.status)) repT = setTimeout(() => { if (location.hash === '#raport/' + id) ROUTES.raport(id); }, 15000);
  };

  ROUTES.szablony = async () => {
    setTop('Szablony', 'Zapisane projekty maili do ponownego użycia', `<button class="b b-pri" id="tNew">${ICON('plus')}Nowy szablon</button>`);
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję…</div>';
    const list = (await api('templates')).templates;
    $('#tNew').onclick = async () => { const s = STARTERS[0]; const j = await api('tpl_save', { template: { name: 'Nowy szablon', subject: s.s, preheader: s.p, design: s.d() } }); location.hash = '#kampania/tpl-' + j.id; };
    view().innerHTML = list.length ? `<div class="tpl-start">${list.map(t => `<div class="tpl" data-id="${t.id}"><div class="th"><iframe data-pv="${t.id}" tabindex="-1"></iframe></div><div class="tb"><b>${esc(t.name)}</b><small>${esc(t.subject || '')} · ${fmtDate(t.updated)}</small>
        <div class="row" style="margin-top:10px;gap:6px"><a class="b b-pri b-sm" href="#kampania/new?tpl=${t.id}">Użyj</a><a class="b b-ghost b-sm" href="#kampania/tpl-${t.id}">${ICON('edit')}Edytuj</a><span class="grow"></span><button class="ib sm" data-del="${t.id}">${ICON('trash')}</button></div></div></div>`).join('')}</div>`
      : `<div class="card"><div class="empty"><div class="ei">${ICON('grid')}</div><h4>Brak zapisanych szablonów</h4><p>Zaprojektuj maila raz – np. newsletter z Twoim logo i kolorami – i używaj go w kolejnych kampaniach.<br>W kreatorze kampanii: <b>Ustawienia → Zapisz jako szablon</b>.</p></div></div>`;
    list.forEach(t => thumb($(`[data-pv="${t.id}"]`), { design: JSON.parse(t.design || '{}'), subject: t.subject }));
    $$('[data-del]').forEach(b => b.onclick = async () => { if (await confirmBox('Usunąć szablon?', '')) { await api('tpl_delete', { id: b.dataset.del }); ROUTES.szablony(); } });
  };
})();
