
window.SWContent = (function () {
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  function setPath(o, p, v) {
    const ks = p.split('.'); let cur = o;
    ks.slice(0, -1).forEach(k => { if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; });
    cur[ks[ks.length - 1]] = v;
  }
  const clone = o => JSON.parse(JSON.stringify(o));

  const DEFAULTS = { site: clone(window.SITE), i18n: clone(window.I18N) };

  function apply(c) {
    if (!c || typeof c !== 'object') return;
    const S = window.SITE, st = c.settings || {};
    ['email', 'phone', 'endpoint', 'turnstileKey', 'owner'].forEach(k => { if (typeof st[k] === 'string') S[k] = st[k]; });
    if (Array.isArray(st.budget) && st.budget.length) S.budget = st.budget.map(Number).filter(n => n > 0);
    if (typeof st.available === 'boolean') S.available = st.available;
    if (st.stats && typeof st.stats === 'object') S.stats = Object.assign({}, S.stats, st.stats);
    ['sections', 'announce', 'maintenance', 'defaultTheme', 'analytics'].forEach(k => { if (st[k] !== undefined) S[k] = st[k]; });
    if (Array.isArray(c.portfolio)) {
      S.portfolioAll = c.portfolio;
      S.portfolio = c.portfolio.filter(p => !p.hidden);
      c.portfolio.forEach(p => {
        if (!p.text) return;
        Object.keys(p.text).forEach(l => {
          if (!I18N[l]) return;
          I18N[l].pf.items[p.id] = Object.assign({}, I18N[l].pf.items[p.id] || {}, p.text[l]);
        });
      });
    }
    if (c.texts) Object.keys(c.texts).forEach(l => {
      if (!I18N[l]) return;
      Object.keys(c.texts[l] || {}).forEach(k => setPath(I18N[l], k, c.texts[l][k]));
    });
  }

  function readDemo() { try { return JSON.parse(localStorage.getItem('sw_demo_live') || 'null'); } catch (e) { return null; } }

  async function load(base) {
    let c = null;
    try { const r = await fetch((base || '') + 'data/content.json', { cache: 'no-cache' }); if (r.ok) c = await r.json(); } catch (e) {}
    apply(c);
    const demo = readDemo();
    if (demo) apply(demo);
    return { server: c, demo };
  }

  return { apply, load, getPath, setPath, clone, DEFAULTS, readDemo };
})();
