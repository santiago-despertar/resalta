(function () {
  "use strict";
  // logged-in state right away (Supabase keeps the session in localStorage), so the nav buttons
  // don't swap a moment after the page loads; getUser() below confirms it
  try { if (localStorage.getItem("sb-jxluabbugwdonqchbaxm-auth-token")) document.documentElement.classList.add("authed"); } catch (e) {}
  const C = window.RESALTA || {};
  const configured = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  const sb = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  const page = document.body.dataset.page;
  // ---------- local currency ----------
  // Picked from the device time zone: no lookup and nothing leaves the browser. ?moneda=EUR forces one (kept for the visit).
  const MONEDAS = C.MONEDAS || {};
  const moneda = (() => {
    const q = (new URLSearchParams(location.search).get("moneda") || "").toUpperCase();
    try { if (MONEDAS[q]) { sessionStorage.setItem("resalta_moneda", q); return q; } const g = sessionStorage.getItem("resalta_moneda"); if (MONEDAS[g]) return g; } catch (e) {}
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    if (!tz || /^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)$/.test(tz)) return "MXN";
    if (/^(Europe\/|Atlantic\/(Canary|Madeira|Azores)|Africa\/Ceuta)/.test(tz)) return MONEDAS.EUR ? "EUR" : "MXN";
    if (tz === "America/Bogota") return MONEDAS.COP ? "COP" : "USD";
    if (/^(America\/(Santiago|Punta_Arenas)|Pacific\/Easter)$/.test(tz)) return MONEDAS.CLP ? "CLP" : "USD";
    if (tz === "America/Lima") return MONEDAS.PEN ? "PEN" : "USD";
    return MONEDAS.USD ? "USD" : "MXN";
  })();
  const LOCAL = MONEDAS[moneda];
  // The price level of the visitor's order ({ nivel, soft, hard, up }), set by fijarNivel once their answers are known.
  let NIV = null;
  // An amount already in the visitor's currency, rounded and written the way that country writes it.
  const FMT = { MXN: n => `$${n.toLocaleString("es-MX")} MXN`, USD: n => `US$${n.toLocaleString("en-US")}`, EUR: n => `${n.toLocaleString("es-ES", { useGrouping: "always" })} €`,
    COP: n => `$${n.toLocaleString("es-CO")} COP`, CLP: n => `$${n.toLocaleString("es-CL")} CLP`, PEN: n => `S/ ${n.toLocaleString("en-US")}` };
  const PASO = { COP: 100, CLP: 10 }[moneda] || 1;
  const dinero = v => (FMT[moneda] || FMT.MXN)(Math.round((v || 0) / PASO) * PASO);
  // A price string from config ("$349", "45 €") with the currency code where "$" is ambiguous, and as a number.
  const conCodigo = t => t + (SUFIJO ? " " + SUFIJO : "");
  const numero = t => Number(String(t || "").replace(/[^0-9]/g, "")) || 0;
  // What the monthly follow-up includes, with what each part would cost on its own (pesos turned into local money, rounded).
  const VALOR_SUB = [
    ["Un escaneo facial completo cada mes, con reporte nuevo", null],
    ["Plan de nutrición hecho para ti, para definir tu cara", 1200],
    ["Plan de ejercicio para gimnasio o casa", 900],
    ["Seguimiento de tu cara y tu físico con fotos, lado a lado", 400],
    ["Tu plan se ajusta cada mes según tu avance", 500],
  ];
  const redondo = v => { if (v < 100) return Math.round(v); const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  function valorSub() {
    const f = LOCAL && LOCAL.n && MONEDAS.MXN ? LOCAL.n.soft / MONEDAS.MXN.n.soft : 1;
    const items = VALOR_SUB.map(([t, mxn]) => [t, mxn == null ? (precio("soft") || 0) : (moneda === "MXN" ? mxn : redondo(mxn * f))]);
    return { items, total: items.reduce((x, i) => x + i[1], 0) };
  }
  function listaValor(ul, totalEl, cobro) {
    const v = valorSub();
    ul.innerHTML = v.items.map(([t, n]) => `<li><span>${t}</span><i class="mono">${dinero(n)}</i></li>`).join("");
    if (totalEl) totalEl.innerHTML = `Todo esto costaría <s class="mono">${dinero(v.total)}</s> al mes. Con tu seguimiento pagas ${cobro}.`;
  }
  if (LOCAL) { C.PRICES = { soft: LOCAL.soft, hard: LOCAL.hard }; C.UPSELL = { was: LOCAL.was, now: LOCAL.now }; C.SUB_PRICE = LOCAL.sub; }
  // Code after a price only where "$" is ambiguous.
  const SUFIJO = { MXN: "MXN", COP: "COP", CLP: "CLP" }[moneda] || "";
  document.querySelectorAll("[data-moneda]").forEach(e => { e.textContent = SUFIJO; if (!SUFIJO) e.hidden = true; });
  if (LOCAL && moneda !== "MXN") {
    [["#q-procbudget", LOCAL.proc], ["#q-budget", LOCAL.dia]].forEach(([sel, txt]) => {
      const el = document.querySelector(sel); if (!el || !txt) return;
      [...el.options].filter(o => o.value || o.textContent).slice(1, 1 + txt.length).forEach((o, i) => { o.textContent = txt[i]; o.value = txt[i]; });
    });
  }
  if (moneda !== "MXN") document.querySelectorAll("[data-solo-mx]").forEach(e => { e.hidden = true; e.style.display = "none"; });
  // ---------- homepage: animated panel demos, one at a time, only while on screen ----------
  (function () {
    const fx = document.querySelector(".fx"); if (!fx) return;
    const tabs = [...fx.querySelectorAll(".fx-tab")], sc = [...fx.querySelectorAll(".fx-scene")], desc = fx.querySelector(".fx-desc");
    const DUR = 8000; let i = 0, t = null, visible = false;
    const ir = (n, scroll) => {
      i = (n + tabs.length) % tabs.length;
      tabs.forEach((b, j) => { b.classList.remove("on"); b.setAttribute("aria-selected", j === i ? "true" : "false"); });
      sc.forEach((s, j) => { s.classList.remove("on"); s.setAttribute("aria-hidden", j === i ? "false" : "true"); });
      void fx.offsetWidth; // restart the animations
      tabs[i].classList.add("on"); sc[i].classList.add("on");
      if (desc) desc.textContent = tabs[i].querySelector(".fx-d").textContent;
      if (scroll && innerWidth <= 900) { const box = tabs[i].parentElement; box.scrollTo({ left: tabs[i].offsetLeft - 16, behavior: "smooth" }); }
      clearTimeout(t); if (visible) t = setTimeout(() => ir(i + 1, true), DUR);
    };
    tabs.forEach((b, j) => b.addEventListener("click", () => ir(j, true)));
    ir(0);
    if ("IntersectionObserver" in window) new IntersectionObserver(es => {
      const v = es[0].isIntersecting; if (v === visible) return; visible = v;
      fx.classList.toggle("fx-run", v);
      if (v) ir(i); else clearTimeout(t);
    }, { threshold: 0.35 }).observe(fx.querySelector(".fx-screen"));
    else { visible = true; fx.classList.add("fx-run"); ir(0); }
  })();
  // ---------- homepage: run the scan and the pillars only while they are on screen; draggable before/after ----------
  (function () {
    const vis = (el, cls, once) => {
      if (!el) return;
      if (!("IntersectionObserver" in window)) { el.classList.add(cls); return; }
      const io = new IntersectionObserver(es => {
        const v = es[0].isIntersecting; el.classList.toggle(cls, v || (once && el.classList.contains(cls)));
        if (v && once) io.disconnect();
      }, { threshold: 0.3 });
      io.observe(el);
    };
    vis(document.querySelector(".dz-face"), "dz-run", false);
    vis(document.querySelector(".pl"), "pl-run", true);

    const bx = document.querySelector("[data-bax]"); if (!bx) return;
    const fr = bx.querySelector(".bax-frame"), h = bx.querySelector(".bax-h"), after = bx.querySelector(".bax-after img"), name = bx.querySelector(".bax-name");
    let x = 50, drag = false, hinted = false;
    const poner = (v) => { x = Math.max(0, Math.min(100, v)); fr.style.setProperty("--x", x + "%"); h.setAttribute("aria-valuenow", Math.round(x)); };
    const desde = (e) => { const r = fr.getBoundingClientRect(); poner((e.clientX - r.left) / r.width * 100); };
    fr.addEventListener("pointerdown", e => { drag = true; fr.classList.remove("hint"); fr.setPointerCapture(e.pointerId); desde(e); });
    fr.addEventListener("pointermove", e => { if (drag) desde(e); });
    const fin = () => { drag = false; };
    fr.addEventListener("pointerup", fin); fr.addEventListener("pointercancel", fin);
    h.addEventListener("keydown", e => { if (e.key === "ArrowLeft") { poner(x - 5); e.preventDefault(); } if (e.key === "ArrowRight") { poner(x + 5); e.preventDefault(); } });
    bx.querySelectorAll(".bax-tabs button").forEach(b => b.addEventListener("click", () => {
      bx.querySelectorAll(".bax-tabs button").forEach(o => o.classList.toggle("on", o === b));
      after.src = b.dataset.src; name.textContent = b.dataset.lbl; poner(50);
    }));
    // a short nudge the first time it is seen, so people know it moves
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !hinted) { hinted = true; fr.classList.add("hint"); setTimeout(() => fr.classList.remove("hint"), 2600); io.disconnect(); } }, { threshold: 0.6 });
      io.observe(fr);
    }
  })();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- shared ----------
  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
  const qsPlan = new URLSearchParams(location.search).get("plan");
  let plan = qsPlan === "hard" || qsPlan === "soft" ? qsPlan : null;
  try { if (plan) sessionStorage.setItem("plan", plan); else plan = sessionStorage.getItem("plan"); } catch (e) {}
  if (plan !== "hard") plan = "soft";
  const PRICES = C.PRICES || {};
  $$("[data-price]").forEach(e => {
    const k = e.dataset.price === "plan" ? plan : (e.dataset.price || "soft");
    if (PRICES[k]) e.textContent = PRICES[k];
  });
  $$("[data-plan-name]").forEach(e => { if (C.PLAN_NAMES && C.PLAN_NAMES[plan]) e.textContent = C.PLAN_NAMES[plan]; });
  // Prices depend on the onboarding answers (age and budget). Public pages show the regular price; once an order's
  // answers are known, every price on the page switches to that person's level. The server charges the same table.
  const TXT_PRECIO = { MXN: n => "$" + n.toLocaleString("en-US"), USD: n => "US$" + n.toLocaleString("en-US"), EUR: n => n.toLocaleString("es-ES", { useGrouping: "always" }) + " €",
    COP: n => "$" + n.toLocaleString("es-CO"), CLP: n => "$" + n.toLocaleString("es-CL"), PEN: n => "S/ " + n.toLocaleString("en-US") };
  // test accounts (table "testers") are charged $10 MXN for everything, so that is the price they are shown
  let ES_TESTER = false;
  function preciosPrueba() {
    if (!ES_TESTER) return;
    C.PRICES = { soft: "$10", hard: "$10" }; C.UPSELL = Object.assign(C.UPSELL || {}, { now: "$10" });
    $$("[data-price]").forEach(e => { if (e.textContent !== "Incluido") e.textContent = "$10"; });
    $$("[data-upsell-now]").forEach(e => { e.textContent = "$10"; });
  }
  function fijarNivel(a, orderId) {
    const N = C.NIVELES || {}, tabla = N[moneda] || N.MXN; if (!tabla || !C.nivelPrecio) return;
    // fixed prices for everyone, in every currency (same rule as the server)
    const nivel = orderId && C.varianteDe && C.varianteDe(orderId) === "fijo" ? "fijo" : C.nivelPrecio(a), t = tabla[nivel] || tabla.normal, txt = TXT_PRECIO[N[moneda] ? moneda : "MXN"];
    NIV = { nivel, soft: t[0], hard: t[1], up: t[2] };
    C.PRICES = { soft: txt(t[0]), hard: txt(t[1]) };
    Object.assign(C.UPSELL || (C.UPSELL = {}), { was: txt(t[1] - t[0]), now: txt(t[2]) });
    $$("[data-price]").forEach(e => {
      const k = e.dataset.price === "plan" ? plan : (e.dataset.price || "soft");
      if (C.PRICES[k] && e.textContent !== "Incluido") e.textContent = C.PRICES[k];
    });
    $$("[data-upsell-was]").forEach(e => { e.textContent = C.UPSELL.was; });
    $$("[data-upsell-now]").forEach(e => { e.textContent = conCodigo(C.UPSELL.now); });
    preciosPrueba();
  }
  const header = $(".site-header");
  // the nav glass changes when what's behind it changes: on the home page, when the hero photo ends under it
  // an IntersectionObserver does this without any work on each scroll frame, so scrolling stays smooth
  if (header) {
    const hero = $(".hero2");
    // turn on the nav animations only after its first state is set, two frames later
    const listo = () => { if (!header.classList.contains("nav-ready")) requestAnimationFrame(() => requestAnimationFrame(() => header.classList.add("nav-ready"))); };
    if (hero && "IntersectionObserver" in window) {
      const navBottom = () => Math.round((header.querySelector(".nav") || header).getBoundingClientRect().bottom);
      let io;
      const watch = () => {
        if (io) io.disconnect();
        io = new IntersectionObserver(([e]) => { header.classList.toggle("scrolled", !e.isIntersecting); listo(); }, { rootMargin: `-${navBottom()}px 0px 0px 0px` });
        io.observe(hero);
      };
      watch(); addEventListener("resize", watch);
    } else {
      let t = false;
      const upd = () => { t = false; header.classList.toggle("scrolled", scrollY > 8); };
      addEventListener("scroll", () => { if (!t) { t = true; requestAnimationFrame(upd); } }, { passive: true }); upd(); listo();
    }
  }

  function msg(el, text, type = "err") {
    if (!el) return;
    el.textContent = text; el.className = "msg show " + type;
  }
  function clearMsg(el) { if (el) el.className = "msg"; }
  function notReady(el) {
    msg(el, "Estamos terminando de preparar esta sección. Vuelve a intentarlo en unos minutos.");
  }
  async function getUser() {
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    return data.user || null;
  }
  async function fnCall(name, body) {
    const { data: s } = await sb.auth.getSession();
    const headers = { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY };
    if (s.session) headers.Authorization = "Bearer " + s.session.access_token;
    const r = await fetch(`${C.SUPABASE_URL}/functions/v1/${name}`, { method: "POST", headers, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Error " + r.status);
    return j;
  }
  // A confirm window for things that can't be undone. With `palabra`, the button only works after typing it.
  function confirmar({ titulo, texto, boton = "Borrar", palabra = "" }) {
    return new Promise(res => {
      const d = document.createElement("div"); d.className = "conf"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
      d.innerHTML = `<div class="conf-box"><h3></h3><p class="hint"></p>${palabra ? `<div class="field"><label for="confIn">Escribe <b>${palabra}</b> para confirmar</label><input id="confIn" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>` : ""}<div class="conf-acc"><button type="button" class="btn btn-ghost" data-c="no">Cancelar</button><button type="button" class="btn conf-si" data-c="si"></button></div></div>`;
      d.querySelector("h3").textContent = titulo; d.querySelector("p").textContent = texto; d.querySelector(".conf-si").textContent = boton;
      const si = d.querySelector(".conf-si"), inp = d.querySelector("#confIn");
      const ok = () => !palabra || (inp.value.trim().toUpperCase() === palabra);
      si.disabled = !ok();
      if (inp) inp.addEventListener("input", () => { si.disabled = !ok(); });
      const fin = v => { document.removeEventListener("keydown", tecla); d.remove(); document.body.style.overflow = ""; res(v); };
      const tecla = e => { if (e.key === "Escape") fin(false); if (e.key === "Enter" && ok()) fin(true); };
      d.addEventListener("click", e => { if (e.target === d || e.target.dataset.c === "no") fin(false); if (e.target.dataset.c === "si" && ok()) fin(true); });
      document.addEventListener("keydown", tecla);
      document.body.appendChild(d); document.body.style.overflow = "hidden";
      (inp || si).focus();
    });
  }
  // What an order keeps from the engine: enough for the report and to redraw every measurement later.
  function compactar(r) {
    const p1 = v => Math.round(v * 10) / 10;
    return {
      ancho: r.ancho, alto: r.alto, caja: r.caja, resumen: r.resumen, avisos: r.avisos,
      medidas: r.medidas.map(x => ({ id: x.id, nombre: x.nombre, zona: x.zona, valor: x.valor, unidad: x.unidad, rango: x.rango, estado: x.estado, puntaje: x.puntaje,
        que: x.que, significa: x.significa, lineas: (x.lineas || []).map(l => l.map(p => ({ x: p1(p.x), y: p1(p.y) }))) }))
    };
  }
  function compactarPerfil(r) {
    const p1 = v => Math.round(v * 10) / 10, pt = p => ({ x: p1(p.x), y: p1(p.y) });
    return {
      ancho: r.ancho, alto: r.alto, mira: r.mira, resumen: r.resumen, avisos: r.avisos, zonas: r.zonas,
      caja: { x0: p1(r.caja.x0), y0: p1(r.caja.y0), x1: p1(r.caja.x1), y1: p1(r.caja.y1) },
      medidas: r.medidas.map(x => ({ id: x.id, nombre: x.nombre, zona: x.zona, valor: x.valor, unidad: x.unidad, rango: x.rango, estado: x.estado, puntaje: x.puntaje,
        que: x.que, significa: x.significa, lineas: (x.lineas || []).map(l => l.map(pt)) }))
    };
  }
  // Only allow redirects to pages of this site.
  const safePath = (p, fallback) => (typeof p === "string" && /^\/(?!\/)/.test(p) ? p : fallback);
  // A saved session that no longer works would bounce between pages, so clear it before sending to sign-in.
  // ---------- affiliate links: resalta.co/?ref=code (any page) ----------
  // Last link wins and lasts 60 days. The code goes to checkout, where the server checks it.
  const REF_DIAS = 60;
  function getRef() {
    try { const r = JSON.parse(localStorage.getItem("rs_ref") || "null"); if (r && r.c && Date.now() - r.t < REF_DIAS * 864e5) return r.c; } catch (e) {}
    return null;
  }
  (function () {
    const u = new URL(location.href);
    const raw = u.searchParams.get("ref") || u.searchParams.get("r");
    if (!raw) return;
    const c = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
    u.searchParams.delete("ref"); u.searchParams.delete("r");
    try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {}
    if (c.length < 3) return;
    let ya = null; try { ya = JSON.parse(localStorage.getItem("rs_ref") || "null"); localStorage.setItem("rs_ref", JSON.stringify({ c, t: Date.now() })); } catch (e) {}
    if (ya && ya.c === c && Date.now() - ya.t < 864e5) return; // one visit per person per day
    if (C.SUPABASE_URL && C.SUPABASE_ANON_KEY) fetch(`${C.SUPABASE_URL}/functions/v1/afiliados`, { method: "POST", headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ accion: "clic", codigo: c }), keepalive: true }).catch(() => {});
  })();

  async function toLogin(url) { try { await sb.auth.signOut({ scope: "local" }); } catch (e) {} location.replace(url); }
  // Load the next page in the background as soon as someone points at or touches a link.
  const warmed = new Set();
  function warmLink(a) {
    const h = a.getAttribute("href");
    if (!h || h[0] !== "/" || warmed.has(h) || a.target === "_blank") return;
    warmed.add(h);
    const l = document.createElement("link"); l.rel = "prefetch"; l.href = h; document.head.appendChild(l);
  }
  ["pointerenter", "touchstart", "focusin"].forEach(ev => document.addEventListener(ev, e => {
    const a = e.target && e.target.closest && e.target.closest("a[href]"); if (a) warmLink(a);
  }, { capture: true, passive: true }));

  // analytics events (Google Analytics; the Meta pixel can hook here too)
  // Meta pixel names for our events; purchase carries the order id so Meta never counts it twice.
  const META = { sign_up: "CompleteRegistration", begin_checkout: "InitiateCheckout", purchase: "Purchase", generate_lead: "Lead" };
  const galleta = n => { const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; };
  // First-party analytics (table eventos, read only from the admin panel): visitor, session, campaign and device.
  const ident = (store, k) => { try { let v = store.getItem(k); if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); store.setItem(k, v); } return v.slice(0, 40); } catch (e) { return null; } };
  const VID = ident(localStorage, "rs_vid"), SID = ident(sessionStorage, "rs_sid");
  const UTM = (() => {
    const q = new URLSearchParams(location.search), o = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach(k => { if (q.get(k)) o[k] = q.get(k).slice(0, 80); });
    if (!o.utm_source && q.get("fbclid")) { o.utm_source = "facebook"; o.utm_medium = o.utm_medium || "paid"; }
    if (!o.utm_source && q.get("gclid")) { o.utm_source = "google"; o.utm_medium = o.utm_medium || "cpc"; }
    if (!o.utm_source && q.get("ttclid")) { o.utm_source = "tiktok"; o.utm_medium = o.utm_medium || "paid"; }
    try { if (Object.keys(o).length) sessionStorage.setItem("rs_utm", JSON.stringify(o)); else return JSON.parse(sessionStorage.getItem("rs_utm") || "{}"); } catch (e) {}
    return o;
  })();
  const registrar = (nombre, datos) => {
    if (!sb) return;
    try {
      datos = datos || {};
      let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
      const extra = {}; ["transaction_id", "method", "tier", "paso", "score", "error"].forEach(k => { if (datos[k] != null) extra[k] = String(datos[k]).slice(0, 80); });
      if (datos.items && datos.items[0]) extra.item = String(datos.items[0].item_id || "").slice(0, 40);
      sb.from("eventos").insert({
        nombre: String(nombre).slice(0, 40), path: location.pathname.slice(0, 200), ref: (document.referrer || "").slice(0, 300) || null,
        vid: VID, sid: SID, ...UTM, dispositivo: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "movil" : "escritorio",
        tz: tz.slice(0, 60), moneda, valor: typeof datos.value === "number" ? datos.value : null, datos: Object.keys(extra).length ? extra : null,
      }).then(() => {}, () => {});
    } catch (e) {}
  };
  if (!/^(admin|visor)$/.test(page || "")) registrar("page_view");
  window.resaltaTrack = registrar; // other scripts (rate.js) log funnel steps through this
  const track = (nombre, datos) => {
    datos = datos || {};
    registrar(nombre, datos);
    try { if (window.gtag) window.gtag("event", nombre, datos); } catch (e) {}
    try {
      if (window.fbq && META[nombre]) {
        const p = {}; if (datos.value) { p.value = datos.value; p.currency = datos.currency || moneda; }
        if (datos.items && datos.items[0]) { p.content_ids = [datos.items[0].item_id]; p.content_name = datos.items[0].item_name; p.content_type = "product"; }
        window.fbq("track", META[nombre], p, datos.transaction_id ? { eventID: "compra-" + datos.transaction_id } : undefined);
      }
    } catch (e) {}
  };
  // Google sign-ins come back from Google already logged in: count them once, as a new account or a login.
  if (sb) sb.auth.getUser().then(({ data }) => {
    const u = data && data.user; if (!u || !(u.identities || []).some(i => i.provider === "google")) return;
    const k = "rs_google_" + u.id; if (localStorage.getItem(k)) return;
    localStorage.setItem(k, "1");
    track(Date.now() - new Date(u.created_at).getTime() < 15 * 60e3 ? "sign_up" : "login", { method: "google" });
  }).catch(() => {});
  const precio = tier => (NIV ? NIV[tier] : LOCAL && LOCAL.n ? LOCAL.n[tier] : Number(String((C.PRICES || {})[tier] || "").replace(/[^0-9.]/g, ""))) || undefined;
  // Affiliate commissions are stored in pesos; the portal shows them in the affiliate's currency.
  const precioMXN = tier => (MONEDAS.MXN && MONEDAS.MXN.n ? MONEDAS.MXN.n[tier] : precio(tier));
  const errES = (e) => {
    const m = (e && e.message) || "";
    if (/Invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/already registered|already exists/i.test(m)) return "Ya existe una cuenta con ese correo.";
    if (/Email not confirmed/i.test(m)) return "Confirma tu correo: te mandamos un enlace al registrarte.";
    if (/different from the old|same_password/i.test(m) || (e && e.code === "same_password")) return "Usa una contraseña distinta a la anterior.";
    if (/Auth session missing|session.*expired|invalid.*token/i.test(m)) return "Este enlace ya caducó. Pide uno nuevo desde Entrar.";
    if (/Password/i.test(m)) return "La contraseña debe tener al menos 8 caracteres.";
    if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Espera un minuto e inténtalo de nuevo.";
    if (/Manual linking|linking is disabled/i.test(m)) return "No pudimos conectar Google. Crea una contraseña.";
    if (/identity.*already|already linked/i.test(m)) return "Esa cuenta de Google ya está ligada a otra cuenta.";
    return "Algo salió mal. Inténtalo de nuevo.";
  };


  // ---------- v3 home interactions ----------
  // before/projection sliders
  $$("[data-ba]").forEach(fig => {
    const imgs = $$("img", fig);
    let missing = 0;
    const gone = (im) => { im.remove(); if (++missing === imgs.length) fig.classList.add("empty"); };
    imgs.forEach(im => { if (im.complete && !im.naturalWidth) gone(im); else im.addEventListener("error", () => gone(im)); });
    const set = (cx) => { const r = fig.getBoundingClientRect(); fig.style.setProperty("--x", Math.min(100, Math.max(0, (cx - r.left) / r.width * 100)) + "%"); };
    let drag = false;
    fig.addEventListener("pointerdown", e => { drag = true; fig.setPointerCapture(e.pointerId); set(e.clientX); });
    fig.addEventListener("pointermove", e => { if (drag) set(e.clientX); });
    fig.addEventListener("pointerup", () => (drag = false));
  });
  // pill tabs
  $$("[data-tabs]").forEach(g => {
    const name = g.dataset.tabs;
    $$("button", g).forEach(b => b.addEventListener("click", () => {
      $$("button", g).forEach(x => x.classList.toggle("on", x === b));
      $$(`[data-pane-of="${name}"]`).forEach(p => (p.hidden = p.dataset.p !== b.dataset.t));
    }));
  });
  // dashboard dot grid
  const dots = $("#dots");
  if (dots) for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    const d = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    const hot = Math.hypot(r - 3, c - 6) < 2.2;
    d.setAttribute("x", 30 + c * 14); d.setAttribute("y", 28 + r * 14); d.setAttribute("width", 9); d.setAttribute("height", 9); d.setAttribute("rx", 1.5);
    if (hot) d.setAttribute("fill-opacity", ".7");
    dots.appendChild(d);
  }
  // hero video: load only if the file exists
  // hero: chain morph clips with two videos so the switch has no flash
  const hm = $(".hero-media");
  if (hm && hm.dataset.clips) {
    const clips = hm.dataset.clips.split(",").map(x => x.trim()).filter(Boolean);
    const stillList = (hm.dataset.stills || "").split(",").map(x => x.trim()).filter(Boolean);
    const [va, vb] = $$("video", hm);
    let i = 0, cur = va, nxt = vb, dead = false, started = false, watch = 0;

    // Photo sequence: used when the browser will not autoplay video
    // (iOS Low Power Mode, data saver, reduced motion, blocked or slow video).
    const stills = () => {
      if (dead) return;
      dead = true; clearInterval(watch);
      va.remove(); vb.remove();
      if (stillList.length < 2) return;
      const per = +(hm.dataset.stillGroup || stillList.length);
      const mk = () => { const im = new Image(); im.className = "hero-still"; im.alt = ""; im.decoding = "async"; hm.appendChild(im); return im; };
      let top = mk(), bot = mk(), k = 1;
      const step = () => {
        const src = stillList[k % stillList.length];
        const pre = new Image();
        pre.onload = () => {
          bot.src = src;
          const go = () => {
            bot.classList.add("top", "front"); top.classList.remove("top");
            const old = top; top = bot; bot = old;
            setTimeout(() => old.classList.remove("front"), 1000);
            k++;
            setTimeout(step, k % per === 0 ? 2800 : 1500);
          };
          (bot.decode ? bot.decode().catch(() => {}) : Promise.resolve()).then(go);
        };
        pre.onerror = () => setTimeout(step, 3000);
        pre.src = src;
      };
      setTimeout(step, 1100);
    };

    const conn = navigator.connection || {};
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || conn.saveData) {
      stills();
    } else {
      [va, vb].forEach(v => {
        v.muted = true; v.defaultMuted = true; v.playsInline = true;
        v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
      });
      const load = (v, k) => { v.src = clips[k % clips.length]; v.load(); };
      const hold = +(hm.dataset.hold || 0), group = +(hm.dataset.group || 0);
      const onEnd = () => {
        if (dead) return;
        if (clips.length === 1) { cur.currentTime = 0; cur.play().catch(stills); return; }
        if (hold && group && i % group === group - 1 && !onEnd.held) { onEnd.held = true; setTimeout(onEnd, hold); return; }
        onEnd.held = false;
        try { nxt.currentTime = 0; } catch (e) {}
        nxt.classList.add("front"); cur.classList.remove("front");
        nxt.play().catch(stills);
        i++; const old = cur; cur = nxt; nxt = old;
        setTimeout(() => { if (!dead) load(nxt, i + 1); }, 1400);
      };
      [va, vb].forEach(v => { v.addEventListener("ended", onEnd); v.addEventListener("error", stills); });
      cur.addEventListener("playing", () => {
        started = true; cur.classList.add("front");
        if (clips.length > 1) load(nxt, 1);   // second clip only once the first is running
      }, { once: true });
      load(cur, 0);
      const p = cur.play();
      if (p && p.catch) p.catch(stills);
      setTimeout(() => { if (!started) stills(); }, 6000);
      // watchdog: a clip that stops advancing means the browser paused it
      let last = -1, stuck = 0;
      watch = setInterval(() => {
        if (dead || document.hidden || onEnd.held || !started) { stuck = 0; return; }
        const t = cur.currentTime;
        if (t === last && !cur.ended) { if (++stuck >= 3) stills(); } else stuck = 0;
        last = t;
      }, 2000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && !dead && started && cur.paused && !cur.ended) cur.play().catch(stills);
      });
    }
  }

  // header state
  (async () => {
    const u = await getUser();
    document.documentElement.classList.toggle("authed", !!u);
  })();
  // "Cerrar sesión" in the phone menu; in the account page it goes through the same button there (it warns people without a password)
  const navSalir = $("#navSalir");
  if (navSalir) navSalir.addEventListener("click", async ev => {
    ev.preventDefault();
    const lo = $("#logout");
    if (lo) { document.documentElement.classList.remove("menu-abierto"); const nl = $("#navLinks"); if (nl) nl.classList.remove("open"); const mb = $("#menuBtn"); if (mb) mb.setAttribute("aria-expanded", "false"); return lo.click(); }
    if (sb) await sb.auth.signOut().catch(() => {});
    location.href = "/";
  });

  // ---------- save access ----------
  // People start without a password. After paying (and in their account until they do it) they are asked to
  // create one or connect Google, so they can come back from any device.
  async function tarjetaAcceso(box) {
    if (!sb || !box) return;
    const u = await getUser(); if (!u) return;
    const md = u.user_metadata || {};
    if (!md.sin_clave) return;
    // came back from connecting Google: done
    if ((u.identities || []).some(i => i.provider === "google")) { sb.auth.updateUser({ data: { sin_clave: false } }).catch(() => {}); return; }
    box.hidden = false;
    box.innerHTML = `<span class="label">Guarda tu acceso</span>
      <h2>Crea tu contraseña</h2>
      <p class="hint">Así entras a tu reporte desde cualquier celular o computadora con <b>${String(u.email || "tu correo").replace(/[<>&"]/g, "")}</b>.</p>
      <form class="acceso-f" novalidate><input type="password" name="clave" autocomplete="new-password" minlength="8" placeholder="Contraseña, mínimo 8" aria-label="Contraseña, mínimo 8 caracteres" required><button class="btn btn-primary" type="submit">Guardar</button></form>
      <div class="msg"></div>
      <button class="btn btn-google btn-block" type="button"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l8-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-8 6.2C6.6 42.6 14.6 48 24 48z"/></svg> O conecta tu Google</button>`;
    const f = box.querySelector("form"), m = box.querySelector(".msg");
    f.addEventListener("submit", async e => {
      e.preventDefault(); clearMsg(m);
      const clave = f.clave.value;
      if (clave.length < 8) return msg(m, "La contraseña debe tener al menos 8 caracteres.");
      const b = f.querySelector("button"); b.disabled = true; b.textContent = "Guardando…";
      const { error } = await sb.auth.updateUser({ password: clave, data: { sin_clave: false } });
      b.disabled = false; b.textContent = "Guardar";
      if (error) return msg(m, errES(error));
      box.innerHTML = '<p class="msg ok show" style="margin:0">Listo. Ya puedes entrar con tu correo y tu contraseña.</p>';
    });
    box.querySelector(".btn-google").addEventListener("click", async () => {
      clearMsg(m);
      const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: location.href } });
      if (error) msg(m, errES(error));
    });
  }

  // ---------- cuenta ----------
  if (page === "cuenta") {
    if (/^\/afiliados/.test(new URLSearchParams(location.search).get("next") || "")) {
      const t = $("#signupForm .onb-title"), sub = $("#signupForm .onb-sub");
      if (t) t.innerHTML = "Crea tu link<br><span>de afiliado</span>";
      if (sub) sub.textContent = "Gana 50% por cada análisis que recomiendes. Primero, ¿cómo te llamas?";
    }
    const params = new URLSearchParams(location.search);
    const next = safePath(params.get("next"), "/panel");
    const tabs = $$(".tabs button");
    function show(t) {
      tabs.forEach(b => b.classList.toggle("active", b.dataset.tab === t));
      $$("[data-pane]").forEach(p => (p.hidden = p.dataset.pane !== t));
      const gb = $("#googleBox"), s1 = document.querySelector('.su-step[data-s="1"]');
      if (gb) gb.hidden = t === "nueva" || (t === "signup" && !!s1 && !s1.classList.contains("on"));
    }
    tabs.forEach(b => b.addEventListener("click", () => show(b.dataset.tab)));
    $$("[data-go]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); show(a.dataset.go); }));
    if (params.get("modo") === "entrar") show("login");

    // Password reset: the email link lands here with a recovery session, and they pick the new password.
    const esRecuperacion = params.get("modo") === "nueva" || /type=recovery/.test(location.hash);
    if (esRecuperacion) show("nueva");
    if (sb && sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY") show("nueva"); });
    const npF = $("#newPassForm");
    if (npF) {
      $("#np-ver").addEventListener("change", e => { npF.password.type = npF.password2.type = e.target.checked ? "text" : "password"; });
      npF.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const m = $("#newPassMsg"), b = npF.querySelector('button[type="submit"]'); clearMsg(m);
        const p1 = npF.password.value, p2 = npF.password2.value;
        if (p1.length < 8) return msg(m, "Usa al menos 8 caracteres.");
        if (p1 !== p2) return msg(m, "Las dos contraseñas no son iguales.");
        if (!sb) return notReady(m);
        b.disabled = true; b.textContent = "Guardando…";
        // the link's session can take a moment to be read from the address
        let sesion = null;
        for (let i = 0; i < 10 && !sesion; i++) { sesion = (await sb.auth.getSession()).data.session; if (!sesion) await new Promise(r => setTimeout(r, 300)); }
        if (!sesion) {
          b.disabled = false; b.textContent = "Guardar mi contraseña";
          return msg(m, "Este enlace ya caducó o ya se usó. Pide uno nuevo desde Entrar, en ¿Olvidaste tu contraseña?");
        }
        const { error } = await sb.auth.updateUser({ password: p1, data: { sin_clave: false } });
        if (error) { b.disabled = false; b.textContent = "Guardar mi contraseña"; return msg(m, errES(error)); }
        msg(m, "Listo, tu contraseña quedó guardada. Te llevamos a tu cuenta…", "ok");
        setTimeout(() => { location.href = next; }, 1200);
      });
    }

    $$("[data-google]").forEach(btn => btn.addEventListener("click", async () => {
      const m = $("#googleMsg"); clearMsg(m);
      if (!sb) return notReady(m);
      // the click is saved before leaving for Google, to see how many start with Google and don't come back
      registrar("google_clic", {}); await new Promise(r => setTimeout(r, 250));
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + next, queryParams: { prompt: "select_account" } }
      });
      if (error) msg(m, errES(error));
    }));

    // Sign-up asks only for the name and the email. The account starts without a password (an anonymous
    // session that takes the email right away), so everything they do is saved; the password comes after paying.
    let suPaso = 1;
    const suF = $("#signupForm");
    function suIr(n) {
      suPaso = n;
      $$(".su-step", suF).forEach(st => st.classList.toggle("on", +st.dataset.s === n));
      $$("[data-su-name]").forEach(e => { e.textContent = suF.nombre.value.trim().split(/\s+/)[0] || ""; });
      suF.querySelector('[data-su="atras"]').hidden = n === 1;
      suF.querySelector('[data-su="sig"]').textContent = n === 2 ? (next.startsWith("/afiliados") ? "Crear mi link" : "Empezar mi análisis") : "Continuar";
      const gb = $("#googleBox"); if (gb) gb.hidden = n !== 1;
      clearMsg($("#signupMsg"));
      const inp = suF.querySelector(`.su-step[data-s="${n}"] input`);
      if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 60);
    }
    suF.querySelector('[data-su="atras"]').addEventListener("click", () => suIr(suPaso - 1));
    // coming from the free rating: name and email are already known
    try {
      const ld = JSON.parse(sessionStorage.getItem("resalta_lead") || "null");
      if (ld && ld.nombre && ld.email) { suF.nombre.value = ld.nombre; suF.email.value = ld.email; suIr(2); }
    } catch (e) {}
    // a lead is kept as soon as we have the email, even if they stop right after
    function guardarLead(email, nombre) {
      if (!sb) return;
      try { sb.from("leads").insert({ email, nombre, source: next.startsWith("/afiliados") ? "afiliado" : "registro" }).then(() => {}, () => {}); } catch (e) {}
    }
    suF.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const f = ev.target, m = $("#signupMsg"); clearMsg(m);
      if (suPaso === 1) { if (!f.nombre.value.trim()) return msg(m, "Escribe tu nombre."); return suIr(2); }
      const email = f.email.value.trim().toLowerCase(), nombre = f.nombre.value.trim().slice(0, 60);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg(m, "Escribe un correo válido.");
      if (!sb) return notReady(m);
      guardarLead(email, nombre);
      const b = f.querySelector('[data-su="sig"]'); b.disabled = true; b.textContent = "Un momento…";
      const listo = () => { b.disabled = false; b.textContent = next.startsWith("/afiliados") ? "Crear mi link" : "Empezar mi análisis"; };
      try {
        const { error } = await sb.auth.signInAnonymously({ options: { data: { full_name: nombre, sin_clave: true } } });
        if (error) throw error;
        const { error: e2 } = await sb.auth.updateUser({ email });
        if (e2) {
          // the email already has an account: drop the temporary session and send them to sign in
          await sb.auth.signOut().catch(() => {});
          listo();
          if (/registered|already|exists/i.test(e2.message || "") || e2.code === "email_exists") {
            show("login"); $("#li-email").value = email;
            return msg($("#loginMsg"), "Ya tienes una cuenta con este correo. Entra con tu contraseña o con Google.", "info");
          }
          throw e2;
        }
        track("sign_up", { method: "correo" });
        location.href = next;
      } catch (e) { listo(); msg(m, errES(e)); }
    });

    $("#loginForm").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const f = ev.target, m = $("#loginMsg"); clearMsg(m);
      if (!sb) return notReady(m);
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) return msg(m, errES(error));
      location.href = next;
    });

    $("#forgot").addEventListener("click", async (ev) => {
      ev.preventDefault();
      const m = $("#loginMsg"), id = $("#li-email").value.trim();
      if (!id.includes("@")) return msg(m, "Escribe tu correo arriba y vuelve a dar clic.");
      if (!sb) return notReady(m);
      await sb.auth.resetPasswordForEmail(id, { redirectTo: location.origin + "/cuenta?modo=nueva" });
      msg(m, "Si el correo existe, te mandamos un enlace para cambiar tu contraseña.", "ok");
    });
  }

  // ---------- analisis (Beta 2) ----------
  // Photos first, questions while the face is measured, the account at the end. Nobody signs in to start:
  // accepting the data terms opens an anonymous session that owns the draft order and the photos, and the
  // account step turns that same user into a real account (email and password, or Google), so nothing moves.
  if (page === "analisis") {
    const pasoOrden = ["bienvenida", "r1", "r2", "r3", "frente", "perfil-como", "perfil", "preguntas"];
    let user = null, order = null, real = false;
    const fotos = {}, bmps = {}, medido = { frente: null, perfil: null };
    let midiendo = null, sexoMedido = null;
    const unaVez = (nombre, paso) => { try { const k = "rs_ob2_" + nombre + "_" + paso; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) {} registrar(nombre, { paso }); };

    // every step opens at the very top (instant: a smooth scroll gets cut short on iPhone when the step changes height)
    function alInicio() {
      const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();
      scrollTo({ top: 0, behavior: "instant" }); requestAnimationFrame(() => scrollTo({ top: 0, behavior: "instant" }));
    }
    function ir(o) {
      if (o === "bienvenida" && real) { location.href = "/panel"; return; } // signed in: the step before the first one is their dashboard
      const sec = document.querySelector(`.o2[data-o="${o}"]`); if (!sec) return;
      $$(".o2").forEach(s => s.classList.toggle("on", s === sec));
      $$(".onb2-vid video").forEach(v => { if (sec.contains(v)) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); });
      if (o === "r1" && sim && sim._demo) sim._demo();
      if (o === "r2") requestAnimationFrame(() => $$(".o2-dev-w").forEach(w => { const h = w.getBoundingClientRect().height; if (h) w.style.setProperty("--s", (h / 897).toFixed(4)); }));
      const dv = sec.querySelector(".o2-dist video");
      if (dv && !dv._sync) { dv._sync = 1; const box = dv.parentElement; const tick = () => { box.classList.toggle("lejos", dv.currentTime > 1.25); if (!dv.paused) requestAnimationFrame(tick); }; dv.addEventListener("play", () => requestAnimationFrame(tick)); }
      const sig = sec.nextElementSibling; if (sig) sig.querySelectorAll(".onb2-vid video").forEach(v => { if (v.preload === "none") { v.preload = "auto"; v.load(); } });
      unaVez("onboarding_paso", o);
      cabecera(sec.dataset.etapa, o, sec.hasAttribute("data-sinbarra"));
      alInicio();
      if (o === "preguntas") qMostrar(qi);
    }
    // the label and the bar on top: photos fill the first half, the questions the second
    function cabecera(etapa, o, sinBarra) {
      const head = $("#o2Head");
      head.hidden = !etapa;
      if (!etapa) return;
      $("#o2Etapa").textContent = etapa;
      const bar = $("#o2Bar"); bar.parentElement.hidden = !!sinBarra;
      let k = pasoOrden.indexOf(o), frac = 0;
      const regla = { r1: 1, r2: 2, r3: 3 }[o];
      if (regla) frac = regla / 3; // "Regla 2 de 3" fills two thirds of the bar
      else if (o === "preguntas") { const vis = qs.filter(aplica); frac = 0.5 + 0.5 * (vis.indexOf(qs[qi]) + 1) / vis.length; }
      else if (k > 0) frac = 0.5 * k / (pasoOrden.length - 2);
      bar.style.width = Math.round(frac * 100) + "%";
    }
    $$("[data-ir]").forEach(b => b.addEventListener("click", () => ir(b.dataset.ir)));

    // Empezar opens the anonymous session and the draft; the consent is the short note under the photo upload
    const bEmpezar = $("#o2Empezar");
    bEmpezar.addEventListener("click", async () => {
      const m = $("#o2InicioMsg"); clearMsg(m);
      if (!sb) return notReady(m);
      bEmpezar.disabled = true;
      try { await asegurarPedido(); ir("r1"); }
      catch (e) { console.warn(e); msg(m, "No pudimos empezar. Revisa tu conexión e inténtalo de nuevo."); }
      bEmpezar.disabled = false;
    });
    async function asegurarPedido() {
      if (!user) {
        user = await getUser();
        if (!user) {
          const { data, error } = await sb.auth.signInAnonymously({ options: { data: { sin_clave: true } } });
          if (error) throw error;
          user = data.user;
        }
        real = !!user && !user.is_anonymous;
      }
      const consentimiento = { biometricos: true, mejorar: false, forma: "aviso_al_subir", version: "beta2", fecha: new Date().toISOString() };
      if (order) { await sb.from("orders").update({ photos_consent_at: consentimiento.fecha, answers: { ...(order.answers || {}), consentimiento } }).eq("id", order.id); return; }
      const { data, error } = await sb.from("orders").insert({ user_id: user.id, tier: "hard", answers: { consentimiento }, photos_consent_at: consentimiento.fecha }).select().single();
      if (error) throw error;
      order = data;
    }

    // 2.1 distance simulator: the face, the phone and the distance follow the slider (FaceIQ-style)
    const sim = $("#o2Sim");
    if (sim) {
      const r = $("#o2SimR"), ia = sim.querySelector(".o2-sim-foto .a"), ib = sim.querySelector(".o2-sim-foto .b"), N = 4;
      const fr = i => `/assets/img/onb/dist${i}.webp`;
      for (let i = 0; i <= N; i++) { const im = new Image(); im.src = fr(i); }
      const pinta = v => {
        const f = v * N, i0 = Math.min(N - 1, Math.floor(f)), k = f - i0;
        if (ia.dataset.i != i0) { ia.src = fr(i0); ia.dataset.i = i0; }
        if (ib.dataset.i != i0 + 1) { ib.src = fr(i0 + 1); ib.dataset.i = i0 + 1; }
        ib.style.opacity = k;
        const x = 80 + v * 200, cm = Math.round(30 + v * 170);
        $("#o2SimCel").setAttribute("transform", `translate(${x} 0)`);
        ["#o2SimF1", "#o2SimF2"].forEach(s => $(s).setAttribute("x1", x - 2.8));
        const m = $("#o2SimM"); m.setAttribute("x1", 63); m.setAttribute("x2", x - 7);
        const d = $("#o2SimD"); d.setAttribute("x", (63 + x - 7) / 2); d.textContent = cm < 100 ? cm + " cm" : (cm / 100).toFixed(1).replace(".0", "") + " m";
        sim.classList.toggle("bien", v > 0.85); sim.classList.toggle("medio", v > 0.4 && v <= 0.85);
        $("#o2SimTag").textContent = v > 0.85 ? "Ideal" : v > 0.4 ? "Mejor" : "Muy cerca";
      };
      r.addEventListener("input", () => { sim._toco = 1; pinta(r.value / 100); });
      pinta(0);
      // a short demo the first time the rule shows, then it is theirs to drag
      sim._demo = () => { if (sim._hecho) return; sim._hecho = 1; const t0 = performance.now(); const paso = now => { if (sim._toco) return; const u = Math.min(1, (now - t0 - 700) / 1800); if (u > 0) { const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; r.value = e * 100; pinta(e); } if (u < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); };
    }
    // the iPhone frame is drawn at real size (428x868) and scaled to its box
    const escala = () => $$(".o2-dev-w").forEach(w => { const h = w.getBoundingClientRect().height; if (h) w.style.setProperty("--s", (h / 897).toFixed(4)); });
    addEventListener("resize", escala); setTimeout(escala, 50);
    // 2.1 (old): the distance slider shows how a close camera bends the face
    const dr = $("#o2DistR");
    if (dr) dr.addEventListener("input", () => { const v = +dr.value; $("#o2Dist").style.setProperty("--k", v / 10); $("#o2DistN").textContent = v + " / 10"; });

    // Engines load in the background while they read the rules (one after the other: they share a 2 MB file).
    import("/assets/js/medidas.js?v=25").then(m => m.precargar()).catch(() => {})
      .then(() => import("/assets/js/perfil.js?v=30")).then(m => m.precargarPerfil()).catch(() => {});

    async function reducir(file) {
      const img = await createImageBitmap(file);
      const s = Math.min(1, 2000 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    }
    function pintarFoto(drop, blob) {
      let img = drop.querySelector(":scope > img"); if (!img) { img = document.createElement("img"); drop.prepend(img); }
      img.src = URL.createObjectURL(blob); drop.classList.add("con-foto");
    }
    // once the face is found, the preview shows it centred and at a good size, wherever it is in the photo
    function centrarFoto(drop, bmp, caja, perfil) {
      try {
        const img = drop.querySelector(":scope > img"); if (!img || !caja) return;
        const W = bmp.width, H = bmp.height, r = drop.getBoundingClientRect(), asp = r.width && r.height ? r.width / r.height : 0.8;
        const fw = caja.x1 - caja.x0, fh = caja.y1 - caja.y0;
        let ch = Math.max(fh * (perfil ? 1.9 : 1.85), fw * (perfil ? 1.5 : 1.5) / asp), cw = ch * asp;
        if (ch > H) { ch = H; cw = ch * asp; }
        const cx = (caja.x0 + caja.x1) / 2, cy = (caja.y0 + caja.y1) / 2 - fh * (perfil ? 0.04 : 0.08); // a bit up: the box stops at the forehead and the hair has to fit
        const y0 = Math.max(0, Math.min(H - ch, cy - ch / 2)), vw = Math.min(cw, W), x0 = Math.max(0, Math.min(W - vw, cx - vw / 2));
        const c = document.createElement("canvas"), k = Math.min(1, 900 / cw); c.width = Math.round(cw * k); c.height = Math.round(ch * k);
        const g = c.getContext("2d");
        if (vw < cw) { // the box is wider than the photo: soft copy of the photo on the sides instead of cutting the hair
          const s = document.createElement("canvas"); s.width = 16; s.height = 20; s.getContext("2d").drawImage(bmp, x0, y0, vw, ch, 0, 0, 16, 20);
          g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, c.width, c.height);
        }
        g.drawImage(bmp, x0, y0, vw, ch, (cw - vw) / 2 * k, 0, vw * k, c.height);
        c.toBlob(b => { if (b) { const old = img.src; img.src = URL.createObjectURL(b); if (old.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(old), 1000); } }, "image/jpeg", 0.9);
      } catch (e) { /* the full photo stays as the preview */ }
    }
    function quitarFoto(drop) { const img = drop.querySelector(":scope > img"); if (img) img.remove(); drop.classList.remove("con-foto", "ok"); }
    async function subir(key, blob) {
      const path = `${user.id}/${order.id}/${key}.jpg`;
      const { error } = await sb.storage.from("fotos").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw error;
    }
    // each photo is checked as soon as it is picked: one clear face for the front, a readable profile for the side
    async function tomarFoto(key, file, drop, m, boton) {
      clearMsg(m); boton.disabled = true;
      if (!file) return;
      if (!/^image\//.test(file.type)) return msg(m, "Ese archivo no es una imagen.");
      const blob = await reducir(file).catch(() => null);
      if (!blob) return msg(m, "No pudimos leer esa foto. Prueba con otra.");
      pintarFoto(drop, blob); drop.classList.add("revisando");
      let etapa = "medir";
      try {
        const bmp = await createImageBitmap(blob);
        if (key === "frente") { const { analizar } = await import("/assets/js/medidas.js?v=25"); medido.frente = await analizar(bmp, "hombre"); }
        else { const { analizarPerfil } = await import("/assets/js/perfil.js?v=30"); medido.perfil = await analizarPerfil(bmp, "hombre"); }
        bmps[key] = bmp; fotos[key] = blob; sexoMedido = "hombre";
        centrarFoto(drop, bmp, (key === "frente" ? medido.frente : medido.perfil).caja, key !== "frente");
        etapa = "subir";
        if (!order && sb) await asegurarPedido(); // signed-in people skip "Empezar", so their draft is opened with the first photo
        if (order) await subir(key === "frente" ? "frente" : "perfil_izq", blob);
        drop.classList.add("ok"); boton.disabled = false;
        // the photo works, but if something will make the measures less exact, say it now so they can retake it
        const av = ((key === "frente" ? medido.frente : medido.perfil) || {}).avisos || [];
        if (av.length) msg(m, av[0] + " Puedes seguir así o subir otra.", "warn");
      } catch (e) {
        // the photo stays on screen so they can see which one failed; it just isn't kept for the analysis
        drop.classList.remove("ok"); delete fotos[key]; delete bmps[key];
        const motivo = String((e && e.message) || e).slice(0, 80);
        registrar("foto_error", { paso: key, error: etapa + ":" + motivo }); // registrar only keeps a few keys
        const t = etapa === "subir" ? "No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo."
          : motivo === "varias_caras" ? "Aparece más de una cara. Sube una foto donde salgas solo."
          : motivo === "frente_girada" ? "Tu cara está muy girada o inclinada. Mira directo a la cámara, con el celular a la altura de tus ojos."
          : motivo === "perfil_cortado" ? "Tu cara queda cortada en la foto. Aléjate un poco para que se vea completa, de la frente al cuello."
          : motivo === "perfil_objeto" ? "Algo queda enfrente de tu perfil, como la mano o el celular. Pide que alguien te la tome, o apoya el celular y usa el temporizador."
          : motivo === "perfil_de_frente" ? "Tu cara no está de lado. Gira hasta que ya no se vea tu otra ceja y se vean tu oreja y tu mandíbula."
          : /fetch|network|load|wasm|model/i.test(motivo) ? "No pudimos preparar el análisis. Revisa tu conexión y vuelve a subir la foto."
          : key === "frente" ? "No pudimos leer bien tu cara. Sube otra de frente, con buena luz y sin lentes."
          : "No pudimos leer bien tu perfil. Sube otra donde ya no se vea tu otra ceja y se vean tu oreja y tu mandíbula.";
        msg(m, t);
      } finally { drop.classList.remove("revisando"); }
    }
    [["frente", "#o2DropFrente", "#o2FrenteMsg", "#o2FrenteOk"], ["perfil", "#o2DropPerfil", "#o2PerfilMsg", "#o2Medir"]].forEach(([key, d, mm, bb]) => {
      const drop = $(d), sec = drop.closest(".o2");
      $$('input[type="file"]', sec).forEach(inp => inp.addEventListener("change", e => { tomarFoto(key, e.target.files[0], drop, $(mm), $(bb)); e.target.value = ""; }));
      drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("sobre"); });
      drop.addEventListener("dragleave", () => drop.classList.remove("sobre"));
      drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("sobre"); const f = e.dataTransfer.files[0]; if (f) tomarFoto(key, f, drop, $(mm), $(bb)); });
    });
    $("#o2FrenteOk").addEventListener("click", () => ir("perfil-como"));

    // 2.6 "Medir mi cara": the measurement runs while they answer; it is redone for their sex once they say it
    $("#o2Medir").addEventListener("click", () => { midiendo = medirTodo(); ir("preguntas"); });
    async function medirTodo(sexo) {
      chip(false);
      try {
        if (sexo && sexo !== sexoMedido) {
          const [{ analizar }, { analizarPerfil }] = await Promise.all([import("/assets/js/medidas.js?v=25"), import("/assets/js/perfil.js?v=30")]);
          medido.frente = await analizar(bmps.frente, sexo);
          if (bmps.perfil) medido.perfil = await analizarPerfil(bmps.perfil, sexo).catch(() => medido.perfil);
          sexoMedido = sexo;
        }
        const medidas = medido.perfil ? { ...compactar(medido.frente), perfil: { ...compactarPerfil(medido.perfil), foto: "perfil_izq" } } : compactar(medido.frente);
        // Beta 2: the harmony pillar with Matías's 66 measurements, ranges and curve (assets/js/armonia.js)
        try {
          const [A, { extrasFrente }] = await Promise.all([import("/assets/js/armonia.js?v=4"), import("/assets/js/perfil.js?v=30")]);
          const sx = sexo || resp.sexo || "hombre";
          const ex = await extrasFrente(bmps.frente, medido.frente.puntos);
          const f = A.medirFrente(medido.frente.puntos, sx, { ...ex, pose: medido.frente.pose, gestos: medido.frente.gestos });
          const pf = medido.perfil && medido.perfil.puntos ? A.medirPerfilPuntos(medido.perfil.puntos, medido.perfil.d, sx, medido.perfil.ocultos) : null;
          const r1 = v => Math.round(v * 10) / 10;
          const pp = medido.perfil && medido.perfil.puntos ? { d: medido.perfil.d, ancho: medido.perfil.ancho, alto: medido.perfil.alto, pts: Object.fromEntries(Object.entries(medido.perfil.puntos).filter(([k, q]) => q && !(medido.perfil.ocultos || []).includes(k)).map(([k, q]) => [k, [r1(q.x), r1(q.y)]])) } : null;
          medidas.beta2 = { v: 1, vp: A.VERSION_PERFIL, vf: A.VERSION_FRENTE, pose: medido.frente.pose || null, gestos: medido.frente.gestos || null, sexo: sx, frente: f, perfil: pf, resumen: A.resumenArmonia(f, pf), Tr: ex.Tr || null,
            puntos: medido.frente.puntos.map(q => [r1(q.x), r1(q.y)]), ancho: medido.frente.ancho, alto: medido.frente.alto, pp };
        } catch (e) { console.warn("armonia", e); }
        if (order) { const { error } = await sb.from("orders").update({ medidas }).eq("id", order.id); if (error) throw error; }
        return true;
      } catch (e) { console.warn("medir", e); return false; }
    }
    function chip(listo) {
      const c = $("#o2Chip"); c.classList.toggle("listo", listo);
      c.querySelector("span").textContent = listo ? "Tu análisis está listo" : "Midiendo tu cara";
    }

    // Blocks 3 and 4, one question per screen
    const qf = $("#o2Form"), qs = $$(".o2q", qf), resp = {};
    let qi = 0;
    const aplica = q => q.dataset.cond !== "proc" || (!!resp.procedimientos && !/^Solo/.test(resp.procedimientos));
    $$(".onb2-ops", qf).forEach(box => {
      const multi = box.classList.contains("multi"), name = box.dataset.name;
      $$("button", box).forEach(b => {
        b.dataset.v = b.dataset.v || b.textContent;
        b.addEventListener("click", () => {
          if (multi) {
            const set = new Set(resp[name] || []);
            const solo = /^(Nada en especial|Todavía no sé)$/.test(b.dataset.v);
            if (set.has(b.dataset.v)) set.delete(b.dataset.v);
            else { if (solo) set.clear(); else ["Nada en especial", "Todavía no sé"].forEach(x => set.delete(x)); set.add(b.dataset.v); }
            resp[name] = [...set];
          } else resp[name] = b.dataset.v;
          $$("button", box).forEach(x => x.classList.toggle("on", multi ? resp[name].includes(x.dataset.v) : resp[name] === x.dataset.v));
          clearMsg($("#o2QMsg"));
          botonQ(); // the choice stays marked; they move on with "Continuar"
        });
      });
    });
    // "Continuar" stays off until a choice is made on option questions (typed answers are checked on click)
    function botonQ() {
      const q = qs[qi], box = q && q.querySelector(".onb2-ops"), b = $("#o2QSig");
      if (!box) { b.disabled = false; return; }
      const v = resp[box.dataset.name]; b.disabled = !v || (Array.isArray(v) && !v.length);
    }
    function qMostrar(n) {
      const antes = qi; qi = Math.max(0, Math.min(qs.length - 1, n));
      if (qi !== antes) alInicio();
      qs.forEach((q, k) => q.classList.toggle("on", k === qi));
      const q = qs[qi]; unaVez("onboarding_pregunta", q.dataset.k);
      cabecera(q.dataset.etapa, "preguntas");
      $("#o2QSig").innerHTML = qi === qs.length - 1 ? 'Ver mi resultado <span aria-hidden="true">→</span>' : 'Continuar <span aria-hidden="true">→</span>';
      if (qi === qs.length - 1) chip(true);
      botonQ();
      const inp = q.querySelector("input,textarea,select"); if (inp && matchMedia("(pointer:fine)").matches) setTimeout(() => inp.focus({ preventScroll: true }), 60);
      clearMsg($("#o2QMsg"));
    }
    const paso = (desde, d) => { let k = desde + d; while (k > 0 && k < qs.length - 1 && !aplica(qs[k])) k += d; return k; };
    function valida(q) {
      const k = q.dataset.k, m = $("#o2QMsg");
      if (k === "edad") {
        const v = +qf.edad.value;
        if (!v) return msg(m, "Escribe tu edad."), false;
        resp.edad = v; return true;
      }
      if (k === "ubicacion") {
        if (!qf.pais.value) return msg(m, paisTxt && paisTxt.value.trim() ? "Elige tu país de la lista." : "Escribe tu país."), false;
        resp.pais = qf.pais.value; resp.ciudad = qf.ciudad.value.trim().slice(0, 60); return true;
      }
      if (k === "notas") { resp.notas = qf.notas.value.trim(); return true; }
      const v = resp[k];
      if (!v || (Array.isArray(v) && !v.length)) return msg(m, Array.isArray(v) || q.querySelector(".multi") ? "Elige por lo menos una." : "Elige una opción."), false;
      return true;
    }
    async function qSig() {
      const q = qs[qi]; if (!valida(q)) return;
      if (q.dataset.k === "sexo") midiendo = medirTodo(resp.sexo);
      if (q.dataset.k === "edad" && resp.edad < 18) return menor();
      if (qi < qs.length - 1) return qMostrar(paso(qi, 1));
      await terminar();
    }
    $("#o2QSig").addEventListener("click", qSig);
    $("#o2QAtras").addEventListener("click", () => { if (qi === 0) ir("perfil"); else qMostrar(paso(qi, -1)); });
    qf.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") { e.preventDefault(); qSig(); } });

    // under 18: the flow stops and everything they sent is deleted
    async function menor() {
      ir("menor");
      try { if (order) await fnCall("delete-photos", { accion: "pedido", order_id: order.id }); } catch (e) {}
      try { if (user && user.is_anonymous) await sb.auth.signOut(); } catch (e) {}
      order = null; user = null;
    }

    // Country: type it and pick from every country (in Spanish), without needing accents or capitals
    const PAIS_N = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, "").trim();
    const PAISES_TODOS = (() => {
      const out = [], A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      let dn = null; try { dn = new Intl.DisplayNames(["es"], { type: "region" }); } catch (e) {}
      if (dn) for (const a of A) for (const b of A) { const c = a + b; let n = ""; try { n = dn.of(c); } catch (e) {} if (n && n !== c && !/desconocid|unknown/i.test(n) && !["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"].includes(c)) out.push({ c, n }); }
      if (!out.length) ["México", "Colombia", "Argentina", "Chile", "Perú", "España", "Estados Unidos"].forEach(n => out.push({ c: "", n }));
      const vistos = new Set(); // some old codes share a name with today's country: keep one
      return out.filter(p => !vistos.has(p.n) && vistos.add(p.n)).sort((a, b) => a.n.localeCompare(b.n, "es"));
    })();
    const PAIS_ALIAS = { usa: "US", eeuu: "US", "ee uu": "US", "estados unidos de america": "US", us: "US", uk: "GB", "reino unido": "GB", inglaterra: "GB", mexico: "MX", mex: "MX" };
    const paisTxt = $("#o2PaisTxt"), paisLista = $("#o2PaisLista");
    let paisOps = [], paisSel = -1;
    const paisFijar = n => { qf.pais.value = n; paisTxt.value = n; paisLista.hidden = true; paisTxt.setAttribute("aria-expanded", "false"); clearMsg($("#o2QMsg")); };
    const paisPintar = () => {
      paisLista.innerHTML = paisOps.map((p, i) => `<li role="option" data-i="${i}" aria-selected="${i === paisSel}">${p.n.replace(/[<>&]/g, "")}</li>`).join("");
      paisLista.hidden = !paisOps.length; paisTxt.setAttribute("aria-expanded", String(!!paisOps.length));
    };
    if (paisTxt) {
      paisTxt.addEventListener("input", () => {
        qf.pais.value = ""; const t = PAIS_N(paisTxt.value);
        if (!t) { paisOps = []; paisPintar(); return; }
        const alias = PAIS_ALIAS[t] && PAISES_TODOS.find(p => p.c === PAIS_ALIAS[t]);
        paisOps = [...(alias ? [alias] : []), ...PAISES_TODOS.filter(p => p !== alias && PAIS_N(p.n).startsWith(t)), ...PAISES_TODOS.filter(p => p !== alias && !PAIS_N(p.n).startsWith(t) && PAIS_N(p.n).includes(t))].slice(0, 8);
        paisSel = paisOps.length ? 0 : -1; paisPintar();
      });
      paisTxt.addEventListener("keydown", e => {
        if (paisLista.hidden) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); paisSel = (paisSel + (e.key === "ArrowDown" ? 1 : -1) + paisOps.length) % paisOps.length; paisPintar(); }
        else if (e.key === "Enter" && paisSel >= 0) { e.preventDefault(); e.stopPropagation(); paisFijar(paisOps[paisSel].n); }
        else if (e.key === "Escape") { paisLista.hidden = true; }
      });
      paisLista.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); paisFijar(paisOps[+li.dataset.i].n); } });
      paisTxt.addEventListener("blur", () => setTimeout(() => { paisLista.hidden = true; }, 120));
    }

    // "Detectar mi ubicación": the browser's location, turned into a country and a city
    $("#o2Detect").addEventListener("click", () => {
      const m = $("#o2QMsg"), b = $("#o2Detect"); clearMsg(m);
      if (!navigator.geolocation) return msg(m, "Tu navegador no deja detectar la ubicación. Escríbela, por favor.");
      b.disabled = true; b.textContent = "Detectando…";
      navigator.geolocation.getCurrentPosition(async p => {
        try {
          const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&localityLanguage=es`).then(x => x.json());
          const hit = PAISES_TODOS.find(p => p.c && p.c === r.countryCode) || PAISES_TODOS.find(p => PAIS_N(p.n) === PAIS_N(r.countryName));
          if (hit) paisFijar(hit.n);
          qf.ciudad.value = r.city || r.locality || "";
        } catch (e) { msg(m, "No pudimos detectar tu ubicación. Escríbela, por favor."); }
        b.disabled = false; b.textContent = "→ Detectar mi ubicación";
      }, () => { b.disabled = false; b.textContent = "→ Detectar mi ubicación"; msg(m, "No pudimos detectar tu ubicación. Escríbela, por favor."); }, { timeout: 10000 });
    });

    // last question answered: save everything, then the account (or straight to the panel if they already have one)
    async function terminar() {
      const b = $("#o2QSig"), m = $("#o2QMsg"); b.disabled = true;
      try {
        await midiendo;
        const answers = {
          ...(order.answers || {}), sexo: resp.sexo, edad: resp.edad, pais: resp.pais, ciudad: resp.ciudad || null,
          frecuencia: resp.frecuencia, objetivo: (resp.objetivo || []).join(", "), procedimientos: resp.procedimientos,
          presupuesto_procedimientos: /^Solo/.test(resp.procedimientos || "") ? null : (resp.presupuesto_procedimientos || null),
          presupuesto: resp.presupuesto, tiempo: resp.tiempo, plazo: resp.plazo, molestia: (resp.molestia || []).join(", "), notas: resp.notas || ""
        };
        if (real && user.user_metadata && user.user_metadata.full_name) answers.nombre = user.user_metadata.full_name;
        const { error } = await sb.from("orders").update({ answers }).eq("id", order.id);
        if (error) throw error;
        order.answers = answers;
      } catch (e) { b.disabled = false; return msg(m, "No pudimos guardar tus respuestas. Inténtalo de nuevo."); }
      b.disabled = false;
      track("onboarding_completo", {});
      if (real) return alPanel();
      // the same face-centred preview they saw when uploading, not the whole photo
      if (fotos.frente) { const vista = document.querySelector("#o2DropFrente > img"); $("#o2ResFoto").src = vista && vista.src ? vista.src : URL.createObjectURL(fotos.frente); }
      ir("cuenta");
    }
    const alPanel = () => { location.href = "/panel?id=" + encodeURIComponent(order.id); };
    function guardarLead(email, nombre) { try { sb.from("leads").insert({ email, nombre, source: "onboarding" }).then(() => {}, () => {}); } catch (e) {} }

    // 5.1 the anonymous user becomes a real account; the order and the photos stay where they are
    // one question per screen: name, then email, then password
    const fC = $("#o2Cuenta");
    function pasoC(n) {
      if (+fC.dataset.paso !== n) alInicio();
      fC.dataset.paso = n;
      fC.querySelectorAll(".o2c").forEach(d => d.classList.toggle("on", +d.dataset.c === n));
      fC.querySelector(".o2c-google").hidden = n !== 1;
      $("#o2CAtras").hidden = n === 1;
      $("#o2CSig").innerHTML = (n === 3 ? "Ver mi resultado" : "Continuar") + ' <span aria-hidden="true">→</span>';
      const nb = fC.nombre.value.trim().split(" ")[0]; fC.querySelectorAll("[data-o2-nombre]").forEach(e => e.textContent = nb);
      const inp = fC.querySelector(`.o2c[data-c="${n}"] input`); if (inp && matchMedia("(hover:hover)").matches) setTimeout(() => inp.focus(), 50);
      clearMsg($("#o2CuentaMsg"));
    }
    $("#o2CAtras").addEventListener("click", () => pasoC(Math.max(1, +fC.dataset.paso - 1)));
    $("#o2Cuenta").addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target, m = $("#o2CuentaMsg"); clearMsg(m);
      const nombre = f.nombre.value.trim().slice(0, 60), email = f.email.value.trim().toLowerCase(), clave = f.clave.value;
      const paso = +f.dataset.paso || 1;
      if (!nombre) { pasoC(1); return msg(m, "Escribe tu nombre."); }
      if (paso === 1) return pasoC(2);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { pasoC(2); return msg(m, "Escribe un correo válido."); }
      if (paso === 2) return pasoC(3);
      if (clave.length < 8) return msg(m, "La contraseña debe tener al menos 8 caracteres.");
      const b = f.querySelector('button[type="submit"]'); b.disabled = true;
      guardarLead(email, nombre);
      const { error } = await sb.auth.updateUser({ email, password: clave, data: { full_name: nombre, sin_clave: false } });
      if (error) {
        b.disabled = false;
        if (/registered|already|exists/i.test(error.message || "") || error.code === "email_exists") return aExiste(email);
        return msg(m, errES(error));
      }
      await sb.from("orders").update({ answers: { ...order.answers, nombre } }).eq("id", order.id).then(() => {}, () => {});
      track("sign_up", { method: "correo" });
      alPanel();
    });
    // Google: linked to the same anonymous user, so it comes back already owning this analysis
    async function conGoogle(m) {
      clearMsg(m);
      registrar("google_clic", {}); await new Promise(r => setTimeout(r, 200));
      try { sessionStorage.setItem("rs_ob2_pedido", order.id); } catch (e) {}
      // If this Google already has an account, linking fails and the temporary session is lost on the way back.
      // Keep its token and the order so the panel can move the analysis to the real account (see reclamarPendiente).
      try {
        const { data: s0 } = await sb.auth.getSession();
        if (s0.session && user && user.is_anonymous) localStorage.setItem("rs_reclamar", JSON.stringify({ token: s0.session.access_token, uid: user.id, order_id: order.id, t: Date.now() }));
      } catch (e) {}
      const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin + "/panel?id=" + encodeURIComponent(order.id) } });
      if (error) msg(m, /already|exists/i.test(error.message || "") ? "Ese Google ya tiene una cuenta. Entra con tu correo y contraseña de abajo, o usa otro." : errES(error));
    }
    $("#o2Google").addEventListener("click", () => conGoogle($("#o2CuentaMsg")));
    $("#o2Google2").addEventListener("click", () => conGoogle($("#o2ExisteMsg")));

    // 7.2 the email already has an account: sign in to it and the server moves this analysis over
    function aExiste(email) { $("#o2Existe").email.value = email; ir("existe"); }
    $("#o2OtroCorreo").addEventListener("click", e => { e.preventDefault(); ir("cuenta"); pasoC(2); });
    $("#o2Olvide").addEventListener("click", async e => {
      e.preventDefault();
      const m = $("#o2ExisteMsg"), email = $("#o2Existe").email.value.trim();
      if (!email.includes("@")) return msg(m, "Escribe tu correo arriba.");
      await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/cuenta?modo=nueva" }).catch(() => {});
      msg(m, "Te mandamos un enlace a tu correo para cambiar tu contraseña. Caduca en una hora.", "ok");
    });
    $("#o2Existe").addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target, m = $("#o2ExisteMsg"), b = f.querySelector('button[type="submit"]'); clearMsg(m);
      const { data: s0 } = await sb.auth.getSession();
      const tokenAnonimo = s0.session && s0.session.access_token;
      b.disabled = true;
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.clave.value });
      if (error) { b.disabled = false; return msg(m, errES(error)); }
      try { await fnCall("reclamar", { token_anonimo: tokenAnonimo, order_id: order.id }); }
      catch (e) { b.disabled = false; return msg(m, "Entraste, pero no pudimos pasar este análisis a tu cuenta. Inténtalo de nuevo en un momento."); }
      alPanel();
    });

    // someone who already has an account skips the account step; a returning anonymous visitor starts clean
    (async () => {
      if (!sb) return;
      const u = await getUser();
      if (u && !u.is_anonymous) { if (!cuentaYa) conCuenta(); user = u; real = true; }
      else if (cuentaYa) { real = false; salir.href = "/"; ir("bienvenida"); }
    })();
    // Nuevo análisis from the dashboard goes straight to the first photo step: no welcome, no "¿Ya tienes cuenta?"
    const salir = $(".onb2-salir");
    const conCuenta = () => { real = true; salir.href = "/panel"; ir("r1"); };
    let cuentaYa = false;
    try { const s = JSON.parse(localStorage.getItem("sb-jxluabbugwdonqchbaxm-auth-token") || "null"); cuentaYa = !!(sb && s && s.user && !s.user.is_anonymous); } catch (e) {}
    if (cuentaYa) conCuenta(); else ir("bienvenida");
  }

  // ---------- panel ----------
  if (page === "gracias") {
    (async () => {
      const q = new URLSearchParams(location.search), id = q.get("pedido"), box = $("#oferta"), done = $("#upsellDone");
      const U = C.UPSELL || {}, SUB = C.SUB_PRICE || "$349";
      if (U.was) $$("[data-upsell-was]").forEach(e => { e.textContent = U.was; });
      if (U.now) $$("[data-upsell-now]").forEach(e => { e.textContent = conCodigo(U.now); });
      $$("[data-sub-price]").forEach(e => { e.textContent = conCodigo(SUB); });
      tarjetaAcceso($("#acceso"));
      if (!sb || !id || !(await getUser())) return;
      // the upgrade offer is priced at this order's level
      try { const { data: oa } = await sb.from("orders").select("answers").eq("id", id).maybeSingle(); if (oa && oa.answers) fijarNivel(oa.answers, id); } catch (e) {}
      // Ask for the follow-up status right away, in parallel with everything below, so the offer shows sooner.
      const estadoP = (q.get("mejora") === "1" ? Promise.resolve({}) : fnCall("suscripcion", { accion: "estado" })).catch(() => ({}));

      // purchase event, once per order (doesn't hold up the offer)
      (async () => { try {
        const k = "resalta_compra_" + id;
        if (!localStorage.getItem(k)) {
          const { data: od } = await sb.from("orders").select("tier,status,amount_mxn").eq("id", id).maybeSingle();
          // Test-account orders ($10) are never reported as sales.
          if (od && (od.status === "pagado" || od.status === "listo") && !(od.amount_mxn > 0 && od.amount_mxn <= 10)) {
            track("purchase", { transaction_id: id, currency: moneda, value: precio(od.tier), items: [{ item_id: od.tier, item_name: (C.PLAN_NAMES || {})[od.tier] }] });
            localStorage.setItem(k, "1");
          }
        }
      } catch (e) {} })();

      const fecha = d => d.toLocaleDateString("es-MX", { day: "numeric", month: "long" });
      const listoSub = r => (r && r.prueba ? "Tu seguimiento está activo y tu primer mes es gratis." : "Tu seguimiento está activo.") + " En tu cuenta, en la sección Cuerpo, llena tus datos para recibir tu plan de nutrición y ejercicio.";

      // Coming back from the upgrade checkout: if they also picked the follow-up, finish it now (its first month is free with the Completo).
      if (q.get("mejora") === "1") {
        msg(done, "Listo. Tu análisis ahora incluye el Plan Completo.", "ok");
        if (q.get("sub") === "1") {
          try {
            const r = await fnCall("suscripcion", { accion: "activar", order_id: id, moneda, mejora: true });
            if (r.url) { location.href = r.url; return; }
            msg(done, "Listo. Tu análisis ahora incluye el Plan Completo. " + listoSub(r), "ok");
          } catch (e) { msg(done, "Tu análisis ya incluye el Plan Completo, pero no pudimos activar tu seguimiento. Puedes activarlo desde tu cuenta."); }
          return;
        }
      }

      // The payment confirmation can take a few seconds to arrive, so check a few times.
      let o = null;
      for (let i = 0; i < 15; i++) {
        const { data } = await sb.from("orders").select("id,status,tier,origen").eq("id", id).maybeSingle();
        o = data;
        if (!o || o.status !== "borrador") break;
        await new Promise(r => setTimeout(r, 800));
      }
      if (!o || o.status === "borrador" || o.origen === "suscripcion" || !box) return;
      // Show the offer as soon as the order is paid; the follow-up status fills in when it arrives (most buyers don't have one yet).
      let st = {};
      const conUp = o.tier === "soft" && q.get("mejora") !== "1";
      // The monthly follow-up is no longer sold, so the page after paying only offers the upgrade (if any).
      let conSub = false;
      if (!conUp) return;

      // Both offers come ticked; the person unticks what they don't want.
      // With the Plan Completo (bought now or before) the follow-up's first month is free.
      const up = $("#ofUp"), sub = $("#ofSub"), cUp = up.querySelector("input"), cSub = sub.querySelector("input");
      up.hidden = !conUp; cUp.checked = conUp;
      sub.hidden = !conSub; cSub.checked = conSub;
      const gratisAhora = () => st.nuevo !== false && (o.tier === "hard" || !!st.mes_gratis || (conUp && cUp.checked));
      $("#ofIntro").textContent = conUp && conSub ? "Ya vienen marcados. Si no quieres alguno, quítale la palomita." : conUp ? "El Plan Completo ya viene marcado. Si no lo quieres, quítale la palomita." : "Tu Plan Completo incluye tu primer mes de seguimiento. Actívalo aquí.";
      const yes = $("#ofYes");
      const pintar = () => {
        const g = gratisAhora();
        $("#ofSubPrecio").textContent = g ? "1er mes gratis" : conCodigo(SUB) + " al mes";
        $("#ofSubNota").textContent = g
          ? `Incluido con tu Plan Completo. Después son ${conCodigo(SUB)} al mes en la misma tarjeta. Cancelas cuando quieras.`
          : "Se cobra hoy y cada mes en la misma tarjeta. Cancelas cuando quieras desde tu cuenta.";
        listaValor($("#ofValor"), $("#ofTotal"), g ? `<b>$0</b> el primer mes y luego <b class="mono">${conCodigo(SUB)}</b> al mes` : `<b class="mono">${conCodigo(SUB)}</b> al mes`);
        const hoy = (conUp && cUp.checked ? numero(U.now) : 0) + (cSub.checked && !g ? numero(SUB) : 0);
        $("#ofHoy").textContent = dinero(hoy);
        yes.textContent = !(conUp && cUp.checked) && !cSub.checked ? "Continuar sin agregar"
          : conUp && cUp.checked && cSub.checked ? "Agregar los dos"
          : conUp && cUp.checked ? `Agregar Plan Completo por ${conCodigo(U.now)}`
          : g ? "Activar mi mes gratis" : `Activar por ${conCodigo(SUB)} al mes`;
      };
      cUp.addEventListener("change", pintar); cSub.addEventListener("change", pintar); pintar();
      box.hidden = false;
      estadoP.then(x => {
        st = x || {};
        if (st.activa) { conSub = false; sub.hidden = true; cSub.checked = false; if (!conUp) { box.hidden = true; return; } $("#ofIntro").textContent = "El Plan Completo ya viene marcado. Si no lo quieres, quítale la palomita."; }
        pintar();
      });
      $("#ofNo").onclick = () => { box.hidden = true; };

      yes.onclick = async () => {
        const m = $("#ofMsg"); clearMsg(m);
        const quiereUp = conUp && cUp.checked, quiereSub = conSub && cSub.checked;
        if (!quiereUp && !quiereSub) { box.hidden = true; return; }
        yes.disabled = true; yes.textContent = "Procesando…";
        const hechos = [];
        let fallo = false, subHecho = false, upHecho = false;
        // The upgrade first, so the follow-up that comes after it gets its free month.
        if (quiereUp) {
          try {
            const r = await fnCall("upgrade-order", { order_id: id, luego: quiereSub ? "sub" : "" });
            if (r.url) { location.href = r.url; return; } // the follow-up is activated on the way back
            hechos.push("Tu análisis ahora incluye el Plan Completo."); upHecho = true;
          } catch (e) { fallo = true; }
        }
        if (quiereSub && !(quiereUp && fallo)) {
          try {
            const r = await fnCall("suscripcion", { accion: "activar", order_id: id, moneda, mejora: upHecho });
            if (r.url) { location.href = r.url; return; }
            hechos.push(listoSub(r)); subHecho = true;
          } catch (e) { fallo = true; }
        }
        box.hidden = !fallo;
        if (hechos.length) msg(done, "Listo. " + hechos.join(" "), "ok");
        if (fallo) {
          yes.disabled = false;
          if (upHecho) { up.hidden = true; cUp.checked = false; }
          if (subHecho) { sub.hidden = true; cSub.checked = false; }
          pintar();
          msg(m, hechos.length ? "Una parte no se pudo completar. Inténtalo de nuevo." : "No pudimos completarlo. Inténtalo de nuevo en un momento.");
        }
      };
    })();
  }


  if (page === "portal") {
    const box = $("#afApp");
    const e = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const mx = n => "$" + Math.round(n || 0).toLocaleString("es-MX");
    // Pesos to the affiliate's currency, with the same ratio as the price table (so a sale shows what the buyer paid).
    const loc = (n, enPesos = true) => {
      const f = enPesos && moneda !== "MXN" && LOCAL && LOCAL.n ? LOCAL.n.soft / MONEDAS.MXN.n.soft : 1;
      return dinero((n || 0) * f);
    };
    // Same, for the big numbers: the currency code goes small so it never wraps on a phone.
    const locG = (n, enPesos = true) => e(loc(n, enPesos)).replace(/ (MXN|COP|CLP)$/, '<small style="font-size:.42em;letter-spacing:.04em;margin-left:4px">$1</small>');
    const fecha = d => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
    // what an affiliate earns per plan, from the prices shown on the site (AF_PCT commission)
    const AFP = (C.AF_PCT || 50) / 100;
    $$("[data-af-gana]").forEach(b => { const p = precio(b.dataset.afGana); if (!p) return; if (b.closest(".stat")) b.innerHTML = locG(p * AFP, false); else b.textContent = loc(p * AFP, false); });
    const ESTADOS = { pendiente: ["Por liberar", ""], aprobada: ["Por pagar", "paid"], pagada: ["Pagada", "ready"], cancelada: ["Cancelada", ""] };
    const slug = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16);
    const pagoCampos = a => `
      <div class="field"><label for="af-met">Cómo quieres cobrar</label><select id="af-met" name="pago_metodo"><option value="paypal">PayPal</option><option value="transferencia">Transferencia bancaria</option><option value="otro">Otro</option></select></div>
      <div class="field"><label for="af-dat">Tus datos de pago</label><input id="af-dat" name="pago_datos" maxlength="200" placeholder="Tu correo de PayPal o tu CLABE y banco" value="${e(a && a.pago_datos)}"><span class="hint">Los usamos solo para pagarte. Puedes cambiarlos cuando quieras.</span></div>`;

    // The affiliate portal lives on its own subdomain with its own sign-in, separate from customer accounts.
    const GOOGLE_SVG = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l8-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-8 6.2C6.6 42.6 14.6 48 24 48z"/></svg>`;
    function sinSesion(modo) {
      modo = modo || "signup";
      box.innerHTML = `<div class="card af-card af-auth">
        <h2 class="af-h">${modo === "signup" ? "Crea tu cuenta de afiliado" : modo === "nueva" ? "Elige tu nueva contraseña" : "Entra a tu panel"}</h2>
        ${modo === "nueva" ? "" : `<div class="tabs" role="tablist" style="margin:18px 0 22px"><button type="button" class="${modo === "signup" ? "active" : ""}" data-m="signup">Crear cuenta</button><button type="button" class="${modo === "login" ? "active" : ""}" data-m="login">Entrar</button></div>`}
        <form id="afAuth" novalidate>
          ${modo === "signup" ? `<div class="field"><label for="aa-nom">Tu nombre o el de tu marca</label><input id="aa-nom" name="nombre" maxlength="80" autocomplete="name" required></div>` : ""}
          ${modo === "nueva" ? "" : `<div class="field"><label for="aa-em">Correo</label><input id="aa-em" name="email" type="email" autocomplete="email" required></div>`}
          <div class="field"><label for="aa-pw">Contraseña</label><input id="aa-pw" name="password" type="password" minlength="8" autocomplete="${modo === "login" ? "current-password" : "new-password"}" required placeholder="Mínimo 8 caracteres"></div>
          <div class="msg" id="aaMsg"></div>
          <button class="btn btn-primary btn-block" type="submit">${modo === "signup" ? "Crear mi cuenta" : modo === "nueva" ? "Guardar contraseña" : "Entrar"}</button>
          ${modo === "login" ? `<p class="hint" style="margin-top:12px"><a href="#" id="aaOlvide">¿Olvidaste tu contraseña?</a></p>` : ""}
        </form>
        ${modo === "nueva" ? "" : `<div style="margin-top:14px"><button class="btn btn-google btn-block" type="button" id="aaGoogle">${GOOGLE_SVG}<span>Continuar con Google</span></button></div>`}
        <p class="hint" style="margin-top:16px">Esta cuenta es solo para el programa de afiliados. Si quieres tu análisis, entra en <a href="https://resalta.co/cuenta">resalta.co</a>.</p>
      </div>`;
      box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => sinSesion(b.dataset.m));
      const f = $("#afAuth"), m = $("#aaMsg");
      const g = $("#aaGoogle");
      if (g) g.onclick = async () => {
        const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/", queryParams: { prompt: "select_account" } } });
        if (error) msg(m, errES(error));
      };
      const olv = $("#aaOlvide");
      if (olv) olv.onclick = async ev => {
        ev.preventDefault(); clearMsg(m);
        const em = f.email.value.trim();
        if (!em.includes("@")) return msg(m, "Escribe tu correo arriba y vuelve a dar clic.");
        await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + "/?modo=nueva" });
        msg(m, "Si el correo existe, te mandamos un enlace para cambiar tu contraseña.", "ok");
      };
      f.addEventListener("submit", async ev => {
        ev.preventDefault(); clearMsg(m);
        const pw = f.password.value;
        if (pw.length < 8) return msg(m, "La contraseña debe tener al menos 8 caracteres.");
        const b = f.querySelector('[type="submit"]'), txt = b.textContent; b.disabled = true; b.textContent = "Un momento…";
        try {
          if (modo === "nueva") {
            const { error } = await sb.auth.updateUser({ password: pw });
            if (error) throw error;
            history.replaceState(null, "", "/"); return cargar();
          }
          const email = f.email.value.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Escribe un correo válido.");
          if (modo === "login") {
            const { error } = await sb.auth.signInWithPassword({ email, password: pw });
            if (error) throw error;
            return cargar();
          }
          const nombre = f.nombre.value.trim().slice(0, 80);
          if (!nombre) throw new Error("Escribe tu nombre.");
          const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { full_name: nombre, tipo: "afiliado" }, emailRedirectTo: location.origin + "/" } });
          if (error) throw error;
          if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            b.disabled = false; b.textContent = txt;
            return msg(m, "Ya hay una cuenta con este correo. Entra con tu contraseña o con Google.", "info");
          }
          track("afiliado_registro");
          if (data && data.session) return cargar();
          box.innerHTML = `<div class="card af-card"><h2 class="af-h">Revisa tu correo</h2><p class="hint" style="margin-top:10px">Te mandamos un enlace a <b>${e(email)}</b> para confirmar tu cuenta. Al abrirlo regresas aquí y creas tu link.</p></div>`;
        } catch (err) { b.disabled = false; b.textContent = txt; msg(m, errES(err)); }
      });
    }

    function unirme(d) {
      const u = d.usuario || {};
      box.innerHTML = `<form class="card af-card" id="afJoin" novalidate><h2 class="af-h">Crea tu link</h2><p class="hint" style="margin:8px 0 18px">Entraste como ${e(d.email)}.</p>
        <div class="field"><label for="af-nom">Tu nombre o el de tu marca</label><input id="af-nom" name="nombre" maxlength="80" required value="${e(u.nombre)}"></div>
        <div class="field"><label for="af-cod">Tu código</label><input id="af-cod" name="codigo" maxlength="24" required autocapitalize="none" spellcheck="false" value="${e(slug(u.nombre))}"><span class="hint">Tu link: <b class="mono" id="afPrev">resalta.co/?ref=${e(slug(u.nombre))}</b></span></div>
        <div class="field"><label for="af-red">Dónde vas a compartirlo <span class="muted">(opcional)</span></label><input id="af-red" name="redes" maxlength="300" placeholder="@tucuenta en TikTok, Instagram, YouTube…"></div>
        ${pagoCampos(null)}
        <div class="msg" id="afMsg"></div>
        <button class="btn btn-primary" type="submit">Crear mi link</button>
        <p class="hint" style="margin-top:14px">Al crearlo aceptas las reglas del programa de abajo y los <a href="https://resalta.co/terminos">términos</a>.</p></form>`;
      const f = $("#afJoin"), cod = f.codigo;
      cod.addEventListener("input", () => { cod.value = cod.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""); $("#afPrev").textContent = "resalta.co/?ref=" + cod.value; });
      f.addEventListener("submit", async ev => {
        ev.preventDefault(); const m = $("#afMsg"); clearMsg(m);
        if (!f.nombre.value.trim()) return msg(m, "Escribe tu nombre.");
        if (cod.value.length < 3) return msg(m, "Tu código necesita al menos 3 letras o números.");
        const b = f.querySelector('[type="submit"]'); b.disabled = true; b.textContent = "Creando…";
        try {
          await fnCall("afiliados", { accion: "unirme", nombre: f.nombre.value, codigo: cod.value, redes: f.redes.value, pago_metodo: f.pago_metodo.value, pago_datos: f.pago_datos.value });
          track("afiliado_alta"); cargar();
        } catch (err) { b.disabled = false; b.textContent = "Crear mi link"; msg(m, err.message); }
      });
    }

    function panelAfiliado(d) {
      const a = d.afiliado, link = `https://resalta.co/?ref=${a.codigo}`;
      const filas = (d.lista || []).map(c => {
        const [t, cls] = ESTADOS[c.estado] || [c.estado, ""];
        return `<div class="order"><div><b>${c.concepto === "mejora" ? "Subió a plan Completo" : "Venta"}</b><p class="hint">${fecha(c.created_at)} · venta de ${loc(c.venta_mxn)}${c.estado === "pendiente" ? ` · se libera el ${fecha(c.disponible_at)}` : ""}</p></div><div class="af-row-r"><b class="mono">${loc(c.comision_mxn)}</b><span class="status ${cls}">${t}</span></div></div>`;
      }).join("");
      box.innerHTML = `
        ${a.activo ? "" : `<div class="card af-card"><p class="hint">Tu link está en pausa. Escríbenos si crees que es un error.</p></div>`}
        <div class="card af-card"><p class="label">Tu link</p>
          <div class="af-link"><input readonly value="${e(link)}" aria-label="Tu link de afiliado"><button class="btn btn-primary" type="button" id="afCopy">Copiar</button></div>
          <p class="hint" style="margin-top:10px">También funciona en cualquier página: agrega <span class="mono">?ref=${e(a.codigo)}</span> al final, por ejemplo resalta.co/calificacion?ref=${e(a.codigo)}</p></div>
        <div class="strip af-strip af-kpis">
          <div class="stat"><b>${(a.clics || 0).toLocaleString("es-MX")}</b><span>visitas con tu link</span></div>
          <div class="stat"><b>${d.ventas || 0}</b><span>ventas</span></div>
          <div class="stat"><b>${locG(d.pendiente)}</b><span>por liberar</span></div>
          <div class="stat"><b>${locG(d.por_pagar)}</b><span>listo para pago</span></div>
          <div class="stat"><b>${locG(d.pagado)}</b><span>pagado</span></div>
        </div>
        <div class="card af-card"><p class="label" style="margin-bottom:6px">Tus comisiones</p>${moneda !== "MXN" ? `<p class="hint" style="margin-bottom:6px">Montos en tu moneda. Las comisiones se calculan en pesos mexicanos, así que la cifra exacta del pago puede variar un poco.</p>` : ""}${filas || `<p class="hint" style="padding:14px 0">Aún no hay ventas. En cuanto alguien compre con tu link aparece aquí.</p>`}</div>
        <form class="card af-card" id="afEdit" novalidate><p class="label" style="margin-bottom:12px">Tus datos de pago</p>
          <div class="field"><label for="af-nom">Nombre</label><input id="af-nom" name="nombre" maxlength="80" value="${e(a.nombre)}"></div>
          <div class="field"><label for="af-red">Dónde lo compartes</label><input id="af-red" name="redes" maxlength="300" value="${e(a.redes)}"></div>
          ${pagoCampos(a)}
          <div class="msg" id="afMsg"></div><button class="btn btn-ghost" type="submit">Guardar</button></form>`;
      const f = $("#afEdit"); if (a.pago_metodo) f.pago_metodo.value = a.pago_metodo;
      $("#afCopy").onclick = async () => {
        try { await navigator.clipboard.writeText(link); } catch (err) { const i = box.querySelector(".af-link input"); i.select(); document.execCommand("copy"); }
        $("#afCopy").textContent = "Copiado"; setTimeout(() => { const c = $("#afCopy"); if (c) c.textContent = "Copiar"; }, 1800);
      };
      f.addEventListener("submit", async ev => {
        ev.preventDefault(); const m = $("#afMsg"); clearMsg(m);
        try { await fnCall("afiliados", { accion: "editar", nombre: f.nombre.value, redes: f.redes.value, pago_metodo: f.pago_metodo.value, pago_datos: f.pago_datos.value }); msg(m, "Guardado.", "ok"); }
        catch (err) { msg(m, err.message); }
      });
    }

    async function admin() {
      const sec = document.createElement("div"); sec.className = "card af-card af-admin"; sec.innerHTML = `<p class="label">Administrar afiliados</p><p class="hint">Solo tú ves esta parte.</p><div id="afAdm"><p class="hint" style="padding:14px 0">Cargando…</p></div>`;
      box.appendChild(sec);
      const pintar = async () => {
        const { afiliados = [] } = await fnCall("afiliados", { accion: "admin_lista" });
        const total = afiliados.reduce((t, a) => t + a.por_pagar, 0);
        $("#afAdm").innerHTML = `<p style="margin:10px 0 4px"><b>${mx(total)}</b> <span class="hint">listos para pagar en total</span></p>` + (afiliados.map(a => `
          <div class="order"><div><b>${e(a.nombre || a.codigo)}</b> <span class="mono hint">?ref=${e(a.codigo)}</span>
            <p class="hint">${e(a.email)}${a.redes ? " · " + e(a.redes) : ""}</p>
            <p class="hint">${a.clics} visitas · ${a.ventas} ventas · ${a.comision_pct}% · por liberar ${mx(a.pendiente)} · pagado ${mx(a.pagado)}</p>
            <p class="hint">Cobro: ${e(a.pago_metodo || "sin elegir")}${a.pago_datos ? " · " + e(a.pago_datos) : ""}</p></div>
            <div class="af-row-r"><b class="mono">${mx(a.por_pagar)}</b>
              ${a.por_pagar > 0 ? `<button class="btn btn-primary" data-pagar="${a.id}" data-monto="${a.por_pagar}" data-nom="${e(a.nombre || a.codigo)}">Marcar pagado</button>` : ""}
              <button class="btn btn-ghost" data-activo="${a.id}" data-v="${a.activo ? 0 : 1}">${a.activo ? "Pausar" : "Activar"}</button></div></div>`).join("") || `<p class="hint" style="padding:14px 0">Aún no hay afiliados.</p>`);
      };
      sec.addEventListener("click", async ev => {
        const p = ev.target.closest("[data-pagar]"), t = ev.target.closest("[data-activo]");
        if (p) {
          if (!(await confirmar({ titulo: `¿Ya le pagaste a ${p.dataset.nom}?`, texto: `Marcamos ${mx(+p.dataset.monto)} como pagados. Hazlo después de mandar el pago.`, boton: "Sí, ya pagué" }))) return;
          p.disabled = true; await fnCall("afiliados", { accion: "admin_pagar", afiliado_id: p.dataset.pagar }).catch(() => {}); pintar();
        }
        if (t) { t.disabled = true; await fnCall("afiliados", { accion: "admin_estado", afiliado_id: t.dataset.activo, activo: t.dataset.v === "1" }).catch(() => {}); pintar(); }
      });
      pintar().catch(() => { $("#afAdm").innerHTML = `<p class="hint">No se pudo cargar.</p>`; });
    }

    if (sb && sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY") sinSesion("nueva"); });
    const salir = $("#afSalir");
    if (salir) salir.onclick = async () => { await sb.auth.signOut().catch(() => {}); salir.hidden = true; sinSesion("login"); };
    async function cargar() {
      if (!sb) return sinSesion();
      if (new URLSearchParams(location.search).get("modo") === "nueva" || /type=recovery/.test(location.hash)) {
        for (let i = 0; i < 10 && !(await sb.auth.getSession()).data.session; i++) await new Promise(r => setTimeout(r, 300));
        return sinSesion("nueva");
      }
      let u = await getUser();
      if (!u && /[?&#](code|access_token)=/.test(location.href)) { for (let i = 0; i < 10 && !u; i++) { await new Promise(r => setTimeout(r, 300)); u = await getUser(); } }
      if (salir) salir.hidden = !u;
      if (!u) return sinSesion(new URLSearchParams(location.search).get("modo") === "entrar" ? "login" : "signup");
      let d;
      try { d = await fnCall("afiliados", { accion: "panel" }); }
      catch (err) { return sinSesion(); }
      d.usuario = { nombre: (u.user_metadata || {}).full_name || "" };
      if (d.afiliado) panelAfiliado(d); else unirme(d);
      if (d.admin) admin();
    }
    cargar();
  }

  if (page === "panel") {
    tarjetaAcceso($("#acceso"));
    const LABEL = { borrador: ["Sin pagar", ""], pagado: ["En análisis", "paid"], listo: ["Listo", "ready"], reembolsado: ["Reembolsado", ""] };
    const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const fecha = d => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
    const pausa = ms => new Promise(r => setTimeout(r, ms));
    let user, abierto = null, todos = [], prog = null;
    const chatHist = {};
    // An analysis started without an account, waiting to be moved to the account they signed in to.
    function pendiente() {
      try {
        const p = JSON.parse(localStorage.getItem("rs_reclamar") || "null");
        if (p && p.token && p.order_id && Date.now() - p.t < 55 * 60e3) return p; // the temporary token lasts an hour
        localStorage.removeItem("rs_reclamar");
      } catch (e) {}
      return null;
    }
    async function reclamarPendiente() {
      const p = pendiente(); if (!p) return;
      // linking Google worked, so this is the same user and the analysis is already theirs
      if (p.uid === user.id) { try { localStorage.removeItem("rs_reclamar"); } catch (e) {} return; }
      try { await fnCall("reclamar", { token_anonimo: p.token, order_id: p.order_id }); }
      catch (e) { console.warn("reclamar", e); }
      try { localStorage.removeItem("rs_reclamar"); } catch (e) {}
    }

    (async () => {
      if (!sb) { $("#orders").innerHTML = '<p class="hint" style="padding:18px 0">Estamos terminando de preparar tu cuenta.</p>'; return; }
      // Came back from "Continuar con Google" at the end of the analysis, but that Google already has an account:
      // sign in to that account with Google instead of sending them to the login page.
      if (pendiente() && /already|registered|exists/i.test(decodeURIComponent(location.hash + location.search))) {
        const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/panel" } });
        if (!error) return;
      }
      user = await getUser();
      if (!user && /[?&#](code|access_token)=/.test(location.href)) { for (let i = 0; i < 10 && !user; i++) { await pausa(300); user = await getUser(); } }
      if (!user) { await toLogin("/cuenta?modo=entrar&next=/panel"); return; }
      if (!user.is_anonymous) await reclamarPendiente();
      $("#who").textContent = ((user.user_metadata && user.user_metadata.full_name) || String(user.email || "").split("@")[0]).split(" ")[0];
      barraApp();

      const { data: lista } = await sb.from("orders").select("id,status,tier,origen,created_at,paid_at,medidas,answers").order("created_at", { ascending: false });
      todos = lista || [];
      // An analysis whose photos were never measured is unfinished: it is not listed, and after 30 minutes
      // (they left) it is deleted with its photos. They start a new one instead.
      const incompleto = o => o.status === "borrador" && !o.medidas;
      for (const o of todos.filter(incompleto)) if (Date.now() - new Date(o.created_at).getTime() > 30 * 60e3) fnCall("delete-photos", { accion: "pedido", order_id: o.id }).catch(() => {});
      todos = todos.filter(o => !incompleto(o));
      // The Plan Completo includes every new analysis: a finished one is unlocked at no cost (create-checkout checks it).
      const conCompleto = todos.some(o => o.tier === "hard" && (o.status === "pagado" || o.status === "listo") && o.origen !== "suscripcion");
      if (conCompleto) for (const o of todos.filter(o => o.status === "borrador")) {
        try { const r = await fnCall("create-checkout", { order_id: o.id, tier: "hard", moneda }); if (r && r.incluido) Object.assign(o, { status: "pagado", tier: "hard", origen: "plan_completo", paid_at: new Date().toISOString() }); }
        catch (e) { console.warn("incluido", e); }
      }
      const orders = todos;
      { const ult = todos.find(o => o.answers); if (ult) fijarNivel(ult.answers, ult.id); } // upgrade offers in the panel use this order's price level
      // test accounts are charged $10 MXN for everything (see create-checkout), so that is the price they see
      sb.rpc("soy_tester").then(({ data }) => { ES_TESTER = data === true; preciosPrueba(); }, () => {});
      const conNombre = todos.find(o => o.answers && o.answers.nombre);
      if (conNombre) $("#who").textContent = conNombre.answers.nombre.split(" ")[0];
      if ($("#appYo")) $("#appYo").textContent = ($("#who").textContent.trim().charAt(0) || "·").toUpperCase();
      const box = $("#orders");
      if (!orders || !orders.length) {
        // a brand-new account (Google or email) with nothing yet goes straight to the onboarding
        if (Date.now() - new Date(user.created_at).getTime() < 15 * 60e3) { location.replace("/analisis"); return; }
        box.innerHTML = '<p class="hint" style="padding:18px 0">Todavía no tienes análisis. <a href="/analisis">Empieza el tuyo</a>.</p>';
        return;
      }
      box.innerHTML = "";
      // each finished analysis shows its scores (general and the 4 pillars), so they can be told apart and compared
      const notas = {};
      try {
        const listos = orders.filter(o => o.status === "pagado" || o.status === "listo").map(o => o.id);
        if (listos.length) { const { data: rs } = await sb.from("reports").select("order_id,puntajes:data->puntajes").in("order_id", listos); (rs || []).forEach(r => { notas[r.order_id] = r.puntajes || {}; }); }
      } catch (e) {}
      const n1 = v => typeof v === "number" ? v.toFixed(1) : "–";
      for (const o of orders) {
        const [txt, cls] = LABEL[o.status] || [o.status, ""];
        const row = document.createElement("div"); row.className = "order"; row.dataset.order = o.id;
        // harmony as the panel shows it (Matías's measurements) when the order has them, and the general redone with it
        let p = notas[o.id];
        const arm = o.medidas && o.medidas.beta2 && o.medidas.beta2.resumen && o.medidas.beta2.resumen.armonia;
        if (p && typeof arm === "number") { p = { ...p, armonia: arm }; const xs = [p.armonia, p.angularidad, p.dimorfismo, p.rasgos]; if (xs.every(v => typeof v === "number")) p.general = Math.round(xs.reduce((a, b) => a + b, 0) / 4 * 10) / 10; }
        const pTxt = p && typeof p.general === "number" ? `<div class="hint mono" style="margin-top:2px"><b>${n1(p.general)}</b> · A ${n1(p.armonia)} · An ${n1(p.angularidad)} · D ${n1(p.dimorfismo)} · R ${n1(p.rasgos)}</div>` : "";
        row.innerHTML = `<div class="order-info"><div class="order-fotos"></div><div><b>${esc(o.status === "borrador" ? "Vista previa" : (C.PLAN_NAMES || {})[o.tier] || "Análisis Resalta")}</b><div class="hint">${fecha(o.created_at)}</div>${pTxt}</div></div><div style="display:flex;gap:10px;align-items:center"><span class="status ${cls}">${txt}</span></div>`;
        const act = row.lastElementChild;
        if (o.status === "borrador") {
          act.insertAdjacentHTML("beforeend", o.medidas && o.medidas.beta2 ? `<a class="btn btn-ghost" style="height:40px" href="/panel?id=${esc(o.id)}">Ver</a>` : '<a class="btn btn-ghost" style="height:40px" href="/analisis">Continuar</a>');
          const del = document.createElement("button"); del.className = "order-del"; del.type = "button"; del.textContent = "Borrar";
          del.setAttribute("aria-label", "Borrar este análisis sin pagar");
          del.onclick = async () => {
            if (!(await confirmar({ titulo: "¿Borrar este análisis?", texto: "Se borran tus respuestas y las fotos que subiste en este análisis. Puedes empezar uno nuevo cuando quieras.", boton: "Sí, borrar" }))) return;
            del.disabled = true; del.textContent = "Borrando…";
            try {
              await fnCall("delete-photos", { accion: "pedido", order_id: o.id });
              row.remove(); todos = todos.filter(x => x.id !== o.id);
              if (!box.querySelector(".order")) box.innerHTML = '<p class="hint" style="padding:18px 0">Todavía no tienes análisis. <a href="/analisis">Empieza el tuyo</a>.</p>';
            } catch (e) { del.disabled = false; del.textContent = "Borrar"; msg($("#privMsg"), "No pudimos borrar ese análisis. Inténtalo de nuevo en un momento."); }
          };
          act.appendChild(del);
        }
        if (o.status === "pagado" || o.status === "listo") {
          const btn = document.createElement("button"); btn.className = "btn btn-primary"; btn.style.height = "40px"; btn.textContent = "Ver reporte";
          btn.onclick = () => abrir(o, true); act.appendChild(btn);
        }
        box.appendChild(row);
      }
      // the photos of each analysis (front and profile), small, next to its name
      try {
        const rutas = orders.flatMap(o => ["frente", "perfil_izq"].map(k => `${user.id}/${o.id}/${k}.jpg`));
        sb.storage.from("fotos").createSignedUrls(rutas, 3600).then(({ data }) => {
          (data || []).forEach((x, i) => {
            if (!x || !x.signedUrl) return;
            const id = rutas[i].split("/")[1], caja = box.querySelector(`.order[data-order="${id}"] .order-fotos`);
            if (!caja) return;
            const im = new Image(); im.alt = ""; im.loading = "lazy"; im.src = x.signedUrl; caja.appendChild(im);
            // the thumbnail shows the face, not the whole photo
            const o = orders.find(q => q.id === id), m = o && o.medidas, perfil = rutas[i].endsWith("perfil_izq.jpg");
            const ref = m && (perfil ? m.perfil : m);
            if (ref && ref.caja && ref.ancho) recorteCara(x.signedUrl, ref.caja, ref.ancho, perfil).then(u => { if (u) { im.src = u; pildoraAnalisis(); } });
          });
        }, () => {});
      } catch (e) {}
      // the list folds to the analysis that is open, with a toggle for the others
      plegarLista();
      const pagado = (qid0 => (qid0 && orders.find(o => o.id === qid0 && (o.status === "pagado" || o.status === "listo"))))(new URLSearchParams(location.search).get("id"))
        || orders.find(o => o.status === "pagado" || o.status === "listo");
      // Beta 2: an unpaid analysis from the new onboarding opens as a preview (the one in ?id=, or the newest)
      const qid = new URLSearchParams(location.search).get("id");
      const esPrevia = o => o.status === "borrador" && o.medidas && o.medidas.beta2;
      const previa = (qid && orders.find(o => o.id === qid && esPrevia(o))) || (!pagado ? orders.find(esPrevia) : null);
      if (previa) { vistaPrevia(previa); return; }
      if (pagado) { marcaInicio(); abrir(pagado, false); }
      if (pagado && new URLSearchParams(location.search).get("suscripcion") === "ok") {
        history.replaceState({ rsT: "inicio" }, "", "/panel");
        setTimeout(() => { irA("progreso"); msg($("#subMsg"), "Listo, tu seguimiento mensual está activo. Ya puedes hacer tu escaneo de este mes.", "ok"); }, 300);
      }
    })();

    // ---- Beta 2: preview of an unpaid analysis (Resumen en vista previa) and the upgrade screens
    let vpOrder = null;
    // preview tabs: Resumen and Análisis (front harmony) are open
    // the Simular sales page: a drawn profile (not a real person) before and after, with a divider that sweeps until touched
    const SIM_DEMOS = [
      { n: "Genioplastia", tipo: "Cirugía", mov: [["Avance", "+6.0 mm"], ["Vertical", "+1.0 mm"]], arm: [6.42, 6.91], per: [5.88, 6.86],
        med: [["Ángulo Z", "70.4°", "78.6°"], ["Convexidad facial", "165.9°", "171.2°"], ["Ángulo mentolabial", "136°", "124°"], ["Labio inferior a la línea E", "5.1 mm", "3.2 mm"]],
        antes: { ch: 0, hump: 0, tip: 0 }, despues: { ch: 13, hump: 0, tip: 0 } },
      { n: "Rinoplastia", tipo: "Cirugía", mov: [["Giba del dorso", "−2.5 mm"], ["Rotación de la punta", "+4°"]], arm: [6.42, 6.70], per: [5.88, 6.40],
        med: [["Ángulo nasofrontal", "128°", "134°"], ["Ángulo nasolabial", "92°", "101°"], ["Proyección nasal", "0.71", "0.66"], ["Ángulo nasofacial", "39°", "35°"]],
        antes: { ch: 6, hump: 9, tip: 0 }, despues: { ch: 6, hump: 0, tip: 5 } },
    ];
    const perfilD = ({ ch, hump, tip }) => `M120,40 C190,10 270,20 300,70 C315,100 318,140 312,170 C310,185 314,192 318,198 C${326 + hump * .3},212 ${334 + hump},${222 - hump * .2} ${338 + hump * .6},234 L${354 - tip * .4},${262 - tip} C${358 - tip * .3},${268 - tip} ${352 - tip * .2},276 340,278 C334,280 330,284 332,290 C338,296 344,302 342,310 C338,316 330,318 332,322 C340,328 340,338 334,344 C326,350 ${322 + ch * .4},356 ${326 + ch * .6},364 C${334 + ch},378 ${334 + ch},398 ${318 + ch * .8},410 C${300 + ch * .5},420 270,424 250,432 C240,440 236,470 238,500 L60,500 C70,440 60,380 70,330 C40,300 40,250 60,200 C60,120 80,60 120,40 Z`;
    let simDemo = null;
    function demoSim() {
      if (!simDemo) {
        simDemo = { i: 0, auto: !matchMedia("(prefers-reduced-motion: reduce)").matches, t0: performance.now() };
        const r = $("#vpsR"), pon = v => { $("#vpsDesp").style.clipPath = `inset(0 0 0 ${v}%)`; $("#vpsLinea").style.left = v + "%"; };
        simDemo.pon = pon;
        r.addEventListener("input", () => { simDemo.auto = false; pon(+r.value); });
        $$("#vpSim [data-vps]").forEach(b => b.addEventListener("click", () => { simDemo.i = +b.dataset.vps; $$("#vpSim [data-vps]").forEach(x => x.classList.toggle("on", x === b)); pintarDemoSim(); }));
        const paso = now => { if (simDemo.auto && !$("#vpSim").hidden) { const v = 50 + 32 * Math.sin((now - simDemo.t0) / 1100); r.value = v; pon(v); } requestAnimationFrame(paso); };
        requestAnimationFrame(paso); pon(50);
      }
      pintarDemoSim();
    }
    function pintarDemoSim() {
      const d = SIM_DEMOS[simDemo.i], f2 = v => v.toFixed(1), sube = (a, b) => `+${(+b.toFixed(1) - +a.toFixed(1)).toFixed(1)}`;
      { const k = ["g", "r"][simDemo.i] || "g"; $("#vpsAntesImg").src = `/assets/img/sim-demo/${k}-antes.jpg`; $("#vpsDespImg").src = `/assets/img/sim-demo/${k}-desp.jpg`; }
      $("#vpsPanel").innerHTML = `<div class="vps-b"><p class="vps-k">Tratamiento</p><h3>${esc(d.n)}</h3><p class="hint">${esc(d.tipo)}</p><div class="vps-movs">${d.mov.map(([n, v]) => `<div class="vps-mov"><span>${esc(n)}</span><b>${esc(v)}</b></div>`).join("")}</div></div>
        <div class="vps-b vps-b2"><p class="label">Armonía</p><p class="vps-sc"><span>${f2(d.arm[0])}</span> → <b>${f2(d.arm[1])}</b><em>${sube(...d.arm)}</em></p><p class="hint">Perfil ${f2(d.per[0])} → ${f2(d.per[1])} <b class="vps-ok">${sube(...d.per)}</b></p></div>
        <p class="vps-b vps-corto"><span aria-hidden="true">✓</span> <b>${d.med.length} medidas</b> pasan a su rango ideal</p>
        <div class="vps-b vps-largo"><p class="label">Medidas que se mueven</p>${d.med.map(([n, a, b]) => `<div class="vps-m"><span>${esc(n)}</span><span class="mono"><s>${esc(a)}</s> → <b>${esc(b)}</b></span><i>Ideal</i></div>`).join("")}</div>`;
    }
    // the Resalta GPT sales page: the first answer uses the person's real weakest front measure (they already see it
    // for free); the other modes are fixed examples and say so
    let gptModo = null;
    function demoGpt() {
      if (gptModo == null) { gptModo = 0; $$("#vpGpt [data-vpg]").forEach(b => b.addEventListener("click", () => { gptModo = +b.dataset.vpg; $$("#vpGpt [data-vpg]").forEach(x => x.classList.toggle("on", x === b)); pintarGpt(); })); }
      pintarGpt();
    }
    function pintarGpt() {
      const b2 = vpOrder && vpOrder.medidas && vpOrder.medidas.beta2;
      const m = ((b2 && b2.frente) || []).filter(x => x.valor != null && typeof x.puntaje === "number").sort((a, b) => a.puntaje - b.puntaje)[0];
      const yo = q => `<div class="vpg-yo"><p>${esc(q)}</p></div>`, ia = h => `<div class="vpg-ia"><span class="vpg-logo" aria-hidden="true">✦</span><div>${h}</div></div>`;
      const col = p => p < 5 ? "rojo" : p < 7 ? "ambar" : "verde", mujer = b2 && b2.sexo === "mujer";
      const fr = ((b2 && b2.frente) || []).filter(x => typeof x.puntaje === "number"), bien = fr.filter(x => x.puntaje >= 7).length;
      const ej = '<span class="vpg-ej">Ejemplo</span>';
      let chat, modo;
      // one question, one short answer and one picture per tab. The questions are the ones customers ask (Dec 2026)
      if (gptModo === 0) {
        modo = "Con tus medidas";
        const bueno = bien ? ` Lo demás va bien: <b>${bien} de tus ${fr.length}</b> medidas de frente ya están donde deben.` : "";
        chat = yo("¿Qué es lo que más me resta?") + ia(m ? `<p>${m.puntaje < 7 ? `<b>${esc(m.defecto || m.nombre)}</b>.` : `De frente, nada te resta mucho. Lo más bajo es <b>${esc(m.nombre.toLowerCase())}</b>.`}${bueno}</p>
            <div class="vpg-card"><span>${esc(m.nombre)}</span><b class="${col(m.puntaje)}">${m.puntaje.toFixed(1)}<small>/10</small></b></div>` : "<p>Reviso tus medidas de frente y de perfil y te digo cuál te baja más, en palabras sencillas.</p>");
      } else if (gptModo === 1) {
        modo = "Modo simular";
        chat = yo("¿Cómo me vería con la mandíbula más marcada?") + ia(`<p>Así se vería: ${ej}</p>
          <div class="vpg-ad"><figure><img src="/assets/img/sim-demo/m-antes.jpg" alt="Perfil de un modelo, antes" width="480" height="600"><figcaption>Hoy</figcaption></figure><figure><img src="/assets/img/sim-demo/m-desp.jpg" alt="El mismo perfil con la mandíbula más marcada" width="480" height="600"><figcaption>Más marcada</figcaption></figure></div>`);
      } else {
        modo = "Modo plan";
        chat = yo("¿Qué es lo primero que debo trabajar?") + ia(`<p>Empieza por lo fácil, sin cirugía: ${ej}</p>
          <ol class="vpg-pl"><li><span>${mujer ? "Corte y color" : "Corte y barba"}</span><em>+0.3</em></li><li><span>Rutina de piel</span><em>+0.2</em></li><li><span>Forma de cejas</span><em>+0.1</em></li></ol><p class="vpg-tot">Calificación <b>6.2 → 6.8</b></p>`);
      }
      $("#vpgModo").textContent = modo; $("#vpgChat").innerHTML = chat;
    }
    // the Plan sales page, built from this person's analysis: their photo, what takes points away from them (front
    // names shown, profile ones locked), and their steps by level with the titles and gains blurred
    // the walkthrough videos of the sales pages load and play only while they are on screen
    let vidObs = null;
    function videosVP() {
      if (!("IntersectionObserver" in window)) return;
      vidObs = vidObs || new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { if (!v.src && v.dataset.src) v.src = matchMedia("(max-width:640px)").matches && v.dataset.srcMovil || v.dataset.src; v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.25 });
      $$("#vp video[data-src]").forEach(v => { if (matchMedia("(max-width:640px)").matches && v.dataset.posterMovil) { v.poster = v.dataset.posterMovil; v.closest(".vpl-demo").classList.add("movil"); } vidObs.observe(v); });
    }
    // "Hoy" and "Potencial" on the population curve (same mean and deviation as the general score in armonia.js).
    // The two positions are the same for everyone and the caption says so: the real ones are part of the paid analysis.
    function curvaPlan() {
      const W = 360, x = v => 16 + (v - 2) / 8 * (W - 32), g = v => Math.exp(-((v - 6) ** 2) / 2.9), y = v => 178 - g(v) * 122;
      const tramo = (a, b) => { let d = ""; for (let k = 0; k <= 60; k++) { const v = a + (b - a) * k / 60; d += (k ? "L" : "M") + x(v).toFixed(1) + "," + y(v).toFixed(1); } return d; };
      const h = 6.5, p = 8.3, toda = tramo(2, 10), sube = tramo(h, p), base = `L${x(p).toFixed(1)},178L${x(h).toFixed(1)},178Z`;
      const candado = (cx, cy) => `<g transform="translate(${cx} ${cy})" class="cp-cand"><path d="M2,5V3.4a2.6,2.6 0 0 1 5.2,0V5"/><rect x=".6" y="5" width="8" height="6.2" rx="1.6"/></g>`;
      return `<svg class="cp" viewBox="0 0 ${W} 222" role="img" aria-label="Curva de la población con tu lugar hoy y tu potencial, bloqueados">
              <defs><linearGradient id="cpA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#DDE4EA"/><stop offset="1" stop-color="#DDE4EA" stop-opacity=".15"/></linearGradient><linearGradient id="cpB" x1="0" x2="1"><stop offset="0" stop-color="#9DBFE6" stop-opacity=".55"/><stop offset="1" stop-color="#4F82BC" stop-opacity=".8"/></linearGradient></defs>
              <path d="${toda}L${x(10)},178L${x(2)},178Z" fill="url(#cpA)"/><path class="cp-zona" d="${sube}${base}" fill="url(#cpB)"/>
              <path class="cp-l" d="${toda}"/><line class="cp-eje" x1="16" x2="${W - 16}" y1="178" y2="178"/>
              <line class="cp-prom" x1="${x(6)}" x2="${x(6)}" y1="${y(6) + 6}" y2="178"/>
              <path class="cp-sube" pathLength="1" d="${sube}"/>
              <circle class="cp-hoy" cx="${x(h)}" cy="${y(h)}" r="6"/><circle class="cp-pot" cx="${x(p)}" cy="${y(p)}" r="7"/>
              <g><rect class="cp-r1" x="${x(h) - 14}" y="${y(h) - 42}" width="66" height="27" rx="13.5"/><text x="${x(h) - 1}" y="${y(h) - 24}">Hoy</text>${candado(x(h) + 32, y(h) - 35)}</g>
              <g class="cp-tp"><rect class="cp-r2" x="${x(p) - 22}" y="${y(p) - 44}" width="100" height="27" rx="13.5"/><text x="${x(p) - 10}" y="${y(p) - 26}">Potencial</text>${candado(x(p) + 58, y(p) - 37)}</g>
              ${[2, 4, 6, 8, 10].map(v => `<text class="cp-n" x="${x(v)}" y="196" text-anchor="middle">${v}</text>`).join("")}<text class="cp-n" x="${x(6)}" y="213" text-anchor="middle">Promedio</text>
            </svg><p class="cp-nota">Posiciones de ejemplo. Las tuyas se ven al desbloquear tu plan.</p>`;
    }
    let cpObs = null;
    function planVP() {
      videosVP();
      const b2 = vpOrder && vpOrder.medidas && vpOrder.medidas.beta2; if (!b2) return;
      const todas = [...(b2.frente || []), ...(b2.perfil || [])].filter(m => m.valor != null && typeof m.puntaje === "number");
      const malas = todas.filter(m => m.puntaje < 7).sort((a, b) => a.puntaje - b.puntaje);
      const foto = ($("#appAn img") || $(".order.actual .order-fotos img") || {}).src || "";
      const nom = m => m.vista === "frente" ? esc(m.defecto || m.nombre) : '<span class="borroso">Medida de tu perfil</span>';
      const sev = m => m.puntaje < 3 ? ["Severo", "sev"] : m.puntaje < 5 ? ["Moderado", "mod"] : ["Leve", "lev"];
      $("#vplSub").textContent = `Ya lo calculamos con tus ${todas.length} medidas: cada paso con su precio, en orden y con cuánto te sube.`;
      // the problems spread over the three levels, worst first
      const reparto = [[], [], []]; malas.forEach((m, i) => reparto[i % 3].push(m));
      const NIV = [["Básico", "ok", "Arreglo, hábitos y lo que puedes hacer desde casa"], ["Sin cirugía", "azul", "Tratamientos, rellenos y bótox"], ["Cirugía", "sev", "Lo que se suele considerar al final"]];
      const LUG = ["Paso que se desbloquea con tu plan", "Acción pensada para tu cara", "Tratamiento para tu zona más débil"];
      $("#vplTuyo").innerHTML = `
        <div class="vpl-demo vplt-demo">
          <div class="vpl-bar"><i></i><i></i><i></i><span>resalta.co / plan · tu plan</span></div>
          <div class="vplt-in">
            <div class="vplt-yo">${foto ? `<span class="vplt-foto" style="background-image:url('${esc(foto)}')"></span>` : ""}<div><p class="label">Tu plan</p><b>${malas.length} cosas que te restan, en orden</b><small>${todas.length} medidas de frente y perfil</small></div></div>
            <div class="vpl-nums" data-rl-par>
              <div><p class="label">Hoy</p><b class="vpl-n mono borroso">•••</b><small>Tu calificación general</small></div>
              <div><p class="label">⚡ Tu potencial</p><b class="vpl-n vpl-n2 mono borroso">•••</b><small>Lo máximo alcanzable</small></div>
            </div>
            ${curvaPlan()}
            <div class="vpl-pie"><span><b>${malas.length}</b> ${malas.length === 1 ? "cosa" : "cosas"} que corrige</span><span><b>3</b> niveles, de lo fácil a lo quirúrgico</span><span><b>${todas.length}</b> medidas usadas</span></div>
          </div>
        </div>
        <div class="vplt-lin">
          <div class="vplt-lh"><h3>Tu línea de tiempo</h3><p class="hint">Primero lo sencillo, la cirugía al final.</p></div>
          ${NIV.map(([n, c, d], k) => `<div class="vplt-niv"><span class="vt-tag ${c === "azul" ? "az" : c}">${n}</span><span class="hint">${d}</span></div>
            <div class="vplt-paso" data-vp-lock><span class="vt-i">${k + 1}</span><div class="vplt-pc"><b class="borroso">${LUG[k]}</b>${reparto[k].length ? `<p class="vplt-cor">Corrige: ${reparto[k].slice(0, 3).map(m => `<span class="vplt-chip ${sev(m)[1]}">${nom(m)}</span>`).join("")}</p>` : ""}</div><span class="mono borroso vt-p">•••</span><i class="vt-cand" aria-hidden="true">🔒</i></div>`).join("")}
          <button type="button" class="vt-mas no" data-vp-lock>Ver tu plan completo ⌄</button>
        </div>`;
      const cp = $("#vplTuyo .cp"); // it draws itself once, from today to the potential, when it comes into view
      if (!("IntersectionObserver" in window)) cp.classList.add("ver");
      else { if (cpObs) cpObs.disconnect(); cpObs = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { cp.classList.add("ver"); cpObs.disconnect(); } }, { threshold: 0.6 }); cpObs.observe(cp); }
    }
    let vpAnMontado = null;
    // The browser's back button inside the dashboard: it closes the pricing popup first, then goes back through the
    // tabs, and only leaves the dashboard from the first one. Each entry keeps its tab (rsT) and if the popup was open (rsM).
    let tabAct = "inicio", volviendo = false;
    const marcaTab = t => { if (t === tabAct) return; tabAct = t; if (!volviendo) history.pushState({ rsT: t }, ""); };
    const marcaInicio = () => { tabAct = "inicio"; document.documentElement.dataset.tab = "inicio"; history.replaceState({ rsT: "inicio" }, ""); };
    addEventListener("popstate", e => {
      const st = e.state || {}, m = $("#vpm");
      if (!m.hidden) { if (!st.rsM) ocultarMejora(); return; }
      if (st.rsM) { history.back(); return; } // forward into a popup that was closed: stay where they were
      const t = st.rsT || "inicio"; if (t === tabAct) return;
      volviendo = true;
      try { if (t.startsWith("cta-")) { verCta(t.slice(4)); return; } quitarCta(); if ($("#reportArea").hidden && !vpOrder) { tabAct = t; return; } if (!$("#reportArea").hidden) irA(t); else if (vpOrder) vpTab(t); } finally { volviendo = false; }
    });
    // ---- the account pages (Mi cuenta, Mi plan y pagos, Ayuda), opened from the circle with the initial
    const quitarCta = () => { document.documentElement.classList.remove("con-cta"); $$(".mca").forEach(x => { x.hidden = true; }); };
    function verCta(t) {
      const sec = $("#cta-" + t); if (!sec) return;
      marcaTab("cta-" + t); document.documentElement.classList.add("con-cta");
      $$(".mca").forEach(x => { x.hidden = x !== sec; });
      $$("#appTabs [data-t]").forEach(b => b.classList.remove("on"));
      scrollTo({ top: 0, behavior: "instant" });
      if (t === "cuenta") { $("#ctaNombre").textContent = $("#who").textContent; $("#ctaCorreo").textContent = (user && user.email) || "–"; }
      if (t === "pagos") pintarPagos();
    }
    async function pintarPagos() {
      const pag = todos.filter(o => o.status === "pagado" || o.status === "listo"), box = $("#ctaPagos");
      const nom = o => o.origen === "suscripcion" ? "Escaneo de tu seguimiento" : o.origen === "plan_completo" ? "Análisis incluido en tu Plan Completo" : (C.PLAN_NAMES || {})[o.tier] || "Análisis Resalta";
      const plan = pag.some(o => o.tier === "hard") ? "hard" : pag.length ? "soft" : "";
      box.innerHTML = `<div class="card"><p class="label">Tu plan</p><h3 class="mca-h">${plan ? esc((C.PLAN_NAMES || {})[plan]) : "Vista previa gratis"}</h3>
          <p class="hint">${plan ? "Pago único. Tus análisis se quedan en tu cuenta para siempre." : "Todavía no compras un plan. Ya puedes ver tu armonía de frente."}</p>${!plan && vpOrder ? '<button type="button" class="btn btn-primary" data-vp-lock>Ver planes</button>' : ""}</div>
        <div class="card"><p class="label">Tus compras</p>${pag.length ? `<ul class="mca-l">${pag.map(o => `<li><span><b>${esc(nom(o))}</b><small>${esc(fecha(o.paid_at || o.created_at))}</small></span><i class="vt-tag ok">${o.origen === "suscripcion" || o.origen === "plan_completo" ? "Incluido" : "Pagado"}</i></li>`).join("")}</ul><p class="hint">¿Necesitas un comprobante? Escríbenos a <a href="mailto:contacto@resalta.co">contacto@resalta.co</a>.</p>` : '<p class="hint">Aquí van a aparecer tus compras.</p>'}</div>
        <div id="ctaSub"></div>`;
      if (!pag.length) return;
      let st = null; try { st = await fnCall("suscripcion", { accion: "estado" }); } catch (e) {}
      const d = $("#ctaSub"); if (!d) return;
      const fin = st && st.periodo_fin ? fecha(st.periodo_fin) : "";
      d.innerHTML = `<div class="card"><p class="label">Seguimiento mensual</p><p class="hint">${!st ? "No pudimos cargar tu seguimiento. Inténtalo de nuevo en un momento." : st.activa ? (st.cancela ? `Lo cancelaste. Termina el ${esc(fin)} y no se te vuelve a cobrar.` : `Está activo.${fin ? ` ${st.prueba ? "Tu primer cobro es" : "Se renueva"} el ${esc(fin)}.` : ""}`) : "No lo tienes activo."}</p>${st ? `<button type="button" class="btn btn-ghost" id="ctaSubIr">${st.activa ? "Administrar mi seguimiento" : "Conocer el seguimiento"}</button>` : ""}</div>`;
      const ir = $("#ctaSubIr"); if (ir) ir.onclick = () => irA("progreso");
    }
    $$("[data-cta-volver]").forEach(b => b.addEventListener("click", () => history.back()));
    $("#ctaClave").addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target, m = $("#ctaClaveMsg"), b = f.querySelector("button"), p = f.clave.value; clearMsg(m);
      if (p.length < 8) return msg(m, "La contraseña debe tener al menos 8 caracteres.");
      b.disabled = true;
      const { error } = await sb.auth.updateUser({ password: p, data: { sin_clave: false } });
      b.disabled = false;
      if (error) return msg(m, errES(error));
      f.reset(); msg(m, "Listo. Tu contraseña cambió.", "ok");
    });
    function vpTab(t) {
      marcaTab(t); quitarCta(); document.documentElement.dataset.tab = t;
      if (t === "analisis" && vpOrder && !vpAnMontado) vpAnMontado = import("/assets/js/panel2.js?v=75").then(async m => { await m.montarPrevia({ o: vpOrder, sb, user, fecha: fecha(vpOrder.created_at), box: $("#p2AnVP") }); return m; }).catch(e => { console.warn("previa analisis", e); vpAnMontado = null; });
      $("#vpRes").hidden = t !== "inicio"; $("#vpAn").hidden = t !== "analisis"; $("#vpPlan").hidden = t !== "plan"; $("#vpSim").hidden = t !== "simular"; $("#vpGpt").hidden = t !== "chat"; if (t === "simular") demoSim(); if (t === "chat") demoGpt(); if (t === "plan") planVP();
      $$("#vp [data-vp-tab]").forEach(b => { if (b.closest(".vp-tabs")) b.classList.toggle("on", b.dataset.vpTab === t); });
      $$("#appTabs [data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === t));
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (["analisis", "plan", "simular", "chat"].includes(t)) registrar("vista_previa_" + t, {});
    }
    async function vistaPrevia(o) {
      vpOrder = o; marcaInicio();
      document.documentElement.classList.add("con-reporte", "con-previa");
      $$("#orders .order").forEach(r => r.classList.toggle("actual", r.dataset.order === o.id)); pildoraAnalisis();
      $$("#appTabs [data-t]").forEach(b => { if (b.dataset.t !== "inicio" && b.dataset.t !== "analisis" && !b.querySelector(".lk")) b.insertAdjacentHTML("beforeend", ' <span class="lk" aria-hidden="true">🔒</span>'); });
      fijarNivel(o.answers || {}, o.id);
      const b2 = o.medidas.beta2, rs = b2.resumen || {};
      $("#vp").hidden = false; 
      $("#vpFecha").textContent = "Vista previa · " + fecha(o.created_at);
      const f = rs.frente;
      $("#vpArm").textContent = f == null ? "–" : f.toFixed(1);
      const pc = rs.percentil_frente;
      $("#vpPct").textContent = pc ? `Mejor que el ${Math.max(1, Math.min(99, 100 - pc.top))}% de la gente` : "";
      $("#vpArmN").textContent = f == null ? "" : `${rs.medidas_frente} proporciones y ángulos de tu cara · ${C_ETIQ(f)}`;
      curva(f);
      // two open measures, from the same front list they see when they tap in: their best one and their lowest one
      const fr = (b2.frente || []).filter(m => m.valor != null && typeof m.puntaje === "number").sort((p, q) => p.puntaje - q.puntaje);
      const uni = m => m.unidad === "°" || m.unidad === "%" ? m.unidad : m.unidad ? " " + m.unidad : "", n2 = v => String(+(+v).toFixed(2));
      const et = m => m.puntaje >= 9.5 ? ["Ideal", "ok"] : m.puntaje >= 7 ? ["Bien", "ok"] : m.puntaje >= 5 ? ["Leve", "lev"] : m.puntaje >= 3 ? ["Moderado", "mod"] : ["Severo", "sev"];
      const filas = fr.length > 1 ? [fr[fr.length - 1], fr[0]] : fr;
      $("#vpMedidas").innerHTML = filas.map(m => `<div class="vp-m"><div><b>${esc(m.nombre)}</b><small>Ideal: ${n2(m.ideal[0])} a ${n2(m.ideal[1])}${uni(m)}</small></div><span class="mono">${n2(m.valor)}${uni(m)}</span><i class="vt-tag ${et(m)[1]}">${et(m)[0]}</i></div>`).join("")
        + [1, 2, 3].map(() => '<div class="vp-m lock"><div><b class="borroso">Medida que se desbloquea</b><small>Rango ideal</small></div><span class="mono borroso">•••</span><i>🔒</i></div>').join("");
      // the free analysis: every front harmony measure, worst first; the profile and the other pillars stay locked
      $("#vpMas").textContent = fr.length ? `Ver tus ${fr.length} medidas de frente →` : "Ver tu análisis →";
      // teasers like FaceIQ: strengths, what takes points away and the plan, with the top rows blurred and locked.
      // Blurred rows carry placeholder text, never the real names, so nothing leaks from the page source.
      {
        const todas = [...(b2.frente || []), ...(b2.perfil || [])].filter(m => m.valor != null && typeof m.puntaje === "number");
        const buenas = todas.filter(m => m.puntaje >= 7).sort((p, q) => q.puntaje - p.puntaje), malas = todas.filter(m => m.puntaje < 7).sort((p, q) => p.puntaje - q.puntaje);
        const tabs = `<div class="vt-tabs"><button type="button" class="on">Armonía</button>${["Angularidad", "Dimorfismo", "Rasgos"].map(n => `<button type="button" data-vp-pil="${n.toLowerCase()}">${n} <span class="lk" aria-hidden="true">🔒</span></button>`).join("")}</div>`;
        const oculto = ["Proporción que se desbloquea", "Ángulo que se desbloquea", "Medida de tu perfil"];
        const fila = (m, i, buena) => {
          const vis = i === 2 && m.vista === "frente", tag = buena ? (m.puntaje >= 9.5 ? ["Ideal", "ok"] : ["Bien", "ok"]) : m.puntaje < 3 ? ["Severo", "sev"] : m.puntaje < 5 ? ["Moderado", "mod"] : ["Leve", "lev"];
          return `<div class="vt-f${vis ? "" : " vt-lock"}"${vis ? "" : " data-vp-lock"}><span class="vt-tag ${tag[1]}">${tag[0]}</span><b class="${vis ? "" : "borroso"}">${vis ? esc(buena ? m.nombre : (m.defecto || m.nombre)) : oculto[i % 3]}</b>${vis ? "" : '<i class="vt-cand" aria-hidden="true">🔒</i>'}<span class="mono vt-p ${buena ? "ok" : "no"}">${m.puntaje.toFixed(1)}</span></div>`;
        };
        // the third row shows a real front measure; the first two stay locked
        const tres = xs => { const fr = xs.find((m, i) => i >= 2 && m.vista === "frente"); const top = xs.filter(m => m !== fr).slice(0, 2); return fr ? [...top, fr] : xs.slice(0, 3); };
        const caja = (t, xs, buena, txt) => xs.length ? `<section class="card vt"><div class="vt-h"><h3>${t}</h3><button type="button" class="btn btn-primary vt-b" data-vp-lock>🔒 ${txt}</button></div>${tabs}<div class="vt-l">${tres(xs).map((m, i) => fila(m, i, buena)).join("")}</div>${xs.length > 3 ? `<button type="button" class="vt-mas ${buena ? "ok" : "no"}" data-vp-lock>Ver ${xs.length - 3} más ⌄</button>` : ""}</section>` : "";
        const PASOS = [["Básico", "Cambio de arreglo para la forma de tu cara"], ["Sin cirugía", "Tratamiento para la zona que más te resta"], ["Cirugía", "Procedimiento que se suele considerar en tu caso"]];
        const plan = `<section class="card vt"><div class="vt-h"><div><h3>Tu plan</h3><p class="hint">Tus pasos en orden, con lo que te sube cada uno.</p></div></div>
          <ol class="vt-pasos">${PASOS.map(([n, x], i) => `<li data-vp-lock><span class="vt-i">${i + 1}</span><span class="vt-tag ${i === 2 ? "sev" : "ok"}">${n}</span><b class="borroso">${x}</b><span class="mono borroso vt-p">•••</span></li>`).join("")}</ol><button type="button" class="btn btn-primary vt-fin" data-vp-tab="plan">🔒 Ver tu plan</button></section>`;
        $("#vpTeas").innerHTML = caja("Tus fortalezas", buenas, true, `Ver tus ${buenas.length} fortalezas`) + caja("Lo que puedes mejorar", malas, false, `Ver lo que te resta (${malas.length})`) + plan;
      }
      // the free analysis is the paid Análisis tab (panel2.js) with only the front harmony numbers open
      $("#vpAn").innerHTML = '<div class="p2" id="p2AnVP"></div>'; vpAnMontado = null;
      pintarFotoVP(o, b2);
      registrar("vista_previa", {});
    }
    const C_ETIQ = p => p >= 9 ? "Excepcional" : p >= 8 ? "Muy buena" : p >= 7 ? "Buena" : p >= 6 ? "Arriba del promedio" : p >= 4.5 ? "Promedio" : p >= 3 ? "Abajo del promedio" : "Baja";
    // the population curve of the harmony pillar (mean 7, deviation 1, from the spec) with their place on it
    function curva(v) {
      const W = 400, H = 130, x = t => 20 + t / 10 * (W - 40), g = t => Math.exp(-((t - 7) ** 2) / 2);
      let d = ""; for (let t = 0; t <= 10.001; t += 0.1) d += (t ? "L" : "M") + x(t).toFixed(1) + "," + (H - 26 - g(t) * 82).toFixed(1);
      const ejes = [0, 2, 4, 6, 8, 10].map(t => `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${t}</text>`).join("");
      const tu = v == null ? "" : `<line x1="${x(v)}" x2="${x(v)}" y1="14" y2="${H - 26}" class="tu"/><text x="${x(v)}" y="11" text-anchor="middle" class="tu-t">TÚ · ${v.toFixed(1)}</text>`;
      $("#vpCurva").innerHTML = `<path d="${d}" class="c"/><path d="${d}L${x(10)},${H - 26}L${x(0)},${H - 26}Z" class="a"/>${ejes}${tu}`;
    }
    // their front photo with the thirds drawn on it (the photo is private: a short-lived signed link)
    async function pintarFotoVP(o, b2) {
      const cv = $("#vpCanvas"); if (!cv || !b2.puntos) return;
      try {
        const { data } = await sb.storage.from("fotos").createSignedUrl(`${user.id}/${o.id}/frente.jpg`, 600);
        if (!data) return;
        const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = data.signedUrl; });
        const P = i => ({ x: b2.puntos[i][0], y: b2.puntos[i][1] });
        const xs = b2.puntos.map(q => q[0]), ys = b2.puntos.map(q => q[1]);
        const top = Math.min(...ys), alto = Math.max(...ys) - top;
        const x0 = Math.max(0, Math.min(...xs) - 0.25 * (Math.max(...xs) - Math.min(...xs))), x1 = Math.min(img.width, Math.max(...xs) + 0.25 * (Math.max(...xs) - Math.min(...xs)));
        const y0 = Math.max(0, top - 0.5 * alto), y1 = Math.min(img.height, Math.max(...ys) + 0.2 * alto);
        const k = Math.min(2, 640 / (x1 - x0)); cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
        const c = cv.getContext("2d"); c.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height);
        const T = p => [(p.x - x0) * k, (p.y - y0) * k];
        c.lineWidth = Math.max(1.5, cv.width / 320); c.strokeStyle = "#34e07a"; c.fillStyle = "#34e07a";
        const linea = (p, q) => { c.beginPath(); c.moveTo(...T(p)); c.lineTo(...T(q)); c.stroke(); };
        const izq = Math.min(...xs), der = Math.max(...xs);
        const hor = y => linea({ x: izq, y }, { x: der, y });
        if (b2.Tr) hor(b2.Tr.y);
        hor((P(52).y + P(282).y) / 2); hor(P(2).y); hor(P(152).y);
        c.setLineDash([6, 6]); linea(P(10), P(152)); c.setLineDash([]);
        [10, 52, 282, 2, 152, 33, 263, 61, 291].forEach(i => { const [x, y] = T(P(i)); c.beginPath(); c.arc(x, y, Math.max(2.5, cv.width / 160), 0, 7); c.fill(); });
      } catch (e) { console.warn("vp foto", e); }
    }
    // Mejorar plan: what each plan includes, then the plans and Stripe
    function abrirMejora(paso) {
      const m = $("#vpm"); planMovil("hard"); if (m.hidden) history.pushState({ rsT: tabAct, rsM: 1 }, "");
      m.hidden = false; document.body.style.overflow = "hidden"; m.querySelector(".vpm-box").scrollTop = 0;
      // the person's own face and free score at the top: it is their analysis that is waiting
      const b2 = vpOrder && vpOrder.medidas && vpOrder.medidas.beta2, f = b2 && b2.resumen && b2.resumen.frente;
      $("#vpmYoT").textContent = f != null ? `Armonía de frente ${f.toFixed(1)} · tu calificación general y tu plan te esperan` : "Tu calificación general y tu plan te esperan";
      const src = ($("#appAn img") || $(".order.actual .order-fotos img") || {}).src;
      if (src) ["#vpmFoto", "#vmFoto"].forEach(x => { $(x).style.backgroundImage = `url("${src}")`; });
      $("#vmFoto").hidden = !src;
      $("#vmPago").textContent = `Un solo pago${SUFIJO ? " en " + SUFIJO : ""}, con tarjeta${moneda === "MXN" ? " u OXXO" : ""}`;
      clearMsg($("#vmMsg")); clearMsg($("#vpmMsg"));
      $("#vpmOxxo").hidden = moneda !== "MXN";
      registrar("mejorar_plan", { paso: paso || 1 });
    }
    // the phone version: tapping a plan marks it, shows what it includes and sets what the button charges
    function planMovil(t) {
      $$("#vpm [data-vm]").forEach(b => { const on = b.dataset.vm === t; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      $$("#vpm [data-vm-li]").forEach(u => { u.hidden = u.dataset.vmLi !== t; });
      $("#vmCta").dataset.vpmPagar = t;
    }
    function ocultarMejora() { $("#vpm").hidden = true; document.body.style.overflow = ""; }
    function cerrarMejora() { ocultarMejora(); if ((history.state || {}).rsM) history.back(); }
    document.addEventListener("click", e => {
      if (e.target.closest("[data-vp-lock]")) { e.preventDefault(); abrirMejora(1); return; }
      const vp = e.target.closest("[data-vp-pil]"); if (vp) { e.preventDefault(); vpTab("analisis"); if (vpAnMontado) vpAnMontado.then(m => m && m.verPrevia(vp.dataset.vpPil)); return; }
      const vt = e.target.closest("[data-vp-tab]"); if (vt) { e.preventDefault(); vpTab(vt.dataset.vpTab); return; }
      const ir = e.target.closest("[data-vpm-ir]"); if (ir) { abrirMejora(+ir.dataset.vpmIr); return; }
      if (e.target.closest("[data-vpm-cerrar]") || e.target.id === "vpmX" || e.target.id === "vpm") { cerrarMejora(); return; }
      const vm = e.target.closest("[data-vm]"); if (vm) { planMovil(vm.dataset.vm); return; }
      const pg = e.target.closest("[data-vpm-pagar]"); if (pg) pagarPlan(pg);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#vpm").hidden) cerrarMejora(); });
    async function pagarPlan(b) {
      const tier = b.dataset.vpmPagar, m = b.id === "vmCta" ? $("#vmMsg") : b.closest("#vpm") ? $("#vpmMsg") : (b.closest(".vpl-precio") || document).querySelector("[data-pago-msg]") || $("#vpmMsg"); // the message shows next to the button that was pressed clearMsg(m);
      if (!vpOrder) return;
      track("begin_checkout", { currency: moneda, value: precio(tier), items: [{ item_id: tier, item_name: (C.PLAN_NAMES || {})[tier] }] });
      const txt = b.textContent; b.disabled = true; b.textContent = "Abriendo el pago…";
      // back from Stripe, iPhone shows this page as it was left: the button has to work again
      addEventListener("pageshow", e => { if (e.persisted) { b.disabled = false; b.textContent = txt; } }, { once: true });
      try {
        const fbclid = new URLSearchParams(location.search).get("fbclid");
        const { url } = await fnCall("create-checkout", { order_id: vpOrder.id, tier, ref: getRef(), moneda, fbp: galleta("_fbp"), fbc: galleta("_fbc") || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : "") });
        location.href = url;
      } catch (e) { b.disabled = false; b.textContent = txt; msg(m, "No pudimos abrir el pago. Inténtalo de nuevo en un momento."); }
    }

    async function leerReporte(id) {
      const { data } = await sb.from("reports").select("data").eq("order_id", id).maybeSingle();
      return data ? data.data : null;
    }
    // a section saved as text instead of an object still displays
    function parsear(v) {
      if (typeof v !== "string") return v;
      const t = v.trim(); try { return JSON.parse(t); } catch (e) {}
      if (t[0] !== "{" && t[0] !== "[") return v;
      let d = 0, str = false, es = false;
      for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (str) { if (es) es = false; else if (c === "\\") es = true; else if (c === '"') str = false; continue; }
        if (c === '"') str = true; else if (c === "{" || c === "[") d++;
        else if (c === "}" || c === "]") { d--; if (!d) { try { return JSON.parse(t.slice(0, i + 1)); } catch (e) { return v; } } }
      }
      return v;
    }
    const completo = (r, o) => r && r.resumen && r.v === 2 && !(o.tier === "hard" && r.tier !== "hard");

    let abiertaO = null;
    // Inside the account the marketing links make no sense: the top bar becomes the app's bar, like FaceIQ's
    // dashboard. Logo to the panel, the sections of the analysis, the analysis you are looking at (switch from there),
    // the menu under it also has Nuevo análisis) and your initial with Mi cuenta and Cerrar sesión.
    const SECCIONES = [["inicio", "Resumen"], ["analisis", "Análisis"], ["plan", "Plan"], ["simular", "Simular"], ["chat", "Resalta GPT"]];
    function barraApp() {
      const h = $(".site-header"), nav = h && h.querySelector(".nav"); if (!nav || h.classList.contains("app")) return;
      h.classList.add("app"); document.documentElement.classList.add("con-app");
      const br = nav.querySelector(".brand"); if (br) { br.href = "/panel"; br.setAttribute("aria-label", "Resalta, tu cuenta"); }
      const tabs = document.createElement("nav"); tabs.className = "app-tabs"; tabs.id = "appTabs"; tabs.setAttribute("aria-label", "Secciones de tu análisis");
      tabs.innerHTML = SECCIONES.map(([t, n], i) => `<button type="button" data-t="${t}"${i ? "" : ' class="on"'}>${n}</button>`).join("");
      tabs.onclick = e => {
        const b = e.target.closest("[data-t]"); if (!b) return;
        if (!$("#reportArea").hidden) irA(b.dataset.t);
        else if (vpOrder) { if (["inicio", "analisis", "plan", "simular", "chat"].includes(b.dataset.t)) vpTab(b.dataset.t); else abrirMejora(1); } // preview: summary and front analysis open, the rest locked
      };
      const der = document.createElement("div"); der.className = "app-der";
      der.innerHTML = `<div class="app-w"><button type="button" class="app-an" id="appAn" hidden aria-haspopup="true"></button><div class="app-m app-an-m" id="appAnM" hidden></div></div>
        <div class="app-w"><button type="button" class="app-yo" id="appYo" aria-haspopup="true" aria-label="Tu cuenta"></button><div class="app-m app-yo-m" id="appYoM" hidden>
          <button type="button" data-yo="cuenta">Mi cuenta</button><button type="button" data-yo="pagos">Mi plan y pagos</button><button type="button" data-yo="ayuda">Ayuda</button><button type="button" data-yo="salir">Cerrar sesión</button></div></div>`;
      if (br) br.after(tabs); else nav.prepend(tabs);
      nav.appendChild(der);
      const menus = [["#appAn", "#appAnM"], ["#appYo", "#appYoM"]];
      menus.forEach(([b, m]) => $(b).addEventListener("click", e => { e.stopPropagation(); const abrirM = $(m).hidden; menus.forEach(([, mm]) => { $(mm).hidden = true; }); $(m).hidden = !abrirM; }));
      document.addEventListener("click", e => { if (!e.target.closest(".app-w")) menus.forEach(([, m]) => { $(m).hidden = true; }); });
      $("#appYoM").addEventListener("click", e => {
        const b = e.target.closest("[data-yo]"); if (!b) return; $("#appYoM").hidden = true;
        if (b.dataset.yo === "salir") $("#logout").click();
        else verCta(b.dataset.yo);
      });
      const ini = (($("#who") && $("#who").textContent) || "").trim().charAt(0).toUpperCase();
      $("#appYo").textContent = ini && ini !== "…" ? ini : "·";
    }
    // the analysis you are looking at, as a pill with its photo and score; the menu lists the others
    // a small picture of the face from a photo: the measured face box, with room for the hair and the chin
    function recorteCara(url, caja, ancho, perfil) {
      return new Promise(ok => {
        const i = new Image(); i.crossOrigin = "anonymous";
        i.onload = () => { try {
          const k = i.naturalWidth / ancho, fw = (caja.x1 - caja.x0) * k, fh = (caja.y1 - caja.y0) * k, asp = 46 / 58;
          let h = Math.max(fh * (perfil ? 1.6 : 1.8), fw * 1.25 / asp), w = h * asp;
          if (w > i.naturalWidth) { w = i.naturalWidth; h = w / asp; } if (h > i.naturalHeight) { h = i.naturalHeight; w = h * asp; }
          const cx = (caja.x0 + caja.x1) / 2 * k, cy = ((caja.y0 + caja.y1) / 2) * k - fh * 0.1;
          const x0 = Math.max(0, Math.min(i.naturalWidth - w, cx - w / 2)), y0 = Math.max(0, Math.min(i.naturalHeight - h, cy - h / 2));
          const c = document.createElement("canvas"); c.width = 138; c.height = 174;
          c.getContext("2d").drawImage(i, x0, y0, w, h, 0, 0, c.width, c.height);
          ok(c.toDataURL("image/jpeg", 0.85));
        } catch (e) { ok(null); } };
        i.onerror = () => ok(null); i.src = url;
      });
    }
    function pildoraAnalisis() {
      const b = $("#appAn"), m = $("#appAnM"); if (!b) return;
      const rows = $$("#orders .order"); if (!rows.length) { b.hidden = true; return; }
      const act = rows.find(r => r.classList.contains("actual")) || rows[0];
      const img = r => { const i = r.querySelector(".order-fotos img"); return i ? `<img src="${esc(i.src)}" alt="">` : '<i class="app-sin"></i>'; };
      const nota = r => { const x = r.querySelector(".hint.mono b"); return x ? x.textContent : ""; };
      b.hidden = false; b.innerHTML = `${img(act)}<b>${esc(nota(act) || "Tu análisis")}</b><span aria-hidden="true">⌄</span>`;
      m.innerHTML = `<p class="app-m-t">Tus análisis</p>` + rows.map(r => `<button type="button" data-ord="${esc(r.dataset.order)}"${r === act ? ' class="on"' : ""}>${img(r)}<span><b>${esc((r.querySelector(".hint") || {}).textContent || "")}</b><small>${esc([(r.querySelector(".order-info b") || {}).textContent, nota(r) && nota(r) + " / 10"].filter(Boolean).join(" · "))}</small></span></button>`).join("")
        + `<a class="app-m-nuevo" href="/analisis">＋ Nuevo análisis</a>`;
      m.onclick = e => {
        const x = e.target.closest("[data-ord]"); if (!x) return; m.hidden = true;
        const r = rows.find(y => y.dataset.order === x.dataset.ord), go = r && r.querySelector(".btn-primary, a.btn");
        if (go) go.click();
      };
      // the images may arrive after the list is drawn
      if (!b.querySelector("img") && !pildoraAnalisis._otra) { pildoraAnalisis._otra = true; setTimeout(() => { pildoraAnalisis._otra = false; pildoraAnalisis(); }, 1500); }
    }
    function plegarLista() {
      const box = $("#orders"), tg = $("#ordersTg"), rows = $$("#orders .order");
      if (!box || !tg) return;
      if (rows.length < 2) { tg.hidden = true; box.classList.remove("plegada"); return; }
      if (!box.querySelector(".order.actual")) rows[0].classList.add("actual");
      let abiertaL = false; try { abiertaL = localStorage.getItem("rs_lista_abierta") === "1"; } catch (e) {}
      box.classList.toggle("plegada", !abiertaL);
      tg.hidden = false; tg.textContent = abiertaL ? "Ocultar ⌃" : `Ver todos (${rows.length}) ⌄`;
      tg.onclick = () => { try { localStorage.setItem("rs_lista_abierta", abiertaL ? "0" : "1"); } catch (e) {} plegarLista(); };
    }
    async function abrir(o, scroll) {
      abierto = o.id; abiertaO = o;
      histChat(o.id); // start loading the chat history now, so "Preguntar" opens with it ready
      $("#reportArea").hidden = false;
      $("#repPlan").textContent = (C.PLAN_NAMES || {})[o.tier] || "Tu reporte";
      const bd = $("#p2Badge"); if (bd) { bd.textContent = (C.PLAN_NAMES || {})[o.tier] || ""; bd.hidden = !bd.textContent; }
      if ($("#ordersCard")) { $("#ordersCard").hidden = todos.length < 2; const l = $("#ordersCard .label"); if (l) l.textContent = "Tus análisis"; }
      $$("#orders .order").forEach(r => r.classList.toggle("actual", r.dataset.order === o.id)); plegarLista();
      document.documentElement.classList.add("con-reporte"); pildoraAnalisis();
      $("#repDate").textContent = fecha(o.paid_at || o.created_at);
      clearMsg($("#repMsg"));
      if (scroll) $("#reportArea").scrollIntoView({ behavior: "smooth", block: "start" });
      let r = await leerReporte(o.id);
      if (r && r.resumen && r.v === 2) await pintar(r, o);
      if (completo(r, o) && r.estado !== "generando") { esperando(false); return; }
      // the smiling photo is no longer asked for: the report is built straight away (the smile section is left out)
      generar(o);
    }

    // The smiling photo is no longer part of the onboarding. Before the first report of an order, the panel asks
    // for it once (it unlocks the smile section). Skipping it builds the report without that section.
    async function conSonrisa(o) {
      const k = "rs_sin_sonrisa_" + o.id;
      try { if (localStorage.getItem(k)) return true; } catch (e) {}
      const { data: fs } = await sb.storage.from("fotos").list(`${user.id}/${o.id}`, { limit: 50 });
      if ((fs || []).some(f => f.name === "sonrisa.jpg")) return true;
      esperando(false);
      $("#repStatus").textContent = "Un paso más"; $("#repStatus").className = "status paid";
      const m = $("#repMsg");
      msg(m, "Antes de armar tu reporte: sube una foto de frente sonriendo, natural y mostrando los dientes. Con ella sumamos la sección de tu sonrisa (dientes, encía y simetría).", "info");
      const fila = document.createElement("div"); fila.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin-top:12px";
      fila.innerHTML = '<label class="btn btn-primary" style="cursor:pointer"><span>Subir foto sonriendo</span><input type="file" accept="image/*" hidden></label><button type="button" class="btn btn-ghost">Armar mi reporte sin sonrisa</button>';
      m.appendChild(fila);
      const lab = fila.querySelector("label"), saltar = fila.querySelector("button");
      saltar.addEventListener("click", () => { try { localStorage.setItem(k, "1"); } catch (e) {} clearMsg(m); generar(o); });
      lab.querySelector("input").addEventListener("change", async ev => {
        const f = ev.target.files[0]; if (!f) return;
        lab.querySelector("span").textContent = "Subiendo…"; saltar.disabled = true;
        try {
          const img = await createImageBitmap(f), s2 = Math.min(1, 1280 / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * s2); c.height = Math.round(img.height * s2);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
          const { error } = await sb.storage.from("fotos").upload(`${user.id}/${o.id}/sonrisa.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
          if (error) throw error;
          clearMsg(m); generar(o);
        } catch (err) { lab.querySelector("span").textContent = "Subir foto sonriendo"; saltar.disabled = false; }
      });
      return false;
    }

    function esperando(si, titulo, sub) {
      $("#repWait").hidden = !si;
      $("#repStatus").textContent = si ? "Preparando" : "Listo";
      $("#repStatus").className = "status " + (si ? "paid" : "ready");
      if (titulo) $("#repWaitT").textContent = titulo;
      if (sub) $("#repWaitS").textContent = sub;
    }

    // Orders paid before the front photo was measured at upload get measured here, once.
    async function medirGuardada(o) {
      const { data: s } = await sb.storage.from("fotos").createSignedUrl(`${o.user_id || user.id}/${o.id}/frente.jpg`, 600);
      if (!s) throw new Error("sin_foto");
      const [{ analizar }, img] = await Promise.all([
        import("/assets/js/medidas.js?v=25"),
        new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = s.signedUrl; })
      ]);
      return compactar(await analizar(img, (o.answers || {}).sexo));
    }
    const cargarFoto = async (o, key) => {
      const { data: s } = await sb.storage.from("fotos").createSignedUrl(`${user.id}/${o.id}/${key}.jpg`, 3600);
      if (!s) throw new Error("sin_foto");
      return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = s.signedUrl; });
    };
    async function medirPerfilGuardado(o) {
      const { analizarPerfil } = await import("/assets/js/perfil.js?v=30");
      for (const key of ["perfil_izq", "perfil_der"]) {
        try { return { ...compactarPerfil(await analizarPerfil(await cargarFoto(o, key), (o.answers || {}).sexo)), foto: key }; } catch (e) {}
      }
      return null;
    }

    async function generar(o) {
      const id = o.id;
      esperando(true, "Estamos preparando tu análisis", "Tarda uno o dos minutos. Puedes quedarte aquí o volver más tarde, se guarda en tu cuenta.");
      try {
        const body = { order_id: id };
        if (!o.medidas || !o.medidas.medidas) { body.medidas = await medirGuardada(o); o.medidas = body.medidas; }
        if (!o.medidas.perfil) { const pf = await medirPerfilGuardado(o).catch(() => null); if (pf) { o.medidas.perfil = pf; body.perfil = pf; if (body.medidas) body.medidas.perfil = pf; } }
        let r = await fnCall("generar-reporte", body);
        // another tab may be writing it already: wait for that one
        // the report is written in the background: look for it every few seconds
        for (let i = 0; r.generando && i < 50; i++) {
          await pausa(5000);
          if (abierto !== id) return;
          const d = await leerReporte(id);
          if (d && d.estado === "error") throw new Error("fallo");
          if (completo(d, o) && d.estado !== "generando") r = { data: d };
        }
        if (abierto !== id) return;
        if (!r.data || !r.data.resumen) throw new Error("tarde");
        o.status = "listo";
        const fila = document.querySelector(`[data-order="${id}"] .status`);
        if (fila) { fila.textContent = LABEL.listo[0]; fila.className = "status " + LABEL.listo[1]; }
        await pintar(r.data, o);
        esperando(false);
      } catch (e) {
        if (abierto !== id) return;
        esperando(false);
        $("#repStatus").textContent = "Pendiente"; $("#repStatus").className = "status paid";
        const m = $("#repMsg");
        if (["sin_cara", "varias_caras", "sin_iris", "sin_foto", "No encontramos tus fotos"].includes(e.message)) {
          fotoNueva(o, e.message === "varias_caras"
            ? "En tu foto de frente aparece más de una cara. Sube una donde salgas solo y armamos tu reporte."
            : "No pudimos leer bien tu cara en la foto de frente. Sube otra de frente, con buena luz y sin lentes, y armamos tu reporte.");
          return;
        }
        msg(m, "Tu reporte está tardando más de lo normal. Vuelve a intentarlo en un momento.");
        const b = document.createElement("button"); b.className = "btn btn-ghost"; b.style.cssText = "height:38px;margin-top:10px;display:flex";
        b.textContent = "Intentar de nuevo"; b.onclick = () => generar(o); m.appendChild(b);
      }
    }

    // Lets the customer replace an unreadable front photo from the panel and try again.
    function fotoNueva(o, texto) {
      const m = $("#repMsg"); msg(m, texto);
      const lab = document.createElement("label"); lab.className = "btn btn-primary"; lab.style.cssText = "height:40px;margin-top:12px;display:inline-flex;cursor:pointer";
      lab.innerHTML = '<span>Subir foto de frente</span><input type="file" accept="image/*" hidden>';
      m.appendChild(lab);
      lab.querySelector("input").addEventListener("change", async ev => {
        const f = ev.target.files[0]; if (!f) return;
        lab.querySelector("span").textContent = "Subiendo…";
        try {
          const img = await createImageBitmap(f), s2 = Math.min(1, 1280 / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * s2); c.height = Math.round(img.height * s2);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
          const { error } = await sb.storage.from("fotos").upload(`${user.id}/${o.id}/frente.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
          if (error) throw error;
          o.medidas = null; clearMsg(m); generar(o);
        } catch (err) { lab.querySelector("span").textContent = "Subir foto de frente"; msg(m, "No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo."); m.appendChild(lab); }
      });
    }

    let sim = null, actual = null;
    function irA(tab) {
      marcaTab(tab); quitarCta(); document.documentElement.dataset.tab = tab;
      $$("#dashNav button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
      $$("#appTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
      $$("#repBody .dash-tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tab));
      // always land at the top of the section: on a phone the bar is far from the content it changes
      scrollTo({ top: $("#reportArea").getBoundingClientRect().top + scrollY - 84 });
      if (tab === "simular") abrirSim();
      if (tab === "progreso") progreso();
      if (tab === "chat") abrirChat();
      if (tab === "cuerpo") cuerpo();
      const ab = $("#dashNav button.active"); if (ab && ab.scrollIntoView && innerWidth <= 900) ab.scrollIntoView({ inline: "nearest", block: "nearest" });
    }

    // ---- progress over time and side-by-side compare
    const PIL = [["general", "General"], ["armonia", "Armonía"], ["angularidad", "Angularidad"], ["dimorfismo", "Dimorfismo"], ["rasgos", "Rasgos"]];
    const corta = d => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
    const sg1 = x => (x > 0 ? "+" : "") + x.toFixed(1);
    function progreso() {
      suscripcionUI();
      if (!prog) prog = cargarProgreso().catch(e => { prog = null; $("#progNota").textContent = "No pudimos cargar tu historial. Vuelve a intentarlo en un momento."; });
      return prog;
    }
    async function cargarProgreso() {
      const hechos = todos.filter(o => o.status === "listo" || o.status === "pagado");
      const ids = hechos.map(o => o.id);
      const { data } = ids.length ? await sb.from("reports").select("order_id, puntajes:data->puntajes").in("order_id", ids) : { data: [] };
      const pts = Object.fromEntries((data || []).map(r => [r.order_id, r.puntajes]));
      const serie = hechos.filter(o => pts[o.id] && pts[o.id].general != null)
        .map(o => ({ o, p: pts[o.id], t: new Date(o.paid_at || o.created_at) })).sort((a, b) => a.t - b.t);
      if (!serie.length) { $("#progNota").textContent = "Tu primer reporte todavía se está preparando."; return; }
      const ult = serie[serie.length - 1], pri = serie[0];
      const dl = ult.p.general - pri.p.general;
      $("#progNow").innerHTML = `${(+ult.p.general).toFixed(1)}<small>/ 10</small>` + (serie.length > 1 ? ` <em class="sim-d ${Math.abs(dl) < .05 ? "" : dl > 0 ? "sube" : "baja"}">${sg1(dl)}</em>` : "");
      $("#progPils").innerHTML = PIL.slice(1).map(([k, n]) => `<span>${n}</span><b>${ult.p[k] != null ? (+ult.p[k]).toFixed(1) : "–"}</b>`).join("");
      $("#progChart").innerHTML = grafica(serie);
      $("#progNota").textContent = serie.length > 1
        ? `${serie.length} escaneos desde el ${corta(pri.t)}.`
        : "Este es tu punto de partida. Cuando hagas otro escaneo, aquí vas a ver la línea de tu avance y podrás comparar las dos fotos.";
      if (serie.length > 1) comparar(serie);
    }
    // ---- Resalta GPT: the chat about the customer's own results
    let chatDe = null, chatOcupado = false, P2 = null, chatConv = null;
    // the assistant may answer with **bold**, "- " lists and short "### " titles: show those, escape everything else
    const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4} (.+)$/gm, "<b class=\"rg-h\">$1</b>")
      .replace(/^\s*[-*•] (.+)$/gm, "<li>$1</li>").replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>").replace(/<\/li>\s*<li>/g, "</li><li>")
      .split(/\n{2,}/).map(x => /^<(ul|b class)/.test(x.trim()) ? x : `<p>${x.replace(/\n/g, "<br>")}</p>`).join("");
    // the answer can end with a "SIM {...}" line (a button that renders the change on their photo) and a
    // "SIGUE: a | b | c" line (follow-up questions); both are taken out of the text
    const sacarSim = (t) => {
      const m = /\n?\s*SIM\s*(\{[^\n]*\})\s*(?=\n|$)/.exec(t || "");
      if (!m) return [t, null];
      let sim = null; try { sim = JSON.parse(m[1]); } catch (e) {}
      return [(t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim(), sim];
    };
    const sacarSigue = (t) => {
      const m = /\n?\s*SIGUE:\s*([^\n]+)\s*(?=\n|$)/.exec(t || "");
      if (!m) return [t, []];
      return [(t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim(), m[1].split("|").map(x => x.trim()).filter(Boolean).slice(0, 3)];
    };
    const botonSim = (d, sim) => {
      const w = document.createElement("div"); w.className = "chat-sim";
      w.innerHTML = '<button type="button" class="btn btn-primary">◐ Ver cómo me vería</button><div class="chat-sim-r" hidden></div>';
      const b = w.querySelector("button"), r = w.querySelector(".chat-sim-r");
      b.onclick = async () => {
        b.disabled = true; b.textContent = "Generando, tarda unos 20 segundos…";
        try {
          const vista = sim.vista === "perfil" ? "perfil" : "frente";
          const o = (typeof actual !== "undefined" && actual) || {};
          const res = await fnCall("proyeccion", { tipo: "sim", order_id: abierto, vista, foto: o.fotoPerfil || "perfil_izq", claves: sim.claves || {}, magro: !!sim.magro, extras: sim.extras || [], etiquetas: ["Desde Resalta GPT"] });
          r.hidden = false; r.innerHTML = `<img src="${res.imagen}" alt="Tu foto con el cambio aplicado"><p class="hint">Imagen generada con IA. Se guardó en Simular.</p>`;
          b.hidden = true;
        } catch (e) {
          b.disabled = false; b.textContent = "◐ Ver cómo me vería";
          r.hidden = false; r.innerHTML = `<p class="hint">${e.message === "limite" ? "Llegaste al límite de imágenes de hoy." : "No pudimos generar la imagen ahorita."}</p>`;
        }
      };
      d.appendChild(w);
    };
    // [[problema:id]] and [[paso:id]] on their own line become cards drawn by the panel (the measurement on their
    // photo, the points, the type of step); an id that is not theirs is just left out
    const TARJ = /^\s*\[\[(problema|paso):([^\]\s]+)\]\]\s*$/;
    const pintarTexto = (d, t) => {
      const partes = [], txt = [];
      const cerrar = () => { if (txt.length) { partes.push({ md: txt.join("\n") }); txt.length = 0; } };
      for (const l of String(t || "").split("\n")) { const m = TARJ.exec(l); if (m) { cerrar(); partes.push({ tipo: m[1], id: m[2] }); } else txt.push(l); }
      cerrar();
      d.innerHTML = "";
      let n = 0;
      for (const x of partes) {
        if (x.md != null) { if (x.md.trim()) d.insertAdjacentHTML("beforeend", `<div class="rg-txt">${md(x.md.trim())}</div>`); continue; }
        const c = P2 && n < 4 && P2.tarjetaChat(x.tipo, x.id); if (!c) continue;
        n++; const w = document.createElement("div"); w.innerHTML = c.html; const el = w.firstElementChild; d.appendChild(el); c.despues(el);
      }
    };
    const hora = f => new Date(f || Date.now()).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
    const poner = (d, t, quien, ultima, cuando) => {
      if (!quien.startsWith("re")) { d.innerHTML = `<span class="rg-yo">${esc(t)}</span><small class="rg-hora">${hora(cuando)}</small>`; return; }
      if (quien.includes("pensando")) { d.innerHTML = '<span class="rg-pensando"><i></i><i></i><i></i></span> Pensando'; return; }
      const [t1, sim] = sacarSim(t), [txt, sigue] = sacarSigue(t1);
      pintarTexto(d, txt);
      if (sim) botonSim(d, sim);
      const pie = document.createElement("div"); pie.className = "rg-pie";
      pie.innerHTML = `<small class="rg-hora">${hora(cuando)}</small><button type="button" data-voto="1" aria-label="Buena respuesta">👍</button><button type="button" data-voto="-1" aria-label="Mala respuesta">👎</button>`;
      pie.onclick = e => { const v = e.target.closest("[data-voto]"); if (!v) return; registrar("chat_voto", { paso: "resalta_gpt", score: +v.dataset.voto }); pie.innerHTML = '<span class="hint">Gracias, nos ayuda a mejorarlo.</span>'; };
      d.appendChild(pie);
      if (ultima && sigue.length) {
        const s2 = document.createElement("div"); s2.className = "rg-sigue";
        sigue.forEach(q => { const b = document.createElement("button"); b.type = "button"; b.textContent = q + " →"; b.onclick = () => preguntar(q); s2.appendChild(b); });
        d.appendChild(s2);
      }
    };
    // the conversation scrolls with the page (the box stays at the bottom): bring the newest message into view
    const bajar = () => { const u = $("#chatLog").lastElementChild; if (u && $("#rg") && !$("#rg").classList.contains("vacia") && $("#rg").offsetParent) u.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
    const burbuja = (t, quien, ultima, cuando) => {
      $$("#chatLog .rg-sigue").forEach(x => x.remove()); // only the newest answer keeps its follow-up questions
      const d = document.createElement("div"); d.className = "chat-m " + quien; poner(d, t, quien, ultima, cuando); $("#chatLog").appendChild(d); bajar(); return d;
    };
    const modoChat = () => "normal"; // one voice only (Matías, Dec 17 2026)
    const MODOS = { normal: "Normal", fan: "Tu fan", sinfiltro: "Sin filtro", roast: "Roast" };
    const pintarModo = () => { const m = modoChat(); if ($("#rgModoTxt")) $("#rgModoTxt").textContent = MODOS[m] || "Normal"; $$("#rgMenu [data-rg-modo]").forEach(b => b.classList.toggle("on", b.dataset.rgModo === m)); };
    const IDEAS = ["¿Qué corte de pelo me queda mejor?", "¿Me conviene dejarme barba?", "¿Qué hago primero?", "¿Qué tan cerca estoy de mi potencial?", "¿Cuál es mi mejor rasgo?",
      "¿Qué rutina de piel me conviene?", "¿Qué lentes me favorecen?", "¿Bajar de peso me cambiaría la cara?", "¿Vale la pena un relleno?", "¿Qué colores de ropa me van?",
      "¿Qué significa mi puntaje de armonía?", "¿Cómo tomo una mejor foto de perfil?", "¿Qué puedo mejorar en 30 días?", "¿Qué me haría ver más maduro?", "¿Cómo defino mi mandíbula sin cirugía?",
      "¿Sirve el mewing para mi cara?", "¿Qué forma de cejas me queda?", "¿Cómo quito las ojeras?", "¿Qué peinado me hace ver más atractivo?", "¿Me convienen los lentes de contacto?",
      "¿Cuánto me subiría una rinoplastia?", "¿Qué procedimiento me sube más?", "¿Cuánto cuesta lo que más me conviene?", "¿Qué postura mejora mi perfil?", "¿Qué hábitos me hacen ver más joven?",
      "¿Cómo me veo de perfil comparado con de frente?", "¿Mi cara es más masculina o suave?", "¿Qué estilo de ropa va con mi cara?", "¿Cada cuánto me corto el pelo?", "¿Qué protector solar uso?"];
    // questions from their own results: their problems and the steps of their plan, mixed with the general ones
    function ideas() {
      const ctx = P2 && P2.contextoChat(), qs = [...sugerencias()];
      if (ctx) {
        ctx.problemas.filter(p => !/dudosa/.test(p.severidad)).slice(0, 6).forEach(p => qs.push(`¿Cómo mejoro: ${p.problema.toLowerCase()}?`));
        ctx.pasos.filter(p => p.sube > 0).sort((a, b) => b.sube - a.sube).slice(0, 5).forEach(p => qs.push(p.hardmaxxing ? `¿Vale la pena: ${p.paso.replace(/\.$/, "").toLowerCase().slice(0, 55)}?` : `¿Cuánto me ayuda: ${p.paso.replace(/\.$/, "").toLowerCase().slice(0, 55)}?`));
      }
      const mezcla = [...IDEAS].sort(() => Math.random() - 0.5);
      return [...new Set([...qs, ...mezcla])];
    }
    // the first screen: a title and questions built from their own results
    const TITULOS = ["¿Listo para resaltar?", "Pregúntame lo que quieras", "Vamos por tu potencial", "¿Qué quieres mejorar primero?"];
    function sugerencias() {
      const ctx = P2 && P2.contextoChat(), qs = [];
      const p0 = ctx && ctx.problemas.find(p => !/dudosa/.test(p.severidad));
      if (p0) qs.push(`¿Qué es lo que más me resta?`, `¿Qué hago con "${p0.problema}"?`);
      else qs.push("¿Qué es lo que más me resta?");
      qs.push("¿Qué corte de pelo me queda mejor?");
      const h = ctx && ctx.pasos.filter(p => p.hardmaxxing).sort((a, b) => b.sube - a.sube)[0];
      if (h) qs.push(`¿Vale la pena ${h.paso.charAt(0).toLowerCase() + h.paso.slice(1).replace(/\.$/, "")}?`);
      qs.push("¿Qué tan cerca estoy de mi potencial?", "¿Me conviene dejarme barba?");
      return [...new Set(qs)].slice(0, 5);
    }
    function deslizarIdeas(l) {
      let pausa = false, ultimo = 0, x0 = null, s0 = 0;
      const vuelta = () => l.scrollWidth / 2;
      const paso = t => {
        if (!l.isConnected) return;
        if (!pausa && !document.hidden && l.offsetParent && ultimo) { l.scrollLeft += (t - ultimo) * 0.03; if (l.scrollLeft >= vuelta()) l.scrollLeft -= vuelta(); }
        ultimo = t; requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
      l.addEventListener("mouseenter", () => { pausa = true; });
      l.addEventListener("mouseleave", () => { pausa = false; x0 = null; });
      l.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { l.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
      l.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; x0 = e.clientX; s0 = l.scrollLeft; l._arrastro = false; });
      addEventListener("pointermove", e => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 4) l._arrastro = true; l.scrollLeft = s0 - dx; });
      addEventListener("pointerup", () => { x0 = null; setTimeout(() => { l._arrastro = false; }, 0); });
      l.addEventListener("touchstart", () => { pausa = true; }, { passive: true });
      l.addEventListener("touchend", () => { setTimeout(() => { pausa = false; }, 2500); }, { passive: true });
      const caja = l.parentElement;
      caja.querySelectorAll("[data-ideas]").forEach(b => b.onclick = () => l.scrollBy({ left: +b.dataset.ideas * l.clientWidth * 0.7, behavior: "smooth" }));
    }
    function vacio(si) {
      $("#rg").classList.toggle("vacia", !!si); $("#rgVacio").hidden = !si; $("#chatSug").hidden = !si; $("#rgMas").hidden = !!si;
      if (!si) {
        // more ideas under the conversation, like FaceIQ: a row of questions that slides sideways
        const l = $("#rgMasL");
        if (!l.childElementCount) {
          // the row slides by itself (like FaceGPT), stops under the cursor, and can be moved with the arrows,
          // the wheel, a drag or a swipe; the list is doubled so it loops without a jump
          const qs = ideas(), pista = document.createElement("div"); pista.className = "rg-pista";
          [...qs, ...qs].forEach((q, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = q; if (i >= qs.length) b.setAttribute("aria-hidden", "true"); b.onclick = () => { if (!l._arrastro) preguntar(q); }; pista.appendChild(b); });
          l.appendChild(pista); deslizarIdeas(l);
        }
        return;
      }
      $("#rgTitulo").textContent = TITULOS[Math.floor(Math.random() * TITULOS.length)];
      const box = $("#chatSug"); box.innerHTML = "";
      sugerencias().forEach(q => { const b = document.createElement("button"); b.type = "button"; b.className = "sim-pre"; b.textContent = q; b.onclick = () => preguntar(q); box.appendChild(b); });
    }

    // one conversation of this analysis (the newest when conv is null); several are kept, like FaceGPT
    function histChat(id, conv) {
      const k = id + "|" + (conv || "");
      if (!chatHist[k]) chatHist[k] = fnCall("chat", { order_id: id, accion: "historial", conv }).then(r => r).catch(() => { delete chatHist[k]; return null; });
      return chatHist[k];
    }
    async function cargarConv(id, conv) {
      $("#chatLog").innerHTML = ""; vacio(false); $("#chatForm").classList.add("cargando");
      const ld = document.createElement("div"); ld.className = "chat-load"; ld.setAttribute("aria-label", "Cargando tu conversación"); ld.innerHTML = "<i></i><i></i><i></i>";
      $("#chatLog").appendChild(ld);
      const r = await histChat(id, conv);
      if (chatDe !== id) return null;
      ld.remove(); $("#chatForm").classList.remove("cargando");
      const mensajes = r ? r.mensajes || [] : [];
      chatConv = r ? r.conv : conv;
      mensajes.forEach((m, i, all) => burbuja(m.texto, m.rol === "user" ? "yo" : "re", i === all.length - 1, m.creado));
      vacio(!mensajes.length);
      return r;
    }
    // Historial: a page of their conversations inside Resalta GPT; tapping one opens it
    const limpio = t => String(t || "").split("\n").filter(l => !/^\s*(\[\[|SIGUE:|SIM\s*\{)/.test(l)).join(" ").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
    // on a computer the conversations are a column beside the chat; on a phone, a page of their own
    const conLado = () => matchMedia("(min-width:1000px)").matches;
    function verHistoria(si) {
      if (conLado()) { $("#rg").classList.remove("en-historia"); $("#rgHistoria").hidden = false; if (!$("#rgHistoriaL").dataset.ok) pintarHistorial(); return; }
      $("#rg").classList.toggle("en-historia", si); $("#rgHistoria").hidden = !si;
      if (si) { pintarHistorial(); $("#rg").scrollIntoView({ block: "start", behavior: "smooth" }); }
    }
    async function pintarHistorial() {
      const box = $("#rgHistoriaL"); box.innerHTML = '<p class="hint">Cargando tus conversaciones…</p>';
      let lista = [];
      try { lista = (await fnCall("chat", { order_id: abierto, accion: "conversaciones" })).conversaciones || []; } catch (e) {}
      box.dataset.ok = "1";
      if (!lista.length) { box.innerHTML = '<p class="hint">Todavía no tienes conversaciones. Empieza una con Nuevo chat.</p>'; return; }
      const f = d => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) + " · " + new Date(d).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
      box.innerHTML = lista.map(c => { const n = Math.ceil(c.mensajes / 2); return `<div class="rg-conv${c.conv === chatConv ? " on" : ""}"><button type="button" class="rg-conv-b" data-conv="${esc(c.conv)}"><b>${esc(c.titulo || "Conversación")}</b>${c.ultima ? `<span>${esc(limpio(c.ultima).slice(0, 140))}</span>` : ""}<small>${f(c.ultimo)} · ${n} ${n === 1 ? "pregunta" : "preguntas"}</small></button><button type="button" class="rg-conv-x" data-borrar-conv="${esc(c.conv)}" aria-label="Borrar esta conversación" title="Borrar">×</button></div>`; }).join("");
    }
    // The chat is part of the Plan Completo. Esencial orders paid before it moved there keep it.
    const CHAT_DESDE = new Date("2026-11-17T06:00:00Z");
    const chatIncluido = o => !o || o.tier !== "soft" || (o.paid_at && new Date(o.paid_at) < CHAT_DESDE);
    async function abrirChat() {
      if (chatDe === abierto) return;
      const id = chatDe = abierto; $("#chatLog").innerHTML = ""; verHistoria(false);
      $("#chatForm").hidden = false;
      pintarModo();
      if (!chatIncluido(abiertaO)) {
        vacio(false); $("#chatForm").hidden = true;
        const U = C.UPSELL || {};
        $("#chatLog").innerHTML = `<div class="card rep-lock"><div><p class="label">Plan Completo</p><h3 class="rep-lock-h">Resalta GPT</h3><p class="hint">Un asistente que conoce tus medidas, tu reporte y tu plan: qué te resta más, qué corte te queda, qué barba te conviene o si vale la pena un procedimiento, con tus números. Viene con el Plan Completo.</p></div><div><p class="mono">${esc(U.now || "")}</p><button type="button" class="btn btn-primary" id="chatUp">Agregar el Plan Completo</button><div class="msg" id="chatUpMsg"></div></div></div>`;
        $("#chatUp").onclick = async () => {
          const b = $("#chatUp"), mm = $("#chatUpMsg"); clearMsg(mm); b.disabled = true; b.textContent = "Procesando…";
          try { const x = await fnCall("upgrade-order", { order_id: id }); if (x.url) { location.href = x.url; return; } location.reload(); }
          catch (e) { b.disabled = false; b.textContent = "Agregar el Plan Completo"; msg(mm, "No pudimos agregarlo. Inténtalo de nuevo en un momento."); }
        };
        return;
      }
      // the newest conversation opens; the first screen stays hidden until we know there is none, so it never flashes
      chatConv = null;
      const r = await cargarConv(id, null);
      if (!r && chatDe === id) chatDe = null; // failed to load: try again next time the tab opens
    }
    async function preguntar(texto) {
      texto = (texto || "").trim(); if (!texto || chatOcupado || !abierto) return;
      chatOcupado = true; $("#chatBtn").disabled = true; vacio(false);
      burbuja(texto, "yo"); $("#chatIn").value = ""; $("#chatIn").style.height = "";
      const espera = burbuja("", "re pensando");
      try {
        const r = await fnCall("chat", { order_id: abierto, conv: chatConv, mensaje: texto, modo: modoChat(), contexto: P2 ? P2.contextoChat() : null });
        espera.classList.remove("pensando"); poner(espera, r.respuesta, "re", true);
        if (r.conv && r.conv !== chatConv && conLado()) setTimeout(pintarHistorial, 0);
        if (r.conv) chatConv = r.conv;
        Object.keys(chatHist).forEach(k => { if (k.startsWith(abierto + "|")) delete chatHist[k]; });
      } catch (e) {
        espera.classList.remove("pensando");
        espera.textContent = /l[ií]mite/i.test(e.message) || e.message === "limite" ? "Llegaste al límite de preguntas por hoy. Mañana puedes seguir." : "No pude responder ahorita. Inténtalo de nuevo en un momento.";
      }
      bajar(); chatOcupado = false; $("#chatBtn").disabled = false;
    }
    if ($("#chatForm")) {
      $("#chatForm").addEventListener("submit", ev => { ev.preventDefault(); preguntar($("#chatIn").value); });
      $("#chatIn").addEventListener("keydown", ev => { if (ev.key === "Enter" && !ev.shiftKey && innerWidth > 900) { ev.preventDefault(); preguntar($("#chatIn").value); } });
      $("#chatIn").addEventListener("input", () => { const t = $("#chatIn"); t.style.height = ""; t.style.height = Math.min(140, t.scrollHeight) + "px"; });
      if ($("#rgModoBtn")) {
        const menu = $("#rgMenu"), abrirM = si => { menu.hidden = !si; $("#rgModoBtn").setAttribute("aria-expanded", String(si)); };
        $("#rgModoBtn").addEventListener("click", e => { e.stopPropagation(); abrirM(menu.hidden); });
        menu.addEventListener("click", e => { const b = e.target.closest("[data-rg-modo]"); if (!b) return; try { localStorage.setItem("rs_rg_modo", b.dataset.rgModo); } catch (er) {} pintarModo(); abrirM(false); });
        document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest(".rg-modo-w")) abrirM(false); });
        document.addEventListener("keydown", e => { if (e.key === "Escape") abrirM(false); });
        pintarModo();
      }
      // a new chat keeps the others in Historial (like FaceGPT); it starts empty and gets its id with the first answer
      if ($("#rgNuevo")) $("#rgNuevo").addEventListener("click", () => {
        if (chatOcupado || !abierto) return;
        verHistoria(false); chatConv = null; $("#chatLog").innerHTML = ""; vacio(true); $("#chatIn").focus();
      });
      if ($("#rgHistBtn")) {
        $("#rgHistBtn").addEventListener("click", () => { if (conLado()) { $("#rg").classList.toggle("sin-lado"); return; } verHistoria(!$("#rg").classList.contains("en-historia")); });
        $("#rgVolver").addEventListener("click", () => verHistoria(false));
        $("#rgHistoriaL").addEventListener("click", async e => {
          const x = e.target.closest("[data-borrar-conv]");
          if (x) {
            if (!(await confirmar({ titulo: "¿Borrar esta conversación?", texto: "Se borra solo esta conversación. Las demás se quedan.", boton: "Sí, borrar" }))) return;
            const cv = x.dataset.borrarConv;
            try { await fnCall("chat", { order_id: abierto, accion: "borrar", conv: cv }); } catch (er) {}
            Object.keys(chatHist).forEach(k => { if (k.startsWith(abierto + "|")) delete chatHist[k]; });
            if (cv === chatConv) { chatConv = null; $("#chatLog").innerHTML = ""; vacio(true); }
            pintarHistorial(); return;
          }
          const b = e.target.closest("[data-conv]"); if (!b || chatOcupado) return;
          verHistoria(false); await cargarConv(abierto, b.dataset.conv);
        });
      }
    }

    // ---- body: nutrition and training plan, body photos and weight, month by month (subscribers)
    const PAISES = ["México", "España", "Colombia", "Chile", "Perú", "Argentina", "Ecuador", "Guatemala", "Venezuela", "Estados Unidos", "Otro"];
    const PAIS_MONEDA = { MXN: "México", EUR: "España", COP: "Colombia", CLP: "Chile", PEN: "Perú" };
    const guiaCu = (k, sexo) => `/assets/img/poses/cuerpo_${k}${sexo === "mujer" ? "_mujer" : ""}.png`;
    const FOTOS_CU = [["frente", "De frente", "Cuerpo completo, brazos relajados"], ["perfil", "De lado", "Cuerpo completo, de perfil"], ["espalda", "De espaldas", "Opcional"]];
    const DIAS_CU = 21; // a new check-in, and a new plan, every three weeks at most
    let subEstado = null, cuRows = null, cuSondeo = null;
    async function estadoSub() { if (!subEstado) { try { subEstado = await fnCall("suscripcion", { accion: "estado" }); } catch (e) { subEstado = { activa: false }; } } return subEstado; }
    async function filasCuerpo() { const { data } = await sb.from("fisico").select("id,created_at,datos,fotos,peso_kg,estado,plan,plan_at").order("created_at", { ascending: false }); return data || []; }
    async function avisoCuerpo() {
      const st = await estadoSub(), av = $("#cuerpoAviso"); if (!av) return;
      if (!st.activa) {
        // not subscribed yet: a visible way in to the monthly follow-up, also on a phone where the tab bar scrolls
        if (!todos.some(o => o.status === "pagado" || o.status === "listo")) return;
        av.querySelector(".label").textContent = "Seguimiento mensual";
        av.querySelector(".hint").innerHTML = `Un escaneo completo cada mes, tu plan de nutrición y ejercicio, y tu progreso de cara y físico por <b class="mono">${esc(conCodigo(C.SUB_PRICE || "$349"))}</b> al mes.`;
        $("#cuerpoIr").textContent = "Ver qué incluye";
      } else {
        cuRows = await filasCuerpo();
        if (cuRows.length) return;
      }
      av.hidden = false;
      $("#cuerpoIr").onclick = () => { const rb = $("#repBody"); if (rb && rb.hidden) rb.hidden = false; $("#reportArea").hidden = false; irA("cuerpo"); };
    }
    async function cuerpo() {
      const box = $("#cuerpoBox"); if (!box) return;
      const st = await estadoSub();
      if (!st.activa) {
        box.innerHTML = `<div class="card cu-card"><p class="label">Incluido en tu seguimiento mensual</p><h3 class="cu-h">Tu plan de nutrición y ejercicio</h3>
          <p class="hint">Con tus datos y fotos de físico te armamos un plan para bajar grasa y definir tu cara, y cada mes lo ajustamos con tu avance.</p>
          <ul class="of-valor" id="cuValor"></ul><span class="of-total" id="cuTotal"></span><div class="msg" id="cuMsg"></div>
          <button type="button" class="btn btn-primary" id="cuActivar" style="margin-top:16px">${st.mes_gratis ? "Activar mi mes gratis" : "Activar mi seguimiento"}</button></div>`;
        listaValor($("#cuValor"), $("#cuTotal"), st.mes_gratis ? `<b>$0</b> el primer mes con tu Plan Completo y luego <b class="mono">${conCodigo(C.SUB_PRICE || "$349")}</b> al mes` : `<b class="mono">${conCodigo(C.SUB_PRICE || "$349")}</b> al mes`);
        $("#cuActivar").onclick = async function () {
          this.disabled = true; this.textContent = "Un momento…";
          try { const r = await fnCall("suscripcion", { accion: "suscribir", moneda }); if (r.url) { location.href = r.url; return; } subEstado = null; cuerpo(); }
          catch (e) { this.disabled = false; this.textContent = "Activar"; msg($("#cuMsg"), "No se pudo completar. Inténtalo de nuevo en un momento."); }
        };
        return;
      }
      cuRows = await filasCuerpo();
      const ult = cuRows[0];
      if (!ult) return formCuerpo(box, null);
      if (ult.estado === "listo" && ult.plan) return verPlan(box, ult);
      if (ult.estado === "error") {
        box.innerHTML = `<div class="card cu-card"><h3 class="cu-h">No pudimos armar tu plan</h3><p class="hint">Fue un error de nuestro lado. Inténtalo otra vez.</p><div class="msg" id="cuMsg"></div><button type="button" class="btn btn-primary" id="cuRe" style="margin-top:14px">Intentar de nuevo</button></div>`;
        $("#cuRe").onclick = async function () { this.disabled = true; try { await fnCall("plan-fisico", {}); } catch (e) {} esperarPlan(box); };
        return;
      }
      esperarPlan(box);
    }
    function esperarPlan(box) {
      box.innerHTML = `<div class="card rep-wait"><div class="rep-spin" aria-hidden="true"></div><div><b>Estamos armando tu plan</b><p class="hint">Tarda uno o dos minutos. Puedes salir y volver, se guarda en tu cuenta.</p></div></div>`;
      clearTimeout(cuSondeo);
      let n = 0;
      const tick = async () => {
        n++;
        const filas = await filasCuerpo(), u = filas[0];
        if (u && u.estado === "nuevo" && n === 1) { try { await fnCall("plan-fisico", {}); } catch (e) {} }
        if (u && (u.estado === "listo" || u.estado === "error")) return cuerpo();
        if (n === 40) { try { await fnCall("plan-fisico", {}); } catch (e) {} } // a stuck job restarts after 4 minutes
        if (n < 80 && $('.dash-tab[data-tab="cuerpo"]').classList.contains("active")) cuSondeo = setTimeout(tick, 5000);
      };
      tick();
    }
    function formCuerpo(box, previo) {
      const p = (previo && previo.datos) || {};
      const sexo = p.sexo || ((todos.find(o => o.answers && o.answers.sexo) || {}).answers || {}).sexo || "";
      const edad = p.edad || ((todos.find(o => o.answers && o.answers.edad) || {}).answers || {}).edad || "";
      const pais = p.pais || PAIS_MONEDA[moneda] || "";
      const op = (v, t, sel) => `<option value="${v}"${String(sel) === String(v) ? " selected" : ""}>${t}</option>`;
      const sel = (name, ops, val) => `<select id="cu-${name}" name="${name}" required><option value="" disabled${val ? "" : " selected"}>Elige</option>${ops.map(([v, t]) => op(v, t, val)).join("")}</select>`;
      box.innerHTML = `<form class="card cu-card cu-form" id="cuForm" novalidate>
        <p class="label">${previo ? "Tu actualización del mes" : "Tus datos"}</p>
        <h3 class="cu-h">${previo ? "¿Cómo vas este mes?" : "Para armar tu plan"}</h3>
        <p class="hint" style="margin-bottom:20px">${previo ? "Pon tu peso de hoy y sube fotos nuevas con la misma luz y la misma ropa que la vez pasada." : "Con esto calculamos tus calorías y armamos tus comidas y tu rutina. Solo tú ves tus fotos."}</p>
        <div class="cu-grid">
          <div class="field"><label for="cu-sexo">Sexo</label>${sel("sexo", [["hombre", "Hombre"], ["mujer", "Mujer"]], sexo)}</div>
          <div class="field"><label for="cu-edad">Edad</label><input id="cu-edad" name="edad" type="number" inputmode="numeric" min="18" max="90" value="${edad}" required></div>
          <div class="field"><label for="cu-estatura_cm">Estatura (cm)</label><input id="cu-estatura_cm" name="estatura_cm" type="number" inputmode="numeric" min="120" max="230" placeholder="170" value="${p.estatura_cm || ""}" required></div>
          <div class="field"><label for="cu-peso_kg">Peso de hoy (kg)</label><input id="cu-peso_kg" name="peso_kg" type="number" inputmode="decimal" min="30" max="300" step="0.1" placeholder="70" required></div>
          <div class="field"><label for="cu-objetivo">Tu objetivo</label>${sel("objetivo", [["bajar", "Bajar grasa"], ["recomp", "Bajar grasa y ganar músculo"], ["musculo", "Ganar músculo"], ["mantener", "Mantener y definir"]], p.objetivo)}</div>
          <div class="field"><label for="cu-actividad">Qué tan activo eres en tu día</label>${sel("actividad", [["sedentario", "Casi todo el día sentado"], ["ligero", "Camino algo, poco ejercicio"], ["moderado", "Ejercicio 3 a 5 veces por semana"], ["muy", "Trabajo físico o entreno diario"]], p.actividad)}</div>
          <div class="field"><label for="cu-lugar">Dónde vas a entrenar</label>${sel("lugar", [["gym", "En el gimnasio"], ["casa_equipo", "En casa, con mancuernas o ligas"], ["casa", "En casa, sin equipo"]], p.lugar)}</div>
          <div class="field"><label for="cu-dias">Días por semana</label>${sel("dias", [[2, "2 días"], [3, "3 días"], [4, "4 días"], [5, "5 días"], [6, "6 días"]], p.dias)}</div>
          <div class="field"><label for="cu-minutos">Tiempo por sesión</label>${sel("minutos", [[30, "30 minutos"], [45, "45 minutos"], [60, "1 hora"], [90, "1 hora y media"]], p.minutos)}</div>
          <div class="field"><label for="cu-comidas">Comidas al día</label>${sel("comidas", [[2, "2"], [3, "3"], [4, "4"], [5, "5"]], p.comidas)}</div>
          <div class="field"><label for="cu-dieta">Cómo comes</label>${sel("dieta", [["de todo", "Como de todo"], ["vegetariana", "Vegetariana"], ["vegana", "Vegana"], ["sin cerdo", "Sin cerdo"], ["pescetariana", "Pescado, sin carne roja ni pollo"]], p.dieta)}</div>
          <div class="field"><label for="cu-pais">País</label>${sel("pais", PAISES.map(x => [x, x]), pais)}</div>
        </div>
        <div class="field"><label for="cu-no_come">Lo que no comes o no te gusta <span class="hint">(opcional)</span></label><input id="cu-no_come" name="no_come" maxlength="200" placeholder="Por ejemplo: brócoli, mariscos, lácteos" value="${String(p.no_come || "").replace(/"/g, "&quot;")}"></div>
        <p class="label" style="margin:10px 0 4px">Fotos de tu físico</p>
        <p class="hint" style="margin-bottom:12px">En ropa interior, short o ropa deportiva, con buena luz y el celular a la altura del pecho. Párate como en el dibujo. Sirven para comparar tu avance cada mes.</p>
        <div class="cu-fotos">${FOTOS_CU.map(([k, t, s]) => `<label class="cu-foto" data-k="${k}"><span class="slot-guia" style="background-image:url(${guiaCu(k, sexo)})"></span><input type="file" accept="image/*" aria-label="${t}"><b>${t}</b><small>${s}</small></label>`).join("")}</div>
        <label class="cu-ok"><input type="checkbox" id="cu-salud"> <span>No tengo ninguna condición médica que limite mi alimentación o el ejercicio, o ya lo platiqué con mi médico.</span></label>
        <div class="msg" id="cuMsg"></div>
        <button class="btn btn-primary btn-block" type="submit">${previo ? "Actualizar mi plan" : "Armar mi plan"}</button>
        ${previo ? '<button type="button" class="upsell-no" id="cuCancel">Cancelar</button>' : ""}
      </form>`;
      const fotos = {};
      const sx = $("#cu-sexo");
      if (sx) sx.addEventListener("change", () => box.querySelectorAll(".cu-foto").forEach(el => { const g = el.querySelector(".slot-guia"); if (g) g.style.backgroundImage = `url(${guiaCu(el.dataset.k, sx.value)})`; }));
      box.querySelectorAll(".cu-foto").forEach(el => {
        el.querySelector("input").onchange = async ev => {
          const f = ev.target.files[0]; if (!f || !/^image\//.test(f.type)) return;
          const blob = await redimensionar(f).catch(() => null); if (!blob) return msg($("#cuMsg"), "No pudimos leer esa foto. Prueba con otra.");
          fotos[el.dataset.k] = blob;
          let img = el.querySelector("img"); if (!img) { img = document.createElement("img"); el.prepend(img); }
          img.src = URL.createObjectURL(blob); el.classList.add("done");
        };
      });
      if (previo) $("#cuCancel").onclick = () => verPlan(box, previo);
      $("#cuForm").onsubmit = async ev => {
        ev.preventDefault();
        const f = ev.target, m = $("#cuMsg"); clearMsg(m);
        const d = Object.fromEntries(new FormData(f).entries());
        for (const k of ["edad", "estatura_cm", "peso_kg", "dias", "minutos", "comidas"]) d[k] = Number(d[k]);
        if (["sexo", "objetivo", "actividad", "lugar", "dias", "minutos", "comidas", "dieta", "pais"].some(k => !d[k])) return msg(m, "Te falta llenar algún dato.");
        if (!(d.edad >= 18 && d.edad <= 90)) return msg(m, "Este plan es solo para mayores de 18 años.");
        if (!(d.estatura_cm >= 120 && d.estatura_cm <= 230)) return msg(m, "Revisa tu estatura, en centímetros. Por ejemplo: 170.");
        if (!(d.peso_kg >= 30 && d.peso_kg <= 300)) return msg(m, "Revisa tu peso, en kilos. Por ejemplo: 70.");
        if (!fotos.frente || !fotos.perfil) return msg(m, "Sube al menos tu foto de frente y la de lado.");
        if (!$("#cu-salud").checked) return msg(m, "Confirma la casilla de salud. Si tienes alguna condición, platícalo antes con tu médico.");
        d.no_come = String(d.no_come || "").trim().slice(0, 200);
        const b = f.querySelector('button[type="submit"]'); b.disabled = true; b.textContent = "Subiendo tus fotos…";
        try {
          const user = await getUser(), carpeta = `${user.id}/fisico/${Date.now()}`, rutas = [];
          for (const [k, blob] of Object.entries(fotos)) {
            const ruta = `${carpeta}/${k}.jpg`;
            const { error } = await sb.storage.from("fotos").upload(ruta, blob, { upsert: true, contentType: "image/jpeg" });
            if (error) throw error;
            rutas.push(ruta);
          }
          const { error } = await sb.from("fisico").insert({ user_id: user.id, datos: d, fotos: rutas, peso_kg: d.peso_kg });
          if (error) throw error;
          $("#cuerpoAviso").hidden = true;
          track("generate_lead", { lead_type: "plan_cuerpo" });
          esperarPlan(box);
        } catch (e) { console.error(e); b.disabled = false; b.textContent = previo ? "Actualizar mi plan" : "Armar mi plan"; msg(m, "No pudimos guardar tus datos. Revisa tu conexión e inténtalo de nuevo."); }
      };
    }
    async function redimensionar(file) {
      const img = await createImageBitmap(file);
      const s = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    }
    async function urlFoto(ruta) { const { data } = await sb.storage.from("fotos").createSignedUrl(ruta, 3600); return data ? data.signedUrl : ""; }
    // Plans written since nov-2026 (v 2): a 4-week menu with recipes and a 4-week training block, one week at a time.
    function planV2(P, fila, toca, prox) {
      const N = P.numeros || {}, M = P.metas || {}, E = P.entreno || {}, K = P.cara || {}, lst = a => (Array.isArray(a) ? a : []);
      const rec = {}; lst(P.recetas).forEach(r => { rec[r.id] = r; });
      const semana = i => {
        const S = lst(P.semanas)[i] || {};
        const dias = lst(S.dias).map((d, j) => `<details class="card cu-dia"${j === 0 ? " open" : ""}><summary><b>${esc(d.dia)}</b><span class="hint">${lst(d.comidas).reduce((t, c) => t + (Number((rec[c.receta] || {}).kcal) || 0), 0)} kcal</span></summary>
          ${lst(d.comidas).map(c => { const r = rec[c.receta] || {}; return `<details class="cu-rec"><summary><span class="label">${esc(c.momento)}</span><b>${esc(r.nombre)}</b><i class="mono">${esc(r.kcal)} kcal · ${esc(r.prot)} g prot</i></summary>
            <div class="cu-rec-b"><ul class="cu-ops">${lst(r.ingredientes).map(x => `<li>${esc(x)}</li>`).join("")}</ul><ol class="cu-pasos">${lst(r.pasos).map(x => `<li>${esc(x)}</li>`).join("")}</ol></div></details>`; }).join("")}</details>`).join("");
        const ej = lst(E.dias).map(d => `<div class="card"><p class="label">${esc(d.dia)}</p><h4 class="cu-dh">${esc(d.enfoque)}</h4><ul class="cu-ej">${lst(d.ejercicios).map(e => `<li><span><b>${esc(e.nombre)}</b><small>${esc(e.tecnica)}</small>${e.casa ? `<small>En casa: ${esc(e.casa)}</small>` : ""}</span><i class="mono">${esc(lst(e.semanas)[i] || lst(e.semanas)[0] || "")}<br><small>${esc(e.descanso)}</small></i></li>`).join("")}</ul></div>`).join("");
        return `<p class="rep-lead cu-enf">${esc(S.enfoque)}</p>
          <h3 class="rep-h">Tu menú de la semana ${i + 1}</h3><p class="hint rep-sub">Toca cada día y cada comida para ver los ingredientes y cómo prepararla.</p>
          <div class="cu-semdias">${dias}</div>
          <details class="card cu-super"><summary><span class="label">Lista del súper de la semana ${i + 1}</span></summary><ul class="cu-ops">${lst(S.lista).map(h => `<li>${esc(h)}</li>`).join("")}</ul></details>
          <h3 class="rep-h">Tu entrenamiento de la semana ${i + 1}</h3>
          <div class="rep-two"><div class="card"><p class="label">Calentamiento</p><ul class="cu-ops">${lst(E.calentamiento).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div><div class="card"><p class="label">Pasos y cardio</p><p class="hint" style="margin-top:6px">${esc(lst(E.cardio)[i] || "")}</p></div></div>
          <div class="cu-dias">${ej}</div>
          <div class="rep-two"><div class="card"><p class="label">Estiramiento</p><ul class="cu-ops">${lst(E.estiramiento).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div><div class="card"><p class="label">Cómo ir subiendo</p><p class="hint" style="margin-top:6px">${esc(E.progresion)}</p></div></div>`;
      };
      const html = `
        <div class="card cu-card cu-top"><div><p class="label">Tu plan de este mes</p><p class="hint">Hecho el ${fecha(fila.plan_at || fila.created_at)} con tu peso de ${esc(fila.peso_kg)} kg.</p></div>
          <div class="cu-acc"><a class="btn btn-ghost" href="/plan?f=${encodeURIComponent(fila.id)}">Descargar PDF</a>${toca ? '<button type="button" class="btn btn-primary" id="cuNuevo">Actualizar mi plan del mes</button>' : ""}</div>
          ${toca ? "" : `<p class="hint cu-prox">Tu siguiente actualización: ${prox}</p>`}</div>
        <div class="strip af-strip cu-nums">
          <div class="stat"><b>${esc(N.kcal)}</b><span>calorías al día</span></div>
          <div class="stat"><b>${esc(N.prot)} g</b><span>proteína</span></div>
          <div class="stat"><b>${esc(N.carbs)} g</b><span>carbohidratos</span></div>
          <div class="stat"><b>${esc(N.grasa)} g</b><span>grasa</span></div>
          <div class="stat"><b>${esc(N.agua)} L</b><span>agua</span></div>
        </div>
        <p class="rep-lead">${esc(P.resumen)}</p>
        <div class="rep-two"><div class="card"><p class="label">Tu meta del mes</p><p class="cu-meta">${esc(M.peso)}</p><p class="hint">${esc(M.cara)}</p><p class="hint" style="margin-top:6px">Ritmo esperado: ${esc(M.ritmo || N.ritmo)}.</p></div>
          <div class="card"><p class="label">Cómo se va a notar en tu cara</p><p class="hint" style="margin-top:6px">${esc(P.en_tu_cara)}</p></div></div>
        <div class="tabs cu-sem" id="cuSem">${[0, 1, 2, 3].map(i => `<button type="button" data-s="${i}"${i === 0 ? ' class="active"' : ""}>Semana ${i + 1}</button>`).join("")}</div>
        <div id="cuSemBody">${semana(0)}</div>
        <div class="card"><p class="label">Si te falta algo</p><ul class="cu-ops">${lst(P.cambios).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div>
        <h3 class="rep-h">Lo que más se nota en tu cara</h3>
        <div class="rep-two"><div class="card"><p class="label">Para que tu cara no se hinche</p><ul class="cu-ops">${lst(K.hinchazon).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div>
          <div class="card"><p class="label">Bajar grasa y tu cara</p><p class="hint" style="margin-top:6px">${esc(K.grasa)}</p></div></div>
        <div class="card"><p class="label">Tus hábitos diarios</p><ul class="checks" style="margin:10px 0 0">${lst(P.habitos).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div>`;
      return { html, semana };
    }
    async function verPlan(box, fila) {
      const P = fila.plan, N = P.numeros || {}, lst = a => (Array.isArray(a) ? a : []);
      if (P.v === 2) {
        const dias2 = Math.floor((Date.now() - new Date(fila.created_at)) / 864e5), toca2 = dias2 >= DIAS_CU;
        const prox2 = new Date(+new Date(fila.created_at) + DIAS_CU * 864e5).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
        const v2 = planV2(P, fila, toca2, prox2);
        box.innerHTML = v2.html + `<h3 class="rep-h">Tu avance de físico</h3><div class="card" id="cuAvance"><p class="hint">Cargando tus fotos…</p></div>
          <p class="hint cu-nota">Es una guía general de alimentación y ejercicio, no un tratamiento médico. Si tienes alguna condición de salud, platícalo con tu médico antes de empezar.</p>`;
        $$("#cuSem button").forEach(b => { b.onclick = () => { $$("#cuSem button").forEach(x => x.classList.toggle("active", x === b)); $("#cuSemBody").innerHTML = v2.semana(+b.dataset.s); }; });
        if (toca2) $("#cuNuevo").onclick = () => formCuerpo(box, fila);
        return avanceCuerpo(fila);
      }
      const dias = Math.floor((Date.now() - new Date(fila.created_at)) / 864e5), toca = dias >= DIAS_CU;
      const prox = new Date(+new Date(fila.created_at) + DIAS_CU * 864e5).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
      box.innerHTML = `
        <div class="card cu-card cu-top"><div><p class="label">Tu plan de este mes</p><p class="hint">Hecho el ${fecha(fila.plan_at || fila.created_at)} con tu peso de ${esc(fila.peso_kg)} kg.</p></div>
          ${toca ? '<button type="button" class="btn btn-primary" id="cuNuevo">Actualizar mi plan del mes</button>' : `<p class="hint">Tu siguiente actualización: ${prox}</p>`}</div>
        <div class="strip af-strip cu-nums">
          <div class="stat"><b>${esc(N.kcal)}</b><span>calorías al día</span></div>
          <div class="stat"><b>${esc(N.prot)} g</b><span>proteína</span></div>
          <div class="stat"><b>${esc(N.carbs)} g</b><span>carbohidratos</span></div>
          <div class="stat"><b>${esc(N.grasa)} g</b><span>grasa</span></div>
          <div class="stat"><b>${esc(N.agua)} L</b><span>agua</span></div>
        </div>
        <p class="rep-lead">${esc(P.resumen)}</p>
        <div class="card"><p class="label">Cómo se va a notar en tu cara</p><p class="hint" style="margin-top:6px">${esc(P.en_tu_cara)}</p>${N.ritmo ? `<p class="hint" style="margin-top:8px">Ritmo esperado: ${esc(N.ritmo)}.</p>` : ""}</div>
        <h3 class="rep-h">Tus comidas</h3><p class="hint rep-sub">Un día tipo. En cada comida elige cualquiera de las opciones, todas dan más o menos lo mismo.</p>
        <div class="cu-comidas">${lst(P.comidas).map(c => `<div class="card"><p class="label">${esc(c.momento)}</p><ul class="cu-ops">${lst(c.opciones).map(o => `<li>${esc(o)}</li>`).join("")}</ul></div>`).join("")}</div>
        <h3 class="rep-h">Tu entrenamiento</h3>
        <div class="cu-dias">${lst((P.entreno || {}).dias).map(d => `<div class="card"><p class="label">${esc(d.dia)}</p><h4 class="cu-dh">${esc(d.enfoque)}</h4><ul class="cu-ej">${lst(d.ejercicios).map(e => `<li><span><b>${esc(e.nombre)}</b>${e.nota ? `<small>${esc(e.nota)}</small>` : ""}</span><i class="mono">${esc(e.series)} × ${esc(e.reps)}</i></li>`).join("")}</ul></div>`).join("")}</div>
        <div class="rep-two"><div class="card"><p class="label">Cardio y pasos</p><p class="hint" style="margin-top:6px">${esc((P.entreno || {}).cardio)}</p></div><div class="card"><p class="label">Cómo ir subiendo</p><p class="hint" style="margin-top:6px">${esc((P.entreno || {}).progresion)}</p></div></div>
        <div class="card"><p class="label">Hábitos que más se notan en tu cara</p><ul class="checks" style="margin:10px 0 0">${lst(P.habitos).map(h => `<li>${esc(h)}</li>`).join("")}</ul></div>
        <details class="card cu-super"><summary><span class="label">Lista del súper de la semana</span></summary><ul class="cu-ops">${lst(P.lista_super).map(h => `<li>${esc(h)}</li>`).join("")}</ul></details>
        <h3 class="rep-h">Tu avance de físico</h3>
        <div class="card" id="cuAvance"><p class="hint">Cargando tus fotos…</p></div>
        <p class="hint cu-nota">Es una guía general de alimentación y ejercicio, no un tratamiento médico. Si tienes alguna condición de salud, platícalo con tu médico antes de empezar.</p>`;
      if (toca) $("#cuNuevo").onclick = () => formCuerpo(box, fila);
      return avanceCuerpo(fila);
    }
    async function avanceCuerpo(fila) {
      // weight over time and first vs latest photos
      const filas = (cuRows || []).filter(x => x.peso_kg).slice().reverse();
      const prim = filas[0], ulti = filas[filas.length - 1];
      const pesos = filas.map(x => `<div class="cu-peso"><span>${new Date(x.created_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</span><b class="mono">${esc(x.peso_kg)} kg</b></div>`).join("");
      const dif = prim && ulti && prim !== ulti ? Math.round((ulti.peso_kg - prim.peso_kg) * 10) / 10 : null;
      const par = async x => Promise.all(FOTOS_CU.slice(0, 2).map(([k]) => { const r = (x.fotos || []).find(f => f.endsWith("/" + k + ".jpg")); return r ? urlFoto(r) : ""; }));
      const [fa, fb] = await Promise.all([par(prim || fila), prim && ulti && prim !== ulti ? par(ulti) : Promise.resolve(null)]);
      const fig = (urls, t) => `<figure><div class="cu-par">${urls.map(u => u ? `<img src="${u}" alt="${t}">` : "").join("")}</div><figcaption class="hint">${t}</figcaption></figure>`;
      $("#cuAvance").innerHTML = `<div class="cu-pesos">${pesos}${dif != null ? `<div class="cu-peso cu-dif"><span>Cambio total</span><b class="mono">${dif > 0 ? "+" : ""}${dif} kg</b></div>` : ""}</div>
        <div class="cu-cmp">${fig(fa, fb ? "Al empezar" : "Tus fotos de este mes")}${fb ? fig(fb, "Este mes") : ""}</div>
        ${fb ? "" : '<p class="hint" style="margin-top:10px">En tu siguiente actualización vas a ver aquí tus fotos lado a lado.</p>'}`;
    }

    let subCargando = false;
    async function suscripcionUI(forzar) {
      if (subCargando && !forzar) return; subCargando = true;
      const box = $("#progAccion"), precio = C.SUB_PRICE || "$349";
      $$("[data-sub-price]").forEach(e => { e.textContent = precio; });
      const boton = (txt, cls, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = txt; b.onclick = fn; box.appendChild(b); return b; };
      const enlace = (txt, href, cls) => { const a = document.createElement("a"); a.className = cls; a.href = href; a.textContent = txt; box.appendChild(a); };
      let st;
      try { st = await fnCall("suscripcion", { accion: "estado" }); }
      catch (e) { st = { activa: false }; }
      box.innerHTML = "";
      const fin = st.periodo_fin ? new Date(st.periodo_fin).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) : "";
      const accion = async (b, a, ok) => {
        const t = b.textContent; b.disabled = true; b.textContent = "Un momento…"; clearMsg($("#subMsg"));
        try { const r = await fnCall("suscripcion", { accion: a, moneda }); if (r.url) { location.href = r.url; return; } if (ok) ok(r); suscripcionUI(true); }
        catch (e) { b.disabled = false; b.textContent = t; msg($("#subMsg"), "No se pudo completar. Inténtalo de nuevo en un momento."); }
      };
      if (!st.activa) {
        $("#subL").textContent = "Seguimiento mensual"; $("#subT").textContent = st.mes_gratis ? "Tu primer mes va incluido" : "Mide tu avance cada mes";
        $("#subX").innerHTML = `Un escaneo completo cada mes con reporte nuevo, tu plan de nutrición y ejercicio, y tu progreso de cara y físico. ` + (st.mes_gratis
          ? `Con tu Plan Completo el primer mes es gratis. Después son <b class="mono">${esc(precio)}</b>${SUFIJO ? " " + SUFIJO : ""} al mes y cancelas cuando quieras.`
          : `<b class="mono">${esc(precio)}</b>${SUFIJO ? " " + SUFIJO : ""} al mes y cancelas cuando quieras.`);
        boton(st.mes_gratis ? "Activar mi mes gratis" : "Activar seguimiento", "btn btn-primary", function () { accion(this, "suscribir"); });
        enlace("Un escaneo suelto", "/analisis", "btn btn-ghost");
      } else {
        $("#subL").textContent = "Tu seguimiento mensual";
        if (st.prueba) {
          $("#subT").textContent = "Tu mes gratis está activo";
          $("#subX").textContent = st.cancela ? `Cancelaste tu seguimiento. No se te va a cobrar y termina el ${fin}.` : `Tu primer cobro es el ${fin}. Ese mismo día se libera tu primer escaneo del seguimiento para comparar tu avance.`;
        } else if (st.disponible) {
          $("#subT").textContent = "Tu escaneo de este mes está disponible";
          $("#subX").textContent = "Sube tus fotos nuevas y te armamos un reporte completo para comparar con el anterior.";
          enlace("Hacer mi escaneo del mes", "/analisis?seguimiento=1", "btn btn-primary");
        } else {
          $("#subT").textContent = "Ya hiciste tu escaneo de este mes";
          $("#subX").textContent = st.cancela ? `Tu suscripción termina el ${fin}.` : `El siguiente se libera el ${fin}, cuando se renueva tu suscripción.`;
        }
        if (st.cancela) {
          if (st.disponible) $("#subX").textContent += ` Tu suscripción termina el ${fin}.`;
          if (st.prueba) $("#subX").textContent = `Cancelaste tu seguimiento. No se te va a cobrar y termina el ${fin}.`;
          boton("Seguir con mi suscripción", "btn btn-ghost", function () { accion(this, "reactivar"); });
        } else {
          boton("Cancelar suscripción", "prog-link", function () {
            if (this.dataset.ok !== "1") { this.dataset.ok = "1"; this.textContent = `Confirmar: cancelar al terminar el periodo (${fin})`; return; }
            accion(this, "cancelar");
          });
        }
      }
      subCargando = false;
    }
    function grafica(serie) {
      const W = Math.max(300, Math.min(760, $("#progChart").clientWidth || 640)), H = W < 500 ? 180 : 210, pl = 30, pr = 22, pt = 18, pb = 26;
      const t0 = +serie[0].t, t1 = +serie[serie.length - 1].t, span = Math.max(1, t1 - t0);
      const X = t => serie.length === 1 ? (pl + W - pr) / 2 : pl + 18 + (W - pl - pr - 36) * ((+t - t0) / span);
      const vals = serie.map(s => +s.p.general), lo = Math.max(0, Math.floor(Math.min(...vals) - 1)), hi = Math.min(10, Math.ceil(Math.max(...vals) + 1));
      const Y = v => pt + (H - pt - pb) * (1 - (v - lo) / Math.max(1, hi - lo));
      let g = "";
      for (let v = lo; v <= hi; v++) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
      const pts = serie.map(s => [X(s.t), Y(+s.p.general)]);
      if (pts.length > 1) g += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="${pts.map(p => p.join(",")).join(" ")}"/>`;
      serie.forEach((s, i) => {
        const [x, y] = pts[i];
        g += `<circle cx="${x}" cy="${y}" r="5" fill="var(--ink)" stroke="var(--surface-raised)" stroke-width="2"/><text x="${x}" y="${y - 11}" text-anchor="middle" style="fill:var(--ink);font-weight:500">${(+s.p.general).toFixed(1)}</text>`;
        if (serie.length <= 6 || i === 0 || i === serie.length - 1) g += `<text x="${x}" y="${H - 6}" text-anchor="middle">${new Date(s.t).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</text>`;
      });
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tu calificación general en cada escaneo">${g}</svg>`;
    }
    function comparar(serie) {
      $("#progCmp").hidden = false;
      const opt = serie.map((s, i) => `<option value="${i}">${new Date(s.t).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "2-digit" })} · ${(+s.p.general).toFixed(1)}</option>`).join("");
      const a = $("#cmpA"), b = $("#cmpB"); a.innerHTML = opt; b.innerHTML = opt;
      a.value = 0; b.value = serie.length - 1;
      const firmar = (o) => sb.storage.from("fotos").createSignedUrl(`${user.id}/${o.id}/frente.jpg`, 3600).then(x => x.data ? x.data.signedUrl : "").catch(() => "");
      const fila = (n, va, vb, sub, d) => `<div class="sim-row"><span>${esc(n)}${sub ? `<small class="mono">${sub}</small>` : ""}</span><em class="sim-d ${Math.abs(d) < .05 ? "" : d > 0 ? "sube" : "baja"}">${sg1(d)}</em><b class="mono">${vb}</b></div>`;
      const pintarCmp = async () => {
        const A = serie[+a.value], B = serie[+b.value];
        $("#cmpLA").textContent = corta(A.t); $("#cmpLB").textContent = corta(B.t);
        $("#cmpPils").innerHTML = PIL.filter(([k]) => A.p[k] != null && B.p[k] != null)
          .map(([k, n]) => fila(n, A.p[k], B.p[k], `${(+A.p[k]).toFixed(1)} → ${(+B.p[k]).toFixed(1)}`, B.p[k] - A.p[k])).join("");
        const lista = o => [...((o.medidas || {}).medidas || []), ...(((o.medidas || {}).perfil || {}).medidas || [])];
        const ma = Object.fromEntries(lista(A.o).map(m => [m.id, m]));
        const ch = lista(B.o).filter(m => ma[m.id]).map(m => ({ m, o: ma[m.id], d: (m.puntaje - ma[m.id].puntaje) / 10 }))
          .filter(x => Math.abs(x.d) >= 0.2).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 10);
        $("#cmpMed").innerHTML = ch.length ? ch.map(x => fila(x.m.nombre, 0, (x.m.puntaje / 10).toFixed(1), `${x.o.valor}${x.o.unidad || ""} → ${x.m.valor}${x.m.unidad || ""}`, x.d)).join("")
          : '<p class="hint" style="padding:8px 0">Tus medidas casi no cambiaron entre estos dos escaneos.</p>';
        const [fa, fb] = await Promise.all([firmar(A.o), firmar(B.o)]);
        $("#cmpFA").style.backgroundImage = fa ? `url("${fa}")` : ""; $("#cmpFB").style.backgroundImage = fb ? `url("${fb}")` : "";
      };
      a.onchange = b.onchange = pintarCmp; pintarCmp();
    }
    function abrirSim() {
      // The simulator is part of the Plan Completo. With the Esencial it shows what it is and offers the upgrade.
      if (actual && actual.tier === "soft") {
        $("#simWait").hidden = true; $("#simBox").hidden = true;
        if ($("#p2SimVenta")) return; // Beta 2: the sale page (8.5) is shown by panel2.js
        const m = $("#simMsg"); if (m.querySelector(".rep-lock")) return;
        const U = C.UPSELL || {};
        m.className = "msg"; m.innerHTML = `<div class="card rep-lock"><div><p class="label">Plan Completo</p><h3 class="rep-lock-h">Simula los cambios en tu cara</h3><p class="hint">Mueve los controles y ve tu cara de frente y de perfil con cada cambio: corte, barba, piel, menos grasa y tratamientos de ejemplo, y cómo cambian tus medidas. Incluye el chat con tu reporte, la parte de procedimientos y tu primer mes de seguimiento gratis.</p></div><div class="rep-lock-r"><p class="mono rep-lock-p">${U.was ? `<s>${esc(U.was)}</s> ` : ""}${esc(U.now || "")}${SUFIJO ? " " + SUFIJO : ""}</p><button class="btn btn-primary" id="simUp">Agregar el Plan Completo</button><div class="msg" id="simUpMsg"></div></div></div>`;
        $("#simUp").onclick = async () => {
          const b = $("#simUp"), mm = $("#simUpMsg"); clearMsg(mm); b.disabled = true; b.textContent = "Procesando…";
          try { const x = await fnCall("upgrade-order", { order_id: actual.id }); if (x.url) { location.href = x.url; return; } location.reload(); }
          catch (e) { b.disabled = false; b.textContent = "Agregar el Plan Completo"; msg(mm, "No pudimos agregarlo. Inténtalo de nuevo en un momento."); }
        };
        return;
      }
      if (!sim && actual) {
        sim = import("/assets/js/simular.js?v=66").then(m => m.iniciar(actual)).then(() => { $("#simWait").hidden = true; $("#simBox").hidden = false; })
          .catch(e => { sim = null; $("#simWait").hidden = true; msg($("#simMsg"), e && e.message === "sin_foto" ? "No encontramos tu foto de frente para simular." : "No pudimos preparar el simulador. Vuelve a intentarlo en un momento."); });
      }
    }
    $$("#dashNav button").forEach(b => b.addEventListener("click", () => irA(b.dataset.tab)));
    // On a phone only the section tabs stay on screen: the top bar slides away going down and comes back going up
    {
      let y0 = scrollY, t = false;
      addEventListener("scroll", () => {
        if (t) return; t = true;
        requestAnimationFrame(() => {
          t = false; const y = scrollY, d = y - y0;
          if (Math.abs(d) < 6 && y > 120) return;
          document.documentElement.classList.toggle("nav-oculta", innerWidth <= 900 && y > 120 && d > 0 && !$("#reportArea").hidden);
          y0 = y;
        });
      }, { passive: true });
    }

    const li = arr => (arr || []).map(x => `<li>${esc(x)}</li>`).join("");
    const NIVEL = { alto: "Impacto alto", medio: "Impacto medio", bajo: "Impacto bajo" };
    const ESF = { bajo: "poco esfuerzo", medio: "esfuerzo medio", alto: "mucho esfuerzo" };

    // ---- the customer's protocol card, same look as the sample on the home page
    const radar = (ejes, W = 240, H = 200) => {
      const cx = W / 2, cy = H / 2 + 4, R = 70, n = ejes.length;
      const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v / 10, cy + Math.sin(a) * R * v / 10]; };
      const poly = (f) => ejes.map((e, i) => pt(i, f(e)).map(x => x.toFixed(1)).join(",")).join(" ");
      let g = '<g fill="none" stroke="#DDE2E6">' + [10, 7, 4].map(v => `<polygon points="${poly(() => v)}"/>`).join("") + "</g>";
      g += `<polygon points="${poly(e => e.pot)}" fill="#B9C9C2" fill-opacity=".45" stroke="#9FB3AB"/><polygon points="${poly(e => e.hoy)}" fill="#6E7E8E" fill-opacity=".4" stroke="#6E7E8E"/>`;
      g += '<g class="t2">' + ejes.map((e, i) => { const [x, y] = pt(i, 11.8); return `<text x="${x.toFixed(1)}" y="${(y + 2).toFixed(1)}" text-anchor="${Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end"}">${esc(e.n.toUpperCase())}</text>`; }).join("") + "</g>";
      return `<svg viewBox="-40 -6 ${W + 80} ${H + 8}" class="radar" role="img" aria-label="Tus valores actuales y tu potencial">${g}</svg>`;
    };
    function protocolo(r, o) {
      const box = $("#protoCard"); if (!box) return;
      const a = o.answers || {}, P = r.puntajes || {}, pot = r.potencial || {}, lon = r.longevidad || {};
      const nombre = (a.nombre || (user.user_metadata || {}).full_name || "").split(" ")[0];
      const pid = "RS-" + String(o.id).replace(/[^0-9a-f]/gi, "").slice(0, 4).toUpperCase();
      const g = Object.fromEntries((r.grupos || []).map(x => [x.id, x]));
      const ejes = (pot.grupos || []).filter(x => g[x.id] && g[x.id].puntaje != null).map(x => ({ n: (t => t.charAt(0).toUpperCase() + t.slice(1))(g[x.id].titulo.replace(/^Zona de /, "")), hoy: g[x.id].puntaje, pot: Math.max(g[x.id].puntaje, x.valor) }));
      const foto = (actual && actual.url) || "", proy = null;
      const dd = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "";
      const f1 = v => (typeof v === "number" ? v.toFixed(1) : "–");
      box.innerHTML = `<div class="rp rp-live">
        <div class="rp-main">
          <div class="rp-top"><img src="/assets/img/mark-ink.svg" alt=""><span>PROTOCOLO / #${pid}</span></div>
          <h3>Protocolo de <span>${esc(nombre || "tu cara")}</span></h3>
          <div class="rp-photos">
            <figure>${foto ? `<img src="${foto}" alt="Hoy">` : ""}<figcaption>HOY</figcaption></figure>
            <figure class="${proy ? "" : "rp-pend"}">${proy ? `<img src="${proy}" alt="Tu proyección">` : `<div><b>Tu proyección</b><span>Se está preparando. Aparece aquí en cuanto esté lista.</span></div>`}<figcaption>PROYECCIÓN</figcaption></figure>
          </div>
          <div class="rp-cols">
            <div><h4>Potencial proyectado</h4><p>Hoy tienes <b>${f1(P.general)}</b>. Siguiendo tu plan sin procedimientos podrías llegar a <b>${f1(pot.general_soft)}</b>${pot.general_hard ? `, y a <b>${f1(pot.general_hard)}</b> sumando procedimientos` : ""}.</p>
              <ul>${ejes.map(e => `<li>${esc(e.n)}</li>`).join("")}</ul></div>
            <div>${ejes.length >= 3 ? radar(ejes) : ""}<div class="rp-legend"><span><i style="background:#B9C9C2"></i>POTENCIAL</span><span><i style="background:#6E7E8E"></i>HOY</span></div></div>
          </div>
          ${lon.edad_visual ? `<p class="rp-line">${lon.edad_visual === a.edad ? "Hoy aparentas <span>tu edad</span>" : lon.edad_visual < a.edad ? `Hoy aparentas <span>${a.edad - lon.edad_visual} años menos</span> que tu edad real` : `Hoy aparentas <span>${lon.edad_visual - a.edad} años más</span> que tu edad real`}.</p>
          <div class="rp-ages three"><div><small>Edad real</small><b>${esc(a.edad)}</b></div><div><small>Edad visual hoy</small><b>${esc(lon.edad_visual)}</b></div><div class="dark"><small>Con tu plan</small><b>${esc(lon.edad_visual_meta)}</b></div></div>` : ""}
        </div>
        <div class="rp-side">
          <div class="rp-card"><h4>Perfil</h4>
            <div class="rp-user">${foto ? `<img src="${foto}" alt="">` : ""}<div><b>${esc(nombre || "Tú")}</b><span>Protocolo ID: #${pid}</span></div></div>
            <dl>${dd("País", a.pais)}${dd("Edad", a.edad ? a.edad + " años" : "")}${dd("Sexo", a.sexo ? a.sexo.charAt(0).toUpperCase() + a.sexo.slice(1) : "")}${dd("Objetivo", a.objetivo)}${dd("Piel", a.piel)}${dd("Rutina", a.rutina)}${dd("Presupuesto", a.presupuesto)}${dd("Tiempo al día", a.tiempo)}</dl></div>
          ${lon.lectura ? `<div class="rp-card"><h4>Edad visual</h4><p>${esc(lon.lectura)}</p></div>` : ""}
        </div>
      </div>`;
      box.hidden = false;
      traerProyeccion(o, "soft", box.querySelector(".rp-pend"));
    }
    // asks for the projection; the first time it is made (some seconds), after that it comes back at once
    async function traerProyeccion(o, tipo, fig, intento = 0) {
      if (!fig) return;
      try {
        const x = await fnCall("proyeccion", { order_id: o.id, tipo });
        if (x.generando) { if (intento < 12) setTimeout(() => traerProyeccion(o, tipo, fig, intento + 1), 10000); return; }
        if (!x.url) return;
        const cap = fig.querySelector("figcaption"); fig.classList.remove("rp-pend");
        fig.innerHTML = `<img src="${x.url}" alt="Tu proyección">`; if (cap) fig.appendChild(cap);
        fig.querySelector("img").onclick = () => window.open(x.url, "_blank");
      } catch (e) { /* not configured yet or failed: the card keeps saying it is being prepared */ }
    }

    async function pintar(r0, o) {
      const r = {}; Object.keys(r0 || {}).forEach(k => { r[k] = parsear(r0[k]); });
      $("#repBody").hidden = false;
      $("#repResumen").textContent = r.resumen || "";
      const pdf = $("#repPdf"); if (pdf) { pdf.href = "/reporte?pedido=" + encodeURIComponent(o.id); pdf.hidden = false; }

      if (o.medidas && o.medidas.medidas) try {
        const firmar = k => sb.storage.from("fotos").createSignedUrl(`${user.id}/${o.id}/${k}.jpg`, 3600).then(x => x.data ? x.data.signedUrl : "").catch(() => "");
        const pf = o.medidas.perfil;
        const [{ montarAnalisis }, foto, fotoP] = await Promise.all([import("/assets/js/analisis-ui.js?v=4"), firmar("frente"), pf ? firmar(pf.foto || "perfil_izq") : ""]);
        // the same overall rating as the start of the report; the measurements are shown against their ranges
        const gen = (r.puntajes || {}).general;
        montarAnalisis($("#fqRoot"), {
          frente: { data: o.medidas, src: foto }, perfil: pf ? { data: pf, src: fotoP } : null,
          general: typeof gen === "number" ? gen : null,
          nivel: v => v < 4.5 ? "Por debajo del promedio" : v < 5.5 ? "En el promedio" : v < 6.5 ? "Arriba del promedio" : v < 7.5 ? "Atractivo" : v < 8.5 ? "Muy atractivo" : "Excepcional"
        });
        const peB = $("#peBtns");
        if (peB) {
          peB.hidden = false;
          const bP = peB.querySelector('[data-pe="perfil"]'); bP.hidden = !pf;
          peB.querySelectorAll("[data-pe]").forEach(b => b.onclick = async () => {
            const vista = b.dataset.pe, key = vista === "perfil" ? (pf.foto || "perfil_izq") : "frente";
            b.disabled = true; clearMsg($("#peMsg"));
            try {
              const [img, { editarPuntos }] = await Promise.all([cargarFoto(o, key), import("/assets/js/puntos.js?v=12")]);
              const res = await editarPuntos({ vista, img, sexo: (o.answers || {}).sexo });
              if (res) {
                const datos = vista === "perfil" ? { ...compactarPerfil(res), foto: key } : compactar(res);
                await fnCall("generar-reporte", { order_id: o.id, accion: "ajustar", vista, datos });
                msg($("#peMsg"), "Listo. Guardamos tus puntos y recalculamos tus medidas.", "ok");
                setTimeout(() => location.reload(), 900);
              }
            } catch (e) { msg($("#peMsg"), "No pudimos guardar tus puntos. Inténtalo de nuevo en un momento."); }
            b.disabled = false;
          });
        }
        const n = o.medidas.medidas.length + (pf ? pf.medidas.length : 0);
        $("#repCuenta").textContent = n + " medidas en " + (pf ? "frente y perfil" : "tu foto de frente");
        if (foto) $("#dFoto").style.backgroundImage = `url("${foto}")`;
        const otra = !actual || actual.id !== o.id;
        actual = { id: o.id, tier: o.tier, url: foto, urlPerfil: fotoP || null, fotoPerfil: pf ? (pf.foto || "perfil_izq") : null, sexo: (o.answers || {}).sexo, base: (o.medidas && o.medidas.beta2 && o.medidas.beta2.resumen) || null, pp: (o.medidas && o.medidas.beta2 && o.medidas.beta2.pp) || null, ia: b => fnCall("proyeccion", b) };
        if (otra) { sim = null; $("#simBox").hidden = true; $("#simWait").hidden = false; }
        // someone may have opened Simular before the photo was ready
        if ($('.dash-tab[data-tab="simular"]').classList.contains("active")) abrirSim();
      } catch (e) { console.warn("medidas", e); }

      // ---- inicio
      const P = r.puntajes || {}, f1 = v => (typeof v === "number" ? v.toFixed(1) : "–");
      const nivel = v => v == null ? "" : v < 4.5 ? "Por debajo del promedio" : v < 5.5 ? "En el promedio" : v < 6.5 ? "Arriba del promedio" : v < 7.5 ? "Atractivo" : v < 8.5 ? "Muy atractivo" : "Excepcional";
      $("#dScore").textContent = f1(P.general);
      $("#dNivel").textContent = nivel(P.general) + (P.general != null ? ". 5 es el promedio de la población." : "");
      const PIL = [["armonia", "Armonía", "medidas"], ["angularidad", "Angularidad", "rasgos"], ["dimorfismo", "Dimorfismo", "rasgos"], ["rasgos", "Rasgos", "rasgos"]];
      $("#dPilares").innerHTML = PIL.filter(x => P[x[0]] != null).map(([k, n, t]) => `<button type="button" class="visor-zone" data-ir="${t}"><span>${n}</span><i><b style="width:${P[k] * 10}%"></b></i><em class="mono">${f1(P[k])}</em></button>`).join("");
      $("#dEval").textContent = (r.evaluaciones || "") + " evaluaciones";
      const arq = r.arquetipo; $("#dArqCard").hidden = !(arq && arq.nombre);
      if (arq && arq.nombre) { $("#dArqN").textContent = arq.nombre.charAt(0).toUpperCase() + arq.nombre.slice(1); $("#dArqT").textContent = arq.texto || ""; }
      $("#dTop").innerHTML = (r.prioridades || []).slice(0, 3).map((p, i) => `<div class="rep-item"><b><span class="mono rep-n">${i + 1}</span>${esc(p.titulo)}</b><p class="rep-tags"><span class="rep-tag rep-${esc(p.impacto)}">${esc(NIVEL[p.impacto] || p.impacto)}</span><span class="rep-tag">${esc(ESF[p.esfuerzo] || p.esfuerzo)}</span></p></div>`).join("");

      protocolo(r, o);

      // ---- rasgos
      const TIT = { angularidad: ["Angularidad", "Qué tan definida se ve tu estructura: pómulos, mandíbula, mentón y cuello. Depende mucho de la grasa corporal, la retención de líquidos y la postura."], dimorfismo: ["Dimorfismo", "Qué tanto cada rasgo se acerca a lo que se percibe como atractivo para tu sexo."], rasgos: ["Rasgos", "La calidad de cada rasgo por separado: piel, ojos, cejas, nariz, cabello, labios y sonrisa."] };
      $("#pilaresBox").innerHTML = Object.keys(TIT).map(k => {
        const gs = (r.grupos || []).filter(g => g.pilar === k); if (!gs.length) return "";
        return `<div class="pil"><div class="pil-top"><div><h3>${TIT[k][0]}</h3><p class="hint">${TIT[k][1]}</p></div><p class="mono pil-n">${f1(P[k])}<span> / 10</span></p></div><div class="pil-grupos">${gs.map(g =>
          `<div class="card pil-g"><div class="rep-zona-top"><b>${esc(g.titulo)}</b><span class="mono">${f1(g.puntaje)}</span></div>${g.items.map(x =>
            `<div class="pil-row"><div class="pil-row-t"><span>${esc(x.nombre)}</span><i><b class="${x.puntaje < 4.5 ? "bajo" : x.puntaje >= 6.5 ? "alto" : ""}" style="width:${x.puntaje * 10}%"></b></i><em class="mono">${f1(x.puntaje)}</em></div><p class="hint">${esc(x.nota)}</p></div>`).join("")}</div>`).join("")}</div></div>`;
      }).join("");
      $$("#reportArea [data-ir]").forEach(b => { b.onclick = () => irA(b.dataset.ir); });

      $("#repFortalezas").innerHTML = (r.fortalezas || []).map(f => `<div class="rep-item"><b>${esc(f.titulo)}</b><p class="hint">${esc(f.texto)}</p></div>`).join("");
      $("#repPrioridades").innerHTML = (r.prioridades || []).map((p, i) => `<div class="rep-item"><b><span class="mono rep-n">${i + 1}</span>${esc(p.titulo)}</b><p class="hint">${esc(p.texto)}</p><p class="rep-tags"><span class="rep-tag rep-${esc(p.impacto)}">${esc(NIVEL[p.impacto] || p.impacto)}</span><span class="rep-tag">${esc(ESF[p.esfuerzo] || p.esfuerzo)}</span></p></div>`).join("");

      const zonas = Object.fromEntries((o.medidas && o.medidas.resumen ? o.medidas.resumen.zonas : []).map(z => [z.id, z]));
      $("#repZonas").innerHTML = (r.zonas || []).map(z => {
        const s = zonas[z.id];
        // zone score: the AI one on the same /10 scale as the overall, or the measured /100 on older reports
        const ia = r.zonas_ia && typeof r.zonas_ia[z.id] === "number" ? Number(r.zonas_ia[z.id]).toFixed(1) : null;
        return `<div class="card rep-zona"><div class="rep-zona-top"><b>${esc(s ? s.nombre : z.id)}</b>${ia ? `<span class="mono">${ia}</span>` : s ? `<span class="mono">${s.puntaje}</span>` : ""}</div><p class="hint">${esc(z.lectura)}</p><ul class="rep-list">${li(z.acciones)}</ul></div>`;
      }).join("");

      const bloque = (x) => x && x.lectura ? `<p class="hint">${esc(x.lectura)}</p><ul class="rep-list">${li(x.acciones)}</ul>` : "";
      const extra = [["Perfil", r.perfil], ["Sonrisa", r.sonrisa], ["Tres cuartos", r.tres_cuartos]].filter(x => x[1] && x[1].lectura);
      $("#repAngulos").innerHTML = extra.map(([t, x]) => `<div class="card rep-zona"><div class="rep-zona-top"><b>${t}</b></div>${bloque(x)}</div>`).join("");
      $("#repAngulosH").hidden = !extra.length;
      const piel = r.piel || {};
      $("#repPiel").innerHTML = `<p class="hint">${esc(piel.lectura)}</p><ul class="rep-list">${li(piel.acciones)}</ul>`;

      const col = r.color || {};
      const sw = arr => (arr || []).map(c => `<span class="rep-sw" title="${esc(c.nombre)}"><i style="background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#ccc"}"></i>${esc(c.nombre)}</span>`).join("");
      $("#repColor").innerHTML = `<p class="rep-sub-t">Subtono <b>${esc(col.subtono)}</b>${col.contraste ? ` · contraste <b>${esc(col.contraste)}</b>` : ""}</p><p class="hint">${esc(col.lectura)}</p><p class="label rep-mini">Te favorecen</p><div class="rep-sws">${sw(col.paleta)}</div><p class="label rep-mini">Mejor evitar</p><div class="rep-sws">${sw(col.evitar)}</div>`;

      const cb = r.cabello_barba || {};
      $("#repCabello").innerHTML = `<p class="label rep-mini">Cortes</p><ul class="rep-list">${li(cb.cortes)}</ul><p class="label rep-mini">${(o.answers || {}).sexo === "mujer" ? "Contorno" : "Barba"}</p><ul class="rep-list">${li(cb.barba)}</ul><p class="label rep-mini">Cejas</p><ul class="rep-list">${li(cb.cejas)}</ul>${(cb.lentes || []).length ? `<p class="label rep-mini">Lentes</p><ul class="rep-list">${li(cb.lentes)}</ul>` : ""}`;

      $("#repPlanFases").innerHTML = (r.plan || []).map(f => `<div class="card rep-fase"><p class="label">${esc(f.fase)}</p>${(f.pasos || []).map(p => `<div class="rep-paso"><b>${esc(p.accion)}</b><p class="hint">${esc(p.porque)}</p></div>`).join("")}</div>`).join("");

      const av = $("#repAvanzado");
      if (o.tier === "hard" && (r.avanzado || []).length) {
        av.innerHTML = `<h3 class="rep-h">Procedimientos a considerar</h3><p class="hint rep-sub">Información general para que llegues mejor preparado a una consulta. Cada caso lo debe evaluar un médico certificado.</p><div class="rp rp-live rp-hard"><div class="rp-main"><div class="rp-photos"><figure>${actual && actual.url ? `<img src="${actual.url}" alt="Hoy">` : ""}<figcaption>HOY</figcaption></figure><figure class="rp-pend"><div><b>Tu proyección con procedimientos</b><span>Se está preparando. Aparece aquí en cuanto esté lista.</span></div><figcaption>HARDMAXING</figcaption></figure></div><p class="hint" style="margin-top:10px">Simulación ilustrativa de un resultado sutil y realista. No es una promesa de resultado.</p></div></div><div class="rep-zonas">${r.avanzado.map(a => `<div class="card rep-zona"><b>${esc(a.nombre)}</b><p class="hint" style="margin-top:8px">${esc(a.que_hace)}</p><p class="hint" style="margin-top:8px"><b>Antes de decidir.</b> ${esc(a.considerar)}</p></div>`).join("")}</div>`;
        traerProyeccion(o, "hard", av.querySelector(".rp-hard .rp-pend"));
      } else if (o.tier === "soft") {
        const U = C.UPSELL || {};
        av.innerHTML = `<div class="card rep-lock"><div><p class="label">Plan Completo</p><h3 class="rep-lock-h">Simulador y procedimientos</h3><p class="hint">El simulador para ver tu cara con cada cambio, qué procedimientos se suelen considerar para un rostro con tus proporciones y qué pensar antes de una consulta. Incluye el chat con tu reporte y tu primer mes de seguimiento gratis.</p></div><div class="rep-lock-r"><p class="mono rep-lock-p">${U.was ? `<s>${esc(U.was)}</s> ` : ""}${esc(U.now || "")}${SUFIJO ? " " + SUFIJO : ""}</p><button class="btn btn-primary" id="repUp">Agregar a mi reporte</button><div class="msg" id="repUpMsg"></div></div></div>`;
        $("#repUp").onclick = async () => {
          const b = $("#repUp"), m = $("#repUpMsg"); clearMsg(m); b.disabled = true; b.textContent = "Procesando…";
          try {
            const x = await fnCall("upgrade-order", { order_id: o.id });
            if (x.url) { location.href = x.url; return; }
            o.tier = "hard"; $("#repPlan").textContent = (C.PLAN_NAMES || {}).hard || "Plan Completo";
            av.innerHTML = ""; generar(o);
          } catch (e) { b.disabled = false; b.textContent = "Agregar a mi reporte"; msg(m, "No pudimos agregarlo. Inténtalo de nuevo en un momento."); }
        };
      } else av.innerHTML = "";

      // Beta 2 panel (Figma 9.1 to 9.6): Resumen, Análisis and Plan are drawn from this same report
      try {
        const m = await import("/assets/js/panel2.js?v=75"); P2 = m;
        await m.montar({ r, o, sb, user, irA, moneda, planNombre: (C.PLAN_NAMES || {})[o.tier] || "", fecha: fecha(o.paid_at || o.created_at), chatIncluido: chatIncluido(o),
          guardarPerfil: async (p, foto) => { const datos = { ...compactarPerfil(p), foto: foto || "perfil_izq" }; await fnCall("generar-reporte", { order_id: o.id, accion: "ajustar", vista: "perfil", datos }); o.medidas.perfil = datos; },
          preguntar: q => { irA("chat"); if (chatIncluido(o)) setTimeout(() => { $("#chatIn").value = q; $("#chatIn").focus(); }, 60); },
          upgrade: async b => {
            const mm = b.parentElement.querySelector("[data-up-msg]"); if (mm) clearMsg(mm); b.disabled = true; const t = b.textContent; b.textContent = "Procesando…";
            try { const x = await fnCall("upgrade-order", { order_id: o.id }); if (x.url) { location.href = x.url; return; } location.reload(); }
            catch (e) { b.disabled = false; b.textContent = t; if (mm) msg(mm, "No pudimos abrir el pago. Inténtalo de nuevo en un momento."); }
          } });
      } catch (e) { console.warn("panel2", e); }
    }

    // someone without a password who logs out could not get back in, so warn them once
    let avisoSalir = false;
    $("#logout").addEventListener("click", async () => {
      const u = await getUser(), ac = $("#acceso");
      if (u && (u.user_metadata || {}).sin_clave && !avisoSalir && ac && !ac.hidden) {
        avisoSalir = true; ac.scrollIntoView({ behavior: "smooth", block: "center" });
        const m = ac.querySelector(".msg"); if (m) msg(m, "Antes de salir, crea tu contraseña. Si no, no vas a poder volver a entrar a tu reporte.");
        $("#logout").textContent = "Cerrar sesión de todos modos";
        return;
      }
      if (sb) await sb.auth.signOut(); location.href = "/";
    });

    $("#deletePhotos").addEventListener("click", async () => {
      const m = $("#privMsg"); clearMsg(m);
      if (!sb) return notReady(m);
      if (!(await confirmar({ titulo: "¿Borrar todas tus fotos?", texto: "Tus reportes se quedan en tu cuenta, pero ya no vamos a tener tus fotos para nuevos análisis. Esto no se puede deshacer.", boton: "Sí, borrar mis fotos" }))) return;
      try { const r = await fnCall("delete-photos", {}); msg(m, `Listo. Borramos ${r.deleted} fotos.`, "ok"); }
      catch (e) { msg(m, "No pudimos borrar tus fotos. Escríbenos a contacto@resalta.co."); }
    });

    $("#deleteAccount").addEventListener("click", async () => {
      const m = $("#privMsg"), b = $("#deleteAccount"); clearMsg(m);
      if (!sb) return notReady(m);
      const st = await fnCall("suscripcion", { accion: "estado" }).catch(() => ({}));
      const extra = st.activa ? " También cancelamos tu seguimiento mensual y ya no se te cobra." : "";
      if (!(await confirmar({ titulo: "¿Borrar tu cuenta?", texto: "Se borra todo: tus reportes, tus fotos, tus medidas y tu acceso. No lo podemos recuperar después." + extra, boton: "Borrar mi cuenta", palabra: "BORRAR" }))) return;
      b.disabled = true; b.textContent = "Borrando tu cuenta…";
      try {
        await fnCall("delete-photos", { accion: "cuenta", confirmar: "BORRAR" });
        try { sessionStorage.clear(); } catch (e) {}
        await sb.auth.signOut().catch(() => {});
        location.href = "/?cuenta=borrada";
      } catch (e) {
        b.disabled = false; b.textContent = "Borrar mi cuenta";
        msg(m, e.message === "No pudimos cancelar tu suscripción" ? "No pudimos cancelar tu suscripción, así que no borramos nada. Inténtalo de nuevo o escríbenos a contacto@resalta.co." : "No pudimos borrar tu cuenta. Inténtalo de nuevo o escríbenos a contacto@resalta.co.");
      }
    });
  }
})();

// home: how-it-works video. Put the video URL in data-video and it plays in place.
document.querySelectorAll(".how-video").forEach(box => {
  const btn = box.querySelector(".how-play");
  btn && btn.addEventListener("click", () => {
    const src = box.dataset.video;
    if (!src) { const t = box.querySelector(".how-pronto"); if (t) { t.textContent = "El video sale muy pronto"; } return; }
    const v = document.createElement("video");
    v.src = src; v.controls = true; v.playsInline = true; v.autoplay = true;
    box.appendChild(v); v.play().catch(() => {});
  });
});

// after deleting an account they land on the home page with a short confirmation
if (new URLSearchParams(location.search).get("cuenta") === "borrada") {
  const t = document.createElement("div"); t.className = "aviso-top"; t.setAttribute("role", "status");
  t.textContent = "Listo, borramos tu cuenta y todo lo que tenía.";
  document.body.appendChild(t); history.replaceState(null, "", location.pathname);
  setTimeout(() => t.remove(), 6000);
}

// mobile menu: the burger turns into an X, taps outside or on a link close it, and the page behind doesn't scroll
(() => {
  const btn = document.getElementById("menuBtn"), nav = document.getElementById("navLinks");
  if (!btn || !nav) return;
  const poner = abierto => {
    nav.classList.toggle("open", abierto);
    btn.setAttribute("aria-expanded", String(abierto));
    btn.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
    document.documentElement.classList.toggle("menu-abierto", abierto);
  };
  btn.addEventListener("click", e => { e.stopPropagation(); poner(!nav.classList.contains("open")); });
  document.addEventListener("click", e => { if (nav.classList.contains("open") && !nav.contains(e.target)) poner(false); });
  nav.addEventListener("click", e => { if (e.target.closest("a")) poner(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { poner(false); btn.focus(); } });
  matchMedia("(min-width:861px)").addEventListener("change", m => { if (m.matches) poner(false); });
})();

// smooth, premium scrolling on the marketing pages (Lenis): links to a section ease in and out
// instead of jumping. Pages with forms or tools keep the browser's normal scrolling.
(() => {
  const pg = document.body.dataset.page || "";
  if (!/^(index|blog|blog-.+|creadores|privacidad|terminos|404)$/.test(pg)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const nav = document.querySelector(".site-header .nav");
  let lenis = null;
  document.addEventListener("click", e => {
    if (!lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href*="#"]'); if (!a) return;
    const u = new URL(a.getAttribute("href"), location.href);
    const mismaPagina = u.origin === location.origin && (u.pathname === location.pathname || (u.pathname === "/" && /^\/(index(\.html)?)?$/.test(location.pathname)));
    if (!mismaPagina || !u.hash || u.hash === "#") return;
    const el = document.getElementById(decodeURIComponent(u.hash.slice(1))); if (!el) return;
    e.preventDefault();
    lenis.start();
    const dist = Math.abs(el.getBoundingClientRect().top);
    lenis.scrollTo(el, { offset: -((nav ? nav.getBoundingClientRect().bottom : 0) + 16), duration: Math.min(1.9, 1 + dist / 5000), easing: ease });
    try { history.pushState(null, "", u.hash); } catch (err) {}
  });
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/lenis@1.3.29/dist/lenis.min.js";
  s.integrity = "sha384-OHGPFWKcc+jP8Q7LpOJtmcyBSz6L1L/nH2wKWNQ456cvisoFPacxtBsDQPmwEjLu"; s.crossOrigin = "anonymous"; s.async = true;
  s.onload = () => {
    if (!window.Lenis) return;
    // normal wheel and finger scrolling stay native; only clicks on section links glide
    lenis = new Lenis({ smoothWheel: false, syncTouch: false, allowNestedScroll: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    // the phone menu and pop-ups lock the page; the smooth scroll pauses with them
    const sync = () => { const c = document.documentElement.classList; (c.contains("menu-abierto") || c.contains("esc-on") || c.contains("fq-abierto")) ? lenis.stop() : lenis.start(); };
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  };
  document.head.appendChild(s);
})();
