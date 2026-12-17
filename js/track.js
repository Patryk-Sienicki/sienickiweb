
window.SWT = (function () {
  const S = window.SITE || {};
  let off = false;
  try {
    off = S.analytics === false || navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true || localStorage.getItem('sw_notrack') === '1' || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent);
  } catch (e) {}
  const pid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const queue = [], once = {};
  let timer = null, active = 0, lastT = Date.now(), visible = !document.hidden;

  function flush(final) {
    if (off || !queue.length) return;
    const body = JSON.stringify({ i: pid, e: queue.splice(0) });

    try {
      const k = 'sw_demo_events', raw = localStorage.getItem(k);
      if (raw) { const arr = JSON.parse(raw), now = Math.floor(Date.now() / 1000); JSON.parse(body).e.forEach(ev => arr.push(Object.assign({ t: now, v: 'me', i: pid, c: 'PL', d: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop', b: 'Chrome', o: '' }, ev))); localStorage.setItem(k, JSON.stringify(arr.slice(-3000))); }
    } catch (e) {}
    const url = 'api/track.php';
    if (final && navigator.sendBeacon) { navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' })); return; }
    fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => { off = true; });
  }
  function ev(e, k, x, uniq) {
    if (off || (window.SITE && window.SITE.analytics === false)) return;
    if (uniq) { const key = e + ':' + k; if (once[key]) return; once[key] = 1; }
    const o = { e }; if (k != null) o.k = String(k).slice(0, 60); if (x) Object.assign(o, x);
    queue.push(o);
    clearTimeout(timer); timer = setTimeout(flush, 1500);
  }

  function pageview(lang) {
    const u = new URLSearchParams(location.search);
    let ref = '';
    try { if (document.referrer) { const r = new URL(document.referrer); if (r.hostname !== location.hostname) ref = r.hostname.replace(/^www\./, ''); } } catch (e) {}
    ev('pv', null, {
      p: location.pathname.replace(/index\.html$/, '') || '/', r: ref,
      u: (u.get('utm_source') || '').slice(0, 40), m: (u.get('utm_medium') || '').slice(0, 40), cp: (u.get('utm_campaign') || '').slice(0, 60),
      bl: (navigator.language || '').slice(0, 10), sl: lang || document.documentElement.lang,
      th: document.documentElement.dataset.mode || 'light', w: innerWidth
    });

    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { ev('sec', x.target.id, null, true); io.unobserve(x.target); } }), { threshold: .35 });
    ['oferta', 'portfolio', 'panel', 'proces', 'brief', 'faq', 'kontakt'].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });

    addEventListener('scroll', () => {
      const max = document.documentElement.scrollHeight - innerHeight; if (max <= 0) return;
      const p = scrollY / max * 100;
      [25, 50, 75, 100].forEach(s => { if (p >= s - 1) ev('scroll', s, null, true); });
    }, { passive: true });
  }

  setInterval(() => { if (visible) active += (Date.now() - lastT) / 1000; lastT = Date.now(); }, 5000);
  document.addEventListener('visibilitychange', () => {
    if (visible) active += (Date.now() - lastT) / 1000;
    lastT = Date.now(); visible = !document.hidden;
    if (document.hidden) { ev('end', Math.round(active)); flush(true); }
  });
  addEventListener('pagehide', () => { ev('end', Math.round(active)); flush(true); });

  return { ev, pageview, get off() { return off; } };
})();
