
(function () {
  const ICON = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
  const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'P', 'DIV', 'A', 'UL', 'OL', 'LI', 'SPAN', 'IMG', 'H2', 'H3', 'BLOCKQUOTE', 'FONT', 'TABLE', 'TBODY', 'TR', 'TD', 'SMALL', 'HR', 'SUP', 'SUB']);
  const COLORS = ['#0d1020', '#2a2f45', '#636a85', '#3b5bff', '#2a2fd6', '#17a35a', '#e5484d', '#d97706', '#7c3aed', '#db2777', '#ffffff'];

  function clean(html) {
    const doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
    const root = doc.body.firstChild;
    (function walk(n) {
      [...n.childNodes].forEach(c => {
        if (c.nodeType === 8) { c.remove(); return; }
        if (c.nodeType !== 1) return;
        if (['SCRIPT', 'STYLE', 'META', 'LINK', 'IFRAME', 'OBJECT', 'TITLE', 'HEAD', 'XML', 'O:P'].includes(c.tagName)) { c.remove(); return; }
        walk(c);
        if (!ALLOWED.has(c.tagName)) { c.replaceWith(...c.childNodes); return; }
        [...c.attributes].forEach(a => {
          const k = a.name.toLowerCase();
          const keep = (c.tagName === 'A' && k === 'href') || (c.tagName === 'IMG' && ['src', 'alt', 'width', 'height'].includes(k)) ||
            (k === 'style' && /^(color|background-color|text-align|font-weight|font-style|text-decoration|font-size|width|max-width|height|border-radius|margin|padding|vertical-align|border|line-height)\s*:/i.test(a.value.trim())) ||
            (c.tagName === 'FONT' && k === 'color') || (['TD', 'TABLE'].includes(c.tagName) && ['width', 'valign', 'align', 'cellpadding', 'cellspacing'].includes(k));
          if (!keep) c.removeAttribute(a.name);
          if (k === 'href' && /^\s*javascript:/i.test(a.value)) c.removeAttribute('href');
          if (k === 'src' && !/^(https?:|data:image\/)/i.test(a.value)) c.removeAttribute('src');
          if (k === 'style') c.setAttribute('style', a.value.split(';').filter(d => /^\s*(color|background-color|text-align|font-weight|font-style|text-decoration|font-size|width|max-width|height|border-radius|margin|padding|vertical-align|border|line-height)\s*:/i.test(d) && !/url\(|expression/i.test(d)).join(';'));
        });
      });
    })(root);
    return root.innerHTML;
  }

  function create(host, o = {}) {
    o = Object.assign({ html: '', placeholder: 'Napisz wiadomość…', small: false, vars: false, image: true, onChange: null, upload: null, full: true }, o);
    host.innerHTML = `<div class="ed${o.small ? ' small' : ''}"><div class="ed-tb">
      <select data-c="block" title="Styl"><option value="p">Tekst</option><option value="h2">Nagłówek</option><option value="h3">Podtytuł</option><option value="blockquote">Cytat</option></select>
      <span class="sep"></span>
      <button type="button" data-c="bold" title="Pogrubienie (Ctrl+B)">${ICON('bold')}</button>
      <button type="button" data-c="italic" title="Kursywa (Ctrl+I)">${ICON('italic')}</button>
      <button type="button" data-c="underline" title="Podkreślenie (Ctrl+U)">${ICON('under')}</button>
      <button type="button" data-c="color" title="Kolor tekstu">${ICON('palette')}</button>
      <span class="sep"></span>
      <button type="button" data-c="insertUnorderedList" title="Lista">${ICON('ul')}</button>
      <button type="button" data-c="insertOrderedList" title="Lista numerowana">${ICON('ol')}</button>
      <button type="button" data-c="justifyLeft" title="Do lewej">${ICON('al')}</button>
      <button type="button" data-c="justifyCenter" title="Wyśrodkuj">${ICON('ac')}</button>
      <span class="sep"></span>
      <button type="button" data-c="link" title="Link (Ctrl+K)">${ICON('link')}</button>
      ${o.image ? `<button type="button" data-c="image" title="Obrazek">${ICON('image')}</button>` : ''}
      ${o.vars ? `<button type="button" data-c="vars" title="Wstaw imię odbiorcy itp.">${ICON('brace')}</button>` : ''}
      <button type="button" data-c="removeFormat" title="Wyczyść formatowanie">${ICON('eraser')}</button>
    </div><div class="ed-area" contenteditable="true" data-ph="${o.placeholder}"></div></div>`;
    const area = host.querySelector('.ed-area'), tb = host.querySelector('.ed-tb');
    area.innerHTML = clean(o.html);
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
    let saved = null;
    const keep = () => { const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restore = () => { area.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    const fire = () => { o.onChange && o.onChange(api.html); sync(); };
    const exec = (c, v = null) => { restore(); document.execCommand(c, false, v); keep(); fire(); };
    function sync() {
      tb.querySelectorAll('button[data-c]').forEach(b => { try { b.classList.toggle('on', ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList'].includes(b.dataset.c) && document.queryCommandState(b.dataset.c)); } catch (e) {} });
      try { const v = (document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, ''); tb.querySelector('select').value = ['h2', 'h3', 'blockquote'].includes(v) ? v : 'p'; } catch (e) {}
    }
    area.addEventListener('keyup', () => { keep(); sync(); });
    area.addEventListener('mouseup', () => { keep(); sync(); });
    area.addEventListener('input', () => { keep(); fire(); });
    area.addEventListener('blur', keep);
    area.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); keep(); linkPop(); }
    });
    area.addEventListener('paste', e => {
      const cd = e.clipboardData; if (!cd) return;
      const file = [...cd.files || []].find(f => f.type.startsWith('image/'));
      if (file && o.upload) { e.preventDefault(); keep(); upImg(file); return; }
      const h = cd.getData('text/html');
      e.preventDefault();
      if (h) document.execCommand('insertHTML', false, clean(h));
      else document.execCommand('insertText', false, cd.getData('text/plain'));
      fire();
    });
    area.addEventListener('drop', e => {
      const file = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith('image/'));
      if (file && o.upload) { e.preventDefault(); area.focus(); keep(); upImg(file); }
    });
    area.addEventListener('click', e => {
      area.querySelectorAll('img.sel').forEach(i => i.classList.remove('sel'));
      if (e.target.tagName === 'IMG') { e.target.classList.add('sel'); imgPop(e.target); }
      if (e.target.closest('a') && (e.ctrlKey || e.metaKey)) window.open(e.target.closest('a').href, '_blank', 'noopener');
    });
    tb.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
    tb.querySelector('select').addEventListener('change', e => exec('formatBlock', e.target.value));
    tb.addEventListener('click', e => {
      const b = e.target.closest('button[data-c]'); if (!b) return;
      const c = b.dataset.c;
      if (c === 'link') return linkPop(b);
      if (c === 'image') return imagePop(b);
      if (c === 'color') return colorPop(b);
      if (c === 'vars') return varsPop(b);
      exec(c);
    });

    let popEl = null;
    function closePop() { if (popEl) { popEl.remove(); popEl = null; document.removeEventListener('mousedown', outside, true); } }
    function outside(e) { if (popEl && !popEl.contains(e.target)) closePop(); }
    function pop(anchor, html) {
      closePop();
      popEl = document.createElement('div'); popEl.className = 'pop'; popEl.innerHTML = html;
      document.body.appendChild(popEl);
      const r = (anchor || tb).getBoundingClientRect();
      popEl.style.top = (scrollY + r.bottom + 6) + 'px';
      popEl.style.left = Math.max(8, Math.min(scrollX + r.left, innerWidth - popEl.offsetWidth - 12)) + 'px';
      setTimeout(() => document.addEventListener('mousedown', outside, true));
      return popEl;
    }
    function linkPop(anchor) {
      const sel = getSelection(); const cur = sel.anchorNode && sel.anchorNode.parentElement?.closest('a');
      const p = pop(anchor || tb.querySelector('[data-c=link]'), `<label class="f"><span>Adres linku</span><input placeholder="https://…" value="${cur ? cur.getAttribute('href') : ''}"></label>
        <div class="row end">${cur ? '<button type="button" data-x="un">Usuń link</button>' : ''}<button type="button" class="b b-pri b-sm" data-x="ok">Wstaw</button></div>`);
      const inp = p.querySelector('input'); inp.focus();
      const ok = () => {
        let u = inp.value.trim(); if (!u) return closePop();
        if (!/^(https?:|mailto:|tel:|\{\{)/i.test(u)) u = (/@/.test(u) && !/\//.test(u) ? 'mailto:' : 'https://') + u;
        closePop(); restore();
        if (getSelection().isCollapsed && !cur) document.execCommand('insertHTML', false, `<a href="${u.replace(/"/g, '&quot;')}">${u.replace(/^mailto:|^https?:\/\//, '')}</a>`);
        else document.execCommand('createLink', false, u);
        keep(); fire();
      };
      p.querySelector('[data-x=ok]').onclick = ok;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') closePop(); };
      const un = p.querySelector('[data-x=un]'); if (un) un.onclick = () => { closePop(); restore(); document.execCommand('unlink'); fire(); };
    }
    function colorPop(anchor) {
      const p = pop(anchor, `<b style="font-size:12.5px">Kolor tekstu</b><div class="sw-row">${COLORS.map(c => `<button type="button" data-col="${c}" style="background:${c}" title="${c}"></button>`).join('')}</div>`);
      p.onclick = e => { const b = e.target.closest('[data-col]'); if (!b) return; closePop(); exec('foreColor', b.dataset.col); };
    }
    function varsPop(anchor) {
      const p = pop(anchor, `<b style="font-size:12.5px">Wstaw dane odbiorcy</b>
        <button type="button" data-v="{{imie|}}">Imię <small class="muted">{{imie}}</small></button>
        <button type="button" data-v="{{nazwa}}">Imię i nazwisko <small class="muted">{{nazwa}}</small></button>
        <button type="button" data-v="{{firma}}">Firma <small class="muted">{{firma}}</small></button>
        <button type="button" data-v="{{email}}">E-mail <small class="muted">{{email}}</small></button>
        <small class="muted" style="max-width:240px">Jeśli kontakt nie ma imienia, w <b>{{imie|Kliencie}}</b> wstawi się tekst po kresce.</small>`);
      p.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; closePop(); exec('insertText', b.dataset.v); };
    }
    function imagePop(anchor) {
      const p = pop(anchor, `<button type="button" data-x="up">${ICON('upload')} Wgraj z komputera</button>${o.gallery ? `<button type="button" data-x="gal">${ICON('image')} Wybierz z galerii</button>` : ''}
        <label class="f"><span>albo adres obrazka</span><input placeholder="https://…"></label><div class="row end"><button type="button" class="b b-pri b-sm" data-x="ok">Wstaw</button></div>`);
      p.querySelector('[data-x=up]').onclick = () => { closePop(); pickFile('image/*', upImg); };
      const g = p.querySelector('[data-x=gal]'); if (g) g.onclick = () => { closePop(); o.gallery(url => insImg(url)); };
      p.querySelector('[data-x=ok]').onclick = () => { const u = p.querySelector('input').value.trim(); closePop(); if (u) insImg(u); };
    }
    function insImg(url) { restore(); document.execCommand('insertHTML', false, `<img src="${url.replace(/"/g, '&quot;')}" alt="" style="max-width:100%;height:auto">`); keep(); fire(); }
    async function upImg(file) { if (!o.upload) return; const url = await o.upload(file); if (url) insImg(url); }
    function imgPop(img) {
      const w = img.getAttribute('width') || img.style.width || '';
      const p = pop(img, `<b style="font-size:12.5px">Obrazek</b><label class="f"><span>Szerokość (px, puste = pełna)</span><input type="number" min="20" max="1200" value="${parseInt(w) || ''}"></label>
        <label class="f"><span>Link po kliknięciu</span><input placeholder="https://…" value="${img.closest('a') ? img.closest('a').getAttribute('href') : ''}"></label>
        <div class="row"><button type="button" data-x="del" style="color:var(--bad)">Usuń</button><span class="grow"></span><button type="button" class="b b-pri b-sm" data-x="ok">Zapisz</button></div>`);
      const [wi, li] = p.querySelectorAll('input');
      p.querySelector('[data-x=ok]').onclick = () => {
        const v = parseInt(wi.value);
        if (v) { img.setAttribute('width', v); img.style.width = v + 'px'; } else { img.removeAttribute('width'); img.style.width = ''; }
        img.style.maxWidth = '100%'; img.style.height = 'auto';
        const href = li.value.trim(), a = img.closest('a');
        if (href) { if (a) a.href = href; else { const na = document.createElement('a'); na.href = /^https?:/.test(href) ? href : 'https://' + href; img.replaceWith(na); na.appendChild(img); } }
        else if (a) a.replaceWith(img);
        closePop(); fire();
      };
      p.querySelector('[data-x=del]').onclick = () => { (img.closest('a') || img).remove(); closePop(); fire(); };
    }

    const api = {
      area,
      get html() { const c = area.cloneNode(true); c.querySelectorAll('img.sel').forEach(i => i.classList.remove('sel')); return c.innerHTML.replace(/<p><br><\/p>$/i, ''); },
      set html(v) { area.innerHTML = clean(v); },
      insert(h) { restore(); document.execCommand('insertHTML', false, h); keep(); fire(); },
      focus(end) { area.focus(); if (end === 'start') { const r = document.createRange(); r.setStart(area, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); keep(); } },
      get text() { return area.innerText.trim(); },
    };
    return api;
  }

  function pickFile(accept, cb, multiple) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = !!multiple;
    i.onchange = () => { if (i.files.length) cb(multiple ? [...i.files] : i.files[0]); };
    i.click();
  }
  window.RTE = { create, clean, pickFile };
})();
