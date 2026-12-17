
window.SITE = {
  email: 'kontakt@sienickiweb.pl',
  phone: '+48 881 477 952',
  owner: 'Patryk Sienicki',

  endpoint: 'contact.php',
  available: true,
  budget: [500, 800, 1000],
  stats: { products: 2500, hours: 24 },
  turnstileKey: '',

  portfolio: [
    { id:'hsfarm', name:'HS Farm',          year:2026, cat:'biz',  url:'hsfarm.eu',       live:'https://hsfarm.eu/',       img:'img/pf/hsfarm.webp', h:11314, imgM:'img/pf/hsfarm-m.webp', hM:16000, hl:1 },
    { id:'frisma', name:'FRISMA',           year:2026, cat:'biz',  url:'frisma.pl',       live:'', img:'img/pf/frisma.webp', h:7016, imgM:'img/pf/frisma-m.webp', hM:16000, hl:1 },
    { id:'kynar',  name:'Kalushpipetrade',  year:2026, cat:'b2b',  url:'kynar.dev/dev7',  live:'https://kynar.dev/dev7/',  img:'img/pf/kynar.webp',  h:9510,  imgM:'img/pf/kynar-m.webp',  hM:16000, hl:1 },
    { id:'omni',   name:'Omnigena B2B',     year:2026, cat:'b2b',  url:'b2b.omnigena.pl', live:'', img:'img/pf/omni.webp',   h:4667, imgM:'img/pf/omni-m.webp', hM:7000, hl:1 },
    { id:'ultra',  name:'UltraHub.PL',      year:2026, cat:'game', url:'ultrahub.pl',     live:'', img:'img/pf/ultra.webp',  h:8479, imgM:'img/pf/ultra-m.webp', hM:16000, hl:1, admin:'img/pf/ultra-admin.webp' },
    { id:'tromba', name:'TrombaMC.PL',      year:2026, cat:'game', url:'trombamc.pl',     live:'', img:'img/pf/tromba.webp', h:7592, imgM:'img/pf/tromba-m.webp', hM:16000, hl:1 },
    { id:'huss',   name:'HussMC.PL',        year:2026, cat:'game', url:'hussmc.pl',       live:'', img:'img/pf/huss.webp',   h:6219, imgM:'img/pf/huss-m.webp', hM:16000, hl:1 }
  ],

  services: ['layout','cart','panel','globe','rocket','shield'],
  adminIcons: ['edit','chart','send','users'],

  langs: [
    { code:'pl', name:'Polski',     flag:'🇵🇱' },
    { code:'en', name:'English',    flag:'🇬🇧' },
    { code:'de', name:'Deutsch',    flag:'🇩🇪' },
    { code:'uk', name:'Українська', flag:'🇺🇦' },
    { code:'fr', name:'Français',   flag:'🇫🇷' },
    { code:'nl', name:'Nederlands', flag:'🇳🇱' },
    { code:'es', name:'Español',    flag:'🇪🇸' },
    { code:'it', name:'Italiano',   flag:'🇮🇹' },
    { code:'cs', name:'Čeština',    flag:'🇨🇿' }
  ],

  marqueeTech: ['HTML5','CSS3','JavaScript','PHP','MySQL','Three.js','SEO','WebP','PWA','REST API']
};

window.ICONS = {
  layout:'<rect x="3" y="3.5" width="18" height="17" rx="3"/><path d="M3 9h18M9 9v11.5"/>',
  cart:'<path d="M3 4h2.5l2.2 10.5a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 2-1.5L21 8H6.6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  panel:'<rect x="3" y="3.5" width="18" height="17" rx="3"/><path d="M7.5 15.5v-3M12 15.5V8.5M16.5 15.5v-5"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5S9.4 5.3 12 2.5z"/>',
  rocket:'<path d="M5 15c-1.5 1.3-2 4-2 6 2 0 4.7-.5 6-2M9 12a22 22 0 0 1 3-6c2.6-3.5 6-4 9-4 0 3-.5 6.4-4 9a22 22 0 0 1-6 3z"/><path d="M9 12H5l2.5-4H12M12 15v4l4-2.5V12"/>',
  shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  edit:'<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  chart:'<path d="M3 20h18M6 16l4-5 3 3 5-7"/>',
  send:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7"/>',
  expand:'<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mouse:'<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3"/>',
  ext:'<path d="M7 17 17 7M8 7h9v9"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
};

window.FLAGS = {
  pl:'<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#dc143c"/>',
  en:'<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>',
  de:'<rect width="30" height="7" fill="#000"/><rect y="6.6" width="30" height="6.8" fill="#dd0000"/><rect y="13.3" width="30" height="6.7" fill="#ffce00"/>',
  uk:'<rect width="30" height="10" fill="#0057b7"/><rect y="10" width="30" height="10" fill="#ffd700"/>',
  fr:'<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>',
  nl:'<rect width="30" height="7" fill="#ae1c28"/><rect y="6.6" width="30" height="6.8" fill="#fff"/><rect y="13.3" width="30" height="6.7" fill="#21468b"/>',
  es:'<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>',
  it:'<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>',
  cs:'<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d7141a"/><path d="M0 0l15 10L0 20z" fill="#11457e"/>'
};
window.flag = c => `<svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${FLAGS[c]||''}</svg>`;
