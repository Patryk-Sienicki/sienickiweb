
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const S = window.SITE, IC = window.ICONS;
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const svg = (name, cls = 'ico', sw = 2.2) =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${IC[name] || ''}</svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const CODES = S.langs.map(l => l.code);
  let LANG = 'pl', autoLang = false;
  function pick(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function t(key) {
    let v = pick(I18N[LANG], key);
    if (v === undefined) v = pick(I18N.en, key);
    if (v === undefined) v = pick(I18N.pl, key);
    return v === undefined ? key : v;
  }
  function detectLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && CODES.includes(q)) return q;
    const saved = store.get('sw_lang');
    if (saved && CODES.includes(saved)) return saved;
    autoLang = true;

    if (/bot|crawl|spider|slurp|google|bing|yandex|duckduck|baidu|gpt|claude|anthropic|perplexity|openai|lighthouse|headless|preview/i.test(navigator.userAgent || '')) return 'pl';
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'pl'];
    for (const l of list) {
      const base = String(l).toLowerCase().split('-')[0];
      if (CODES.includes(base)) return base;
      if (base === 'ua') return 'uk';
      if (base === 'sk') return 'cs';
      if (base === 'be' || base === 'ru') return 'uk' in I18N ? 'uk' : 'en';
    }
    return 'en';
  }

  function splitEl(el) {
    const html = el.dataset.html !== undefined ? t(el.dataset.i18n) : esc(t(el.dataset.i18n));

    const tmp = document.createElement('div'); tmp.innerHTML = html;
    let i = 0; const out = [];
    tmp.childNodes.forEach(n => {
      const isEm = n.nodeType === 1;
      const words = (n.textContent || '').split(/(\s+)/);
      words.forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) { out.push(' '); return; }
        const inner = isEm ? `<em>${esc(w)}</em>` : esc(w);
        out.push(`<span class="w"><span style="--i:${i++}">${inner}</span></span>`);
      });
    });
    el.innerHTML = out.join('');
  }

  function applyStatic() {
    $$('[data-i18n]').forEach(el => {
      if (el.classList.contains('split')) return splitEl(el);
      const v = t(el.dataset.i18n);
      if (el.dataset.html !== undefined) el.innerHTML = v; else el.textContent = v;
    });
    $$('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
    $$('.split:not([data-i18n])').forEach(el => {  });
    document.title = t('meta.title');
    const lv = $('.badge .live'); if (lv) lv.textContent = S.available === false ? t('hero.busy') : t('hero.live');
    renderAnn();
    $('meta[name=description]').setAttribute('content', t('meta.desc'));
  }

  function renderAnn() {
    const a = S.announce, old = $('#ann'); if (old) old.remove();
    let closed = false; try { closed = sessionStorage.getItem('sw_ann_x') === JSON.stringify(a && a.text); } catch (e) {}
    const txt = a && a.on && a.text ? (a.text[LANG] || a.text.pl || '') : '';
    document.body.classList.toggle('has-ann', !!txt && !closed);
    if (!txt || closed) return;
    const el = document.createElement('div'); el.id = 'ann'; el.className = 'ann ann-' + (a.tone || 'acc');
    el.innerHTML = (a.link ? `<a href="${esc(a.link)}">${esc(txt)} <span aria-hidden="true">→</span></a>` : `<span>${esc(txt)}</span>`) + '<button type="button" aria-label="Zamknij">✕</button>';
    $('button', el).addEventListener('click', () => { try { sessionStorage.setItem('sw_ann_x', JSON.stringify(a.text)); } catch (e) {} el.remove(); document.body.classList.remove('has-ann'); });
    document.body.prepend(el);
  }
  function setLang(code, save) {
    if (save && code !== LANG) window.SWT && SWT.ev('lang', code);
    LANG = code;
    root.lang = code;
    if (save) { store.set('sw_lang', code); autoLang = false; }
    const L = S.langs.find(l => l.code === code);
    $('#langFlag').innerHTML = flag(code); $('#langCode').textContent = code.toUpperCase();
    applyStatic();
    renderLangMenu(); renderMarquee(); renderServices(); renderPortfolio(); renderAdmin(); renderSteps(); renderBrief(); renderFaq(); renderBudget(); renderBriefAtt(); restartRotator();

    requestAnimationFrame(() => $$('.split').forEach(el => { if (el.dataset.seen) el.classList.add('in'); else io.observe(el); }));
    observeReveal();
  }

  function renderLangMenu() {
    const m = $('#langMenu');
    m.innerHTML = S.langs.map(l => `<button role="menuitem" data-l="${l.code}" class="${l.code === LANG ? 'on' : ''}">${flag(l.code)}${l.name}<small>${l.code.toUpperCase()}</small></button>`).join('') +
      (autoLang ? `<div class="lang-auto">${esc(t('ui.auto'))}</div>` : '');
    $('#footLangs').innerHTML = S.langs.map(l => `<button data-l="${l.code}">${flag(l.code)} ${l.name}</button>`).join('');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-l]');
    if (b) { setLang(b.dataset.l, true); $('#lang').classList.remove('open'); $('#langBtn').setAttribute('aria-expanded', 'false'); toast(S.langs.find(l => l.code === b.dataset.l).name); return; }
    if (e.target.closest('#langBtn')) { const o = $('#lang').classList.toggle('open'); $('#langBtn').setAttribute('aria-expanded', o); return; }
    if (!e.target.closest('#lang')) $('#lang').classList.remove('open');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#lang').classList.remove('open'); closeModal(); } });

  let toastT;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }

  window.addEventListener('load', () => {
    const intro = $('#intro');
    if (root.classList.contains('no-intro') || reduced) { intro.remove(); return; }
    setTimeout(() => { intro.classList.add('out'); try { sessionStorage.setItem('sw_intro', 1); } catch (e) {} setTimeout(() => intro.remove(), 1100); }, 1500);
  });

  function setTheme(th) {
    root.dataset.mode = th; store.set('sw_theme', th);
    $('meta[name=theme-color]').setAttribute('content', th === 'dark' ? '#090b12' : '#ffffff');
    dotsColors();
  }
  $('#themeBtn').addEventListener('click', e => {
    const next = root.dataset.mode === 'dark' ? 'light' : 'dark';
    window.SWT && SWT.ev('theme', next);
    if (!document.startViewTransition || reduced) { setTheme(next); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => setTheme(next));
    vt.ready.then(() => {
      document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
    });
  });

  if (finePointer && !reduced) {
    root.classList.add('has-cur');
    const c = $('.cur'), d = $('.cur-dot'), lab = $('.cur-label');
    let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
    addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; d.style.transform = `translate(${mx}px,${my}px)`; lab.style.left = mx + 'px'; lab.style.top = my + 'px'; }, { passive: true });
    (function loop() { cx += (mx - cx) * .18; cy += (my - cy) * .18; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    document.addEventListener('mouseover', e => {
      const v = e.target.closest('[data-cur]');
      const a = e.target.closest('a,button,.opt,input,textarea,label');
      c.classList.toggle('view', !!v); c.classList.toggle('big', !v && !!a);
      if (v) { lab.textContent = v.dataset.curLabel || '↕'; lab.style.opacity = 1; } else lab.style.opacity = 0;
    });
    document.addEventListener('mouseleave', () => { c.style.opacity = 0; d.style.opacity = 0; });
    document.addEventListener('mouseenter', () => { c.style.opacity = ''; d.style.opacity = ''; });
  }

  function magnet(el) {
    if (!finePointer) return;
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty('--bx', ((x - r.width / 2) * .25) + 'px');
      el.style.setProperty('--by', ((y - r.height / 2) * .35) + 'px');
      el.style.setProperty('--cx', x + 'px'); el.style.setProperty('--cy', y + 'px');
    });
    el.addEventListener('mouseleave', () => { el.style.setProperty('--bx', '0px'); el.style.setProperty('--by', '0px'); });
  }
  $$('.mag').forEach(magnet);

  const nav = $('#nav'); let lastY = 0;
  const sections = ['oferta', 'portfolio', 'panel', 'proces', 'faq', 'kontakt'].map(id => document.getElementById(id));
  function onScroll() {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 30);
    nav.classList.toggle('hide', y > lastY && y > 500 && !document.body.classList.contains('menu-open'));
    lastY = y;

    let act = null;
    sections.forEach(s => { if (s && s.getBoundingClientRect().top < innerHeight * .4) act = s.id; });
    $$('.nav-links a').forEach(a => a.classList.toggle('act', a.getAttribute('href') === '#' + act));
    movePill($('.nav-links a.act'));

    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? y / max : 0;
    $('#toTop').classList.toggle('show', y > 800);
    $('#toTop .ring circle').style.setProperty('--o', 157 - 157 * p);
    stepsProgress();
  }
  function movePill(a) {
    const pill = $('.nav-pill'); if (!pill) return;
    if (!a) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1; pill.style.left = a.offsetLeft + 'px'; pill.style.width = a.offsetWidth + 'px';
  }
  addEventListener('scroll', onScroll, { passive: true });
  $('#burger').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  $$('.nav-links a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-open')));
  $('#toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  $('#yr').textContent = new Date().getFullYear();

  const cv = $('#dots'), ctx = cv.getContext('2d');
  let DW, DH, dpr, dotC = '#c9cde0', accC = '#3b5bff', pm = { x: -999, y: -999 };
  function dotsColors() { const cs = getComputedStyle(root); dotC = root.dataset.mode === 'dark' ? 'rgba(255,255,255,.12)' : 'rgba(13,16,32,.13)'; accC = cs.getPropertyValue('--acc').trim() || '#3b5bff'; }
  function dotsSize() { dpr = Math.min(devicePixelRatio || 1, 2); DW = cv.offsetWidth; DH = cv.offsetHeight; cv.width = DW * dpr; cv.height = DH * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function dotsDraw() {
    ctx.clearRect(0, 0, DW, DH);
    const g = 30;
    for (let x = g / 2; x < DW; x += g) for (let y = g / 2; y < DH; y += g) {
      const d = Math.hypot(x - pm.x, y - pm.y);
      const k = Math.max(0, 1 - d / 160);
      ctx.beginPath();
      ctx.fillStyle = k > .02 ? accC : dotC;
      ctx.globalAlpha = k > .02 ? .25 + k * .75 : 1;
      const ox = k ? (x - pm.x) * k * .18 : 0, oy = k ? (y - pm.y) * k * .18 : 0;
      ctx.arc(x + ox, y + oy, 1.2 + k * 2.2, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  let dotsRaf;
  function dotsTick() { cancelAnimationFrame(dotsRaf); dotsRaf = requestAnimationFrame(dotsDraw); }
  $('.hero').addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); pm.x = e.clientX - r.left; pm.y = e.clientY - r.top; dotsTick(); });
  $('.hero').addEventListener('mouseleave', () => { pm.x = pm.y = -999; dotsTick(); });
  addEventListener('resize', () => { dotsSize(); dotsTick(); });
  dotsColors(); dotsSize(); dotsDraw();

  let rotTimer, rotIdx = 0;
  function restartRotator() {
    clearTimeout(rotTimer);
    const el = $('#rotTxt'); const words = t('hero.rot');
    if (reduced) { el.textContent = words[0]; return; }
    let txt = '', del = false; rotIdx = 0;
    (function step() {
      const w = words[rotIdx % words.length];
      if (!del) { txt = w.slice(0, txt.length + 1); el.textContent = txt; if (txt === w) { del = true; rotTimer = setTimeout(step, 2000); return; } rotTimer = setTimeout(step, 55 + Math.random() * 40); }
      else { txt = w.slice(0, txt.length - 1); el.textContent = txt; if (!txt) { del = false; rotIdx++; rotTimer = setTimeout(step, 250); return; } rotTimer = setTimeout(step, 28); }
    })();
  }

  const stack = $('#stack'), stackIn = $('#stackIn');
  if (finePointer && !reduced) {
    stack.addEventListener('mousemove', e => {
      const r = stack.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      stackIn.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 10}deg)`;
    });
    stack.addEventListener('mouseleave', () => stackIn.style.transform = '');
  }
  let heroI = 0, heroHover = false;
  $('.w-main').addEventListener('mouseenter', () => heroHover = true);
  $('.w-main').addEventListener('mouseleave', () => heroHover = false);
  setInterval(() => {
    if (heroHover || document.hidden) return;
    heroI = (heroI + 1) % S.portfolio.length;
    const p = S.portfolio[heroI], img = $('#heroImg');
    img.style.opacity = 0;
    setTimeout(() => { img.src = pfSrc(p)[0]; $('#heroUrl').textContent = p.url; img.onload = () => img.style.opacity = 1; }, 350);
  }, 4200);
  $('#heroImg').style.transition = 'transform 6s cubic-bezier(.45,0,.3,1), opacity .35s';

  function renderMarquee() {
    const items = [...t('mq'), ...S.marqueeTech];
    const one = items.map(i => `<span>${esc(i)}</span>`).join('');
    $('#mq').innerHTML = one + one;
  }

  function renderServices() {
    const items = t('svc.items');
    let h = items.map((s, i) => `<article class="svc rv" style="--d:${(i % 3) * .08}s"><span class="n">0${i + 1}</span><div class="svc-ic">${svg(S.services[i])}</div><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></article>`).join('');
    h += `<article class="svc wide rv"><div style="display:flex;gap:28px;align-items:center;flex-wrap:wrap"><div class="svc-ic" style="margin:0">${svg('rocket')}</div><div style="flex:1;min-width:240px"><h3>${esc(t('svc.wide'))}</h3><p>${esc(t('svc.wideD'))}</p></div><a class="btn btn-lime mag" href="#kontakt">${esc(t('nav.cta'))}${svg('ext')}</a></div></article>`;
    $('#svcGrid').innerHTML = h;
    $$('.svc').forEach(el => el.addEventListener('mousemove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
    $$('#svcGrid .mag').forEach(magnet);
  }

  let pfFilter = 'all';
  const mqMob = matchMedia('(max-width: 680px)');
  const pfSrc = p => mqMob.matches && p.imgM ? [p.imgM, p.wM || 780, p.hM || 1600] : [p.img, p.w || 1600, p.h || 1000];
  mqMob.addEventListener && mqMob.addEventListener('change', () => renderPortfolio());
  $('#heroImg').src = pfSrc(S.portfolio[0])[0]; $('#heroUrl').textContent = S.portfolio[0].url;
  const track = $('#pfTrack');
  function renderPortfolio() {
    const f = t('pf.f');
    $('#pfFilters').innerHTML = Object.keys(f).filter(k => k === 'all' || S.portfolio.some(p => p.cat === k))
      .map(k => `<button class="chip ${k === pfFilter ? 'on' : ''}" data-f="${k}">${esc(f[k])}<small style="opacity:.55">${k === 'all' ? S.portfolio.length : S.portfolio.filter(p => p.cat === k).length}</small></button>`).join('');
    track.innerHTML = S.portfolio.map((p, i) => {
      const it = t('pf.items.' + p.id);
      const tags = (it.tags || []).map((g, j) => `<span class="${j < (p.hl || 0) ? 'hl' : ''}">${esc(g)}</span>`).join('');
      const tabs = p.admin ? `<div class="pf-tabs"><button class="on" data-v="site">${esc(t('pf.site'))}</button><button data-v="admin">${esc(t('pf.admin'))}</button></div>` : '';
      return `<article class="pf ${pfFilter !== 'all' && p.cat !== pfFilter ? 'hid' : ''}" data-i="${i}" data-cat="${p.cat}">
        <div class="pf-frame">
          <div class="win-bar"><i></i><i></i><i></i><span>${svg('lock', '', 2.6)}${esc(p.url)}</span>${tabs}</div>
          <div class="pf-view" data-cur="scroll" tabindex="0" aria-label="${esc(p.name)}"><img src="${pfSrc(p)[0]}" alt="${esc(p.name)} – ${esc(t('pf.site'))}" width="${pfSrc(p)[1]}" height="${pfSrc(p)[2]}" loading="lazy" decoding="async" draggable="false"></div>
          <div class="pf-prog"><i></i></div>
          <div class="pf-hint">${svg('mouse', '', 2)}${esc(t('pf.hint'))}</div>
          <button class="pf-full" aria-label="${esc(t('pf.full'))}" title="${esc(t('pf.full'))}">${svg('expand', 'ico', 2.2)}</button>
        </div>
        <div class="pf-meta">
          <h3>${esc(p.name)} <small>${p.year}</small></h3>
          ${p.live ? `<a class="btn btn-ghost btn-sm" href="${esc(p.live)}" target="_blank" rel="noopener">${esc(t('pf.live'))}${svg('ext')}</a>` : ''}
          <p>${esc(it.d)}</p>
          <div class="pf-tags">${tags}</div>
        </div>
      </article>`;
    }).join('');
    $$('.pf').forEach(setupCard);
    pfUpdate();
  }
  function setupCard(card) {
    const p = S.portfolio[+card.dataset.i];
    const view = $('.pf-view', card), frame = $('.pf-frame', card), bar = $('.pf-prog i', card);
    let auto = false, raf, delay;
    const prog = () => {
      const max = view.scrollHeight - view.clientHeight;
      const ratio = view.clientHeight / view.scrollHeight;
      bar.style.height = Math.max(8, ratio * 100) + '%';
      bar.style.top = (max > 0 ? view.scrollTop / max : 0) * (100 - Math.max(8, ratio * 100)) + '%';
    };
    const stop = () => { auto = false; cancelAnimationFrame(raf); clearTimeout(delay); };
    const run = () => {
      if (!auto) return;
      const max = view.scrollHeight - view.clientHeight;
      if (view.scrollTop >= max - 1) { stop(); return; }
      view.scrollTop += Math.max(1.2, max / 900);
      raf = requestAnimationFrame(run);
    };
    view.addEventListener('scroll', prog, { passive: true });
    $('img', view).addEventListener('load', prog);
    if (finePointer && !reduced) {
      view.addEventListener('mouseenter', () => { frame.classList.add('touched'); delay = setTimeout(() => { auto = true; run(); window.SWT && SWT.ev('pf', p.id + '|scroll', null, true); }, 450); });
      view.addEventListener('mouseleave', stop);
    }
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => view.addEventListener(ev, () => { stop(); frame.classList.add('touched'); window.SWT && SWT.ev('pf', p.id + '|scroll', null, true); }, { passive: true }));
    $('.pf-full', card).addEventListener('click', () => (window.SWT && SWT.ev('pf', p.id + '|full'), openModal)(p, $('.pf-tabs .on', card) ? $('.pf-tabs .on', card).dataset.v : 'site'));
    $$('.pf-tabs button', card).forEach(b => b.addEventListener('click', () => {
      $$('.pf-tabs button', card).forEach(x => x.classList.toggle('on', x === b));
      stop(); if (b.dataset.v === 'admin') window.SWT && SWT.ev('pf', p.id + '|admin'); const img = $('img', view);
      img.classList.toggle('admin-img', b.dataset.v === 'admin');
      img.src = b.dataset.v === 'admin' ? p.admin : pfSrc(p)[0]; view.scrollTop = 0;
    }));
    prog();
  }

  $('#pfFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    pfFilter = b.dataset.f; window.SWT && SWT.ev('filter', pfFilter);
    $$('#pfFilters .chip').forEach(c => c.classList.toggle('on', c === b));
    $$('.pf').forEach(c => c.classList.toggle('hid', pfFilter !== 'all' && c.dataset.cat !== pfFilter));
    track.scrollTo({ left: 0 }); pfUpdate();
  });
  const visibleCards = () => $$('.pf:not(.hid)');
  const padL = () => parseFloat(getComputedStyle(track).paddingLeft) || 0;
  const cardX = c => c.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft - padL();
  function currentIdx() {
    const cards = visibleCards(); let best = 0, bd = 1e9;
    cards.forEach((c, i) => { const d = Math.abs(cardX(c) - track.scrollLeft); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function perView() { const c = visibleCards()[0]; return c ? Math.max(1, Math.round((track.clientWidth - padL() * 2 + 28) / (c.offsetWidth + 28))) : 1; }
  function pfUpdate() {
    const cards = visibleCards(), i = currentIdx();
    const pv = perView(); const last = Math.min(cards.length, i + pv);
    if (window.SWT && $('#portfolio').getBoundingClientRect().top < innerHeight * .6) for (let j = i; j < last; j++) { const c = cards[j]; if (c) SWT.ev('pf', S.portfolio[+c.dataset.i].id + '|view', null, true); }
    $('#pfCount').innerHTML = `<b>${String(i + 1).padStart(2, '0')}${pv > 1 && last > i + 1 ? '–' + String(last).padStart(2, '0') : ''}</b> / ${String(cards.length).padStart(2, '0')}`;
    $('#pfDots').innerHTML = cards.map((c, j) => `<button class="${j >= i && j < i + pv ? 'on' : ''}" data-j="${j}" aria-label="${j + 1}"></button>`).join('');
    $('#pfPrev').disabled = track.scrollLeft < 5;
    $('#pfNext').disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 5;
  }
  function goTo(j) { const cards = visibleCards(); j = Math.max(0, Math.min(cards.length - 1, j)); const c = cards[j]; if (c) track.scrollTo({ left: cardX(c), behavior: 'smooth' }); }
  $('#pfDots').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) goTo(+b.dataset.j); });
  $('#pfPrev').addEventListener('click', () => goTo(Math.max(0, currentIdx() - 1)));
  $('#pfNext').addEventListener('click', () => goTo(Math.min(visibleCards().length - 1, currentIdx() + 1)));
  new IntersectionObserver(es => { if (es[0].isIntersecting) setTimeout(pfUpdate, 300); }, { threshold: .3 }).observe(track);
  let pfT; track.addEventListener('scroll', () => { clearTimeout(pfT); pfT = setTimeout(pfUpdate, 60); }, { passive: true });

  (function () {
    let down = false, sx = 0, sl = 0, moved = false;
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.target.closest('button,a,.pf-view')) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('drag'); }
      if (moved) track.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => {
      if (!down) return; down = false;
      if (moved) { track.classList.remove('drag'); goTo(currentIdx()); }
    });
  })();

  track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') goTo(currentIdx() + 1); if (e.key === 'ArrowLeft') goTo(currentIdx() - 1); });

  let modalP = null;
  function openModal(p, view) {
    modalP = p;
    $('#mTitle').textContent = p.name;
    $('#mTabs').innerHTML = p.admin ? `<button class="${view !== 'admin' ? 'on' : ''}" data-v="site">${esc(t('pf.site'))}</button><button class="${view === 'admin' ? 'on' : ''}" data-v="admin">${esc(t('pf.admin'))}</button>` : '';
    $('#mTabs').style.display = p.admin ? '' : 'none';
    modalBody(view);
    $('#modal').classList.add('open'); document.body.classList.add('lock');
    setTimeout(() => $('#mClose').focus(), 50);
  }
  function modalBody(view) {
    const p = modalP;
    $('#mBody').innerHTML = `<div class="win"><div class="win-bar"><i></i><i></i><i></i><span>${svg('lock', '', 2.6)} ${esc(p.url)}${view === 'admin' ? '/admin' : ''}</span></div><div class="win-body"><img src="${view === 'admin' ? p.admin : pfSrc(p)[0]}" alt="${esc(p.name)}" style="${mqMob.matches && view !== 'admin' ? 'max-width:430px;margin:0 auto' : ''}"></div></div>`;
    $('#mBody').scrollTop = 0;
  }
  $('#mTabs').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; $$('#mTabs button').forEach(x => x.classList.toggle('on', x === b)); modalBody(b.dataset.v); });
  function closeModal() { if (!$('#modal').classList.contains('open')) return; $('#modal').classList.remove('open'); document.body.classList.remove('lock'); }
  $('#mClose').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.id === 'mBody') closeModal(); });

  function renderAdmin() {
    $('#admList').innerHTML = t('adm.items').map((a, i) => `<div class="adm-item rv" style="--d:${i * .08}s" data-k="${i}"><span class="ai">${svg(S.adminIcons[i])}</span><div><h4>${esc(a.t)}</h4><p>${esc(a.d)}</p></div></div>`).join('');
  }
  document.addEventListener('mouseover', e => {
    const it = e.target.closest('.adm-item,.hot'); if (!it) return;
    const k = it.dataset.k;
    $$('.hot').forEach(h => h.classList.toggle('show', h.dataset.k === k));
    $$('.adm-item').forEach(h => h.classList.toggle('on', h.dataset.k === k));
  });
  const adm = $('#admShot');
  if (finePointer && !reduced) {
    adm.addEventListener('mousemove', e => { const r = adm.getBoundingClientRect(); adm.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 + 'deg'); adm.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 8 + 'deg'); });
    adm.addEventListener('mouseleave', () => { adm.style.setProperty('--ry', '-8deg'); adm.style.setProperty('--rx', '4deg'); });
  }

  function renderSteps() {
    $('#steps').innerHTML = '<div class="steps-line"><i></i></div>' + t('pr.steps').map((s, i) => `<div class="step rv" style="--d:${i * .08}s"><div class="step-n">0${i + 1}</div><h4>${esc(s.t)}</h4><p>${esc(s.d)}</p></div>`).join('');
    stepsProgress();
  }
  function stepsProgress() {
    const el = $('#steps'); if (!el) return;
    const r = el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / (r.height + innerHeight * .25)));
    el.style.setProperty('--p', (p * 100) + '%');
    const steps = $$('.step', el);
    steps.forEach((s, i) => s.classList.toggle('lit', p >= (i / (steps.length - 1 || 1)) * .98 && p > 0.02));
  }

  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, suf = el.dataset.suf || '';
    const t0 = performance.now(), dur = 1600;
    (function f(now) {
      const k = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - k, 3)));
      el.innerHTML = v.toLocaleString(LANG === 'uk' ? 'uk-UA' : LANG) + (suf ? `<sup>${suf}</sup>` : '');
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  const brief = { type: null, feats: new Set(), time: null };
  function renderBrief() {
    const ck = svg('check', '', 3.4);
    const o = (arr, kind) => arr.map((x, i) => {
      const on = kind === 'type' ? brief.type === i : kind === 'time' ? brief.time === i : brief.feats.has(i);
      return `<button type="button" class="opt ${kind !== 'feat' ? 'radio' : ''} ${on ? 'on' : ''}" data-k="${kind}" data-i="${i}"><span class="ck">${ck}</span>${esc(x)}</button>`;
    }).join('');
    $('#briefCard').innerHTML = `
      <div class="bq"><h4><i>1</i>${esc(t('br.q1'))}</h4><div class="opts">${o(t('br.o1'), 'type')}</div></div>
      <div class="bq"><h4><i>2</i>${esc(t('br.q2'))}</h4><div class="opts">${o(t('br.o2'), 'feat')}</div></div>
      <div class="bq"><h4><i>3</i>${esc(t('br.q3'))}</h4><div class="opts">${o(t('br.o3'), 'time')}</div></div>
      <div class="brief-sum"><div class="meter"><small>${esc(t('br.meter'))} · <b id="mPct">0%</b></small><div class="meter-bar"><i id="mBar"></i></div></div><button class="btn btn-pri mag" id="briefSend" type="button">${esc(t('br.next'))}${svg('ext')}</button></div>`;
    magnet($('#briefSend')); briefMeter();
  }
  function briefMeter() {
    const p = (brief.type !== null ? 40 : 0) + Math.min(brief.feats.size, 3) * 12 + (brief.time !== null ? 24 : 0);
    $('#mBar').style.width = p + '%'; $('#mPct').textContent = p + '%';
  }
  $('#briefCard').addEventListener('click', e => {
    const b = e.target.closest('.opt');
    if (b) {
      const i = +b.dataset.i, k = b.dataset.k;
      if (k === 'type') brief.type = brief.type === i ? null : i;
      else if (k === 'time') brief.time = brief.time === i ? null : i;
      else brief.feats.has(i) ? brief.feats.delete(i) : brief.feats.add(i);
      $$(`.opt[data-k="${k}"]`).forEach(x => {
        const j = +x.dataset.i;
        x.classList.toggle('on', k === 'type' ? brief.type === j : k === 'time' ? brief.time === j : brief.feats.has(j));
      });
      briefMeter(); return;
    }
    if (e.target.closest('#briefSend')) {
      if (brief.type === null) { toast(t('br.need')); return; }
      briefAttached = true; renderBriefAtt(); window.SWT && SWT.ev('brief', brief.type, { f: [...brief.feats].join(','), tm: brief.time });
      document.getElementById('kontakt').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      toast(t('br.added'));
    }
  });
  let briefAttached = false;
  function briefLines() {
    if (brief.type === null) return [];
    const l = [`${t('br.l1')}: ${t('br.o1')[brief.type]}`];
    if (brief.feats.size) l.push(`${t('br.l2')}: ${[...brief.feats].sort((a, b) => a - b).map(i => t('br.o2')[i]).join(', ')}`);
    if (brief.time !== null) l.push(`${t('br.l3')}: ${t('br.o3')[brief.time]}`);
    return l;
  }
  function renderBriefAtt() {
    const el = $('#briefAtt');
    if (!briefAttached || brief.type === null) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = `<b>${svg('check', 'ico', 3)}${esc(t('ct.briefT'))}</b><p>${briefLines().map(esc).join('<br>')}</p><div class="ba-act"><a href="#brief">${esc(t('ct.briefEdit'))}</a><button type="button" id="briefRm" aria-label="${esc(t('ct.briefRm'))}">✕</button></div>`;
  }
  document.addEventListener('click', e => { if (e.target.closest('#briefRm')) { briefAttached = false; renderBriefAtt(); } });

  $('#briefCard').addEventListener('click', () => { if (briefAttached) setTimeout(renderBriefAtt, 0); });

  function renderFaq() {
    $('#faqList').innerHTML = t('faq.items').map((q, i) => `<div class="qa rv ${i === 0 ? 'open' : ''}" style="--d:${i * .05}s"><button aria-expanded="${i === 0}">${esc(q.q)}<span class="pm"></span></button><div class="ans"><div><p>${esc(q.a)}</p></div></div></div>`).join('');
  }
  $('#faqList').addEventListener('click', e => {
    const b = e.target.closest('.qa > button'); if (!b) return;
    const qa = b.parentElement, open = !qa.classList.contains('open');
    $$('.qa').forEach(x => { x.classList.remove('open'); $('button', x).setAttribute('aria-expanded', 'false'); });
    if (open) { qa.classList.add('open'); b.setAttribute('aria-expanded', 'true'); window.SWT && SWT.ev('faq', [...$$('.qa')].indexOf(qa)); }
  });

  $('#cCopy').addEventListener('click', () => {
    const done = () => toast(t('ct.copied'));
    if (navigator.clipboard) navigator.clipboard.writeText(S.email).then(done, done); else done();
  });

  let budget = null;
  function renderBudget() {
    const w = t('ct.bw'), nf = n => n.toLocaleString(LANG === 'uk' ? 'uk-UA' : LANG, { useGrouping: n >= 10000 ? true : 'min2' });
    const cur = LANG === 'pl' ? ' zł' : ' PLN', B = S.budget || [500, 800, 1000];
    const labels = [`${w.upTo} ${nf(B[0])}${cur}`];
    for (let i = 0; i < B.length - 1; i++) labels.push(`${nf(B[i])} – ${nf(B[i + 1])}${cur}`);
    labels.push(`${w.over} ${nf(B[B.length - 1])}${cur}`, w.unsure);
    $('#budgetOpts').innerHTML = labels.map((l, i) => `<button type="button" role="radio" aria-checked="${budget === i}" class="${budget === i ? 'on' : ''}" data-b="${i}">${esc(l)}</button>`).join('');
    $('#budgetOpts').dataset.labels = JSON.stringify(labels);
  }
  $('#budgetOpts').addEventListener('click', e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    budget = budget === +b.dataset.b ? null : +b.dataset.b; renderBudget(); if (budget !== null) window.SWT && SWT.ev('form', 'budget', { x: budget });
  });
  const budgetLabel = () => budget === null ? '' : JSON.parse($('#budgetOpts').dataset.labels)[budget];

  const cap = $('#cap'), knob = $('#capKnob'), trackC = $('.cap-track', cap);
  let capOk = false, capMoves = 0, capT0 = 0, formT0 = 0;
  const capMax = () => trackC.clientWidth - knob.offsetWidth - 8;
  const capSet = x => { cap.style.setProperty('--cx', x + 'px'); knob.setAttribute('aria-valuenow', Math.round(x / capMax() * 100)); };
  function capDone() { window.SWT && SWT.ev('form', 'cap', null, true); capOk = true; cap.dataset.ok = '1'; capSet(capMax()); }
  function capReset() { cap.classList.add('anim'); capSet(0); setTimeout(() => cap.classList.remove('anim'), 400); }
  (function () {
    let drag = false, sx = 0;
    knob.addEventListener('pointerdown', e => { if (capOk) return; drag = true; sx = e.clientX; capMoves = 0; capT0 = performance.now(); knob.setPointerCapture(e.pointerId); });
    knob.addEventListener('pointermove', e => { if (!drag) return; capMoves++; capSet(Math.max(0, Math.min(capMax(), e.clientX - sx))); });
    const end = e => {
      if (!drag) return; drag = false;
      const x = Math.max(0, Math.min(capMax(), e.clientX - sx));

      if (x >= capMax() - 6 && capMoves >= 4 && performance.now() - capT0 > 250) capDone(); else capReset();
    };
    knob.addEventListener('pointerup', end); knob.addEventListener('pointercancel', end);
    let kSteps = 0;
    knob.addEventListener('keydown', e => {
      if (capOk) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); kSteps++;
        cap.classList.add('anim'); capSet(Math.min(capMax(), capMax() * kSteps / 5));
        if (kSteps >= 5) setTimeout(capDone, 300);
      }
    });
  })();
  $('#form').addEventListener('focusin', () => { if (!formT0) { formT0 = performance.now(); window.SWT && SWT.ev('form', 'start', null, true); } });
  addEventListener('resize', () => { if (capOk) capSet(capMax()); });

  if (S.turnstileKey) {
    window.swTs = () => window.turnstile && turnstile.render('#turnstile', { sitekey: S.turnstileKey, language: LANG });
    const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=swTs'; sc.async = true; document.head.appendChild(sc);
  }

  function showReady(body, href) {
    $('#rT').textContent = t('ct.readyT');
    $('#rD').innerHTML = esc(t('ct.readyD')) + ` <b>${esc(S.email)}</b> · <b>${esc(S.phone)}</b>`;
    $('#rMsg').textContent = body;
    $('#rCopy').textContent = t('ct.copyMsg'); $('#rMail').textContent = t('ct.openMail'); $('#rMail').href = href; $('#rClose').textContent = t('ui.close');
    $('#ready').classList.add('open'); document.body.classList.add('lock');
  }
  const closeReady = () => { $('#ready').classList.remove('open'); document.body.classList.remove('lock'); };
  $('#rClose').addEventListener('click', closeReady);
  $('#ready').addEventListener('click', e => { if (e.target.id === 'ready') closeReady(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReady(); });
  $('#rCopy').addEventListener('click', () => {
    const txt = `${t('ct.subject')}\n\n${$('#rMsg').textContent}`;
    const done = () => toast(t('ct.copiedMsg'));
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, done); else done();
  });

  const reMail = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
  $('#form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, name = f.name.value.trim(), mail = f.email.value.trim(), msg = f.message.value.trim(), tel = f.phone.value.trim();
    const telOk = !tel || /^[+()\d\s-]{7,20}$/.test(tel);
    const checks = [[f.name, !!name], [f.email, reMail.test(mail)], [f.message, msg.length >= 5], [f.phone, telOk]];
    checks.forEach(([el, ok]) => { el.style.borderColor = ok ? '' : '#ff6b6b'; });
    if (checks.some(c => !c[1])) { toast(t('ct.err')); return; }
    if (!capOk) { cap.classList.remove('shake'); void cap.offsetWidth; cap.classList.add('shake'); toast(t('ct.capErr')); return; }

    if (f.website.value || (formT0 && performance.now() - formT0 < 2500)) { toast(t('ct.ok')); f.reset(); return; }

    window.SWT && SWT.ev('form', 'submit');
    const lines = [msg, ''];
    const bl = briefAttached ? briefLines() : [];
    if (bl.length) lines.push(`— ${t('ct.briefT')} —`, ...bl, '');
    if (budget !== null) lines.push(`${t('ct.l_budget')}: ${budgetLabel()}`);
    lines.push(`— ${name}`, mail);
    if (tel) lines.push(`${t('ct.l_phone')}: ${tel}`);
    if (f.company.value.trim()) lines.push(`${t('ct.l_company')}: ${f.company.value.trim()}`);
    const body = lines.join('\n');

    if (S.endpoint) {
      const btn = $('#fSend'); btn.disabled = true;
      try {
        const fd = new FormData(f);
        fd.append('budget', budgetLabel()); fd.append('brief', bl.join('\n')); fd.append('lang', LANG); fd.append('elapsed', Math.round(performance.now() - formT0));
        const r = await fetch(S.endpoint, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) { window.SWT && SWT.ev('form', 'sent'); toast(t('ct.sent')); f.reset(); budget = null; renderBudget(); briefAttached = false; renderBriefAtt(); capOk = false; cap.dataset.ok = '0'; capReset(); btn.disabled = false; return; }
        throw new Error(j.error || 'send');
      } catch (err) { btn.disabled = false;  }
    }

    try {
      const box = localStorage.getItem('sw_demo_msgs');
      if (box) { const arr = JSON.parse(box); arr.unshift({ id: 'm' + Date.now(), date: new Date().toISOString(), status: 'new', name, email: mail, phone: tel, company: f.company.value.trim(), budget: budgetLabel(), brief: bl.join('\n'), message: msg, lang: LANG }); localStorage.setItem('sw_demo_msgs', JSON.stringify(arr.slice(0, 50))); }
    } catch (err) {}
    const href = `mailto:${S.email}?subject=${encodeURIComponent(t('ct.subject'))}&body=${encodeURIComponent(body)}`;
    window.SWT && SWT.ev('form', 'mailto');
    showReady(body, href);
    try { location.href = href; } catch (err) {}
  });
  $$('#form input,#form textarea').forEach(el => el.addEventListener('input', () => el.style.borderColor = ''));

  document.addEventListener('click', e => {
    if (!window.SWT) return;
    const a = e.target.closest('a,button'); if (!a) return;
    const live = a.closest('.pf-meta a[target]');
    if (live) { const c = a.closest('.pf'); if (c) SWT.ev('pf', S.portfolio[+c.dataset.i].id + '|live'); return; }
    const map = [['.hero-cta .btn-pri', 'hero_work'], ['.hero-cta .btn-ghost', 'hero_contact'], ['.nav-tools .btn-pri', 'nav_quote'], ['.svc.wide .btn', 'offer_quote'],
      ['#cMail', 'email'], ['.c-tel', 'phone'], ['#cCopy', 'copy_email'], ['.foot-contact a[href^="tel"]', 'phone_footer'], ['.foot-contact a[href^="mailto"]', 'email_footer'],
      ['.nav-links a', 'nav'], ['#rCopy', 'copy_message'], ['#rMail', 'open_mail']];
    for (const [sel, name] of map) if (a.matches(sel)) { SWT.ev('cta', name === 'nav' ? 'nav:' + (a.getAttribute('href') || '').slice(1) : name); break; }
  });

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); e.target.dataset.seen = 1; io.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  function observeReveal() { $$('.rv:not(.in), .split:not(.in)').forEach(el => io.observe(el)); }

  function applySettings() {

    const tel = (S.phone || '').replace(/[^+\d]/g, '');
    $$('a[href^="mailto:"]').forEach(a => { a.href = 'mailto:' + S.email; if (!a.children.length || a.id === 'cMail') { const sp = a.id === 'cMail' ? $('span', a) : a; sp.textContent = S.email; } });
    $$('a[href^="tel:"]').forEach(a => { a.href = 'tel:' + tel; const sp = $('span', a) || a; sp.textContent = S.phone; });

    if (S.endpoint) { const n = $('.form-note [data-i18n="ct.note"]'); if (n) n.remove(); }

    const secs = S.sections || {};
    Object.keys(secs).forEach(id => { if (secs[id] === false) { const el = document.getElementById(id); if (el) el.hidden = true; $$(`a[href="#${id}"]`).forEach(a => a.hidden = true); } });
    if (secs.brief === false) {  }

    let savedTheme = null; try { savedTheme = localStorage.getItem('sw_theme'); } catch (e) {}
    if (!savedTheme && S.defaultTheme && S.defaultTheme !== 'light') { const dark = S.defaultTheme === 'dark' || (S.defaultTheme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); if (dark) { root.dataset.mode = 'dark'; dotsColors(); } }

    let isAdmin = false; try { isAdmin = localStorage.getItem('sw_is_admin') === '1'; } catch (e) {}
    if (S.maintenance && S.maintenance.on && !isAdmin) {
      const m = document.createElement('div'); m.className = 'maint';
      const tel = (S.phone || '').replace(/[^+\d]/g, '');
      m.innerHTML = `<div><svg viewBox="0 0 64 64" width="64" height="64"><use href="#lg"/><rect width="64" height="64" rx="18" fill="url(#lg)"/><path d="M43 18H28a8 8 0 0 0 0 16h8a8 8 0 0 1 0 16H20" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="47.5" cy="50" r="4.5" fill="#C8F65A"/></svg><h1>${esc((S.maintenance.text && S.maintenance.text.pl) || 'Strona w przebudowie – wracamy wkrótce.')}</h1><p><a href="mailto:${esc(S.email)}">${esc(S.email)}</a> · <a href="tel:${esc(tel)}">${esc(S.phone)}</a></p></div>`;
      document.body.appendChild(m); document.body.classList.add('lock');
    } else if (S.maintenance && S.maintenance.on && isAdmin) {
      const b = document.createElement('div'); b.className = 'demo-bar'; b.innerHTML = '<span>⚠ Przerwa techniczna jest włączona – odwiedzający widzą planszę zamiast strony.</span><a href="/admin/#wyglad">Panel</a>'; document.body.appendChild(b);
    }

    root.classList.toggle('busy', S.available === false);

    const st = S.stats || {};
    const map = { 0: S.portfolio.length, 2: st.products, 3: st.hours };
    $$('#stats [data-count]').forEach((b, i) => { if (map[i] != null) b.dataset.count = map[i]; });
  }
  function demoBar() {
    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = '<span>👁 Podgląd zmian z panelu admina – widoczny tylko w tej przeglądarce.</span><a href="/admin/">Panel</a><button type="button">Wyczyść podgląd</button>';
    $('button', bar).addEventListener('click', () => { try { localStorage.removeItem('sw_demo_live'); } catch (e) {} location.reload(); });
    document.body.appendChild(bar);
  }
  SWContent.load('').then(r => {
    applySettings();
    if (S.portfolio[0]) { $('#heroImg').src = pfSrc(S.portfolio[0])[0]; $('#heroUrl').textContent = S.portfolio[0].url; }
    setLang(detectLang(), false);
    onScroll();
    window.SWT && SWT.pageview(LANG);
    if (r.demo) demoBar();
    setTimeout(() => movePill($('.nav-links a.act')), 300);
  });
})();
