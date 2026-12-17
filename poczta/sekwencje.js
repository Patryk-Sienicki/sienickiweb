(function () {
  const W = window.SW;
  if (!W) return;
  const { $, $$, ICON, esc, api, toast, modal, confirmBox, fmtDate, setTop, view, ROUTES, S, RTEopts, ensureContacts } = W;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const ST = { draft: 'Szkic', active: 'Aktywna', paused: 'Wstrzymana', stopped: 'Zatrzymana', done: 'Zakończona' };
  const STC = { draft: '', active: 'sending', paused: 'paused', stopped: 'paused', done: 'sent' };
  const EST = { pending: 'Czeka na start', queued: 'W kolejce', active: 'W toku', replied: 'Odpisał(a)', finished: 'Ukończył(a)', stopped: 'Zatrzymany', bounced: 'Odbity adres', unsub: 'Wypisany', check: 'Do sprawdzenia' };
  const ESC = { pending: '', queued: 'acc', active: 'acc', replied: 'ok', finished: '', stopped: 'warn', bounced: 'bad', unsub: 'bad', check: 'warn' };
  const REASON = { firma_odpisala: 'odpisał ktoś z tej firmy', recznie: 'zatrzymany ręcznie', sekwencja_zatrzymana: 'sekwencja zatrzymana', replied_before: 'odpisał wcześniej w innej sekwencji', unsub: 'wypisany', bounced: 'adres odbity', wypis: 'wypisał się linkiem' };
  const DAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
  const FUST = { scheduled: 'Zaplanowane', sent: 'Wysłane', replied: 'Odpisał(a)', cancelled: 'Anulowane', failed: 'Błąd' };
  const FUC = { scheduled: 'acc', sent: '', replied: 'ok', cancelled: '', failed: 'bad' };
  const C = { replies: 0, fu: 0, active: 0, fu_default: null };
  const clean = h => (window.RTE && window.RTE.clean) ? window.RTE.clean(h || '') : esc(String(h || '').replace(/<[^>]+>/g, ' '));
  const ebadge = (s, r) => `<span class="badge ${ESC[s] || ''}" ${r ? `title="${esc(REASON[r] || r)}"` : ''}>${EST[s] || esc(s)}</span>`;
  const when = iso => iso ? fmtDate(iso, true) : '';
  const rel = iso => {
    if (!iso) return '';
    const d = new Date(iso) - new Date(), a = Math.abs(d), m = Math.round(a / 60000), h = Math.round(a / 3600000), dd = Math.round(a / 86400000);
    const t = m < 60 ? m + ' min' : h < 36 ? h + ' h' : dd + ' dni';
    return d >= 0 ? 'za ' + t : t + ' temu';
  };

  async function counts() {
    try { const j = await api('seq_counts', null, { quiet: true }); Object.assign(C, j); paintNav(); } catch (e) {}
  }
  const CRM_NAV = [['', 'Pulpit kampanii', 'chart'], ['kampanie', 'Kampanie', 'megaphone'], ['odpowiedzi', 'Odpowiedzi', 'reply', 'unhandled'], ['do-sprawdzenia', 'Do sprawdzenia', 'info', 'check'], ['prospekci', 'Kontakty kampanii', 'users'], ['wykluczenia', 'Wykluczenia', 'x'], ['skrzynki', 'Skrzynki', 'inbox'], ['ustawienia', 'Ustawienia kampanii', 'cog', 'alerts']];
  const K = { counts: {} };
  function crmActive() { const h = location.hash; if (!/^#k(\/|$)/.test(h)) return null; const r = h.replace(/^#k\/?/, '').split(/[/?]/)[0]; return r === 'k' ? 'kampanie' : r; }
  function paintNav() {
    const nav = $('#nav'); if (!nav) return;
    const k = nav.querySelector('a[href="#kampanie"]'); if (!k) return;
    k.style.display = 'none'; k.classList.remove('on');
    const t = nav.querySelector('a[href="#szablony"]'); if (t) t.remove();
    const h = location.hash, act = crmActive();
    let box = nav.querySelector('#seqNav');
    if (!box) { k.insertAdjacentHTML('afterend', '<span id="seqNav" style="display:contents"></span>'); box = nav.querySelector('#seqNav'); }
    const html = `<a href="#przypomnienia" class="${h === '#przypomnienia' ? 'on' : ''}">${ICON('bell')}Przypomnienia${C.fu ? `<span class="cnt dim">${C.fu}</span>` : ''}</a>`;
    if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
    let kb = nav.querySelector('#crmNav');
    const anchor = [...nav.querySelectorAll('h6')].find(x => /marketing/i.test(x.textContent));
    if (!kb && anchor) { anchor.insertAdjacentHTML('beforebegin', '<span id="crmNav" style="display:contents"></span>'); kb = nav.querySelector('#crmNav'); }
    if (!kb) return;
    const kh = `<h6>Kampanie</h6>${CRM_NAV.map(([key, l, ic, c]) => { const n = c ? (K.counts[c] || 0) : 0; return `<a href="#k${key ? '/' + key : ''}" class="${act === key ? 'on' : ''}">${ICON(ic)}${l}${n ? `<span class="cnt">${n}</span>` : ''}</a>`; }).join('')}`;
    if (kb.dataset.h !== kh) { kb.dataset.h = kh; kb.innerHTML = kh; }
  }
  if (/^#(kampanie|kampania|raport|szablony|sekwencj|odpowiedzi)/.test(location.hash)) history.replaceState(null, '', '#k');
  ['kampanie', 'raport', 'szablony', 'sekwencje', 'sekwencja', 'odpowiedzi'].forEach(r => { ROUTES[r] = () => { location.hash = r === 'odpowiedzi' ? '#k/odpowiedzi' : '#k/kampanie'; }; });
  ROUTES.kampania = () => { location.hash = '#k/kampanie/nowa'; };
  ROUTES.napisz = () => { history.replaceState(null, '', '#poczta'); ROUTES.poczta(''); setTimeout(() => W.compose(), 300); };
  function frameSize() { const f = $('#crmFrame'); if (!f) return; f.style.height = Math.max(420, innerHeight - f.getBoundingClientRect().top - 14) + 'px'; }
  addEventListener('resize', frameSize);
  function syncTheme() { const f = $('#crmFrame'); try { if (f && f.contentDocument) f.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light'; } catch (e) {} }
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
  ROUTES.k = arg => {
    const path = (arg || '').replace(/^\/+/, '');
    const want = '#/' + path;
    K.want = want; K.wantAt = Date.now();
    let f = $('#crmFrame');
    if (!f) {
      setTop('Kampanie', 'Kampanie e-mail', `<button class="b b-pri" id="kNew">${ICON('plus')}Nowa kampania</button>`);
      view().innerHTML = '<iframe id="crmFrame" title="Kampanie" style="display:block;width:100%;border:0;background:transparent"></iframe>';
      f = $('#crmFrame');
      f.onload = () => { syncTheme(); frameSize(); };
      f.src = 'kampanie/' + want;
      $('#kNew').onclick = () => { f.contentWindow.location.hash = '#/kampanie/nowa'; };
      setTimeout(frameSize, 0);
    } else {
      try { if (f.contentWindow.location.hash !== want) f.contentWindow.location.hash = want; } catch (e) { f.src = 'kampanie/' + want; }
    }
  };
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || !e.data.crm) return;
    const d = e.data;
    if (d.counts) { K.counts = d.counts; paintNav(); }
    if (d.hash !== undefined && K.want) { if (d.hash === K.want || Date.now() - K.wantAt > 4000) K.want = null; else return; }
    if (d.hash !== undefined && /^#k(\/|$)/.test(location.hash)) {
      const p = d.hash.replace(/^#\/?/, '');
      const nh = '#k' + (p ? '/' + p : '');
      if (location.hash !== nh) history.replaceState(null, '', nh);
      if (d.title && d.title.length) { const pt = $('#pgTitle'), ps = $('#pgSub'); if (pt) pt.textContent = d.title[d.title.length - 1]; if (ps) ps.textContent = d.title.length > 1 ? d.title.slice(0, -1).join(' › ') : 'Kampanie e-mail'; }
      paintNav();
    }
  });
  let navBusy = false;
  const navObs = new MutationObserver(() => { if (navBusy) return; navBusy = true; try { paintNav(); } finally { navBusy = false; } });
  const navEl = $('#nav'); if (navEl) navObs.observe(navEl, { childList: true });
  addEventListener('hashchange', () => setTimeout(paintNav, 0));
  setInterval(() => { if (!document.hidden && $('#app') && !$('#app').hidden) counts(); }, 60000);
  const bootWait = setInterval(() => { if (S.boot) { clearInterval(bootWait); counts(); } }, 400);

  let refreshT = null;
  const autoRefresh = (hash, fn, ms) => { clearTimeout(refreshT); refreshT = setTimeout(() => { if (location.hash === hash && !document.hidden && !$('#modal').classList.contains('open')) fn(); else if (location.hash === hash) autoRefresh(hash, fn, ms); }, ms); };

  async function thread(q) {
    const m = modal('Wątek', '<div class="loading"><span class="spin"></span>Wczytuję…</div>', '', { wide: true });
    let j; try { j = await api('seq_thread', q); } catch (e) { m.close(); return; }
    const who = j.enr ? (j.enr.name ? `${j.enr.name} &lt;${esc(j.enr.email)}&gt;` : esc(j.enr.email)) : esc((j.fu.to[0] || {}).email || '');
    $('.mc-h h3', m.el).innerHTML = who;
    $('.mc-b', m.el).innerHTML = `${j.seq ? `<p class="muted" style="margin-bottom:10px">Sekwencja: <a class="lnk" href="#sekwencja/${j.seq.id}">${esc(j.seq.name)}</a> · ${ebadge(j.enr.status, j.enr.reason)}</p>` : `<p class="muted" style="margin-bottom:10px">Przypomnienie · <span class="badge ${FUC[j.fu.status]}">${FUST[j.fu.status]}</span></p>`}
      <div class="sq-thread">${j.msgs.map(x => `<div class="sq-msg ${x.dir} ${x.cls}"><div class="sq-mh"><b>${x.dir === 'out' ? (x.cls === 'fu' ? 'Przypomnienie' : x.step !== null && j.seq ? 'Krok ' + (x.step + 1) : 'Ty') : x.cls === 'auto' ? 'Autoodpowiedź' : x.cls === 'bounce' ? 'Zwrot (adres nie działa)' : x.cls === 'unsub' ? 'Wypis' : esc(x.from)}</b>
        <span class="grow"></span><small>${esc(when(x.at))}${x.opens ? ' · otwarty' : ''}</small></div><div class="sq-ms">${esc(x.subject)}</div>
        <div class="sq-mb">${x.dir === 'out' ? clean(x.body) : esc(x.body).replace(/\n/g, '<br>')}</div></div>`).join('')}</div>`;
    const last = [...j.msgs].reverse().find(x => x.dir === 'out');
    const to = j.enr ? [{ email: j.enr.email, name: j.enr.name }] : j.fu.to;
    const subj = last ? last.subject : '';
    const foot = $('.mc-f', m.el) || (m.el.insertAdjacentHTML('beforeend', '<div class="mc-f"></div>'), $('.mc-f', m.el));
    foot.innerHTML = `${j.enr && ['replied', 'stopped', 'finished'].includes(j.enr.status) ? `<button class="b b-ghost" id="thRes">${ICON('play')}Wznów kroki dla tej osoby</button>` : ''}
      ${j.enr && ['active', 'queued'].includes(j.enr.status) ? `<button class="b b-ghost" id="thStop">${ICON('pause')}Zatrzymaj dla tej osoby</button>` : ''}
      <span class="grow"></span><button class="b b-pri" id="thRep">${ICON('reply')}Odpowiedz</button>`;
    $('#thRep').onclick = () => { m.close(); W.compose({ to, subject: /^(re|odp):/i.test(subj) ? subj : 'Re: ' + subj, in_reply_to: j.in_reply_to, references: j.references, html: '<p><br></p>' }); };
    
    
    return j;
  }

  ROUTES.przypomnienia = async () => {
    const f = ROUTES.przypomnienia.f || 'scheduled';
    setTop('Przypomnienia', 'Maile, które same się przypomną, jeśli nikt nie odpisze', `<button class="b b-ghost" id="fuDef">${ICON('pen')}Domyślna treść</button><button class="b b-pri" id="fuNew">${ICON('plus')}Nowa wiadomość</button>`);
    $('#fuNew').onclick = () => W.compose();
    view().innerHTML = '<div class="loading"><span class="spin"></span>Wczytuję…</div>';
    const j = await api('fu_list', { status: f === 'all' ? '' : f });
    C.fu = j.counts.scheduled || 0; C.fu_default = j.default; paintNav();
    $('#fuDef').onclick = () => fuEdit(null, j.default);
    const cnt = k => j.counts[k] || 0;
    view().innerHTML = `<div class="kpis"><div class="kpi"><span class="ki">${ICON('clock')}</span><b>${cnt('scheduled')}</b><span>zaplanowanych</span></div>
      <div class="kpi"><span class="ki">${ICON('send')}</span><b>${cnt('sent')}</b><span>wysłanych przypomnień</span></div>
      <div class="kpi lime"><span class="ki">${ICON('reply')}</span><b>${cnt('replied')}</b><span>odpisało</span></div>
      <div class="kpi"><span class="ki">${ICON('x')}</span><b>${cnt('cancelled') + cnt('failed')}</b><span>anulowanych</span></div></div>
      <div class="card" style="margin-top:20px"><div class="card-h"><div class="seg" id="fuSeg">${['scheduled', 'sent', 'replied', 'cancelled', 'all'].map(k => `<button data-f="${k}" class="${f === k ? 'on' : ''}">${k === 'all' ? 'Wszystkie' : FUST[k]}</button>`).join('')}</div><span class="grow"></span>
        <small class="muted">Przy pisaniu maila zaznacz „Przypomnij, jeśli nie odpisze”.</small></div>
      ${j.items.length ? `<div class="tbl-w"><table class="tbl big"><thead><tr><th>Do</th><th>Temat</th><th>Wysłano</th><th>Przypomnienie</th><th>Status</th><th></th></tr></thead><tbody>
        ${j.items.map(x => `<tr class="click" data-id="${x.id}"><td><b>${esc(x.to.map(a => a.name || a.email).join(', '))}</b><br><small>${esc(x.to.map(a => a.email).join(', '))}</small></td>
          <td>${esc(x.subject || '(bez tematu)')}</td><td>${esc(fmtDate(x.sent_at))}</td>
          <td>${x.status === 'scheduled' ? `${esc(when(x.due_at))}<br><small>${esc(rel(x.due_at))} · po ${x.days} dniach${x.business ? ' rob.' : ''}</small>` : x.done_at ? esc(fmtDate(x.done_at)) : '-'}</td>
          <td><span class="badge ${FUC[x.status]}">${FUST[x.status]}</span>${x.note ? `<br><small>${esc(x.note.replace(/^#+\s*/, ''))}</small>` : ''}</td>
          <td><div class="row" style="gap:6px;flex-wrap:nowrap;justify-content:flex-end">${x.status === 'scheduled' ? `<button class="ib" data-a="edit" title="Zmień">${ICON('pen')}</button><button class="ib" data-a="now" title="Wyślij teraz">${ICON('send')}</button><button class="ib" data-a="cancel" title="Anuluj">${ICON('x')}</button>`
            : ['cancelled', 'failed'].includes(x.status) ? `<button class="ib" data-a="restore" title="Przywróć">${ICON('undo')}</button><button class="ib" data-a="del" title="Usuń z listy">${ICON('trash')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><div class="ei">${ICON('bell')}</div><h4>${f === 'scheduled' ? 'Brak zaplanowanych przypomnień' : 'Pusto'}</h4><p>Pisząc maila zaznacz pod treścią <b>Przypomnij, jeśli nie odpisze</b>. Jeśli w ciągu tylu dni nie przyjdzie odpowiedź, przypomnienie pójdzie samo, w tym samym wątku.</p></div>`}</div>`;
    $('#fuSeg').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; ROUTES.przypomnienia.f = b.dataset.f; ROUTES.przypomnienia(); };
    $$('tr.click').forEach(r => r.onclick = async e => {
      const id = +r.dataset.id, x = j.items.find(y => y.id === id), b = e.target.closest('[data-a]');
      if (!b) return thread({ fu: id });
      const a = b.dataset.a;
      if (a === 'edit') return fuEdit(x);
      if (a === 'now') { if (!(await confirmBox('Wysłać przypomnienie teraz?', 'Pójdzie od razu, w tym samym wątku.', 'Wyślij', false))) return; await api('fu_send_now', { id }); toast('Przypomnienie wysłane'); }
      if (a === 'cancel') { await api('fu_cancel', { id }); toast('Anulowano'); }
      if (a === 'restore') { await api('fu_restore', { id }); toast('Przywrócono'); }
      if (a === 'del') { await api('fu_delete', { id }); }
      ROUTES.przypomnienia();
    });
    autoRefresh('#przypomnienia', ROUTES.przypomnienia, 60000);
  };
  function fuEdit(x, def) {
    const d = x || def || C.fu_default || { days: 5, business: true, html: '' };
    const m = modal(x ? 'Przypomnienie' : 'Domyślna treść przypomnienia', `${x ? `<p class="muted" style="margin-bottom:12px">Do: <b>${esc(x.to.map(a => a.email).join(', '))}</b> · temat: Re: ${esc(x.subject)}</p>` : '<p class="muted" style="margin-bottom:12px">Ta treść podstawia się, gdy zaznaczasz przypomnienie przy pisaniu maila. Możesz ją tam zmienić dla konkretnej wiadomości.</p>'}
      <div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><span>Wyślij po</span><input type="number" min="1" max="60" id="feD" class="sq-num" value="${d.days}"><span>dniach</span><label class="sq-chk"><input type="checkbox" id="feB" ${d.business ? 'checked' : ''}> roboczych</label><span class="muted">bez odpowiedzi</span></div>
      <div id="feEd"></div><p class="hint" style="margin-top:8px">Podpis i cytat poprzedniej wiadomości dodadzą się same.</p>`,
      `<button class="b b-ghost" data-close>Anuluj</button><button class="b b-pri" id="feOk">${ICON('check')}Zapisz</button>`, { wide: true });
    const ed = window.RTE.create($('#feEd'), RTEopts({ html: d.html, small: true, placeholder: 'Treść przypomnienia…' }));
    $('#feOk').onclick = async () => {
      const p = { days: +$('#feD').value || 5, business: $('#feB').checked, html: ed.html };
      if (x) { const r = await api('fu_save', Object.assign({ id: x.id }, p)); toast('Zapisano, wyjdzie ' + when(r.due_at)); }
      else { const r = await api('fu_default_save', p); C.fu_default = r.default; toast('Zapisano domyślną treść'); }
      m.close(); if (location.hash === '#przypomnienia') ROUTES.przypomnienia();
    };
  }

  const FU = { on: false, days: 5, business: true, html: '' };
  function fuReset() { const d = C.fu_default || { days: 5, business: true, html: '' }; FU.on = false; FU.remember = false; FU.days = d.days; FU.business = d.business; FU.html = d.html; }
  function fuLabel() { return `po <b>${FU.days}</b> ${FU.business ? 'dniach roboczych' : 'dniach'}`; }
  function hookComposer() {
    const box = $('#composer'); if (!box || box.hidden) return;
    const foot = box.querySelector('.cp-foot'); if (!foot || box.querySelector('#fuRow')) return;
    fuReset();
    foot.insertAdjacentHTML('beforebegin', `<div class="fu-row" id="fuRow"><label class="sq-chk"><input type="checkbox" id="fuOn"> ${ICON('bell')} Przypomnij, jeśli nie odpisze</label>
      <span id="fuInfo" class="muted" hidden></span><button type="button" class="lnk" id="fuSet" hidden>zmień</button></div>`);
    const paint = () => { $('#fuInfo').hidden = !FU.on; $('#fuSet').hidden = !FU.on; $('#fuInfo').innerHTML = fuLabel(); $('#fuRow').classList.toggle('on', FU.on); };
    $('#fuOn').onchange = e => { FU.on = e.target.checked; paint(); };
    $('#fuSet').onclick = () => {
      const m = modal('Przypomnienie', `<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><span>Wyślij po</span><input type="number" min="1" max="60" id="fcD" class="sq-num" value="${FU.days}"><span>dniach</span><label class="sq-chk"><input type="checkbox" id="fcB" ${FU.business ? 'checked' : ''}> roboczych</label><span class="muted">jeśli nikt nie odpisze</span></div>
        <div id="fcEd"></div><label class="sq-chk" style="margin-top:10px"><input type="checkbox" id="fcR"> zapamiętaj jako domyślne</label><p class="hint" style="margin-top:8px">Przypomnienie pójdzie jako odpowiedź w tym samym wątku, z cytatem Twojej wiadomości. Wysyłka w dni robocze 8-17.</p>`,
        `<button class="b b-ghost" data-close>Anuluj</button><button class="b b-pri" id="fcOk">${ICON('check')}Gotowe</button>`, { wide: true });
      const ed = window.RTE.create($('#fcEd'), RTEopts({ html: FU.html, small: true, placeholder: 'Treść przypomnienia…' }));
      $('#fcOk').onclick = () => { FU.days = Math.max(1, Math.min(60, +$('#fcD').value || 5)); FU.business = $('#fcB').checked; FU.html = ed.html; FU.remember = $('#fcR').checked; m.close(); paint(); };
    };
    paint();
  }
  const cpObs = new MutationObserver(() => hookComposer());
  const cpEl = $('#composer'); if (cpEl) cpObs.observe(cpEl, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  const ofetch = window.fetch;
  window.fetch = function (url, opt) {
    let fu = null;
    try {
      if (typeof url === 'string' && /mail\.php\?action=send(&|$)/.test(url) && FU.on && opt && typeof opt.body === 'string' && $('#fuRow')) {
        const b = JSON.parse(opt.body);
        fu = { on: 1, days: FU.days, business: FU.business, html: FU.html, remember: FU.remember ? 1 : 0 };
        b.followup = fu;
        opt = Object.assign({}, opt, { body: JSON.stringify(b) });
      }
    } catch (e) { fu = null; }
    const p = ofetch.call(this, url, opt);
    if (fu) p.then(r => r.clone().json()).then(j => { if (j && j.ok) { fuReset(); if (fu.remember) C.fu_default = { days: fu.days, business: fu.business, html: fu.html }; C.fu++; paintNav(); setTimeout(() => toast(`Przypomnienie zaplanowane: po ${fu.days} ${fu.business ? 'dniach roboczych' : 'dniach'}, jeśli nikt nie odpisze`), 1600); } }).catch(() => {});
    return p;
  };
})();
