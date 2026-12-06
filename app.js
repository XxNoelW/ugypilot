/* ÜgyPilot frontend. Visual system matches the design package.
   Price comes only from config.js. There is no ?price= override.
   Membership is read from the API; this file cannot grant it. */
(function () {
  const STR = window.UGYPILOT_STRINGS || { hu: {}, en: {} };
  const EXTRA = {
    hu: {
      "err.generic": "Valami hiba történt. Próbáld újra.",
      "err.email": "A belépés e-mailben még nem elérhető. Az üzemeltetőnek be kell állítania a levélküldést.",
      "err.offline": "Nincs kapcsolat a szerverrel.",
      "err.cap": "Elérted a havi használati plafont. A keret jogi átvizsgálásra vár.",
      "err.readonly": "A tagságod lejárt: most csak olvasni és exportálni tudsz.",
      "err.locked": "Ehhez aktív tagság kell.",
      "err.turnstile": "A robotok elleni ellenőrzés nem sikerült.",
      "err.demo": "Mára felhasználtad az ingyenes próbát.",
      "dm.example": "Példaeredmény, nem a te leveled. A valódi magyarázat a beillesztett szövegből készül.",
      "due.overdue": "lejárt",
      "due.none": "nincs határidő",
      "fwd.off": "A továbbítás még nincs bekapcsolva.",
      "banner.cancelled": "A tagságod le van mondva. Eddig használhatod: {0}.",
      "banner.readonly": "A tagságod lejárt. Az ügyeidet megnézheted és exportálhatod, új elemzés nincs.",
      "empty.today.h": "Minden rendben. Ma nincs teendőd.",
      "who.guest": "Fiók",
      "test.banner": "Tesztmód: nincs belépés, az adatok egy ideiglenes tesztfiókhoz tartoznak.",
      "test.open": "Megnyitom az appot",
      "test.off": "A teszt belépés még nincs bekapcsolva a szerveren."
    },
    en: {
      "err.generic": "Something went wrong. Try again.",
      "err.email": "Email sign-in is not available yet. The operator still needs to configure sending mail.",
      "err.offline": "Cannot reach the server.",
      "err.cap": "You have reached the monthly usage cap. The limit is pending legal review.",
      "err.readonly": "Your membership has ended: you can view and export, and nothing more.",
      "err.locked": "This needs an active membership.",
      "err.turnstile": "The bot check did not succeed.",
      "err.demo": "You have used today's free explanation.",
      "dm.example": "Example result, not your letter. A real explanation is made from the text you paste.",
      "due.overdue": "overdue",
      "due.none": "no deadline",
      "fwd.off": "Forwarding is not switched on yet.",
      "banner.cancelled": "Your membership is cancelled. You can use it until {0}.",
      "banner.readonly": "Your membership has ended. You can view and export your cases. New analysis is off.",
      "empty.today.h": "You are clear. Nothing is due today.",
      "who.guest": "Account",
      "test.banner": "Test mode: no sign-in, data is a temporary test account",
      "test.open": "Open the app",
      "test.off": "Test sign-in is not switched on on the server yet."
    }
  };

  const GATED = new Set([
    "today.html", "cases.html", "case.html", "case-risk.html", "vault.html", "ask.html",
    "me.html", "settings.html", "add.html", "reply.html", "review.html", "analyzing.html",
    "onboarding-welcome.html", "expired.html", "cancelled.html", "locked.html", "today-error.html"
  ]);
  const READONLY_BLOCK = new Set(["add.html", "ask.html", "reply.html", "analyzing.html", "review.html"]);

  const params = new URLSearchParams(location.search);
  let lang = params.get("lang") === "en" || params.get("lang") === "hu" ? params.get("lang") : (localStorage.getItem("up-lang") || "hu");
  let theme = params.get("theme") || localStorage.getItem("up-theme") || "system";
  let type = params.get("type") || localStorage.getItem("up-type") || "normal";
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function t(key) {
    const args = Array.prototype.slice.call(arguments, 1);
    const raw = (STR[lang] && STR[lang][key]) || (EXTRA[lang] && EXTRA[lang][key]) || (STR.hu && STR.hu[key]) || (EXTRA.hu && EXTRA.hu[key]) || "";
    if (!raw) return "";
    const html = /<[a-z]/i.test(raw);
    return raw.replace(/\{(\d+)\}/g, function (_, i) {
      const v = args[i] ?? "";
      return html ? esc(v) : v;
    });
  }
  function onProduction() { return location.hostname === "xxnoelw.github.io"; }
  function testMode() { return !!(window.UGYPILOT_CONFIG && window.UGYPILOT_CONFIG.testMode); }
  function token() { return localStorage.getItem("up-token") || ""; }
  let guestInflight = null;
  async function ensureGuest() {
    if (!testMode()) return false;
    if (token()) {
      try {
        const me = await api("/api/me");
        if (me && me.access && me.access !== "none") return true;
      } catch (err) {
        if (!err || err.status !== 401) throw err;
        localStorage.removeItem("up-token");
      }
    }
    if (!guestInflight) {
      guestInflight = api("/api/auth/guest", { method: "POST", json: {} }).then((data) => {
        if (!data || !data.token) throw new Error("guest");
        localStorage.setItem("up-token", data.token);
        return true;
      }).finally(() => { guestInflight = null; });
    }
    return guestInflight;
  }
  function applyTestChrome() {
    if (!testMode()) return;
    document.querySelectorAll('a[href="signin.html"], a[href^="signin.html?"]').forEach((el) => { el.hidden = true; });
    if (!document.querySelector("[data-test-banner]")) {
      const bar = document.createElement("div");
      bar.className = "banner info";
      bar.setAttribute("data-test-banner", "");
      bar.innerHTML = "<span>" + esc(t("test.banner")) + '</span> <a href="today.html">' + esc(t("test.open")) + "</a>";
      document.body.prepend(bar);
    }
  }
  function apiBase() { return String(window.UGYPILOT_API || "").replace(/\/$/, ""); }

  function applyTheme(mode) {
    theme = mode;
    if (mode === "light" || mode === "dark") document.documentElement.setAttribute("data-theme", mode);
    else document.documentElement.removeAttribute("data-theme");
    const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll("[data-theme-toggle] use").forEach((node) => node.setAttribute("href", dark ? "#i-sun" : "#i-moon"));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0d1220" : "#faf8f4");
    document.querySelectorAll("[data-theme-set]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.getAttribute("data-theme-set") === mode)));
  }
  function applyType(size) {
    type = size;
    if (size === "large" || size === "xl") document.documentElement.setAttribute("data-type", size);
    else document.documentElement.removeAttribute("data-type");
    document.querySelectorAll("[data-type-set]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.getAttribute("data-type-set") === size)));
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-lang-set]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang-set") === lang)));
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const arg = el.getAttribute("data-i18n-a");
      const args = arg == null ? [] : arg.split("|");
      const value = t.apply(null, [key].concat(args));
      if (!value) return;
      if (/<[a-z]/i.test(value)) el.innerHTML = value;
      else el.textContent = value;
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { const v = t(el.getAttribute("data-i18n-ph")); if (v) el.setAttribute("placeholder", v); });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => { const v = t(el.getAttribute("data-i18n-aria")); if (v) el.setAttribute("aria-label", v); });
    const title = document.querySelector("title[data-i18n]");
    if (title) {
      const v = t(title.getAttribute("data-i18n"));
      if (v) title.textContent = v;
    }
  }
  function applyPrice() {
    const price = (window.UGYPILOT_CONFIG && window.UGYPILOT_CONFIG.price) || {};
    const mode = price.mode === "founding" ? "founding" : "standard";
    const current = (price[mode] && price[mode].display) || "";
    document.querySelectorAll("[data-price]").forEach((el) => {
      const kind = el.getAttribute("data-price");
      if (kind === "current") el.textContent = current;
      else if (kind === "standard") el.textContent = (price.standard && price.standard.display) || "";
      else if (kind === "founding") el.textContent = (price.founding && price.founding.display) || "";
      else if (kind === "spots") el.textContent = String((price.founding && price.founding.spots) || "");
    });
    document.querySelectorAll("[data-price-show]").forEach((el) => {
      const show = el.getAttribute("data-price-show");
      let on = false;
      if (show === "founding") on = mode === "founding" && price.founding && price.founding.badge !== false;
      else if (show === "strike") on = mode === "founding";
      else if (show === "standard") on = mode === "standard";
      el.hidden = !on;
    });
  }

  function toast(message) {
    document.querySelectorAll(".toast").forEach((node) => node.remove());
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }
  function showError(target, message) {
    let box = target.querySelector("[data-form-error]");
    if (!box) {
      box = document.createElement("div");
      box.className = "err-msg";
      box.setAttribute("data-form-error", "");
      target.prepend(box);
    }
    box.textContent = message;
  }

  async function api(path, options) {
    const opts = options || {};
    const headers = new Headers(opts.headers || {});
    if (token()) headers.set("authorization", "Bearer " + token());
    if (opts.json) {
      headers.set("content-type", "application/json");
      opts.body = JSON.stringify(opts.json);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    let res;
    try {
      res = await fetch(apiBase() + path, { method: opts.method || "GET", headers, body: opts.body, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
    const type = res.headers.get("content-type") || "";
    const data = type.includes("application/json") ? await res.json() : await res.text();
    if (!res.ok) {
      const err = new Error((data && (lang === "en" ? data.message_en : data.message_hu)) || t("err.generic"));
      err.status = res.status;
      err.code = data && data.error;
      err.body = data;
      throw err;
    }
    return data;
  }

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
  }
  function money(amount, currency) {
    if (amount == null || amount === "") return "";
    const n = Number(amount);
    if (!Number.isFinite(n)) return "";
    if (!currency || currency === "HUF") return new Intl.NumberFormat("hu-HU").format(n) + " Ft";
    return new Intl.NumberFormat(lang === "en" ? "en-US" : "hu-HU", { style: "currency", currency }).format(n);
  }
  function dueLabel(item) {
    if (item.status === "solved") return t("st.solved");
    if (item.days_left == null) return t("due.none");
    if (item.days_left < 0) return t("due.overdue");
    return t("due.days", String(item.days_left));
  }
  function dueChip(item, xl) {
    if (item.status === "solved") return '<span class="badge ok">' + icon("i-check") + "<span>" + esc(t("st.solved")) + "</span></span>";
    const u = item.urgency === "red" || item.urgency === "amber" || item.urgency === "green" ? item.urgency : "none";
    return '<span class="due u-' + u + (xl ? " xl" : "") + '"><i></i>' + esc(dueLabel(item)) + "</span>";
  }
  function track(status, compact) {
    const order = ["open", "drafted", "sent", "solved"];
    const labels = ["st.open", "st.drafted", "st.sent", "st.solved"];
    let step = order.indexOf(status);
    if (step < 0) step = 0;
    const html = order.map((key, i) => {
      const cls = i < step ? "done" : i === step ? "cur" : "";
      const mark = i < step ? icon("i-check") : i === step ? icon("i-plane") : "";
      return '<li class="' + cls + '"' + (i === step ? ' aria-current="step"' : "") + '><span class="node">' + mark + '</span><span class="lbl">' + esc(t(labels[i])) + "</span></li>";
    }).join("");
    return '<ol class="track' + (compact ? " compact" : "") + '" style="--step:' + (step + 1) + '" aria-label="' + esc(t("a.track")) + '"><span class="line"><b></b></span>' + html + "</ol>";
  }
  function caseCard(item) {
    const u = item.status === "solved" ? "solved" : (item.urgency || "none");
    const href = item.risk_level === "high" ? "case-risk.html?id=" + encodeURIComponent(item.id) : "case.html?id=" + encodeURIComponent(item.id);
    const ico = item.risk_level === "high" ? "i-scale" : "i-file";
    return '<a class="case-card ' + (u === "solved" ? "solved" : "u-" + u) + '" href="' + href + '"><span class="case-ico">' + icon(ico) + '</span><span class="case-body"><span class="case-title" style="display:block">' + esc(item.title) + '</span><span class="case-meta"><span>' + esc(item.sender || "") + "</span>" + (item.amount != null ? '<span class="num">' + esc(money(item.amount, item.currency)) + "</span>" : "") + '</span><span style="display:block;margin-top:10px">' + track(item.status, true) + "</span></span><span class=\"case-side\">" + dueChip(item) + (item.risk_level === "high" ? '<span class="badge danger">' + icon("i-scale") + esc(t("risk.lawyer")) + "</span>" : "") + "</span></a>";
  }
  function paintWho(me) {
    const email = (me && me.user && me.user.email) || "";
    const name = email ? email.split("@")[0] : "";
    const initial = (name[0] || "·").toUpperCase();
    document.querySelectorAll("[data-who-name]").forEach((el) => { el.textContent = name; });
    document.querySelectorAll("[data-who-email]").forEach((el) => { el.textContent = email; });
    document.querySelectorAll(".avatar").forEach((el) => { el.textContent = initial; });
    const role = me && me.access === "full" ? t("who.member") : me && me.access === "cancelled" ? t("cn.status") : me && me.access === "readonly" ? t("ex.h") || t("who.guest") : t("who.guest");
    document.querySelectorAll(".who span span").forEach((el) => { if (!el.querySelector("[data-i18n]")) el.textContent = role; });
  }
  function paintUrgent(cases) {
    const n = (cases || []).filter((c) => c.status !== "solved" && c.urgency === "red").length;
    document.querySelectorAll(".side-nav .count, .tab .dot").forEach((el) => {
      el.textContent = String(n);
      el.hidden = n === 0;
    });
  }
  function banner(me) {
    if (!me) return "";
    if (me.access === "cancelled") return '<div class="banner info">' + icon("i-info") + "<span>" + esc(t("banner.cancelled", (me.entitlement && me.entitlement.period_end) || "")) + "</span></div>";
    if (me.access === "readonly") return '<div class="banner warn">' + icon("i-alert") + "<span>" + esc(t("banner.readonly")) + "</span></div>";
    return "";
  }
  function cacheCases(cases) {
    try { localStorage.setItem("up-cache-cases", JSON.stringify({ at: new Date().toISOString(), cases })); } catch (e) { /* quota */ }
  }
  function readCache() {
    try { return JSON.parse(localStorage.getItem("up-cache-cases") || "null"); } catch (e) { return null; }
  }

  function mount(html) {
    const pageEl = document.querySelector(".page");
    if (pageEl) pageEl.innerHTML = html;
    const card = document.querySelector(".auth-card");
    if (!pageEl && card) card.innerHTML = html;
    document.documentElement.removeAttribute("data-boot");
  }
  function unhide() { document.documentElement.removeAttribute("data-boot"); }

  async function renderToday(me) {
    let data;
    try {
      data = await api("/api/briefing?lang=" + lang);
    } catch (e) {
      const cached = readCache();
      const list = cached && cached.cases ? cached.cases.map(caseCard).join("") : "";
      mount(banner(me) + '<div class="notice danger" role="alert">' + icon("i-wifi-off") + "<div><b>" + esc(t("er.h")) + "</b><br>" + esc(e.message || t("err.offline")) + '<div class="actions"><button class="btn btn-secondary btn-sm" type="button" data-retry>' + icon("i-refresh") + esc(t("er.retry")) + "</button></div></div></div>" + (list ? '<div class="group-h">' + esc(t("er.cached")) + "</div><div class=\"case-list\">" + list + "</div>" : ""));
      return;
    }
    cacheCases([].concat(data.urgent || [], data.soon || []));
    paintUrgent([].concat(data.urgent || [], data.soon || []));
    if (!data.total) {
      mount(banner(me) + '<section class="briefing"><span class="eyebrow">' + esc(data.date) + "</span><h1>" + t("te.h1") + "</h1><p>" + t("te.p") + '</p></section><div class="state"><span class="state-ico">' + icon("i-plane") + "</span><h2>" + esc(t("te.h2")) + "</h2><p>" + esc(t("te.p2")) + '</p><div class="actions"><a class="btn btn-primary btn-lg" href="add.html">' + icon("i-plus") + esc(t("nav.add")) + "</a></div></div>");
      return;
    }
    const week = (data.week || []).map((d) => '<div class="d' + (d.today ? " today" : "") + '"><span>' + esc(d.dow) + "</span><b>" + d.day + '</b><span class="pins">' + (d.pins || []).map((p) => '<i class="' + p + '"></i>').join("") + "</span></div>").join("");
    const groups = [
      ["g.urgent", data.urgent],
      ["g.soon", data.soon]
    ].filter((pair) => pair[1] && pair[1].length).map((pair) => '<div class="group-h">' + esc(t(pair[0])) + '</div><div class="case-list">' + pair[1].map(caseCard).join("") + "</div>").join("");
    mount(banner(me) + '<section class="briefing"><span class="eyebrow">' + esc(data.date) + "</span><h1>" + esc(data.headline) + '</h1><p class="sm">' + esc(t("td.verify")) + "</p></section><div class=\"cols c-2-1\" style=\"margin-top:var(--up-s-6)\"><div>" + groups + '<p style="margin-top:14px"><a class="link-btn sm" href="cases.html">' + esc(t("td.all")) + '</a></p></div><div class="stack"><div class="card"><div class="card-head"><h2>' + esc(t("td.week")) + '</h2></div><div class="week">' + week + "</div></div></div></div>");
  }

  async function renderCases(me) {
    const data = await api("/api/cases");
    paintUrgent(data.cases || []);
    cacheCases(data.cases || []);
    const open = (data.cases || []).filter((c) => c.status !== "solved");
    if (!data.cases || !data.cases.length) {
      mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("cs.eyebrow")) + "</span><h1>" + esc(t("cs.h1")) + '</h1></div></div><div class="state"><span class="state-ico">' + icon("i-inbox") + "</span><h2>" + esc(t("ce.h")) + "</h2><p>" + esc(t("ce.p")) + '</p>' + (me.access === "readonly" ? "" : '<div class="actions"><a class="btn btn-primary" href="add.html">' + icon("i-plus") + esc(t("nav.add")) + "</a></div>") + "</div>");
      return;
    }
    const buckets = { red: [], amber: [], green: [], solved: [] };
    data.cases.forEach((c) => {
      if (c.status === "solved") buckets.solved.push(c);
      else buckets[c.urgency] && buckets[c.urgency].push(c);
    });
    const block = (key, items) => items.length ? '<div class="group-h">' + esc(t(key)) + '</div><div class="case-list" data-case-list>' + items.map(caseCard).join("") + "</div>" : "";
    mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("cs.eyebrow")) + "</span><h1>" + esc(t("cs.h1")) + "</h1></div>" + (me.access === "readonly" ? '<button class="btn btn-secondary" type="button" data-export>' + icon("i-download") + esc(t("ex.export")) + "</button>" : '<a class="btn btn-primary only-desktop" href="add.html">' + icon("i-plus") + esc(t("nav.add")) + "</a>") + '</div><div class="stack" style="margin-bottom:var(--up-s-6)"><input class="input" type="search" data-case-search placeholder="' + esc(t("cs.search")) + '" aria-label="' + esc(t("cs.search.a")) + '"></div>' + block("g.urgent", buckets.red) + block("g.soon", buckets.amber) + block("g.later", buckets.green) + block("st.solved", buckets.solved) + '<p class="sr-only" data-open-count>' + open.length + "</p>");
  }

  function factRow(fact) {
    const reviewFlag = !!(fact.needs_review || fact.needsReview);
    const conf = fact.confidence === "hi" || fact.confidence === "md" || fact.confidence === "lo" ? fact.confidence : "md";
    const label = { sender: "f.sender", type: "f.type", amount: "f.amount", due: "f.due", demand: "f.demand", risk: "f.risk" }[fact.key] || fact.key;
    let value = fact.value || "";
    if (fact.key === "amount" && value) value = money(Number(value), "HUF");
    return '<div class="fact' + (reviewFlag ? " review" : "") + '"><dt>' + esc(t(label) || fact.key) + '</dt><dd>' + esc(value) + ' <span class="conf ' + conf + '"><span class="bars"><i></i><i></i><i></i></span>' + esc(t("conf." + conf)) + "</span></dd></div>";
  }

  async function renderCase(me) {
    const id = params.get("id");
    if (!id) { mount('<div class="state"><h2>' + esc(t("ce.h")) + '</h2><a class="btn btn-secondary" href="cases.html">' + esc(t("back.cases")) + "</a></div>"); return; }
    const data = await api("/api/cases/" + encodeURIComponent(id));
    const c = data.case;
    const quotes = (data.facts || []).filter((f) => f.key === "quote");
    const facts = (data.facts || []).filter((f) => f.key !== "quote");
    const high = c.risk_level === "high";
    const steps = (data.steps || []).map((s) => '<li class="step' + (s.done_at ? " done" : "") + '"><label class="check"><input type="checkbox" data-step="' + esc(s.id) + '"' + (s.done_at ? " checked" : "") + (me.access === "readonly" ? " disabled" : "") + '></label><div><b>' + esc(s.text) + "</b></div>" + dueChip(c) + "</li>").join("");
    const drafts = (data.drafts || []).map((d) => '<a class="draft-card" href="reply.html?id=' + encodeURIComponent(c.id) + "&draft=" + encodeURIComponent(d.id) + '"><span class="case-ico">' + icon("i-pencil") + '</span><span style="flex:1"><b>' + esc(d.tone) + '</b></span><span class="badge badge-ai">' + icon("i-sparkles") + "AI</span></a>").join("");
    const paper = (data.document && data.document.text) ? '<div class="paper"><p>' + esc(data.document.text).replace(/\n/g, "<br>") + "</p></div>" : "";
    const review = facts.some((f) => f.needs_review) ? '<p class="xs"><a href="review.html?id=' + encodeURIComponent(c.id) + '">' + esc(t("c1.review")) + "</a></p>" : "";
    const head = high
      ? '<div class="risk" role="alert"><h2>' + icon("i-scale") + esc(t("rk.h")) + "</h2><p>" + esc(t("rk.p")) + '</p><div class="row"><button class="btn btn-secondary" type="button" data-lawyer-pdf>' + icon("i-download") + esc(t("rk.a1")) + "</button></div></div>"
      : "";
    mount(banner(me) + '<a class="back" href="cases.html">' + icon("i-arrow-left") + esc(t("back.cases")) + "</a>" + head +
      '<div class="case-hero"><div class="title"><span class="eyebrow">' + esc(c.type || "") + "</span><h1>" + esc(c.title) + '</h1><p class="muted">' + esc(c.summary || "") + ' <span class="badge badge-ai">' + icon("i-sparkles") + esc(t("ai.label")) + "</span></p></div>" +
      (c.due_at ? '<div class="big-due u-' + (c.urgency || "none") + '"><span class="n num">' + (c.days_left ?? "–") + '</span><span class="t">' + esc(dueLabel(c)) + "<br>" + esc(c.due_at) + "</span></div>" : "") +
      "<div class=\"card\">" + track(c.status, false) + "</div></div>" +
      '<div class="cols c-2-1" style="margin-top:var(--up-s-6)"><div class="stack"><div class="card"><div class="card-head"><h2>' + esc(t("c.facts")) + '</h2><span class="badge badge-ai">' + icon("i-sparkles") + 'AI</span></div><dl class="facts">' + facts.map(factRow).join("") + "</dl>" + review + '<p class="xs faint">' + esc(t("c1.code")) + "</p></div>" +
      '<div class="card"><div class="card-head"><h2>' + esc(t("c.steps")) + '</h2></div><ol class="steps">' + steps + "</ol></div>" +
      (c.ignored ? '<div class="if-ignored"><div><b>' + esc(t("c.ignored")) + "</b>" + esc(c.ignored) + "</div></div>" : "") +
      '<p class="xs faint">' + esc(t("c.disc")) + "</p></div><div class=\"stack\">" +
      (paper ? '<div class="card"><div class="card-head"><h2>' + esc(t("dv.h")) + "</h2></div>" + paper + (quotes.length ? '<p class="xs faint">' + quotes.map((q) => esc(q.value)).join(" · ") + "</p>" : "") + "</div>" : "") +
      (high ? "" : '<div class="card"><div class="card-head"><h2>' + esc(t("dr.h")) + "</h2></div>" + (drafts || '<a class="btn btn-secondary" href="reply.html?id=' + encodeURIComponent(c.id) + '">' + esc(t("rp.regen")) + "</a>") + "</div>") +
      "</div></div>");
    mount.caseId = c.id;
  }

  async function renderVault(me) {
    const data = await api("/api/vault");
    const docs = data.documents || [];
    if (!docs.length) {
      mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("vl.eyebrow")) + "</span><h1>" + esc(t("vl.h1")) + '</h1></div></div><div class="state"><span class="state-ico">' + icon("i-archive") + "</span><h2>" + esc(t("ve.h")) + "</h2><p>" + esc(t("ve.p")) + "</p>" + (me.access === "readonly" ? "" : '<div class="actions"><a class="btn btn-primary" href="add.html">' + icon("i-upload") + esc(t("vl.add")) + "</a></div>") + "</div>");
      return;
    }
    const cards = docs.map((d) => {
      const u = d.urgency || "none";
      return '<a class="doc-card' + (u === "amber" || u === "red" ? " warn" : "") + '" href="case.html?id=' + encodeURIComponent(d.case_id || "") + '"><span class="doc-thumb">' + icon("i-file") + "</span><h3>" + esc(d.filename || d.kind) + '</h3><span class="m"><span>' + esc(d.kind) + "</span></span>" + dueChip(d) + "</a>";
    }).join("");
    mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("vl.eyebrow")) + "</span><h1>" + esc(t("vl.h1")) + "</h1></div></div><div class=\"vault-grid\">" + cards + "</div>");
  }

  function meter(label, used, cap, warn) {
    const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : 0;
    return '<div class="meter' + (warn || pct >= 85 ? " warn" : "") + '" style="--pct:' + pct + '%"><div class="top"><span>' + esc(label) + '</span><span class="num">' + used + " / " + cap + '</span></div><div class="bar"><i></i></div></div>';
  }
  async function renderMe(me) {
    const caps = me.caps || {};
    const usage = me.usage || {};
    const status = me.access === "full" ? t("me.active") : me.access === "cancelled" ? t("cn.status") : me.access === "readonly" ? (t("ex.h") || t("me.active")) : t("lk.h");
    const badge = me.access === "full" ? "ok" : "warn";
    mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("me.eyebrow")) + "</span><h1>" + esc(t("me.h1")) + '</h1></div></div><div class="cols c-2"><div class="stack"><div class="card row nowrap"><span class="avatar lg"></span><div><h2 style="font-family:var(--up-font-body);font-weight:800">' + esc(me.user.email.split("@")[0]) + '</h2><p class="muted sm">' + esc(me.user.email) + '</p></div></div><div class="card"><div class="card-head"><h2>' + esc(t("me.mem")) + '</h2><span class="badge ' + badge + '">' + esc(status) + '</span></div><p class="sm muted">' + esc(t("me.mem.p")) + ' <a href="membership.html">' + esc(t("me.mem.l")) + "</a></p></div>" +
      '<div class="card"><a class="setting" href="settings.html"><div class="txt"><b>' + esc(t("me.set")) + "</b></div></a><a class=\"setting\" href=\"privacy.html\"><div class=\"txt\"><b>" + esc(t("me.priv")) + '</b></div></a><button class="setting" type="button" data-logout><div class="txt"><b>' + esc(t("me.out")) + "</b></div></button></div></div>" +
      '<div class="card"><div class="card-head"><h2>' + esc(t("me.use")) + '</h2></div><div class="notice warn"><span>' + esc(t("me.fair")) + "</span></div><div class=\"stack\" style=\"margin-top:12px\">" +
      meter(t("me.u1"), usage.analyses || 0, caps.analyses || 0) +
      meter(t("me.u2"), usage.questions || 0, caps.questions || 0) +
      meter(t("me.u3"), Math.round((usage.storage_bytes || 0) / 1000000), 5120) +
      "</div></div></div>");
    paintWho(me);
  }

  async function renderAsk(me) {
    mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("as.eyebrow")) + "</span><h1>" + t("as.h1") + '</h1></div></div><div class="stack" style="max-width:820px"><div class="ctx"><span class="eyebrow">' + esc(t("as.ctx")) + '</span><span class="ctx-pill">' + icon("i-archive") + esc(t("as.ctx1")) + "</span></div><div class=\"chat\" data-chatlog></div><div class=\"suggest\"><button type=\"button\" data-suggest>" + esc(t("as.s1")) + "</button><button type=\"button\" data-suggest>" + esc(t("as.s2")) + '</button></div><div class="composer"><textarea class="textarea" rows="1" data-composer placeholder="' + esc(t("as.ph")) + '"></textarea><button class="btn btn-primary icon-btn" type="button" data-send aria-label="' + esc(t("as.send")) + '">' + icon("i-plane") + '</button></div><p class="disclaimer">' + esc(t("as.disc")) + "</p></div>");
  }

  async function renderReply(me) {
    const id = params.get("id");
    if (!id) { location.replace("cases.html"); return; }
    const data = await api("/api/cases/" + encodeURIComponent(id));
    const draft = (data.drafts || [])[0];
    const body = draft ? draft.body : "";
    mount(banner(me) + '<a class="back" href="case.html?id=' + encodeURIComponent(id) + '">' + icon("i-arrow-left") + esc(t("back.case")) + '</a><div class="page-head"><div><span class="eyebrow">' + esc(t("rp.eyebrow")) + "</span><h1>" + esc(data.case.title) + '</h1></div><span class="badge badge-ai">' + icon("i-sparkles") + esc(t("ai.label")) + "</span></div>" +
      '<div class="notice info">' + icon("i-sparkles") + esc(t("rp.n1")) + "</div>" +
      '<div class="paper draft-paper" contenteditable="' + (me.access === "readonly" ? "false" : "true") + '" data-draft>' + esc(body).replace(/\n/g, "<br>") + "</div>" +
      '<div class="row" style="margin-top:12px"><button class="btn btn-primary" type="button" data-copy>' + icon("i-copy") + esc(t("rp.copy")) + '</button><a class="btn btn-secondary" data-mailto href="mailto:">' + icon("i-mail") + esc(t("rp.mail")) + '</a><button class="btn btn-secondary" type="button" data-download-draft>' + icon("i-download") + esc(t("rp.dl.b")) + '</button><button class="btn btn-ghost" type="button" data-mark-sent>' + icon("i-check-circle") + esc(t("rp.sent")) + "</button></div>" +
      '<div class="card" style="margin-top:16px"><div class="seg" data-tone><button type="button" data-tone-set="polite" aria-pressed="true">' + esc(t("rp.t.polite")) + '</button><button type="button" data-tone-set="firm" aria-pressed="false">' + esc(t("rp.t.firm")) + '</button><button type="button" data-tone-set="short" aria-pressed="false">' + esc(t("rp.t.short")) + '</button></div><button class="btn btn-soft" type="button" data-regen style="margin-top:12px">' + icon("i-refresh") + esc(t("rp.regen")) + "</button>" +
      (draft && draft.citation ? '<p class="xs faint" style="margin-top:12px">' + esc(draft.citation) + " — " + esc(t("me.fair")) + "</p>" : "") + "</div>");
  }

  async function renderReview(me) {
    const id = params.get("id");
    if (!id) { location.replace("cases.html"); return; }
    const data = await api("/api/cases/" + encodeURIComponent(id));
    const pending = (data.facts || []).filter((f) => f.needs_review);
    if (!pending.length) { location.replace("case.html?id=" + encodeURIComponent(id)); return; }
    const fact = pending[0];
    const doc = (data.document && data.document.text) || "";
    mount('<a class="back" href="case.html?id=' + encodeURIComponent(id) + '">' + icon("i-arrow-left") + esc(t("back.case")) + '</a><div class="page-head"><div><span class="eyebrow">' + esc(t("rv.eyebrow")) + "</span><h1>" + esc(t("rv.h1")) + '</h1></div></div><div class="notice warn">' + icon("i-alert") + esc(t("rv.p")) + '</div><form class="stack" data-review data-fact="' + esc(fact.id) + '"><label class="add-opt"><input type="radio" name="v" value="' + esc(fact.value) + '" checked><span><b>' + esc(fact.value) + "</b></span></label><label class=\"add-opt\"><input type=\"radio\" name=\"v\" value=\"other\"><span><b>" + esc(t("rv.o3")) + '</b></span></label><input class="input" name="custom" placeholder="YYYY-MM-DD"><div class="row"><button class="btn btn-primary" type="submit">' + icon("i-check") + esc(t("rv.ok")) + "</button></div></form><div class=\"paper\"><p>" + esc(doc.slice(0, 1200)) + "</p></div>");
    void me;
  }

  async function renderAdd(me) {
    mount(banner(me) + '<div class="page-head"><div><span class="eyebrow">' + esc(t("ad.eyebrow")) + "</span><h1>" + t("ad.h1") + '</h1></div></div><div class="notice info">' + icon("i-sparkles") + esc(t("an.ai")) + "</div>" +
      '<div class="add-opts"><button class="add-opt" type="button" data-pick="camera"><span class="case-ico">' + icon("i-camera") + "</span><span><b>" + esc(t("ad.photo")) + "</b><span class=\"s\">" + esc(t("ad.photo.s")) + '</span></span></button><button class="add-opt" type="button" data-pick="file"><span class="case-ico">' + icon("i-upload") + "</span><span><b>" + esc(t("ad.file")) + "</b><span class=\"s\">" + esc(t("ad.file.s")) + '</span></span></button></div>' +
      '<div class="card" style="margin-top:16px"><label class="field"><span>' + esc(t("ad.paste.l")) + '</span><textarea class="textarea" id="p" rows="5" placeholder="' + esc(t("ad.paste.ph")) + '"></textarea></label><div class="row" style="margin-top:14px"><button class="btn btn-primary" type="button" data-analyze>' + icon("i-sparkles") + esc(t("ad.go")) + '</button><button class="btn btn-secondary" type="button" data-voice>' + icon("i-mic") + esc(t("ad.voice")) + "</button></div></div>" +
      '<div class="card" style="margin-top:16px"><h3>' + esc(t("ad.fwd")) + "</h3><p class=\"sm muted\">" + esc(t("fwd.off")) + "</p></div>" +
      '<p class="sm muted" style="margin-top:12px">' + t("ad.priv") + '</p><input id="file" type="file" accept="image/*,application/pdf,text/plain" hidden><input id="cam" type="file" accept="image/*" capture="environment" hidden>');
  }

  async function renderSettings(me) {
    const data = await api("/api/settings");
    const p = data.prefs || {};
    mount(banner(me) + '<a class="back" href="me.html">' + icon("i-arrow-left") + esc(t("me.h1")) + '</a><div class="page-head"><div><span class="eyebrow">' + esc(t("set.eyebrow")) + "</span><h1>" + esc(t("set.h1")) + "</h1></div></div>" +
      '<div class="card"><div class="setting"><div class="txt"><b>' + esc(t("set.lang")) + '</b></div><div class="seg lang"><button type="button" data-lang-set="hu" aria-pressed="' + (lang === "hu") + '">HU</button><button type="button" data-lang-set="en" aria-pressed="' + (lang === "en") + '">EN</button></div></div>' +
      '<div class="setting"><div class="txt"><b>' + esc(t("set.theme")) + '</b></div><div class="seg"><button type="button" data-theme-set="system">' + esc(t("set.th.sys")) + '</button><button type="button" data-theme-set="light">' + esc(t("set.th.l")) + '</button><button type="button" data-theme-set="dark">' + esc(t("set.th.d")) + "</button></div></div>" +
      '<div class="setting"><div class="txt"><b>' + esc(t("set.type")) + '</b></div><div class="seg"><button type="button" data-type-set="normal">A</button><button type="button" data-type-set="large">A</button><button type="button" data-type-set="xl">A</button></div></div></div>' +
      '<div class="card" style="margin-top:16px"><div class="setting"><div class="txt"><b>' + esc(t("set.push")) + '</b></div><label class="switch"><input type="checkbox" data-pref="push"' + (p.push !== 0 ? " checked" : "") + "><i></i></label></div>" +
      '<div class="setting"><div class="txt"><b>' + esc(t("set.mail")) + '</b></div><label class="switch"><input type="checkbox" data-pref="email_reminders"' + (p.email_reminders !== 0 ? " checked" : "") + "><i></i></label></div></div>" +
      '<div class="card" style="margin-top:16px"><p class="sm muted">' + esc(me.user.email) + "</p><div class=\"stack\" style=\"margin-top:12px\"><button class=\"btn btn-secondary btn-block\" type=\"button\" data-export>" + icon("i-download") + esc(t("set.export")) + '</button><button class="btn btn-danger btn-block" type="button" data-open="del">' + icon("i-trash") + esc(t("set.del")) + "</button></div><p class=\"xs faint\" style=\"margin-top:8px\">" + esc(t("me.fair")) + "</p></div>" +
      '<div class="modal-bg" id="del" hidden><div class="modal" role="dialog" aria-modal="true"><h2>' + esc(t("del.h")) + "</h2><p>" + esc(t("del.p")) + '</p><label class="field"><span>' + esc(t("del.l")) + '</span><input class="input" id="conf" autocomplete="off"></label><div class="actions"><button class="btn btn-ghost" type="button" data-close>' + esc(t("del.cancel")) + '</button><button class="btn btn-danger" type="button" data-delete>' + esc(t("del.ok")) + "</button></div></div></div>");
    applyTheme(theme);
    applyType(type);
  }

  function renderLocked(me) {
    const email = me && me.user ? me.user.email : "";
    mount('<div class="card lock-card"><span class="state-ico">' + icon("i-lock") + "</span><h1>" + esc(t("lk.h")) + "</h1><p class=\"muted\">" + t("lk.p", email) + '</p><div class="row" style="justify-content:center"><a class="btn btn-secondary" href="membership.html">' + esc(t("lk.a1")) + '</a><a class="btn btn-ghost" href="signin.html">' + esc(t("lk.a2")) + '</a></div><p class="xs faint">' + esc(t("lk.f")) + ' <a href="demo.html">' + esc(t("lk.f.l")) + "</a></p></div>");
    paintWho(me);
  }

  async function runAnalyze(body, file) {
    const res = file
      ? await api("/api/analyze", { method: "POST", body })
      : await api("/api/analyze", { method: "POST", json: body });
    location.href = (res.risk_level === "high" ? "case-risk.html?id=" : "case.html?id=") + encodeURIComponent(res.id);
  }

  function wireChrome() {
    document.addEventListener("click", async (event) => {
      const langBtn = event.target.closest("[data-lang-set]");
      if (langBtn) {
        lang = langBtn.getAttribute("data-lang-set");
        localStorage.setItem("up-lang", lang);
        applyLang();
        return;
      }
      const themeBtn = event.target.closest("[data-theme-set]");
      if (themeBtn) {
        const mode = themeBtn.getAttribute("data-theme-set");
        localStorage.setItem("up-theme", mode);
        applyTheme(mode);
        if (token()) api("/api/settings", { method: "PUT", json: { theme: mode, locale: lang, text_size: type } }).catch(() => {});
        return;
      }
      if (event.target.closest("[data-theme-toggle]")) {
        const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
        const next = dark ? "light" : "dark";
        localStorage.setItem("up-theme", next);
        applyTheme(next);
        return;
      }
      const typeBtn = event.target.closest("[data-type-set]");
      if (typeBtn) {
        const size = typeBtn.getAttribute("data-type-set");
        localStorage.setItem("up-type", size);
        applyType(size);
        return;
      }
      const chip = event.target.closest("[data-toggle]");
      if (chip) chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
      const open = event.target.closest("[data-open]");
      if (open) {
        const modal = document.getElementById(open.getAttribute("data-open"));
        if (modal) modal.hidden = false;
      }
      if (event.target.closest("[data-close]")) {
        const modal = event.target.closest(".modal-bg");
        if (modal) modal.hidden = true;
      }
      if (event.target.closest("[data-retry]")) location.reload();
      if (event.target.closest("[data-logout]")) {
        api("/api/auth/logout", { method: "POST" }).catch(() => {});
        localStorage.removeItem("up-token");
        location.href = "signin.html";
      }
      if (event.target.closest("[data-export]")) {
        try {
          const res = await fetch(apiBase() + "/api/export", { headers: { authorization: "Bearer " + token() } });
          if (!res.ok) throw new Error(t("err.generic"));
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "ugypilot-export.json";
          a.click();
          toast(t("set.exp"));
        } catch (e) { toast(e.message || t("err.generic")); }
      }
      if (event.target.closest("[data-delete]")) {
        const word = (document.getElementById("conf") || {}).value || "";
        try {
          await api("/api/account", { method: "DELETE", json: { confirm: word } });
          localStorage.removeItem("up-token");
          location.href = "index.html";
        } catch (e) { toast(e.message || t("err.generic")); }
      }
      const step = event.target.closest("[data-step]");
      if (step && step.checked && params.get("id")) {
        api("/api/cases/" + encodeURIComponent(params.get("id")) + "/steps/" + encodeURIComponent(step.getAttribute("data-step")), { method: "POST" }).catch((e) => toast(e.message));
      }
      if (event.target.closest("[data-send], [data-suggest]")) {
        const suggest = event.target.closest("[data-suggest]");
        const box = document.querySelector("[data-composer]");
        const question = suggest ? suggest.textContent.trim() : (box && box.value || "").trim();
        if (!question) return;
        const log = document.querySelector("[data-chatlog]");
        if (log) log.insertAdjacentHTML("beforeend", '<div class="msg me">' + esc(question) + "</div>");
        if (box && !suggest) box.value = "";
        try {
          const data = await api("/api/ask", { method: "POST", json: { question } });
          const cites = (data.citations || []).map((c) => '<a class="cite" href="case.html?id=' + encodeURIComponent(c.case_id || "") + '"><span class="src">' + c.n + "</span>" + esc(c.title) + "</a>").join("");
          if (log) log.insertAdjacentHTML("beforeend", '<div class="msg ai"><span class="badge badge-ai">' + icon("i-sparkles") + esc(t("ai.label")) + "</span><p>" + esc(data.answer) + '</p><div class="cites">' + cites + '</div><p class="xs faint">' + esc(t("as.code")) + "</p></div>");
        } catch (e) { toast(e.message || t("err.generic")); }
      }
      if (event.target.closest("[data-copy]")) {
        const paper = document.querySelector("[data-draft]");
        if (paper) navigator.clipboard.writeText(paper.innerText).then(() => toast(t("rp.copied"))).catch(() => toast(t("err.generic")));
      }
      if (event.target.closest("[data-download-draft]")) {
        const paper = document.querySelector("[data-draft]");
        const blob = new Blob([paper ? paper.innerText : ""], { type: "text/plain" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "ugypilot-piszkozat.txt";
        a.click();
        toast(t("rp.dl"));
      }
      if (event.target.closest("[data-mark-sent]") && params.get("id")) {
        api("/api/cases/" + encodeURIComponent(params.get("id")) + "/sent", { method: "POST" }).then(() => toast(t("rp.marked"))).catch((e) => toast(e.message));
      }
      if (event.target.closest("[data-regen]") && params.get("id")) {
        const toneBtn = document.querySelector("[data-tone-set][aria-pressed='true']");
        const tone = toneBtn ? toneBtn.getAttribute("data-tone-set") : "polite";
        api("/api/cases/" + encodeURIComponent(params.get("id")) + "/draft", { method: "POST", json: { tone, confirm: true } })
          .then(() => location.reload())
          .catch((e) => toast(e.message));
      }
      const toneSet = event.target.closest("[data-tone-set]");
      if (toneSet) {
        toneSet.parentElement.querySelectorAll("button").forEach((btn) => btn.setAttribute("aria-pressed", "false"));
        toneSet.setAttribute("aria-pressed", "true");
      }
      if (event.target.closest("[data-analyze]")) {
        const text = (document.getElementById("p") || {}).value || "";
        if (text.trim().length < 5) { toast(t("err.generic")); return; }
        sessionStorage.setItem("up-pending-text", text);
        location.href = "analyzing.html";
      }
      if (event.target.closest("[data-pick='file']")) document.getElementById("file") && document.getElementById("file").click();
      if (event.target.closest("[data-pick='camera']")) document.getElementById("cam") && document.getElementById("cam").click();
      if (event.target.closest("[data-voice]")) {
        const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Rec) { toast(t("si.passkey.t")); return; }
        const rec = new Rec();
        rec.lang = lang === "en" ? "en-GB" : "hu-HU";
        rec.onresult = (ev) => { const box = document.getElementById("p"); if (box) box.value = ev.results[0][0].transcript; };
        rec.start();
      }
      if (event.target.closest("[data-lawyer-pdf]") && params.get("id")) {
        const data = await api("/api/cases/" + encodeURIComponent(params.get("id"))).catch(() => null);
        if (!data) return;
        const blob = new Blob([JSON.stringify({ summary: data.case.summary, facts: data.facts, ai: true }, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "ugypilot-ugyvednek.json";
        a.click();
        toast(t("rk.t1"));
      }
      const passkey = event.target.closest("[data-passkey]");
      if (passkey) event.preventDefault();
    });

    const fileHandler = async (input) => {
      const file = input.files && input.files[0];
      if (!file) return;
      const body = new FormData();
      body.set("file", file);
      body.set("kind", "letter");
      try { await runAnalyze(body, true); } catch (e) { toast(e.message || t("err.generic")); }
    };
    document.addEventListener("change", (event) => {
      if (event.target.id === "file" || event.target.id === "cam") fileHandler(event.target);
      if (event.target.matches("[data-pref]")) {
        const push = document.querySelector("[data-pref='push']");
        const mail = document.querySelector("[data-pref='email_reminders']");
        api("/api/settings", { method: "PUT", json: { push: !!(push && push.checked), email_reminders: !!(mail && mail.checked), locale: lang, theme, text_size: type } }).catch((e) => toast(e.message));
      }
    });
    document.addEventListener("input", (event) => {
      if (!event.target.matches("[data-case-search]")) return;
      const q = event.target.value.toLowerCase();
      document.querySelectorAll(".case-card").forEach((card) => { card.hidden = q && !card.textContent.toLowerCase().includes(q); });
    });
    document.addEventListener("submit", async (event) => {
      const form = event.target;
      if (form.matches("[data-review]")) {
        event.preventDefault();
        const picked = form.querySelector("input[name=v]:checked");
        const value = picked && picked.value === "other" ? form.custom.value : (picked && picked.value);
        try {
          await api("/api/cases/" + encodeURIComponent(params.get("id")) + "/confirm", { method: "POST", json: { fact_id: form.getAttribute("data-fact"), value } });
          location.href = "case.html?id=" + encodeURIComponent(params.get("id"));
        } catch (e) { toast(e.message); }
      }
      if (form.matches("[data-signin]")) {
        event.preventDefault();
        const email = form.querySelector("input[type=email]").value.trim();
        const age = form.querySelector("input[type=checkbox]").checked;
        try {
          const data = await api("/api/auth/start", { method: "POST", json: { email, age_confirmed: age } });
          sessionStorage.setItem("up-email", data.email || email);
          location.href = "signin-sent.html";
        } catch (e) {
          showError(form, e.code === "email_unavailable" ? t("err.email") : (e.message || t("err.generic")));
        }
      }
      if (form.matches("[data-demo]")) {
        event.preventDefault();
        const text = form.querySelector("textarea").value.trim();
        const turnstile = window.turnstileToken || "";
        try {
          const data = await api("/api/demo", { method: "POST", json: { text, locale: lang, turnstile } });
          sessionStorage.setItem("up-demo", JSON.stringify(data));
          location.href = "demo-result.html";
        } catch (e) {
          if (e.code === "demo_limit") location.href = "demo-limit.html";
          else showError(form, e.message || t("err.offline"));
        }
      }
    });
  }

  async function boot() {
    applyTheme(theme);
    applyType(type);
    applyLang();
    applyPrice();
    applyTestChrome();
    wireChrome();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }

    if (page === "signin.html" || page === "signin-sent.html" || page === "signin-error.html" || page === "locked.html") {
      if (testMode()) {
        try {
          await ensureGuest();
          const keep = new URLSearchParams();
          if (params.get("lang")) keep.set("lang", params.get("lang"));
          if (params.get("theme")) keep.set("theme", params.get("theme"));
          location.replace("today.html" + (keep.toString() ? "?" + keep.toString() : ""));
          return;
        } catch (err) {
          const note = document.createElement("div");
          note.className = "notice warn";
          note.textContent = err && err.status === 404 ? t("test.off") : (err && err.message) || t("err.offline");
          const host = document.querySelector(".auth-card") || document.querySelector(".page") || document.body;
          host.prepend(note);
          unhide();
          return;
        }
      }
    }

    if (page === "signin.html") {
      const form = document.querySelector("form");
      if (form) {
        form.setAttribute("data-signin", "");
        form.removeAttribute("action");
        }
      const pass = document.querySelector("[data-toast='si.passkey.t']");
      if (pass) pass.setAttribute("data-passkey", "");
      if (onProduction()) {
        api("/api/health").then((health) => {
          if (!health.email && form) {
            const note = document.createElement("div");
            note.className = "notice warn";
            note.textContent = t("err.email");
            form.before(note);
          }
        }).catch(() => {});
      }
      unhide();
      return;
    }

    if (page === "signin-sent.html") {
      const email = sessionStorage.getItem("up-email") || "";
      document.querySelectorAll("[data-i18n='ss.p']").forEach((el) => el.setAttribute("data-i18n-a", email));
      applyLang();
      const inputs = [...document.querySelectorAll(".otp input")];
      inputs.forEach((input, index) => {
        input.addEventListener("input", () => { if (input.value && inputs[index + 1]) inputs[index + 1].focus(); });
      });
      const button = document.querySelector(".otp") && document.querySelector(".otp").parentElement.querySelector(".btn-primary");
      if (button) button.addEventListener("click", async () => {
        const code = inputs.map((i) => i.value).join("");
        try {
          const data = await api("/api/auth/verify", { method: "POST", json: { email, code, token: params.get("token") || undefined } });
          localStorage.setItem("up-token", data.token);
          if (!data.user.ai_disclosed_at && (data.access === "full" || data.access === "cancelled")) location.href = "onboarding-welcome.html";
          else if (data.access === "none") location.href = "locked.html";
          else location.href = "today.html";
        } catch (e) { toast(e.message || t("err.generic")); }
      });
      if (params.get("token")) {
        api("/api/auth/verify", { method: "POST", json: { token: params.get("token") } }).then((data) => {
          localStorage.setItem("up-token", data.token);
          location.href = data.access === "none" ? "locked.html" : "today.html";
        }).catch(() => { location.href = "signin-error.html"; });
      }
      unhide();
      return;
    }

    if (page === "demo.html") {
      const form = document.querySelector(".demo-box");
      if (form) {
        form.setAttribute("data-demo", "");
        const go = form.querySelector("a.btn, button");
        if (go && go.tagName === "A") {
          const button = document.createElement("button");
          button.className = go.className;
          button.type = "submit";
          button.innerHTML = go.innerHTML;
          go.replaceWith(button);
        }
        const wrap = document.createElement("form");
        wrap.setAttribute("data-demo", "");
        form.parentNode.insertBefore(wrap, form);
        wrap.appendChild(form);
        form.removeAttribute("data-demo");
      }
      if (onProduction()) {
        api("/api/health").then((health) => {
          if (!(health.turnstile && health.turnstile_site_key && form)) return;
          const s = document.createElement("script");
          s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
          s.async = true;
          document.head.appendChild(s);
          const holder = document.createElement("div");
          holder.className = "cf-turnstile";
          holder.dataset.sitekey = health.turnstile_site_key;
          holder.dataset.callback = "ugypilotTurnstile";
          form.appendChild(holder);
          window.ugypilotTurnstile = (tok) => { window.turnstileToken = tok; };
        }).catch(() => {});
      }
      unhide();
      return;
    }

    if (page === "demo-result.html") {
      const raw = sessionStorage.getItem("up-demo");
      if (raw) {
        const data = JSON.parse(raw);
        const main = document.querySelector("main .stack") || document.querySelector("main");
        if (main) {
          const facts = (data.facts || []).map(factRow).join("");
          main.innerHTML = '<a class="back" href="demo.html">' + icon("i-arrow-left") + esc(t("back.demo")) + '</a><div class="row"><span class="badge badge-ai">' + icon("i-sparkles") + esc(t("ai.label")) + "</span></div><h1>" + esc(data.summary || data.title) + '</h1><div class="card"><dl class="facts">' + facts + "</dl><p class=\"xs faint\">" + esc(t("c1.code")) + "</p></div>" +
            '<div class="card" style="background:var(--up-accent-soft)"><h3>' + esc(t("dm.r.lock.h")) + "</h3><p class=\"sm muted\">" + esc(t("dm.r.lock.p")) + '</p><div class="stack" style="margin-top:12px"><a class="btn btn-secondary" href="membership.html">' + esc(t("dm.r.lock.a")) + '</a><a class="btn btn-ghost" href="signin.html">' + esc(t("dm.r.lock.b")) + "</a></div></div>";
        }
      } else {
        const note = document.createElement("div");
        note.className = "notice warn";
        note.textContent = t("dm.example");
        const stack = document.querySelector("main .stack");
        if (stack) stack.prepend(note);
      }
      unhide();
      return;
    }

    if (!GATED.has(page)) { unhide(); return; }
    if (testMode()) {
      try { await ensureGuest(); }
      catch (e) {
        mount('<div class="notice warn" role="alert"><div><b>' + esc(t("test.banner")) + "</b><br>" + esc(e && e.status === 404 ? t("test.off") : (e && e.message) || t("err.offline")) + "</div></div>");
        return;
      }
    } else if (!token()) {
      location.replace("signin.html?next=" + encodeURIComponent(page + location.search));
      return;
    }
    let me;
    try { me = await api("/api/me"); }
    catch (e) {
      if (testMode() && e && e.status === 401) {
        localStorage.removeItem("up-token");
        try { await ensureGuest(); me = await api("/api/me"); }
        catch (err) {
          mount('<div class="notice warn" role="alert"><div>' + esc((err && err.message) || t("err.offline")) + "</div></div>");
          return;
        }
      } else {
        mount('<div class="notice danger" role="alert">' + icon("i-wifi-off") + "<div><b>" + esc(t("er.h")) + "</b><br>" + esc(e.message || t("err.offline")) + "</div></div>");
        return;
      }
    }
    paintWho(me);
    const usage = me.usage || {};
    const cap = (me.caps && me.caps.analyses) || 1;
    document.querySelectorAll(".side-foot .meter").forEach((el) => {
      const pct = Math.min(100, Math.round(((usage.analyses || 0) / cap) * 100));
      el.style.setProperty("--pct", pct + "%");
      const num = el.querySelector(".num");
      if (num) num.textContent = (usage.analyses || 0) + " / " + cap;
    });
    if (me.access === "none" && page !== "locked.html") {
      if (testMode()) { location.replace("today.html"); return; }
      location.replace("locked.html");
      return;
    }
    if (me.access !== "none" && page === "locked.html") { location.replace("today.html"); return; }
    if ((me.access === "full" || me.access === "cancelled") && !me.user.ai_disclosed_at && page !== "onboarding-welcome.html" && page !== "add.html" && page !== "analyzing.html") {
      location.replace("onboarding-welcome.html");
      return;
    }
    if (me.access === "readonly" && READONLY_BLOCK.has(page)) { location.replace("expired.html"); return; }
    if (me.access === "readonly" && page === "expired.html") { await renderCases(me); return; }
    if (me.access === "cancelled" && page === "cancelled.html") { await renderMe(me); return; }

    try {
      if (page === "today.html" || page === "today-error.html") await renderToday(me);
      else if (page === "cases.html") await renderCases(me);
      else if (page === "case.html" || page === "case-risk.html") await renderCase(me);
      else if (page === "vault.html") await renderVault(me);
      else if (page === "ask.html") await renderAsk(me);
      else if (page === "me.html") await renderMe(me);
      else if (page === "settings.html") await renderSettings(me);
      else if (page === "reply.html") await renderReply(me);
      else if (page === "review.html") await renderReview(me);
      else if (page === "add.html") await renderAdd(me);
      else if (page === "locked.html") renderLocked(me);
      else if (page === "onboarding-welcome.html") {
        document.querySelectorAll("a[href='analyzing.html'], a[href='today-empty.html']").forEach((a) => {
          a.addEventListener("click", () => { api("/api/me/disclose", { method: "POST" }).catch(() => {}); });
        });
        const skip = document.querySelector("a[href='today-empty.html']");
        if (skip) skip.setAttribute("href", "today.html");
        unhide();
      } else if (page === "analyzing.html") {
        unhide();
        const text = sessionStorage.getItem("up-pending-text") || "";
        sessionStorage.removeItem("up-pending-text");
        if (text) {
          try { await runAnalyze({ text, kind: "letter" }, false); }
          catch (e) { toast(e.message || t("err.generic")); setTimeout(() => { location.href = "add.html"; }, 1200); }
        } else location.href = "add.html";
      } else unhide();
    } catch (e) {
      mount('<div class="notice danger" role="alert"><div><b>' + esc(t("er.h")) + "</b><br>" + esc(e.message || t("err.generic")) + "</div></div>");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
