(() => {
  const A = window.SWA;
  const { $, $$, esc, ic, st, toast } = A;
  const ST = {
    pending: ["Do potwierdzenia", "warn"],
    confirmed: ["Potwierdzona", "ok"],
    done: ["Odbyta", ""],
    cancelled: ["Odwołana", "bad"]
  };
  const CH_IC = { "Telefon": "phone", "WhatsApp": "send", "Google Meet": "live", "Microsoft Teams": "users" };
  const DN = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
  const DS = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"];
  const MN = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
  const MG = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
  const p2 = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const ui = { tab: "upcoming", day: "", y: 0, m: 0 };
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function parseOld(m) {
    const r = /Rozmowa 15 min: .*?, (\d{1,2}:\d{2}) \((\d{4}-\d{2}-\d{2})\), forma: (.+)$/m.exec(m.brief || "");
    if (!r) return null;
    const t = /Temat: (.*)$/m.exec(m.message || "");
    return { date: r[2], time: r[1], ch: r[3].trim(), topic: t && t[1] !== "nie podano" ? t[1] : "", status: "pending", legacy: true };
  }
  function calls() {
    return (st.messages || []).map(m => {
      const c = m.call || parseOld(m);
      if (!c) return null;
      const [h, mi] = String(c.time).split(":").map(Number);
      const at = new Date(c.date + "T00:00:00");
      at.setHours(h || 0, mi || 0, 0, 0);
      return { m, c, at, key: c.date };
    }).filter(Boolean).sort((a, b) => a.at - b.at);
  }
  const now = () => new Date();
  const isPast = x => x.at.getTime() + 15 * 60000 < Date.now();
  function whenTxt(at) {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const d0 = new Date(at); d0.setHours(0, 0, 0, 0);
    const diff = Math.round((d0 - t0) / 86400000);
    const hm = `${at.getHours()}:${p2(at.getMinutes())}`;
    if (diff === 0) return `dziś, ${hm}`;
    if (diff === 1) return `jutro, ${hm}`;
    if (diff === -1) return `wczoraj, ${hm}`;
    return `${DN[at.getDay()]} ${at.getDate()} ${MG[at.getMonth()]}${at.getFullYear() !== new Date().getFullYear() ? " " + at.getFullYear() : ""}, ${hm}`;
  }
  function relTxt(at) {
    const min = Math.round((at - Date.now()) / 60000);
    if (min < -15) return "";
    if (min <= 0) return "trwa teraz";
    if (min < 60) return `za ${min} min`;
    if (min < 60 * 24) return `za ${Math.floor(min / 60)} h ${min % 60 ? (min % 60) + " min" : ""}`.trim();
    const d = Math.round(min / 1440);
    return `za ${d} ${d === 1 ? "dzień" : "dni"}`;
  }
  const digits = s => String(s || "").replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^(\d{9})$/, "48$1");
  function gcal(x) {
    const u = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const e = new Date(x.at.getTime() + 15 * 60000);
    const q = new URLSearchParams({
      action: "TEMPLATE",
      text: `Rozmowa: ${x.m.name} (${x.c.ch})`,
      dates: `${u(x.at)}/${u(e)}`,
      details: `Telefon: ${x.m.phone || "-"}\nE-mail: ${x.m.email}\nTemat: ${x.c.topic || "-"}`,
      ctz: "Europe/Warsaw"
    });
    return "https://calendar.google.com/calendar/render?" + q.toString();
  }
  function icsUrl(x) {
    const u = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const e = new Date(x.at.getTime() + 15 * 60000);
    const es = t => String(t).replace(/\\/g, "\\\\").replace(/[;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SienickiWeb//Rozmowy//PL", "BEGIN:VEVENT", `UID:${x.m.id}@sienickiweb.pl`, `DTSTAMP:${u(new Date())}`, `DTSTART:${u(x.at)}`, `DTEND:${u(e)}`, `SUMMARY:${es("Rozmowa: " + x.m.name + " (" + x.c.ch + ")")}`, `DESCRIPTION:${es("Telefon: " + (x.m.phone || "-") + "\nE-mail: " + x.m.email + "\nTemat: " + (x.c.topic || "-"))}`, "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:Rozmowa za 15 minut", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  }
  function confirmText(x, link) {
    const first = String(x.m.name).split(" ")[0];
    const w = whenTxt(x.at);
    const how = {
      "Telefon": `Zadzwonię na numer ${x.m.phone || "podany w formularzu"}.`,
      "WhatsApp": `Odezwę się na WhatsApp, na numer ${x.m.phone || "podany w formularzu"}.`,
      "Google Meet": link ? `Link do spotkania Google Meet: ${link}` : "Link do spotkania Google Meet wyślę przed rozmową.",
      "Microsoft Teams": link ? `Link do spotkania w Microsoft Teams: ${link}` : "Link do spotkania w Microsoft Teams wyślę przed rozmową."
    }[x.c.ch] || "";
    return `Dzień dobry ${first},\n\ndziękuję za umówienie rozmowy. Potwierdzam termin: ${w} (ok. 15 minut).\n${how}\n\nGdyby termin przestał pasować, wystarczy odpisać na tę wiadomość.\n\nPozdrawiam\nPatryk Sienicki\nSienickiWeb\n+48 881 477 952`;
  }

  async function setCall(x, patch, msg) {
    try {
      if (st.mode === "demo") {
        x.m.call = Object.assign({}, x.c, patch);
        if (x.m.status === "new") x.m.status = "read";
        A.ls.set("sw_demo_msgs", st.messages);
      } else {
        const r = await A.api("call", Object.assign({ id: x.m.id, status: x.c.status || "pending" }, patch));
        const i = st.messages.findIndex(m => m.id === x.m.id);
        if (i > -1) st.messages[i] = r.message;
      }
      if (msg) toast(msg);
      refresh();
      return true;
    } catch (e) {
      toast("Nie udało się zapisać. Spróbuj ponownie.");
      return false;
    }
  }
  function refresh() {
    badge();
    A.renderNav();
    if (st.page === "rozmowy") page();
  }
  function badge() {
    const n = calls().filter(x => (x.c.status || "pending") === "pending" && !isPast(x)).length;
    if (n) A.badges.rozmowy = { n, warn: true };
    else delete A.badges.rozmowy;
  }

  function card(x) {
    const s = x.c.status || "pending";
    const [lab, cls] = ST[s] || ST.pending;
    const past = isPast(x);
    const rel = relTxt(x.at);
    const wa = digits(x.m.phone);
    const act = [];
    if (s === "pending") act.push(`<button class="b b-pri b-sm" data-ca="confirm">${ic("check")}Potwierdź</button>`);
    if (s === "confirmed" && past) act.push(`<button class="b b-pri b-sm" data-ca="done">${ic("check")}Odbyta</button>`);
    if (s !== "cancelled" && s !== "done") act.push(`<button class="b b-ghost b-sm" data-ca="move">${ic("calendar")}Zmień termin</button>`);
    if (s === "confirmed" && !past) act.push(`<button class="b b-ghost b-sm" data-ca="confirm">${ic("reply")}Wyślij potwierdzenie</button>`);
    if (s === "cancelled" || s === "done") act.push(`<button class="b b-ghost b-sm" data-ca="reopen">${ic("undo")}Przywróć</button>`);
    return `<article class="rz-card rz-${s}${past ? " rz-past" : ""}" data-id="${esc(x.m.id)}">
      <div class="rz-when"><b>${x.at.getDate()}</b><span>${MG[x.at.getMonth()].slice(0, 3)}</span><em>${x.at.getHours()}:${p2(x.at.getMinutes())}</em></div>
      <div class="rz-main">
        <div class="rz-top"><h3>${esc(x.m.name)}</h3><span class="badge ${cls}">${lab}</span>${rel && s !== "cancelled" && s !== "done" ? `<span class="rz-rel">${rel}</span>` : ""}</div>
        <p class="rz-meta"><span>${ic(CH_IC[x.c.ch] || "phone")}${esc(x.c.ch)}</span><span>${ic("clock")}${esc(whenTxt(x.at))}</span>${x.m.company ? `<span>${ic("globe")}${esc(x.m.company)}</span>` : ""}</p>
        ${x.c.topic ? `<p class="rz-topic">${esc(x.c.topic)}</p>` : ""}
        ${x.c.note ? `<p class="rz-note">${ic("edit")}${esc(x.c.note)}</p>` : ""}
        <div class="rz-links">
          ${x.m.phone ? `<a class="b b-ghost b-sm" href="tel:${esc(x.m.phone.replace(/\s/g, ""))}">${ic("phone")}${esc(x.m.phone)}</a>` : ""}
          ${wa ? `<a class="b b-ghost b-sm" href="https://wa.me/${wa}" target="_blank" rel="noopener">${ic("send")}WhatsApp</a>` : ""}
          <a class="b b-ghost b-sm" href="mailto:${esc(x.m.email)}">${ic("mail")}${esc(x.m.email)}</a>
          <a class="b b-ghost b-sm" href="${esc(gcal(x))}" target="_blank" rel="noopener">${ic("ext")}Google Calendar</a>
          <button class="b b-ghost b-sm" data-ca="ics">${ic("down")}.ics</button>
        </div>
      </div>
      <div class="rz-act">${act.join("")}<div class="rz-more"><button class="ib" data-ca="menu" title="Więcej">${ic("menu")}</button><div class="rz-menu" hidden><button data-ca="note">${ic("edit")}Notatka</button><button data-ca="msg">${ic("mail")}Pokaż wiadomość</button>${s !== "cancelled" ? `<button data-ca="cancel" class="bad">${ic("x")}Odwołaj</button>` : ""}</div></div></div>
    </article>`;
  }

  function calHtml(all) {
    const first = new Date(ui.y, ui.m, 1);
    const lead = (first.getDay() + 6) % 7;
    const len = new Date(ui.y, ui.m + 1, 0).getDate();
    const by = {};
    all.forEach(x => { if ((x.c.status || "pending") !== "cancelled") (by[x.key] = by[x.key] || []).push(x); });
    const today = iso(new Date());
    let cells = "";
    for (let i = 0; i < lead; i++) cells += "<span></span>";
    for (let d = 1; d <= len; d++) {
      const k = `${ui.y}-${p2(ui.m + 1)}-${p2(d)}`;
      const list = by[k] || [];
      const pend = list.some(x => (x.c.status || "pending") === "pending");
      cells += `<button data-cd="${k}" class="${k === today ? "today" : ""}${k === ui.day ? " on" : ""}${list.length ? " has" : ""}">${d}${list.length ? `<i class="${pend ? "warn" : ""}">${list.length > 1 ? list.length : ""}</i>` : ""}</button>`;
    }
    return `<div class="rz-cal-h"><button class="ib" data-cn="-1">${ic("up")}</button><b>${MN[ui.m]} ${ui.y}</b><button class="ib" data-cn="1">${ic("down")}</button></div><div class="rz-cal-w">${["pn", "wt", "śr", "cz", "pt", "sb", "nd"].map(d => `<span>${d}</span>`).join("")}</div><div class="rz-cal-g">${cells}</div>${ui.day ? `<button class="b b-ghost b-sm rz-clear" data-cd="">${ic("x")}Pokaż wszystkie dni</button>` : ""}`;
  }

  function page() {
    const all = calls();
    if (!ui.y) { const d = new Date(); ui.y = d.getFullYear(); ui.m = d.getMonth(); }
    const pend = all.filter(x => (x.c.status || "pending") === "pending" && !isPast(x));
    const up = all.filter(x => !isPast(x) && !["cancelled", "done"].includes(x.c.status));
    const todayK = iso(new Date());
    const today = up.filter(x => x.key === todayK);
    const next = up[0];
    let list;
    if (ui.day) list = all.filter(x => x.key === ui.day);
    else if (ui.tab === "pending") list = pend;
    else if (ui.tab === "past") list = all.filter(x => isPast(x) || ["cancelled", "done"].includes(x.c.status)).reverse();
    else if (ui.tab === "all") list = all.slice().reverse();
    else list = up;
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    $("#view").innerHTML = `<div class="rz">
      <div class="kpis rz-kpis">
        <div class="kpi"><small>Do potwierdzenia</small><b>${pend.length}</b></div>
        <div class="kpi"><small>Dziś</small><b>${today.length}</b></div>
        <div class="kpi"><small>Nadchodzące</small><b>${up.length}</b></div>
        <div class="kpi"><small>Najbliższa</small><b class="rz-next">${next ? esc(whenTxt(next.at)) : "brak"}</b>${next ? `<span class="muted-s">${esc(next.m.name)}</span>` : ""}</div>
      </div>
      ${perm !== "granted" && perm !== "unsupported" ? `<div class="rz-alert">${ic("bell")}<div><b>Włącz powiadomienia w przeglądarce</b><span>Dostaniesz dymek z dźwiękiem, gdy ktoś umówi rozmowę, i przypomnienie 15 minut przed nią. Działa, gdy panel jest otwarty w karcie.</span></div><button class="b b-pri b-sm" data-ca="perm">${perm === "denied" ? "Zablokowane w przeglądarce" : "Włącz powiadomienia"}</button></div>` : ""}
      <div class="rz-wrap">
        <div class="rz-list">
          <div class="rz-bar"><div class="seg">${[["upcoming", "Nadchodzące", up.length], ["pending", "Do potwierdzenia", pend.length], ["past", "Minione i odwołane", 0], ["all", "Wszystkie", 0]].map(([k, n, c]) => `<button data-tab="${k}" class="${!ui.day && ui.tab === k ? "on" : ""}">${n}${c ? ` <i>${c}</i>` : ""}</button>`).join("")}</div>${ui.day ? `<span class="badge">${esc(whenTxt(new Date(ui.day + "T12:00:00")).split(",")[0])}</span>` : ""}</div>
          ${list.length ? list.map(card).join("") : `<div class="card empty">${ic("calendar")}<p>${ui.day ? "Brak rozmów tego dnia." : ui.tab === "pending" ? "Wszystko potwierdzone." : "Brak umówionych rozmów."}</p><p class="hint">Klienci umawiają się przez ikonę „Umów rozmowę” na laptopie albo link sienickiweb.pl/?otworz=rozmowa</p></div>`}
        </div>
        <aside class="card rz-cal">${calHtml(all)}</aside>
      </div>
    </div>`;
  }

  function find(id) { return calls().find(x => x.m.id === id); }

  function modal(html) {
    $("#modalCard").innerHTML = html;
    $("#modal").classList.add("open");
    $$("#modalCard [data-x]").forEach(b => b.addEventListener("click", close));
  }
  function close() { $("#modal").classList.remove("open"); }

  function confirmModal(x) {
    const vid = x.c.ch === "Google Meet" || x.c.ch === "Microsoft Teams";
    modal(`<div class="mc-h"><h3>Potwierdź rozmowę: ${esc(x.m.name)}</h3><button class="ib" data-x>${ic("x")}</button></div>
      <div class="mc-b">
        <p class="muted-s" style="margin-bottom:14px">${esc(whenTxt(x.at))} · ${esc(x.c.ch)} · ${esc(x.m.email)}</p>
        ${vid ? `<label class="f"><span>Link do spotkania (${esc(x.c.ch)}) <small>opcjonalnie, wklej po utworzeniu spotkania</small></span><input id="rzLink" type="url" placeholder="https://..." value="${esc(x.c.link || "")}"></label>` : ""}
        <label class="f"><span>Treść potwierdzenia</span><textarea id="rzTxt" rows="11">${esc(confirmText(x, x.c.link || ""))}</textarea></label>
        <p class="hint">Status zmieni się na „Potwierdzona”. Wiadomość wyślesz z programu pocztowego albo skopiujesz do Poczty w panelu.</p>
      </div>
      <div class="mc-f"><button class="b b-ghost" data-x>Anuluj</button><button class="b b-ghost" id="rzCopy">${ic("copy")}Kopiuj i potwierdź</button><button class="b b-pri" id="rzMail">${ic("mail")}Otwórz e-mail i potwierdź</button></div>`);
    const li = $("#rzLink");
    if (li) li.addEventListener("input", () => { $("#rzTxt").value = confirmText(x, li.value.trim()); });
    const done = async () => { await setCall(x, Object.assign({ status: "confirmed" }, li ? { link: li.value.trim() } : {}), "Rozmowa potwierdzona"); close(); };
    $("#rzCopy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("#rzTxt").value); } catch (e) {}
      await done();
    });
    $("#rzMail").addEventListener("click", async () => {
      const subj = `Potwierdzenie rozmowy: ${whenTxt(x.at)}`;
      const a = document.createElement("a");
      a.href = `mailto:${encodeURIComponent(x.m.email)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent($("#rzTxt").value)}`;
      a.click();
      await done();
    });
  }
  function moveModal(x) {
    modal(`<div class="mc-h"><h3>Zmień termin: ${esc(x.m.name)}</h3><button class="ib" data-x>${ic("x")}</button></div>
      <div class="mc-b"><div class="grid2"><label class="f"><span>Dzień</span><input id="rzD" type="date" value="${esc(x.c.date)}"></label><label class="f"><span>Godzina</span><input id="rzT" type="time" value="${esc(String(x.c.time).padStart(5, "0"))}"></label></div>
      <p class="hint">Po zmianie wyślij klientowi potwierdzenie nowego terminu.</p></div>
      <div class="mc-f"><button class="b b-ghost" data-x>Anuluj</button><button class="b b-pri" id="rzSave">${ic("check")}Zapisz termin</button></div>`);
    $("#rzSave").addEventListener("click", async () => {
      const d = $("#rzD").value, t = $("#rzT").value.replace(/^0(\d)/, "$1");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{1,2}:\d{2}$/.test(t)) return toast("Podaj dzień i godzinę");
      if (await setCall(x, { date: d, time: t, status: "pending" }, "Termin zmieniony")) {
        close();
        const y = find(x.m.id);
        if (y) confirmModal(y);
      }
    });
  }
  function noteModal(x) {
    modal(`<div class="mc-h"><h3>Notatka: ${esc(x.m.name)}</h3><button class="ib" data-x>${ic("x")}</button></div>
      <div class="mc-b"><label class="f"><span>Notatka widoczna tylko w panelu</span><textarea id="rzN" rows="5" maxlength="1000">${esc(x.c.note || "")}</textarea></label></div>
      <div class="mc-f"><button class="b b-ghost" data-x>Anuluj</button><button class="b b-pri" id="rzNs">${ic("check")}Zapisz</button></div>`);
    $("#rzNs").addEventListener("click", async () => { if (await setCall(x, { note: $("#rzN").value }, "Notatka zapisana")) close(); });
  }

  document.addEventListener("click", async e => {
    if (st.page !== "rozmowy") return;
    const t = e.target;
    if (!t.closest("#view")) return;
    const tab = t.closest("[data-tab]");
    if (tab) { ui.tab = tab.dataset.tab; ui.day = ""; return page(); }
    const cn = t.closest("[data-cn]");
    if (cn) { const d = new Date(ui.y, ui.m + +cn.dataset.cn, 1); ui.y = d.getFullYear(); ui.m = d.getMonth(); return page(); }
    const cd = t.closest("[data-cd]");
    if (cd) { ui.day = cd.dataset.cd === ui.day ? "" : cd.dataset.cd; return page(); }
    const b = t.closest("[data-ca]");
    if (!b) {
      if (!t.closest(".rz-more")) $$(".rz-menu").forEach(m => m.hidden = true);
      return;
    }
    const a = b.dataset.ca;
    if (a === "perm") return askPerm();
    const el = b.closest(".rz-card");
    const x = el && find(el.dataset.id);
    if (!x) return;
    if (a === "menu") { const mm = $(".rz-menu", el); const o = mm.hidden; $$(".rz-menu").forEach(m => m.hidden = true); mm.hidden = !o; return; }
    if (a === "confirm") return confirmModal(x);
    if (a === "move") return moveModal(x);
    if (a === "note") return noteModal(x);
    if (a === "msg") return A.openMsg(x.m.id);
    if (a === "done") return setCall(x, { status: "done" }, "Oznaczono jako odbytą");
    if (a === "reopen") return setCall(x, { status: "pending" }, "Przywrócono");
    if (a === "cancel") { if (confirm(`Odwołać rozmowę z ${x.m.name}? Klientowi warto wysłać informację.`)) return setCall(x, { status: "cancelled" }, "Rozmowa odwołana"); return; }
    if (a === "ics") { const u = icsUrl(x); const l = document.createElement("a"); l.href = u; l.download = `rozmowa-${x.c.date}.ics`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  });

  async function askPerm() {
    if (!("Notification" in window)) return toast("Ta przeglądarka nie obsługuje powiadomień");
    const r = await Notification.requestPermission();
    toast(r === "granted" ? "Powiadomienia włączone" : "Powiadomienia zablokowane. Zmienisz to w ustawieniach strony w przeglądarce.");
    if (r === "granted") notify("Powiadomienia działają", "Tak będzie wyglądać informacja o nowej rozmowie.", "#rozmowy");
    if (st.page === "rozmowy") page();
  }
  function beep() {
    try {
      const C = new (window.AudioContext || window.webkitAudioContext)();
      [[880, 0], [1320, 0.16]].forEach(([f, t]) => {
        const o = C.createOscillator(), g = C.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, C.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, C.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, C.currentTime + t + 0.28);
        o.connect(g); g.connect(C.destination); o.start(C.currentTime + t); o.stop(C.currentTime + t + 0.3);
      });
      setTimeout(() => C.close(), 900);
    } catch (e) {}
  }
  function notify(title, body, hash) {
    beep();
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        const n = new Notification(title, { body, icon: "../img/logo.svg", tag: title + body });
        n.onclick = () => { window.focus(); if (hash) location.hash = hash; n.close(); };
      }
    } catch (e) {}
  }

  A.bellExtra = () => {
    const out = [];
    calls().forEach(x => {
      const s = x.c.status || "pending";
      if (isPast(x)) return;
      if (s === "pending") out.push({ i: "calendar", t: "Rozmowa do potwierdzenia: " + x.m.name, s: whenTxt(x.at) + " · " + x.c.ch, bad: x.at - Date.now() < 86400000, run: () => { ui.tab = "pending"; ui.day = ""; location.hash = "#rozmowy"; } });
      else if (s === "confirmed" && x.at - Date.now() < 3 * 3600000) out.push({ i: "calendar", t: "Rozmowa " + relTxt(x.at) + ": " + x.m.name, s: whenTxt(x.at) + " · " + x.c.ch, bad: true, run: () => { ui.tab = "upcoming"; ui.day = ""; location.hash = "#rozmowy"; } });
    });
    return out;
  };
  A.onNewMsgs = list => {
    list.filter(m => m.call || parseOld(m)).forEach(m => {
      const c = m.call || parseOld(m);
      const at = new Date(c.date + "T" + String(c.time).padStart(5, "0") + ":00");
      notify("Nowa rozmowa: " + m.name, `${whenTxt(at)} · ${c.ch}${c.topic ? " · " + c.topic : ""}`, "#rozmowy");
    });
    list.filter(m => !m.call && !parseOld(m)).slice(0, 1).forEach(m => notify("Nowa wiadomość: " + m.name, String(m.message || "").slice(0, 120), "#wiadomosci"));
    badge();
  };
  function reminders() {
    const seen = LS.get("sw_rz_rem", {});
    let ch = false;
    calls().forEach(x => {
      if ((x.c.status || "pending") !== "confirmed") return;
      const min = (x.at - Date.now()) / 60000;
      const k = x.m.id + "|" + x.c.date + "|" + x.c.time;
      if (min <= 15 && min > -5 && !seen[k]) {
        seen[k] = Date.now(); ch = true;
        notify(`Rozmowa ${min <= 0 ? "teraz" : "za " + Math.max(1, Math.round(min)) + " min"}: ${x.m.name}`, `${x.c.ch}${x.m.phone ? " · " + x.m.phone : ""}`, "#rozmowy");
        toast(`Za chwilę rozmowa z ${x.m.name} (${x.c.ch})`);
      }
    });
    if (ch) {
      Object.keys(seen).forEach(k => { if (Date.now() - seen[k] > 7 * 86400000) delete seen[k]; });
      LS.set("sw_rz_rem", seen);
    }
  }

  A.pages.rozmowy = page;
  A.onEnter.push(async () => {
    badge();
    A.renderNav();
    setInterval(() => { badge(); reminders(); if (st.page === "rozmowy" && !$("#modal").classList.contains("open")) page(); }, 30000);
    setTimeout(reminders, 1500);
  });
})();
