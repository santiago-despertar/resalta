// Resalta Beta 2: the customer panel with the FaceIQ-style structure (Figma 9.1 to 9.6, Matías's spec).
// Resumen, Análisis, Plan, Simular and Preguntar for Esencial and Completo. The data is the report the AI wrote
// (pillars, items, plan, procedures) plus the harmony pillar measured with Matías's 66 measurements.

import { NIVELES, EF, COSTO, CATALOGO, corteDe, barbaDe, cejasDe, lentesDe, evita, dibujoCorte, dibujoBarba, dibujoCejas, dibujoLentes, nombreDe, peinarDe, fotoDe, PRECIO } from "/assets/js/estilo.js?v=8";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const f1 = v => (typeof v === "number" && isFinite(v) ? v.toFixed(1) : "–");
const f2 = v => (typeof v === "number" && isFinite(v) ? v.toFixed(2) : "–");
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PIL = [["armonia", "Armonía"], ["angularidad", "Angularidad"], ["dimorfismo", "Dimorfismo"], ["rasgos", "Rasgos"]];
const DESC = {
  general: "Tu puntaje completo, sumando los 4 pilares",
  armonia: "Qué tan bien encajan tus proporciones entre sí. Cada medida se compara con su rango ideal: entre más cerca del centro de la barra, mejor.",
  angularidad: "Qué tan definida se ve tu estructura: pómulos, mandíbula, mentón y cuello. Depende mucho de la grasa corporal, la retención de líquidos y la postura.",
  dimorfismo: "Qué tanto cada rasgo se acerca a lo que se percibe como atractivo para tu sexo.",
  rasgos: "La calidad de cada rasgo por separado: piel, ojos, cejas, nariz, cabello, labios y sonrisa.",
};
const color = p => p == null ? "" : p < 5 ? "rojo" : p < 7 ? "ambar" : "verde";
const sev = p => p == null || p >= 7 ? null : p >= 5 ? "leve" : p >= 3 ? "moderado" : "severo";
const SEV_T = { leve: "Leve", moderado: "Moderado", severo: "Severo" };

let A = null; // armonia.js
let S = null; // state of the mounted panel

// ---------- entry point, called by app.js once the report is painted
export async function montar(ctx) {
  A = A || await import("/assets/js/armonia.js?v=4");
  const { r, o } = ctx;
  const b2 = (o.medidas && o.medidas.beta2) || null;
  S = { ...ctx, b2, P: puntajes(r, b2), pil: { res: "general", fort: "armonia", mej: "armonia", pot: "general", an: "armonia", anVista: "frente", plan: "general" }, abiertos: {} };
  for (const k in IMGS) delete IMGS[k]; // the photos belong to one analysis
  S.items = itemsPorPilar(r, b2);
  pintarResumen(); pintarAnalisis(); pintarPlan(); ventas();
  const rgCtx = $("#rgCtx"); if (rgCtx && S.P.general != null) rgCtx.textContent = `Con tu análisis · ${f1(S.P.general)}`;
  fotos();
  // measured with an older version: front first, then the profile (one after the other, so the saves don't cross)
  if (b2) (async () => {
    if ((b2.vf || 1) < A.VERSION_FRENTE) await medirFrenteOtraVez();
    if (!tienePerfil() || (S.b2.vp || 1) < A.VERSION_PERFIL) await medirPerfilOtraVez();
  })();
  if (!b2 && o.medidas) completarArmonia(); // reports from before Beta 2: measure the 66 now, once
}

// ---------- the free preview's Análisis tab: the same view, with only the front harmony numbers open.
// Profile, the other pillars, the point editor and Resalta GPT stay locked (data-vp-lock opens the upgrade in app.js).
export async function montarPrevia(ctx) {
  A = A || await import("/assets/js/armonia.js?v=4");
  const b2 = (ctx.o.medidas && ctx.o.medidas.beta2) || null;
  S = { ...ctx, r: {}, b2, previa: true, anBox: ctx.box, P: { armonia: b2 && b2.resumen ? b2.resumen.armonia : null }, pil: { an: "armonia", anVista: "frente" }, abiertos: {}, _pasos: [], planNombre: "Vista previa" };
  for (const k in IMGS) delete IMGS[k];
  S.items = itemsPorPilar(S.r, b2);
  pintarAnalisis();
}

// pillars: the AI ones from the report; harmony from Matías's measurements when there are; general = average of the 4
function puntajes(r, b2) {
  const P = { ...(r.puntajes || {}) };
  if (b2 && b2.resumen && b2.resumen.armonia != null) {
    P.armonia = b2.resumen.armonia;
    const xs = PIL.map(([k]) => P[k]).filter(v => typeof v === "number");
    if (xs.length === 4) P.general = Math.round(xs.reduce((s, v) => s + v, 0) / 4 * 10) / 10;
  }
  return P;
}

function itemsPorPilar(r, b2) {
  const out = { armonia: [], angularidad: [], dimorfismo: [], rasgos: [] };
  if (b2) for (const [vista, ms] of [["frente", b2.frente || []], ["perfil", b2.perfil || []]]) for (const m of ms) if (m.puntaje != null) out.armonia.push({ vista, ...m, pilar: "armonia", tipo: "medida" });
  for (const g of r.grupos || []) for (const x of g.items || []) if (out[g.pilar] && typeof x.puntaje === "number") out[g.pilar].push({ ...x, grupo: g.titulo, pilar: g.pilar, tipo: "rasgo" });
  return out;
}

const lugarDe = (v, k) => { const q = v == null ? null : A.percentil(v, k === "general" ? "general" : k); return q ? (q.top <= 50 ? `Top ${q.top}%` : `Abajo ${100 - q.top}%`) : ""; };
const pct = (v, k) => v == null ? null : A.percentil(v, k === "general" ? "general" : k);
const topTxt = (v, k) => { const p = pct(v, k); if (!p) return ""; return `Top ${p.top}%${p.uno_de ? ` · 1 de ${p.uno_de}` : ""}`; };
const topHTML = (v, k) => { const p = pct(v, k); if (!p) return ""; return `Top ${p.top}%${p.uno_de ? `<span class="p2-unode"> · 1 de ${p.uno_de}</span>` : ""}`; };
const frase = (v, k) => {
  if (v == null) return "";
  if (k === "armonia") return A.etiqueta(v) + (v >= 7 ? " armonía" : "");
  const [m, s] = A.POBLACION[k] || A.POBLACION.general, z = (v - m) / s;
  return z >= 1.5 ? "Muy arriba del promedio" : z >= 0.6 ? "Arriba del promedio" : z >= 0.15 ? "Un poco arriba del promedio" : z > -0.15 ? "En el promedio" : z > -0.6 ? "Un poco abajo del promedio" : "Abajo del promedio";
};
const potencialDe = k => {
  const pot = S.r.potencial || {};
  if (k === "general") {
    const hoy = S.P.general, base = (S.r.puntajes || {}).general ?? hoy, sube = v => v == null || hoy == null ? null : Math.min(10, +(hoy + Math.max(0, v - base)).toFixed(1));
    return { meta: sube(pot.general_soft), max: sube(pot.general_hard ?? pot.general_soft) };
  }
  const g = (pot.grupos || []).find(x => x.id === k);
  if (g) return { meta: Math.max(S.P[k] ?? 0, g.valor), max: Math.max(S.P[k] ?? 0, g.valor) };
  if (k === "rasgos") { // average of the feature groups' potential
    const ids = ["piel", "ojos", "cejas", "nariz", "cabello", "labios", "sonrisa"], xs = (pot.grupos || []).filter(x => ids.includes(x.id)).map(x => x.valor);
    if (xs.length) { const v = Math.max(S.P.rasgos ?? 0, xs.reduce((s, x) => s + x, 0) / xs.length); return { meta: +v.toFixed(1), max: +v.toFixed(1) }; }
  }
  // no potential in the report for this pillar (harmony is measured, not judged by the AI): add up what the plan's
  // steps and the library take back for that pillar, kept modest (nobody reaches a perfect 10)
  const hoy = S.P[k]; if (hoy == null) return { meta: null, max: null };
  const ps = [...pasos(), ...catalogo()], suma = f => ps.filter(f).reduce((t, p) => t + ((p.porPilar || {})[k] || 0), 0);
  const tope = (v, lim) => +Math.max(hoy, Math.min(9.6, hoy + Math.min(lim, v))).toFixed(1);
  return { meta: tope(suma(p => p.tipo === "basico" || p.tipo === "no_inv"), 0.8), max: tope(suma(() => true), 1.5) };
};
// three plans: only habits, habits and needles (treatments, fillers, botox, GLP-1), or everything with surgery
const kModo = () => "rs_modo3_" + S.o.id;
// three plans to toggle between: only habits, habits and needles, or everything with surgery
function modoPlan() { try { const v = localStorage.getItem(kModo()); return v === "habitos" || v === "agujas" ? v : "todo"; } catch (e) { return "todo"; } }
const enModo = p => { const m = modoPlan(); return m === "todo" || (m === "agujas" ? p.tipo !== "cirugia" : p.tipo === "basico"); };
// One action per problem, the best one the mode allows (Matías: for the chin, genioplasty, not filler). When the
// stronger option is in the plan, the weaker ones for the same thing step aside; without surgery they come back.
const SUPERA = {
  c_bimax: ["c_genio", "c_bsso", "c_imp_menton", "c_rel_menton", "c_rel_mand", "c_imp_mand"],
  c_genio: ["c_rel_menton", "c_imp_menton"], c_imp_menton: ["c_rel_menton"], c_bsso: ["c_rel_mand", "c_rel_menton"],
  c_imp_mand: ["c_rel_mand"], c_rino: ["c_rinomod"], c_imp_pom: ["c_rel_pom"], c_lipo_papada: ["c_enzimas"],
  c_lift_ceja: ["c_btx_ceja"], c_injerto: ["c_caida"], c_lifting: ["c_hilos", "c_rf"], c_blefaro: ["c_rel_ojeras"],
};
function enPlan(ps, todo) {
  const vis = ps.filter(p => !p.fuera && (todo || enModo(p))), ids = new Set(vis.map(p => (p.cat || {}).id || p.id));
  const fuera = new Set(); ids.forEach(id => (SUPERA[id] || []).forEach(x => fuera.add(x)));
  return vis.filter(p => !fuera.has((p.cat || {}).id || p.id));
}
// with the plan as it is now: today plus what the actions in it take back, never past the maximum for the mode
function conPlan(k) {
  const pd = potencialDe(k), hoy = S.P[k], max = modoPlan() === "todo" ? pd.max : modoPlan() === "habitos" ? (pd.meta ?? pd.max) : +(((pd.meta ?? pd.max) + (pd.max ?? pd.meta)) / 2).toFixed(1); if (hoy == null) return { hoy, plan: null, max };
  const ps0 = enPlan(pasos()), hayProc = pasos().some(p => p.proc);
  const act = ps0.filter(p => !p.fuera && !(hayProc && !p.proc && !p.cat && p.tipo !== "basico"));
  // the share of everything that could be done (the report's steps and the whole library) that the plan covers,
  // applied to the distance between today and the maximum: adding an action always moves it, never past the maximum
  const val = p => k === "general" ? (p.sube || 0) : ((p.porPilar || {})[k] || 0);
  const todo = [...ps0.filter(p => !(hayProc && !p.proc && !p.cat && p.tipo !== "basico")), ...catalogo().filter(enModo).filter(c => !ps0.some(p => p.id === c.id))].reduce((t, p) => t + val(p), 0);
  const v = act.reduce((t, p) => t + val(p), 0);
  if (max == null || !todo) return { hoy, plan: hoy, max };
  // with diminishing returns: the first actions (the ones that take back the most) move it the most
  const x = Math.min(1, v / todo), f = (1 - Math.exp(-3 * x)) / (1 - Math.exp(-3));
  const plan = +(hoy + (max - hoy) * f).toFixed(1);
  return { hoy, plan: Math.max(hoy, plan), max };
}

// ---------- small pieces
const tabs = (grupo, sel, lista) => `<div class="p2-chips" data-grupo="${grupo}">${lista.map(([k, n]) => `<button type="button" data-k="${k}" class="${k === sel ? "on" : ""}">${n}</button>`).join("")}</div>`;
function curvaSVG(k, marcas, banda) {
  const [m, s] = A.POBLACION[k === "general" ? "general" : k] || A.POBLACION.general;
  const W = innerWidth < 700 ? Math.max(250, Math.min(380, innerWidth - 80)) : 640, H = innerWidth < 700 ? 190 : 200, B = H - 34, x = t => 14 + t / 10 * (W - 28), g = t => Math.exp(-(((t - m) / s) ** 2) / 2);
  const nM = marcas.filter(q => q.v != null).length, techo = 14 + nM * 22 + 10, amp = Math.max(56, B - techo); // labels sit above the curve's top
  let d = ""; for (let t = 0; t <= 10.001; t += 0.05) d += (t ? "L" : "M") + x(t).toFixed(1) + "," + (B - g(t) * amp).toFixed(1);
  const ejes = [...Array(11).keys()].filter(t => W > 400 || t % 2 === 0).map(t => `<text x="${x(t)}" y="${B + 16}" text-anchor="middle">${t}</text>`).join("") + `<text x="${x(5)}" y="${B + 30}" text-anchor="middle" class="t2">PUNTAJE</text>`;
  const bd = banda && banda[0] != null && banda[1] != null && banda[1] > banda[0] ? `<rect x="${x(banda[0])}" y="${techo - 4}" width="${x(banda[1]) - x(banda[0])}" height="${B - techo + 4}" class="band"/>${x(banda[1]) - x(banda[0]) > 96 ? `<text x="${(x(banda[0]) + x(banda[1])) / 2}" y="${B - 8}" text-anchor="middle" class="bt">RANGO DE MEJORA</text>` : ""}` : "";
  const mk = marcas.filter(q => q.v != null).map((q, i) => {
    const X = x(Math.max(0, Math.min(10, q.v))), y = 14 + i * 22, w = q.t.length * 6.4 + 18, lx = Math.min(W - w - 2, Math.max(2, X - w / 2));
    return `<line x1="${X}" x2="${X}" y1="${y + 18}" y2="${B}" class="${q.c}"/><rect x="${lx}" y="${y}" width="${w}" height="18" rx="9" class="lab ${q.c}"/><text x="${lx + w / 2}" y="${y + 12.5}" text-anchor="middle" class="lt">${esc(q.t)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="p2-curva" role="img" aria-label="Dónde estás contra la población">${bd}<path d="${d}L${x(10)},${B}L${x(0)},${B}Z" class="a"/><path d="${d}" class="c"/>${ejes}${mk}</svg>`;
}
const barra = (m) => {
  // measurement bar: red at the ends, green on the ideal range, marker at the value
  const [e0, e1] = m.escala, [lo, hi] = m.ideal, span = e1 - e0 || 1, P = v => Math.max(0, Math.min(100, (v - e0) / span * 100));
  const a = P(lo), b = P(hi), v = P(m.valor);
  return `<span class="p2-bar" style="background:linear-gradient(90deg,#C9675D 0%,#D99A63 ${Math.max(0, a - 18)}%,#5FAE86 ${a}%,#5FAE86 ${b}%,#D99A63 ${Math.min(100, b + 18)}%,#C9675D 100%)"><i style="left:${v}%"></i></span>`;
};
const barra10 = p => `<span class="p2-bar p2-bar10"><b class="${color(p)}" style="width:${Math.max(3, p * 10)}%"></b></span>`;
const valorTxt = m => m.valor == null ? "" : `${m.valor}${m.unidad === "°" ? "°" : m.unidad === "%" ? "%" : m.unidad === "mm" ? " mm" : m.unidad === "x" ? "x" : ""}`;

// ---------- 9.1 Resumen
function pintarResumen() {
  const box = $("#p2Res"); if (!box) return;
  const P = S.P;
  box.innerHTML = `
    <div class="p2-pils">${PIL.map(([k, n]) => `<button type="button" class="card p2-pil" data-ir-an="${k}"><span class="p2-pil-t">${n}<i>›</i></span><span class="p2-num ${color(P[k])}">${f1(P[k])}<small>/10</small></span><span class="hint">${esc(frase(P[k], k))}</span><span class="p2-tag">${topHTML(P[k], k)}</span></button>`).join("")}</div>
    <section class="card p2-card" id="p2Gen"></section>
    <section class="card p2-card" id="p2Fort"></section>
    <section class="card p2-card" id="p2Mej"></section>
    <section class="card p2-card" id="p2Pot"></section>`;
  general(); fortalezas(); mejorar(); potencial();
}

function general() {
  const P = S.P, k = S.pil.res, v = P[k], rs = (S.b2 && S.b2.resumen) || {};
  const pot = potencialDe(k);
  const n = PIL.filter(([q]) => P[q] != null).length;
  const nom = k === "general" ? "Puntaje general" : PIL.find(x => x[0] === k)[1];
  const fotoV = (vista, val) => `<figure class="p2-foto"><div class="p2-img" data-foto="${vista}"></div><figcaption><span><b>${vista === "frente" ? "FRENTE" : "PERFIL"}</b>${val != null ? `<small>${esc(topTxt(val, "armonia").split(" · ")[0])}</small>` : ""}</span>${val != null ? `<span class="p2-num xs ${color(val)}">${f1(val)}<small>/10</small></span>` : ""}</figcaption></figure>`;
  const conVistas = k === "armonia" || k === "general";
  $("#p2Gen").innerHTML = `
    <div class="p2-h"><h3><span class="p2-ic" aria-hidden="true">▮▮▮▮</span>${esc(nom)}</h3><span class="hint">${k === "general" ? `${n} de 4 pilares` : `General ${f1(P.general)}`}</span></div>
    ${tabs("res", k, [["general", "General"], ...PIL])}
    <p class="p2-num lg p2-gen-v ${color(v)}">${f1(v)}<small>/10</small></p><p class="hint p2-gen-d">${k === "general" ? DESC.general : esc(topTxt(v, k))}</p>
    <div class="p2-gen">
      <div class="p2-gen-l"><div class="p2-fotos">${fotoV("frente", conVistas ? rs.frente : null)}${fotoV("perfil", conVistas ? rs.perfil : null)}</div></div>
      <div class="p2-gen-r">${curvaSVG(k, [{ v: pot.max, t: `POTENCIAL · ${f1(pot.max)} · ${topTxt(pot.max, k).split(" · ")[0]}`, c: "pot" }, { v, t: `${k === "general" ? "TÚ" : PIL.find(x => x[0] === k)[1].toUpperCase()} · ${f1(v)} · ${topTxt(v, k).split(" · ")[0]}`, c: "tu" }], [v, pot.max])}</div>
    </div>`;
  fotos();
}

function listaPilar(k, filtro, orden) { return (S.items[k] || []).filter(filtro).sort(orden); }

function fortalezas() {
  const k = S.pil.fort, xs = listaPilar(k, x => x.puntaje >= 7, (a, b) => b.puntaje - a.puntaje);
  const ver = S.abiertos.fort ? xs : xs.slice(0, 3);
  const tag = p => p >= 9.5 ? ["IDEAL", "ideal"] : p >= 8.5 ? ["MUY BIEN", "ideal"] : ["BIEN", "bien"];
  $("#p2Fort").innerHTML = `<div class="p2-h"><h3>Tus fortalezas</h3></div>${tabs("fort", k, PIL)}
    <div class="p2-list">${ver.length ? ver.map(x => { const [t, c] = tag(x.puntaje); return `<details class="p2-row"><summary><span class="p2-sev ${c}">${t}</span><span class="p2-row-n">${esc(x.nombre)}</span><span class="p2-row-v verde">${f1(x.puntaje)}</span><i class="p2-chev">⌄</i></summary><div class="p2-row-b">${detalleTxt(x)}</div></details>`; }).join("") : `<p class="hint p2-vacio">Todavía no hay medidas fuertes en este pilar. En Lo que puedes mejorar ves por dónde empezar.</p>`}</div>
    ${xs.length > 3 ? `<button type="button" class="p2-mas verde" data-mas="fort">${S.abiertos.fort ? "Ver menos ⌃" : `Ver ${xs.length - 3} más ⌄`}</button>` : ""}`;
}

function detalleTxt(x) {
  if (x.tipo === "medida") return `<p class="hint">${esc(x.nombre)}: <b>${esc(valorTxt(x))}</b>. Lo ideal es de ${x.ideal[0]} a ${x.ideal[1]}${x.unidad === "°" ? "°" : x.unidad === "%" ? "%" : x.unidad === "mm" ? " mm" : ""}.${x.defecto ? ` Puede indicar: ${esc(x.defecto.toLowerCase())}.` : ""}</p>`;
  return `<p class="hint">${esc(x.nota || "")}</p>`;
}

// each issue links to the plan steps that work on it: plan steps and procedures whose text mentions the same zone
const ZONAS = { cuello: /cuello|papada|cervic|submento/i, menton: /ment[oó]n|pogon/i, mandibula: /mand[ií]bula|maser|gon[ií]a/i, nariz: /nari|nasal|rino/i, labios: /labi|boca|comisur|filtr|cupido/i, ojos: /ojo|ojera|p[aá]rpad|cantal|blefaro/i, cejas: /ceja/i, pomulos: /p[oó]mulo|mejilla|malar|bichect/i, piel: /piel|poro|acn|grano|mancha|textura|brillo/i, cabello: /cabell|pelo|corte|frente|entradas/i, barba: /barba|bigote/i, grasa: /grasa|peso|cara llena|hinchaz|retenci/i, postura: /postura|cabeza hacia/i, dientes: /diente|sonris|\benc[ií]a/i, tercios: /tercio|proporci/i };
const zonasDe = t => Object.keys(ZONAS).filter(z => ZONAS[z].test(t || ""));
function pasosPara(x) {
  const zs = zonasDe(`${x.nombre} ${x.tecnico || ""} ${x.defecto || ""} ${x.grupo || ""}`);
  if (!zs.length) return [];
  return pasos().filter(p => zonasDe(`${p.titulo} ${p.texto}`).some(z => zs.includes(z))).slice(0, 3);
}


// The name of the problem says which way the measure is off, like FaceIQ ("Ojos juntos", not "Ojos juntos o separados"):
// [name when it is below the ideal range, name when it is above]. Measures not listed keep their general name.
const DIR = {
  cejas_ancho: ["Cejas cortas", "Cejas largas"], puente_nariz: ["Puente nasal ancho", "Puente nasal angosto"],
  inclinacion_cejas: ["Cejas planas", "Cejas muy hacia arriba"], tercio_inferior_pct: ["Tercio inferior corto", "Tercio inferior largo"],
  separacion_ojos_pct: ["Ojos juntos", "Ojos separados"], ojo_aspecto: ["Ojos muy redondos", "Ojos muy alargados"],
  arco_cupido: ["Arco de Cupido poco marcado", "Arco de Cupido muy marcado"], menton_filtrum: ["Mentón corto o filtrum largo", "Mentón largo o filtrum corto"],
  tercio_medio_pct: ["Tercio medio corto", "Tercio medio largo"], altura_pomulos: ["Pómulos bajos", "Pómulos muy altos"],
  labios_proporcion: ["Labio inferior delgado", "Labio superior delgado"], orejas_angulo: ["Orejas pegadas", "Orejas salidas"],
  boca_nariz: ["Boca angosta para la nariz", "Boca ancha para la nariz"], comisuras: ["Comisuras caídas", "Comisuras muy elevadas"],
  cejas_altura: ["Cejas bajas", "Cejas altas"], tercio_inferior_prop: ["Labio superior corto", "Labio superior largo"],
  cuello_ancho: ["Cuello delgado", "Cuello ancho"], tercio_superior_pct: ["Frente baja", "Frente alta"],
  fwhr: ["Cara alargada", "Cara ancha"], fwhr_total: ["Cara corta", "Cara larga"], tercio_medio_prop: ["Tercio medio corto", "Tercio medio largo"],
  sienes: ["Sienes angostas", "Sienes anchas"], un_ojo: ["Ojos juntos", "Ojos separados"], inclinacion_ojos: ["Ojos caídos", "Ojos muy rasgados"],
  pupilas_boca: ["Boca angosta", "Boca ancha"], mandibula_frontal: ["Mandíbula angosta", "Mandíbula muy ancha"],
  bigonial: ["Mandíbula angosta", "Mandíbula muy ancha"], orejas_salidas: ["Orejas pegadas", "Orejas salidas"],
  cervicomentoniano: ["Ángulo del cuello muy cerrado", "Cuello poco definido"], rotacion_punta: ["Punta nasal caída", "Punta nasal respingada"],
  frankfort_punta: ["Punta nasal caída", "Punta nasal respingada"], holdaway: ["Labios salidos", "Labios hundidos"],
  burstone_inf: ["Labio inferior salido", "Labio inferior hundido"], sline_inf: ["Labio inferior salido", "Labio inferior hundido"],
  eline_inf: ["Labio inferior salido", "Labio inferior hundido"], burstone_sup: ["Labio superior salido", "Labio superior hundido"],
  sline_sup: ["Labio superior salido", "Labio superior hundido"], eline_sup: ["Labio superior salido", "Labio superior hundido"],
  proyeccion_medio: ["Tercio medio plano", "Tercio medio muy proyectado"], vector_orbitario: ["Ojos hundidos", "Ojos salidos"],
  proyeccion_nasal: ["Nariz poco proyectada", "Nariz muy proyectada"], nariz_ancho_alto: ["Nariz angosta", "Nariz ancha"],
  ceja_osea: ["Ceja ósea poco marcada", "Ceja ósea muy marcada"], nasofrontal: ["Entrecejo muy hundido", "Entrecejo sin transición"],
  frente_inclinacion: ["Frente muy recta", "Frente inclinada"], convexidad_nasion: ["Perfil convexo", "Perfil plano o cóncavo"],
  convexidad_glabela: ["Perfil convexo", "Perfil plano o cóncavo"], convexidad_total: ["Perfil convexo", "Perfil plano o cóncavo"],
  goniaco: ["Mandíbula muy cerrada", "Mandíbula abierta"], profundidad_anterior: ["Cara poco proyectada", "Cara muy proyectada"],
  profundidad_alto: ["Cara poco profunda", "Cara muy profunda"], angulo_z: ["Mentón hacia atrás o labios salidos", "Mentón muy adelante"],
  nasolabial: ["Punta nasal caída", "Punta nasal respingada"], nasofacial: ["Nariz poco proyectada", "Nariz muy proyectada"],
  mentolabial: ["Surco del mentón marcado", "Surco del mentón poco marcado"], plano_mandibular: ["Mandíbula plana", "Mandíbula inclinada"],
  rama_cuerpo: ["Rama mandibular corta", "Rama mandibular larga"],
};
function problema(x) {
  const d = x.tipo === "medida" && DIR[x.id], v = Number(x.valor), r = x.ideal || [];
  if (d && Number.isFinite(v) && r.length === 2) { if (v < r[0]) return d[0]; if (v > r[1]) return d[1]; }
  return x.defecto || x.nombre;
}
function mejorar() {
  // Like FaceIQ: the worst first, ten at a time, each named by what is off. Profile measures almost off the scale
  // are more often the photo than the face, so they go last.
  const dudosaDe = x => x.tipo === "medida" && x.vista === "perfil" && x.puntaje < 2;
  const k = S.pil.mej, todas = listaPilar(k, x => x.puntaje < 7, (a, b) => dudosaDe(a) - dudosaDe(b) || a.puntaje - b.puntaje);
  // one row per problem: several measures can point to the same one (three lines measure the lower lip), the worst stays
  // one row per problem: several measures can point to the same one (three lines measure the lower lip);
  // the row keeps the worst and lists all of them as the affected measures
  const grupos = new Map();
  for (const x of todas) { const t = problema(x).toLowerCase(); if (!grupos.has(t)) grupos.set(t, []); grupos.get(t).push(x); }
  const xs = [...grupos.values()].map(g => g[0]);
  const n = (S.items[k] || []).length || 1;
  const restaDe = x => (10 - x.puntaje) / n;
  const ver = S.abiertos.mej ? xs : xs.slice(0, 10);
  const pil = PIL.find(q => q[0] === k)[1].toLowerCase();
  $("#p2Mej").innerHTML = `<div class="p2-h"><h3>Lo que puedes mejorar</h3></div>${tabs("mej", k, PIL)}
    <div class="p2-list">${ver.length ? ver.map(x => {
      const g = grupos.get(problema(x).toLowerCase()), s = sev(x.puntaje), ps = pasosPara(x);
      const resta = -g.reduce((t, y) => t + restaDe(y), 0);
      // A profile measurement almost off the scale is more often the photo (head tilted, hair or a hand in front)
      // than the face, so it says "revisar" instead of "severo" and asks for another photo.
      const dudosa = dudosaDe(x), nombre = problema(x);
      const que = x.tipo === "medida"
        ? `Tu ${esc(x.nombre.charAt(0).toLowerCase() + x.nombre.slice(1))} mide <b>${esc(valorTxt(x))}</b>; lo ideal es de ${x.ideal[0]} a ${x.ideal[1]}${x.unidad === "°" ? "°" : x.unidad === "%" ? "%" : x.unidad && x.unidad.trim() === "mm" ? " mm" : ""}.`
        : esc(x.nota || "");
      const porque = `Le quita ${f2(-resta)} puntos a tu ${esc(pil)}${s === "severo" ? ", y es de lo que más te resta" : ""}.`;
      // like FaceIQ: the measurement drawn on your photo on the left, what it means and what fixes it on the right
      const media = x.tipo === "medida" ? `<canvas class="p2-mej-cv" aria-label="${esc(x.nombre)} en tu foto"></canvas>` : `<div class="p2-img p2-mej-img" data-foto="frente"></div>`;
      return `<details class="p2-row p2-mej-row"${x.tipo === "medida" ? ` data-mid="${esc(x.id)}"` : ""}><summary><span class="p2-sev ${dudosa ? "moderado" : s}">${dudosa ? "REVISAR" : SEV_T[s].toUpperCase()}</span><span class="p2-row-n">${esc(nombre)}</span><span class="p2-row-v rojo">${f2(resta)}</span><i class="p2-chev">⌄</i></summary>
        <div class="p2-mej2">
          <div class="p2-mej2-l">${media}</div>
          <div class="p2-mej2-r">
            <h4>${esc(nombre)}</h4>
            <p class="p2-mej2-imp"><small>IMPACTO</small> <b class="rojo">${f2(resta)}</b> <small>pts de ${esc(pil)}</small></p>
            ${que ? `<p>${que}</p>` : ""}<p class="p2-mej2-por">${porque}</p>
            ${dudosa ? `<p class="hint">Esta medida salió muy lejos de lo normal. Puede ser la foto: confírmala con otra foto de perfil, con la cabeza derecha y sin nada enfrente de la cara.</p>` : ""}
            <p class="label p2-mej2-h">${x.tipo === "medida" ? "Medidas afectadas" : "Rasgo"} <i>${g.length}</i></p>
            ${g.map(y => `<button type="button" class="p2-mej2-it" data-ver="${esc(y.pilar)}|${esc(y.id || y.nombre)}"><span>${esc(y.nombre)}</span><b class="${color(y.puntaje)}">${f1(y.puntaje)}</b><i>›</i></button>`).join("")}
            <p class="label p2-mej2-h">Acciones en tu plan <i>${ps.length}</i></p>
            ${ps.length ? ps.map(p => `<div class="p2-mej2-acc"><span>${esc(p.titulo)}</span><span class="p2-mej2-tags"><em class="p2-enplan">EN TU PLAN</em><span class="p2-tipo ${p.tipo}">${TIPO_L[p.tipo]}</span></span></div>`).join("") + (S.o.tier === "hard" ? `<button type="button" class="p2-link" data-ir="simular">Simularlo en mi cara →</button>` : "")
              : `<p class="hint">Todavía no hay un paso de tu plan para esto.</p><button type="button" class="p2-link" data-preguntar="¿Qué puedo hacer con ${esc(nombre.toLowerCase())}?">Pregúntale a Resalta GPT →</button>`}
          </div>
        </div></details>`;
    }).join("") : `<p class="hint p2-vacio">Todo este pilar está en buen rango.</p>`}</div>
    ${xs.length > 10 ? `<button type="button" class="p2-mas ambar" data-mas="mej">${S.abiertos.mej ? "Ver menos ⌃" : `Ver ${xs.length - 10} más ⌄`}</button>` : ""}`;
  fotos();
}

function potencial() {
  const k = S.pil.pot, hoy = S.P[k], meta = potencialDe(k).max;
  // the summary always shows the whole plan, surgery included, whatever mode the Plan tab is in
  const act = enPlan(pasos(), true);
  const top = act.filter(p => p.sube > 0).sort((a, b) => b.sube - a.sube).slice(0, 3);
  const lista = top.length ? top : act.slice(0, 3);
  const X = t => `${Math.max(0, Math.min(10, t)) * 10}%`;
  $("#p2Pot").innerHTML = `<div class="p2-h"><h3><span aria-hidden="true">↗</span> Tu potencial</h3></div>
    ${tabs("pot", k, [["general", "General"], ...PIL])}
    <div class="p2-hmp">
      <div><small>HOY</small><b class="p2-num md ${color(hoy)}">${f1(hoy)}</b></div><span class="p2-flecha" aria-hidden="true">→</span>
      <div><small>⚡ TU POTENCIAL</small><b class="p2-num md verde">${f1(meta)}</b>${meta != null && hoy != null && meta > hoy ? `<span class="p2-delta">+${(meta - hoy).toFixed(1)}</span>` : ""}<small class="hint">Lo máximo que podrías alcanzar</small></div>
    </div>
    <div class="p2-potg">${curvaSVG(k, [{ v: meta, t: `POTENCIAL · ${f1(meta)} · ${lugarDe(meta, k)}`, c: "pot" }, { v: hoy, t: `${k === "general" ? "HOY" : PIL.find(x => x[0] === k)[1].toUpperCase()} · ${f1(hoy)} · ${lugarDe(hoy, k)}`, c: "tu" }], [hoy, meta])}</div>
    <p class="label p2-sub">Lo que más te sube</p>
    <div class="p2-pasos">${lista.map((p, i) => `<div class="p2-paso"><span class="p2-n">${i + 1}</span><div><b>${esc(p.titulo)}</b><small>${esc(NIVEL_N[p.tipo])}</small></div><span class="verde mono">${p.sube > 0 ? "+" + f2(p.sube) : ""}</span></div>`).join("")}</div>
    <button type="button" class="btn btn-primary p3-irplan" data-ir="plan">Ir a mi plan →</button>
    <p class="p2-aviso">⚠ Es información para orientarte, no una recomendación médica. <a href="/terminos">Ver términos</a></p>`;
}

function tarjeta() {
  const box = $("#p2Tar"), P = S.P;
  box.innerHTML = `<div class="p2-tj"><small>GENERAL</small><b>${f1(P.general)}</b><div class="p2-tj-f"><span data-foto="frente"></span><span data-foto="perfil"></span></div><small>RESALTA</small></div>
    <div><p class="label">Tu tarjeta</p><h3>Guárdala. Compártela.</h3><p class="hint">Tu protocolo completo en una tarjeta: tus puntajes, tu potencial y tu edad visual.</p>
    <div class="p2-tj-b"><button type="button" class="btn btn-primary" id="p2VerTar">Ver tarjeta →</button>${S.o.tier === "hard" ? `<a class="btn btn-ghost" href="/reporte?pedido=${encodeURIComponent(S.o.id)}">Descargar PDF</a>` : ""}</div></div>`;
  fotos();
}

// ---------- plan steps (from the report: plan phases, priorities and, in Completo, procedures)
const TIPO = { basico: "BÁSICO", no_inv: "NO INVASIVO", min_inv: "MÍNIMAMENTE INVASIVO", cirugia: "CIRUGÍA" };
const TIPO_L = { basico: "Básico", no_inv: "No invasivo", min_inv: "Mínimamente invasivo", cirugia: "Cirugía" };
const IMPACTO = { alto: "Impacto alto", medio: "Impacto medio", bajo: "Impacto bajo" };
const tipoDe = t => /plastia|cirug|ciruj|implante|injerto|trasplante|bichectom|blefaro|lifting|osteot|genio|lipectom/i.test(t) ? "cirugia"
  : /lipo|relleno|hialur|b[oó]tox|toxina|hilos|desoxic|inyecc|mesoterap|bioestim|plasma|kybella/i.test(t) ? "min_inv"
  : /l[aá]ser|peeling|radiofrec|ultraterap|hifu|microneedl|microagu|dermat[oó]log|tretino|isotret|blanqueamiento|ortodon|carillas/i.test(t) ? "no_inv" : "basico";
const NIVEL_N = Object.fromEntries(NIVELES.map(([k, n]) => [k, n]));
const esMujer = () => /mujer|femen/i.test(String((S.o.answers || {}).sexo || ""));
// the issues that take points away, with their zones and the view they were measured on
function problemas() {
  if (S._issues) return S._issues;
  const out = [];
  for (const [k, xs] of Object.entries(S.items)) {
    const n = xs.length || 1;
    for (const x of xs) if (x.puntaje < 7) out.push({ k, x, medida: x.tipo === "medida", vista: x.vista, resta: (10 - x.puntaje) / n, zs: zonasDe(`${x.nombre} ${x.tecnico || ""} ${x.defecto || ""} ${x.grupo || ""}`) });
  }
  return (S._issues = out);
}
// how much a step takes back: what the issues it works on take away, per pillar and per view
function impacto(p, zs, forma, factor = 1) {
  const por = {}; let F = 0, Pf = 0; const areas = [];
  for (const q of problemas()) if ((forma || !q.medida) && q.zs.some(z => zs.includes(z)) && !(q.x.grupo === "Piel" && !zs.includes("piel")) && !(q.x.id === "lab_hidratacion" && !(p.cat || {}).hidrata)) {
    const r = q.resta * factor; por[q.k] = (por[q.k] || 0) + r;
    if (q.vista === "perfil") Pf += r / 4; else F += r / 4;
    areas.push(q.x);
  }
  p.porPilar = por; p.sube = Object.values(por).reduce((a, b) => a + b, 0) / 4; p.F = F; p.Pf = Pf;
  p.areasTodas = [...new Map(areas.sort((a, b) => a.puntaje - b.puntaje).map(x => [problema(x).toLowerCase(), x])).values()];
  p.areas = p.areasTodas.slice(0, 5);
  p.impacto = p.sube >= 0.1 ? "alto" : p.sube >= 0.03 ? "medio" : p.sube > 0 ? "bajo" : null;
}
const accionDe = c => { const p = { id: c.id, titulo: c.n, texto: c.que, fase: c.que, tipo: c.nivel, cat: c }; impacto(p, c.z, c.forma, EF[c.ef][1]); return p; };
// the library for this person (no beard for women, no make-up for men), with its impact on their face
function catalogo() {
  if (S._cat) return S._cat;
  const m = esMujer();
  return (S._cat = CATALOGO.filter(c => !c.sexo || (c.sexo === "m") === m).map(accionDe));
}
// the library entry a report step talks about, for its cost and timing
const catDe = p => p.cat || CATALOGO.find(c => { const t = `${p.titulo}`.toLowerCase(); return [c.n, c.sim].filter(Boolean).some(n => t.includes(n.toLowerCase().replace(/\s*\(.*\)/, ""))); });
function pasos() {
  if (S._pasos) return S._pasos;
  // Like FaceIQ: the plan is a set of named actions from the library (no free-text advice from the AI), chosen by
  // what actually takes points away from this face. The look (haircut, beard, glasses, skin routine) has its own
  // section above, so it is not repeated here.
  const EN_LOOK = new Set(["c_peinado", "c_patillas", "c_maquillaje", "c_lentes"]);
  const it = id => { for (const xs of Object.values(S.items)) { const x = xs.find(q => q.id === id); if (x) return x.puntaje; } return null; };
  const bajo = (id, lim) => { const v = it(id); return v != null && v < lim; };
  // triggers: a face with more fat than its structure shows → GLP-1 with a doctor; hair thinning → hair-loss protocol
  const itx = id => { for (const xs of Object.values(S.items)) { const x = xs.find(q => q.id === id); if (x) return x; } return null; };
  // a beard that does not fill in (low facial-hair score, or the report says it is patchy) → minoxidil for the beard
  const vello = itx("dim_vello"), barbaRala = !esMujer() && !!vello && (vello.puntaje < 5.5 || (vello.puntaje < 7 && /ral[ao]|escas|poco vello|no (le )?crece|parche|hueco|dispare/i.test(vello.nota || "")));
  const trig = { grasa: bajo("ang_mejillas", 5.5) || bajo("ang_submenton", 5) || bajo("ang_mandibula", 4.5), caida: bajo("cab_densidad", 5.5) || bajo("cab_linea", 5), barba: barbaRala };
  S.trig = trig;
  // never suggested on its own: we do not ask whether someone smokes, and the rest are weak or cosmetic extras
  // (they stay in "Agregar acciones")
  const NO_AUTO = new Set(["c_fumar", "c_autobronceador", "c_chicle", "c_guasha", "c_masaje"]);
  // with a beard that does not fill in, trimming it is not the step: growing it is
  if (trig.barba) NO_AUTO.add("c_barba");
  const cat = catalogo().filter(c => !EN_LOOK.has(c.id) && !NO_AUTO.has(c.id));
  const out = [];
  const toma = (xs, n) => xs.filter(c => !out.includes(c)).sort((x, y) => (y.sube || 0) - (x.sube || 0)).slice(0, n).forEach(c => out.push(c));
  // the triggered protocols go first in their level
  cat.filter(c => c.cat.trig && trig[c.cat.trig]).forEach(c => out.push(c));
  const util = c => (c.sube || 0) >= 0.02 && !c.cat.trig;
  toma(cat.filter(c => c.tipo === "basico" && util(c) && c.cat.ef !== "limitada"), 4);
  toma(cat.filter(c => (c.tipo === "no_inv" || c.tipo === "min_inv") && util(c)), 4);
  // surgery: what the report recommends (Completo) when it is in the library, then the library by impact
  if (S.o.tier === "hard") (S.r.avanzado || []).forEach(a => { const c0 = catDe({ titulo: a.nombre }); const c = c0 && cat.find(x => x.id === c0.id); if (c && c.tipo === "cirugia" && !out.includes(c)) { c.considerar = a.considerar; out.push(c); } });
  toma(cat.filter(c => c.tipo === "cirugia" && (c.sube || 0) >= 0.05), Math.max(0, 3 - out.filter(c => c.tipo === "cirugia").length));
  S.avisosFoto = [];
  for (let i = 0; i < out.length; i++) out[i] = { ...out[i] };
  // actions they added from the library
  const guardado0 = leerOrden();
  for (const id of (guardado0 && guardado0.cat) || []) { const c = catalogo().find(x => x.id === id); if (c && !out.some(p => p.id === id)) out.push({ ...c }); }
  // order: basic first, surgery last (Matías's rule), then by impact; the customer's own order wins if saved
  // order: what raises the score most first (Matías), the customer's own order wins if they dragged it
  out.sort((a, b) => (b.sube || 0) - (a.sube || 0));
  const guardado = leerOrden();
  if (guardado) {
    const pos = Object.fromEntries(guardado.orden.map((id, i) => [id, i]));
    out.sort((a, b) => (pos[a.id] ?? 999) - (pos[b.id] ?? 999));
    out.forEach(p => { if (guardado.fuera.includes(p.id)) p.fuera = true; });
  }
  return (S._pasos = out);
}
const kOrden = () => "rs_plan2_" + S.o.id;
function leerOrden() { try { return JSON.parse(localStorage.getItem(kOrden()) || "null"); } catch (e) { return null; } }
function guardarOrden() { try { localStorage.setItem(kOrden(), JSON.stringify({ orden: S._pasos.map(p => p.id), fuera: S._pasos.filter(p => p.fuera && !p.cat).map(p => p.id), cat: S._pasos.filter(p => p.cat && !p.fuera).map(p => p.id) })); } catch (e) {} }

// ---------- a paid analysis without profile measurements: say why, and let them add or change the photo
const tienePerfil = () => !!(S.b2 && (S.b2.perfil || []).some(m => m.puntaje != null));
const motivoPerfil = e => { const t = String((e && e.message) || e); return /^(perfil_|sin_)/.test(t) ? t : /fetch|network|load|wasm|model|import/i.test(t) ? "conexion" : "perfil_no_claro"; };
const MOTIVO = {
  sin_foto: "Este análisis no tiene foto de perfil. Súbela y te damos tus medidas aquí mismo.",
  perfil_objeto: "En tu foto, la mano o el celular queda enfrente de tu cara, y así las medidas saldrían mal. Sube otra donde no haya nada enfrente.",
  perfil_cortado: "Tu cara queda cortada en la foto. Sube otra donde se vea completa, de la frente al cuello.",
  conexion: "No pudimos medir tu perfil. Revisa tu conexión y vuelve a abrir esta página.",
  perfil_de_frente: "Tu cara no está de lado en esa foto. Sube otra girando hasta que ya no se vea tu otra ceja.",
  perfil_no_claro: "No pudimos leer bien tu perfil en esa foto. Sube otra de lado, con buena luz y un fondo liso.",
};
function aplicarPerfil(p) {
  S.b2.pp = ppDe(p); S._pp = null;
  guardarPerfilNuevo(A.medirPerfilPuntos(p.puntos, p.d, S.b2.sexo || (S.o.answers || {}).sexo || "hombre", p.ocultos));
}
function guardarPerfilNuevo(perfil) {
  S.b2.perfil = perfil; S.b2.vp = A.VERSION_PERFIL; S.b2.resumen = A.resumenArmonia(S.b2.frente, perfil);
  S.pfEstado = null; S.P = puntajes(S.r, S.b2); S.items = itemsPorPilar(S.r, S.b2); S._pasos = null;
  S.sb.functions.invoke("guardar-armonia", { body: { order_id: S.o.id, beta2: S.b2 } }).then(() => {}, () => {});
  pintarResumen(); pintarAnalisis(); pintarPlan();
}
async function medirPerfilOtraVez() { // returns once the profile is measured or given up
  const yo = S, tenia = tienePerfil(); // with older measurements on screen they stay until the new ones are ready
  if (!tenia) { S.pfEstado = "midiendo"; pintarAnalisis(); }
  try {
    const [{ analizarPerfil }, img] = await Promise.all([import("/assets/js/perfil.js?v=30"), cargarImg("perfil")]);
    const p = await analizarPerfil(img, S.b2.sexo || (S.o.answers || {}).sexo || "hombre");
    if (yo !== S) return;
    // the saved box came from an older, wrong reading of this photo: keep the good one (once)
    const v = (S.o.medidas.perfil || {}).caja;
    // (points the person moved by hand are never replaced)
    if (!v || (!S.o.medidas.ajustado && Math.abs(v.x0 - p.caja.x0) + Math.abs(v.y1 - p.caja.y1) > 4)) await S.guardarPerfil(p, (S.o.medidas.perfil || {}).foto).catch(() => {});
    if (yo === S) aplicarPerfil(p);
  } catch (e) {
    if (yo !== S) return;
    const m = motivoPerfil(e);
    if (!tenia) { S.pfEstado = m; pintarAnalisis(); return; }
    if (m === "conexion") return; // tried again next time
    // that photo can't be read again: the values it had stay, against today's ranges
    guardarPerfilNuevo(A.recalificarPerfil(S.b2.perfil, S.b2.sexo || (S.o.answers || {}).sexo || "hombre"));
  }
}
async function subirPerfil(file) {
  if (!file || S.pfEstado === "midiendo") return;
  const yo = S; S.pfEstado = "midiendo"; pintarAnalisis();
  const falla = m => { if (yo === S) { S.pfEstado = m; pintarAnalisis(); } };
  let blob, img, p;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
    img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
    const { analizarPerfil } = await import("/assets/js/perfil.js?v=30");
    p = await analizarPerfil(img, S.b2.sexo || (S.o.answers || {}).sexo || "hombre"); // checked before it replaces anything
  } catch (e) { return falla(motivoPerfil(e)); }
  try {
    const { error } = await S.sb.storage.from("fotos").upload(`${S.user.id}/${S.o.id}/perfil_izq.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
    if (error) throw error;
    await S.guardarPerfil(p);
  } catch (e) { return falla("guardar"); }
  if (yo !== S) return;
  await S.urlsP; S.urls = { ...S.urls, perfil: img.src }; IMGS.perfil = Promise.resolve(img);
  aplicarPerfil(p);
}
document.addEventListener("change", e => { if (S && e.target.matches && e.target.matches("[data-subir-perfil]")) { const f = e.target.files[0]; e.target.value = ""; subirPerfil(f); } });
function faltaPerfil() {
  if (S.pfEstado === "midiendo") return `<div class="p2-espera"><div class="rep-spin" aria-hidden="true"></div><p class="hint">Estamos midiendo tu perfil. Tarda unos segundos.</p></div>`;
  const t = S.pfEstado === "guardar" ? "Medimos tu foto, pero no se pudo guardar. Inténtalo de nuevo en un momento." : MOTIVO[S.pfEstado] || MOTIVO.perfil_no_claro;
  return `<div class="p2-falta"><p>${t}</p><div class="p2-falta-g"><img src="/assets/img/onb/perfil-si.jpg" alt="Ejemplo de foto de perfil bien tomada" width="600" height="750"><ul><li>Gira hasta que ya no se vea tu otra ceja.</li><li>Que se vean tu oreja, tu mandíbula y tu cuello.</li><li>Pide que alguien te la tome, o apoya el celular y usa el temporizador. No en el espejo.</li></ul></div>
    <label class="btn btn-primary">Subir foto de perfil<input type="file" accept="image/*" data-subir-perfil hidden></label></div>`;
}

// ---------- 9.2 Análisis
// The preview shows every section with its real list of what gets measured; the numbers are placeholders ("•••"),
// never the person's own, so nothing can be read from the page without paying.
const QUE_PERFIL = {
  cervicomentoniano: "Qué tan marcado está el cambio entre mentón y cuello", rotacion_punta: "Hacia dónde apunta la punta de la nariz",
  holdaway: "Balance entre labios y mentón", burstone_inf: "Qué tanto sale el labio inferior", sline_inf: "Labio inferior contra nariz y mentón",
  ceja_osea: "Qué tan marcado está el hueso de la ceja", convexidad_nasion: "Qué tan recta o curva es tu cara de lado", sline_sup: "Labio superior contra nariz y mentón",
  eline_inf: "Labio inferior contra la línea nariz-mentón", convexidad_glabela: "Balance entre frente, nariz y mentón", convexidad_total: "La curva de tu perfil con la nariz incluida",
  angulo_z: "Qué tan alineados están labios y mentón", nasolabial: "El ángulo entre nariz y labio", nasofacial: "Qué tanto se proyecta la nariz",
  nasomentoniano: "Balance entre nariz y mentón", eline_sup: "Labio superior contra la línea nariz-mentón", burstone_sup: "Qué tanto sale el labio superior",
  mentolabial: "El pliegue entre labio y mentón",
};
// what the paid report scores in each pillar (same names as CATALOGO in generar-reporte; the smile and three-quarter
// groups are left out because the onboarding no longer asks for those photos)
const EVALUA = {
  angularidad: [["Angularidad", ["Prominencia de pómulos", "Definición de la mandíbula", "Mejillas sin exceso de volumen", "Definición del mentón", "Definición bajo el mentón"]]],
  dimorfismo: [["Dimorfismo", ["Mandíbula", "Arco de la ceja", "Grosor de cejas", "Ojos", "Forma de la cara", "Vello facial", "Cabello", "Línea del cabello", "Labios", "Nariz"]]],
  rasgos: [["Piel", ["Acné y granitos", "Cicatrices y marcas", "Manchas", "Rojez", "Textura y poros", "Brillo y grasa", "Tono uniforme", "Líneas finas", "Surcos de nariz a boca", "Firmeza"]],
    ["Zona de ojos", ["Ojeras (color)", "Hundimiento bajo el ojo", "Bolsas", "Blanco del ojo", "Párpado superior", "Párpado inferior", "Pestañas", "Soporte bajo el ojo"]],
    ["Cejas", ["Densidad", "Forma", "Parejas entre sí"]], ["Nariz", ["Dorso", "Punta", "Alas"]],
    ["Cabello", ["Densidad", "Línea frontal", "Salud y brillo", "Corte actual para tu cara"]], ["Labios", ["Definición del contorno", "Hidratación"]], ["Conjunto", ["Simetría a la vista"]]],
};
const filaCerrada = (n, que) => `<button type="button" class="p2-med p2-cerr" data-vp-lock aria-label="${esc(n)}, bloqueado"><span class="p2-med-n">${esc(n)}${que ? `<small>${esc(que)}</small>` : ""}</span><span class="p2-cerr-b" aria-hidden="true"></span><span class="p2-cerr-p" aria-hidden="true">•••</span></button>`;
// app.js opens a section of the preview directly (from the summary cards)
export function verPrevia(k) { if (!S || !S.previa) return; if (k === "perfil") { S.pil.an = "armonia"; S.pil.anVista = "perfil"; } else { S.pil.an = k; if (k === "armonia") S.pil.anVista = "frente"; } S.abiertos.an = false; pintarAnalisis(); }
function pintarAnalisis() {
  const box = S.anBox || $("#p2An"); if (!box) return;
  const pv = !!S.previa, LK = ' <span class="lk" aria-hidden="true">🔒</span>';
  const k = S.pil.an, rs = (S.b2 && S.b2.resumen) || {}, vista = S.pil.anVista;
  const seg = `<div class="p2-seg">${PIL.map(([q, n]) => q === "armonia"
    ? `<span class="p2-seg-a ${k === q ? "on" : ""}"><button type="button" data-an="armonia">${n}</button>${S.b2 ? `<span class="p2-seg-v"><button type="button" data-vista="frente" class="${vista === "frente" ? "on" : ""}">Frente</button><button type="button" data-vista="perfil" class="${vista === "perfil" ? "on" : ""}">Perfil${pv ? LK : ""}</button></span>` : ""}</span>`
    : `<button type="button" data-an="${q}" class="${k === q ? "on" : ""}">${n}${pv ? LK : ""}</button>`).join("")}</div>`;
  const chip = (v, val) => pv && v !== "frente" ? `<button type="button" class="p2-vchip p2-vlock ${vista === v && k === "armonia" ? "on" : ""}" data-vista="${v}"><span data-foto="${v}"></span><span><small>${v === "frente" ? "FRENTE" : "PERFIL"}</small><b class="p2-num xs">🔒</b></span></button>` : `<button type="button" class="p2-vchip ${vista === v && k === "armonia" ? "on" : ""}" data-vista="${v}"><span data-foto="${v}"></span><span><small>${v === "frente" ? "FRENTE" : "PERFIL"}</small>${v === "perfil" && S.b2 && !tienePerfil() ? `<b class="p2-chip-t">${S.pfEstado === "midiendo" ? "Midiendo…" : "Subir foto"}</b>` : `<b class="p2-num xs ${color(val)}">${f1(val)}<small>/10</small></b>`}</span></button>`;
  let lista, titulo, score, sub;
  const cerr = pv && !(k === "armonia" && vista === "frente"); // a locked section of the preview
  if (cerr && k === "armonia") {
    const xs = ((S.b2 && S.b2.perfil) || []).filter(m => m.valor != null);
    const ls = A.DATOS.filter(d => d.vista === "perfil" && (xs.length ? xs.some(m => m.id === d.id) : QUE_PERFIL[d.id]));
    titulo = "Tus medidas de perfil"; sub = `${ls.length} medidas`;
    lista = ls.map(d => filaCerrada(d.nombre, QUE_PERFIL[d.id])).join("");
  } else if (cerr) {
    const mujer = ((S.b2 && S.b2.sexo) || (S.o.answers || {}).sexo) === "mujer", gs = EVALUA[k].map(([t, xs]) => [t, xs.filter(x => !(mujer && x === "Vello facial"))]);
    titulo = "Lo que evaluamos"; sub = `${gs.reduce((s, g) => s + g[1].length, 0)} evaluaciones`;
    lista = gs.map(([t, xs]) => (gs.length > 1 ? `<p class="label p2-sub">${esc(t)}</p>` : "") + xs.map(x => filaCerrada(x)).join("")).join("");
  } else if (k === "armonia") {
    const xs = S.b2 ? (S.b2[vista] || []) : [];
    const ok = xs.filter(m => m.puntaje != null).sort((a, b) => a.puntaje - b.puntaje), no = xs.filter(m => m.puntaje == null);
    score = vista === "frente" ? rs.frente : rs.perfil;
    titulo = `Tus medidas de ${vista}`; sub = `${ok.length} medidas · de peor a mejor`;
    const ver = S.abiertos.an ? ok : ok.slice(0, 11);
    const falta = S.b2 && vista === "perfil" && !tienePerfil();
    if (falta) sub = "";
    lista = falta ? faltaPerfil() : S.b2 ? ver.map(m => filaMedida(m)).join("") + (ok.length > 11 ? `<button type="button" class="p2-mas-l" data-mas="an">${S.abiertos.an ? "Ver menos ↑" : `Ver las ${ok.length} medidas de ${vista} ↓`}</button>` : "")
      + (no.length && S.abiertos.an ? `<p class="label p2-sub">No se pudieron medir en tu foto</p><p class="hint">${no.map(m => esc(m.nombre)).join(" · ")}</p>` : "")
      : `<div class="p2-espera"><div class="rep-spin" aria-hidden="true"></div><p class="hint">Estamos midiendo las proporciones de tu cara con el sistema nuevo. Tarda unos segundos.</p></div>`;
  } else {
    const gs = (S.r.grupos || []).filter(g => g.pilar === k);
    score = S.P[k]; titulo = PIL.find(x => x[0] === k)[1]; sub = `${gs.reduce((s, g) => s + g.items.length, 0)} evaluaciones · de peor a mejor`;
    lista = gs.map(g => `<p class="label p2-sub">${esc(g.titulo)} <span class="mono">${f1(g.puntaje)}</span></p>` + [...g.items].sort((a, b) => a.puntaje - b.puntaje).map(x => filaRasgo(x, g)).join("")).join("");
  }
  const nombreP = PIL.find(x => x[0] === k)[1];
  // the photo on the left is drawn the same way in every section, so it does not jump when they change
  const deFoto = k === "armonia" ? vista : "frente", sinCv = deFoto === "perfil" && (cerr || !tienePerfil());
  box.innerHTML = `<p class="label">${esc((S.planNombre || "").toUpperCase())}${S.fecha ? " · " + esc(S.fecha.toUpperCase()) : ""}</p><h2 class="p2-t">Tu análisis</h2>
    ${seg}
    <div class="card p2-an-h"><div><p class="label">${esc(nombreP)}</p><p class="hint">${DESC[k]}</p></div>${k === "armonia" && S.b2 ? `<div class="p2-vchips">${chip("frente", rs.frente)}${chip("perfil", rs.perfil)}</div>` : ""}</div>
    <div class="p2-an">
      <figure class="p2-an-foto">${sinCv ? `<div class="p2-img" data-foto="${deFoto}"></div>` : S.b2 && S.b2.puntos || deFoto === "perfil" ? `<canvas class="p2-cv" id="p2Cv" role="img" aria-label="Tu foto con la medida marcada"></canvas>` : `<div class="p2-img" data-foto="frente"></div>`}
        ${k === "armonia" && !pv && !sinCv ? `<button type="button" class="p2-ajustar" data-ajustar="${vista}">⚙ Ajustar puntos</button>` : ""}
        <figcaption><span class="p2-marca">RESALTA.CO</span><span><b>${esc(k === "armonia" ? `Armonía de ${vista}` : nombreP)}</b><small>Puntaje</small></span>${cerr ? `<span class="p2-num lg2"><i class="p2-cerr-p" aria-label="Bloqueado">•••</i><small>/10</small></span>` : `<span class="p2-num lg2" data-c="${color(score)}">${f1(score)}<small>/10</small><em>${esc(frase(score, k))}</em></span>`}</figcaption></figure>
      <div class="card p2-an-l"><div class="p2-h"><button type="button" class="p2-link" data-que="1">Qué es ${esc(nombreP.toLowerCase())} ⌄</button>${pv ? `<button type="button" class="p2-link" data-vp-lock>✦ Pregúntale a Resalta GPT${LK}</button>` : `<button type="button" class="p2-link" data-preguntar="Explícame mi ${esc(nombreP.toLowerCase())}">✦ Pregúntale a Resalta GPT →</button>`}</div>
        <div class="p2-que" hidden><p class="hint">${DESC[k]}</p></div>
        <div class="p2-h"><h3>${esc(titulo)}</h3><span class="hint">${esc(sub)}</span></div>
        <div class="p2-meds">${lista}</div></div>
    </div>
    ${cerr ? `<div class="p2-abrir"><button type="button" class="btn btn-primary" data-vp-lock>🔒 ${k === "armonia" ? "Desbloquear mi perfil" : `Desbloquear ${esc(nombreP.toLowerCase())}`}</button></div>` : pv ? `<div class="card p2-vp-lock"><div><p class="label">Bloqueado en la vista previa</p><h3>Tu perfil, angularidad, dimorfismo y rasgos</h3><p class="hint">${rs.medidas_perfil ? rs.medidas_perfil + " medidas de perfil, " : ""}cada rasgo evaluado, tu calificación general, tu potencial y tu plan.</p></div><button type="button" class="btn btn-primary" data-vp-lock>Ver mi análisis completo <span aria-hidden="true">→</span></button></div>` : ""}
`;
  fotos();
  // the bar of sections starts on the left and only moves if the chosen one is out of sight
  { const sg = box.querySelector(".p2-seg"), on = sg && (sg.querySelector(":scope > .on") || sg.querySelector(".p2-seg-a")); if (on) sg.scrollLeft = k === "armonia" ? 0 : Math.max(0, on.offsetLeft - sg.offsetLeft - 12); }
  S.medSel = null;
  if (!sinCv && k !== "armonia" && S.b2) requestAnimationFrame(() => dibujarMedida($("#p2Cv"), "frente", null, true));
  if (!cerr && k === "armonia" && S.b2) { const prim = (S.b2[vista] || []).filter(m => m.puntaje != null).sort((a, b) => a.puntaje - b.puntaje)[0]; S.medSel = prim || null; requestAnimationFrame(() => dibujarMedida($("#p2Cv"), vista, prim)); }
}
function filaMedida(m) {
  const ps = pasosPara(m);
  return `<details class="p2-med" data-id="${esc(m.id)}"><summary><span class="p2-med-n">${esc(m.nombre)}<em class="p2-val ${color(m.puntaje)}">${esc(valorTxt(m))}</em></span>${barra(m)}<span class="p2-med-p ${color(m.puntaje)}">${f1(m.puntaje)}</span><i class="p2-chev">›</i></summary>
    <div class="p2-det"><canvas class="p2-det-cv" role="img" aria-label="${esc(m.nombre)} marcada en tu foto"></canvas>
      <div class="p2-det-g"><div><small>TU VALOR</small><b>${esc(valorTxt(m))}</b></div><div><small>RANGO IDEAL</small><b>${m.ideal[0]} – ${m.ideal[1]}${m.unidad === "°" ? "°" : m.unidad === "%" ? "%" : m.unidad === "mm" ? " mm" : ""}</b></div><div><small>PUNTAJE</small><b class="${color(m.puntaje)}">${f1(m.puntaje)} / 10</b></div></div>
      <p class="hint"><b>Qué mide.</b> ${esc(m.nombre)} (${esc(m.tecnico)}).${m.defecto ? ` <b>Qué puede indicar.</b> ${esc(m.defecto)}.` : " Está dentro o cerca de su rango ideal."}</p>
      ${ps.length ? `<p class="hint"><b>Qué pasos la mejoran.</b> ${ps.map(p => esc(p.titulo)).join(" · ")}</p>` : ""}
      ${curvaMedida(m)}
    </div></details>`;
}
function curvaMedida(m) {
  // the score curve of this measurement: 10 inside the ideal range, falling towards the ends of the scale
  const [e0, e1] = m.escala, [lo, hi] = m.ideal, W = 420, H = 90, x = v => 10 + (v - e0) / (e1 - e0) * (W - 20), y = p => H - 18 - p / 10 * (H - 30);
  const K = (A.POR_ID[m.id] || {}).K || 1;
  let d = ""; for (let i = 0; i <= 120; i++) { const v = e0 + (e1 - e0) * i / 120; d += (i ? "L" : "M") + x(v).toFixed(1) + "," + y(A.puntaje(v, lo, hi, K) ?? 0).toFixed(1); }
  const vx = x(Math.max(e0, Math.min(e1, m.valor)));
  return `<svg viewBox="0 0 ${W} ${H}" class="p2-cm" role="img" aria-label="Curva de calificación"><path d="${d}" class="c"/><line x1="${vx}" x2="${vx}" y1="8" y2="${H - 18}" class="tu"/><circle cx="${vx}" cy="${y(m.puntaje)}" r="4" class="tu"/><text x="${x(e0)}" y="${H - 4}">${e0.toFixed(2).replace(/\.?0+$/, "")}</text><text x="${x(e1)}" y="${H - 4}" text-anchor="end">${e1.toFixed(2).replace(/\.?0+$/, "")}</text><text x="${(x(lo) + x(hi)) / 2}" y="${H - 4}" text-anchor="middle" class="id">ideal</text></svg>`;
}
function filaRasgo(x, g) {
  return `<details class="p2-med"><summary><span class="p2-med-n">${esc(x.nombre)}</span>${barra10(x.puntaje)}<span class="p2-med-p ${color(x.puntaje)}">${f1(x.puntaje)}</span><i class="p2-chev">›</i></summary><div class="p2-det"><p class="hint">${esc(x.nota)}</p></div></details>`;
}

// ---------- 9.3 Plan
// prices: MXN ranges from the library, in the visitor's currency (same ratio as our own prices), short like "$6k"
const RATIO = () => { const M = (window.RESALTA || {}).MONEDAS || {}, mo = S.moneda || "MXN"; return M[mo] && M.MXN ? M[mo].n.hard / M.MXN.n.hard : 1; };
const dinero = v => { const mo = S.moneda || "MXN"; try { return new Intl.NumberFormat("es-MX", { style: "currency", currency: mo, notation: "compact", maximumFractionDigits: 1 }).format(v).replace(/\s?mil/, "k").replace(/\s+(?=k)/, "").replace("MXN", "").trim(); } catch (e) { return "$" + Math.round(v); } };
const rango = id => { const r = PRECIO[id]; if (!r) return ""; if (!r[1]) return "Gratis"; const k = RATIO(); return `${dinero(r[0] * k)} – ${dinero(r[1] * k)}`; };
const TIPO5 = { basico: ["HÁBITO", "t-hab"], no_inv: ["SIN AGUJAS", "t-sin"], min_inv: ["CON AGUJA", "t-agu"], cirugia: ["CIRUGÍA", "t-cir"] };
function curvaPlan(hoy, plan) {
  const [m, sd] = (A.POBLACION || {}).general || [6, 1], W = 600, H = 200, x = v => 20 + (v - 1) / 9 * (W - 40), y = v => H - 34 - Math.exp(-((v - m) ** 2) / (2 * sd * sd)) * (H - 70);
  let d = ""; for (let i = 0; i <= 90; i++) { const v = 1 + i / 10; d += (i ? "L" : "M") + x(v).toFixed(1) + "," + y(v).toFixed(1); }
  const sep = hoy != null && plan != null ? Math.max(0, 70 - (x(plan) - x(hoy))) / 2 : 0, lh = v => x(v) - sep, lp = v => x(v) + sep;
  let zona = ""; if (hoy != null && plan != null && plan > hoy) { zona = `M${x(hoy).toFixed(1)},${H - 34}`; for (let v = hoy; v <= plan + 1e-6; v += 0.05) zona += `L${x(v).toFixed(1)},${y(v).toFixed(1)}`; zona += `L${x(plan).toFixed(1)},${H - 34}Z`; }
  return `<svg class="p5-curva" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tu lugar en la población hoy y con tu plan"><defs><linearGradient id="p5g" x1="0" x2="1"><stop offset="0" stop-color="#CFE4FF"/><stop offset="1" stop-color="#4F82BC"/></linearGradient></defs>
    <path d="${d}L${x(10)},${H - 34}L${x(1)},${H - 34}Z" class="p5-a"/>${zona ? `<path d="${zona}" fill="url(#p5g)" opacity=".85"/>` : ""}<path d="${d}" class="p5-l"/>
    ${hoy != null ? `<line x1="${x(hoy)}" x2="${x(hoy)}" y1="34" y2="${H - 34}" class="p5-hoy"/><g class="p5-t1"><rect x="${lh(hoy) - 30}" y="10" width="60" height="24" rx="12"/><text x="${lh(hoy)}" y="26">Hoy</text></g>` : ""}
    ${plan != null && plan > (hoy ?? 0) ? `<line x1="${x(plan)}" x2="${x(plan)}" y1="34" y2="${H - 34}" class="p5-pl"/><g class="p5-t2"><rect x="${lp(plan) - 32}" y="10" width="64" height="24" rx="12"/><text x="${lp(plan)}" y="26">Plan</text></g>` : ""}
    ${[2, 4, 6, 8, 10].map(v => `<text x="${x(v)}" y="${H - 10}" class="p5-e">${v}</text>`).join("")}</svg>`;
}
function tarjeta5(p, i, basico) {
  const bloqueado = basico && p.tipo !== "basico", c = p.cat || catDe(p), H = hechos(), hecho = H.has(p.id), [tn, tc] = TIPO5[p.tipo] || TIPO5.basico;
  const linea = [c && c.t, c && c.rec && c.rec !== "Ninguna" ? `recuperación: ${c.rec.toLowerCase()}` : ""].filter(Boolean).join(" · ");
  return `<li class="p2-step p5-c ${bloqueado ? "borroso" : ""}${hecho ? " hecho" : ""}" draggable="${bloqueado ? "false" : "true"}" data-paso="${esc(p.id)}">
    <div class="p5-c-h"><button type="button" class="p5-n" ${bloqueado ? "" : `data-hecho="${esc(p.id)}"`} aria-pressed="${hecho}" aria-label="Marcar como hecho">${hecho ? "✓" : i + 1}</button><span class="p5-tipo ${tc}">${tn}</span>${bloqueado ? "" : `<button type="button" class="p5-x" data-quitar="${esc(p.id)}" aria-label="Quitar del plan">×</button>`}</div>
    <div class="p5-c-t"><b>${esc(p.titulo)}</b>${p.sube > 0 ? `<em>+${f2(p.sube)}</em>` : ""}</div>
    ${c ? `<p class="p5-precio">${esc(rango(c.id))}</p>` : ""}
    ${linea ? `<p class="p5-linea">${esc(linea)}</p>` : ""}
    ${p.areas && p.areas.length ? `<ul class="p5-ok">${p.areas.slice(0, 3).map(x => `<li>${esc(problema(x))}</li>`).join("")}</ul>` : c && c.que ? `<p class="p5-linea">${esc(c.que)}</p>` : ""}
    ${!bloqueado && S.o.tier === "hard" && (p.tipo === "min_inv" || p.tipo === "cirugia") && c && c.sim ? `<button type="button" class="p2-link p5-sim" data-ir="simular" data-sim="${esc(c.sim)}">◐ Verlo en mi cara →</button>` : ""}
    ${!bloqueado && c && c.ojo ? `<p class="p5-ojo">${esc(c.ojo)}</p>` : ""}
  </li>`;
}
function pintarPlan() {
  const box = $("#p2Plan"); if (!box) return;
  const basico = S.o.tier !== "hard";
  if (basico && !aceptoAviso()) { box.innerHTML = avisoPlan(); return; }
  const m = conPlan("general"), ps = pasos(), H = hechos();
  const act = enPlan(ps), modo = modoPlan();
  const flaws = new Set(act.flatMap(p => (p.areas || []).map(x => problema(x)))).size;
  const lo = act.reduce((t, p) => t + ((PRECIO[(p.cat || {}).id] || [0, 0])[0]), 0) * RATIO(), hi = act.reduce((t, p) => t + ((PRECIO[(p.cat || {}).id] || [0, 0])[1]), 0) * RATIO();
  const F = act.reduce((t, p) => t + (p.F || 0), 0), Pf = act.reduce((t, p) => t + (p.Pf || 0), 0);
  const vista = S.vistaPlan || "linea";
  const lista = vista === "impacto" ? [...act].sort((a, b) => (b.sube || 0) - (a.sube || 0)) : act;
  const maxS = Math.max(0.01, ...act.map(p => p.sube || 0));
  const k = S.pil.plan || "general", mk = conPlan(k), nomK = k === "general" ? "General" : PIL.find(x => x[0] === k)[1];
  const lugar = v => { const q = pct(v, k); return q ? (q.top <= 50 ? `Top ${q.top}%` : `Abajo ${100 - q.top}%`) : ""; };
  const cubre = (() => { const zs = new Set(act.flatMap(p => p.cat ? p.cat.z : [])), iss = problemas(), tot = iss.reduce((t, q) => t + q.resta, 0) || 1; return Math.round(iss.filter(q => q.zs.some(z => zs.has(z))).reduce((t, q) => t + q.resta, 0) / tot * 100); })();
  const grafica = S.graficaPlan || "poblacion";
  box.innerHTML = `<section class="card p5-plan">
      <div class="p5-h"><h3><span class="p5-ic" aria-hidden="true">↗</span> Tu plan</h3><span class="p5-sel">${act.length} acciones</span></div>
      ${tabs("plan", k, [["general", "General"], ...PIL])}
      <div class="p5-nums">
        <div><p class="label">${esc(nomK)} hoy</p><b class="p5-v ${color(mk.hoy)}">${f1(mk.hoy)}</b></div>
        <span class="p5-fl" aria-hidden="true">→</span>
        <div class="p5-pot"><p class="label">⚡ Tu potencial</p><div class="p5-vr"><b class="p5-v ${color(mk.max)}">${f1(mk.max)}</b>${mk.max != null && mk.hoy != null && mk.max > mk.hoy ? `<span class="p5-delta">+${(mk.max - mk.hoy).toFixed(1)}</span>` : ""}</div><small>Lo máximo alcanzable</small></div>
      </div>
      <div class="p5-cuerpo">
        <div class="p5-fotos">${[["frente", "Frente"], ["perfil", "Perfil"]].map(([q, t]) => { const val = k === "armonia" || k === "general" ? ((S.b2 && S.b2.resumen) || {})[q] : null; return `<figure><div class="p5-foto" data-foto="${q}"></div><figcaption>${t}${val != null ? `<b>${f1(val)}</b>` : ""}</figcaption></figure>`; }).join("")}</div>
        <div class="p5-graf">
          <div class="p5-gt" role="tablist"><button type="button" data-grafica="poblacion" class="${grafica === "poblacion" ? "on" : ""}">▥ Población</button><button type="button" data-grafica="impacto" class="${grafica === "impacto" ? "on" : ""}">≋ Impacto</button></div>
          ${grafica === "impacto" ? `<div class="p5-imp">${[...act].sort((a, b) => (b.sube || 0) - (a.sube || 0)).slice(0, 8).map(p => `<div class="p5-imp-r"><span>${esc(p.titulo)}</span><i><b style="width:${Math.round((p.sube || 0) / maxS * 100)}%"></b></i><em>+${f2(p.sube || 0)}</em></div>`).join("")}</div>`
            : curvaSVG(k, [{ v: mk.max, t: `POTENCIAL · ${f1(mk.max)} · ${lugar(mk.max)}`, c: "pot" }, { v: mk.hoy, t: `${nomK.toUpperCase()} · ${f1(mk.hoy)} · ${lugar(mk.hoy)}`, c: "tu" }], [mk.hoy, mk.max])}
        </div>
      </div>
      <div class="p5-pie"><span>▤ <b>${act.length}</b> acciones</span>${hi ? `<span>$ <b>${esc(dinero(lo))} – ${esc(dinero(hi))}</b></span>` : ""}<span>◈ <b class="p5-cob">${cubre}%</b> de lo que te resta, cubierto</span></div>
    </section>
    <section class="p5-tl">
      <div class="p5-tl-h"><div><h2 class="p2-t">Tu línea de tiempo</h2><p class="hint">De lo que más te sube a lo que menos. Arrastra una tarjeta para cambiar el orden y marca el número cuando la hagas.</p></div><button type="button" class="btn btn-primary p2-btn-s" data-agregar="1">+ Agregar acciones</button></div>
      <div class="p5-modo"><div class="p3-modo p3-modo3" role="tablist" aria-label="Tipo de plan">${[["habitos", "Solo hábitos"], ["agujas", "+ Agujas"], ["todo", "+ Cirugía"]].map(([v, n]) => `<button type="button" role="tab" aria-selected="${modo === v}" class="${modo === v ? "on" : ""}" data-modo2="${v}">${n}</button>`).join("")}</div></div>
      ${act.length ? `<ol class="p2-tl p5-grid" id="p2Tl">${lista.map((p, i) => tarjeta5(p, i, basico)).join("")}</ol>` : `<p class="hint p2-nota">Tu plan está vacío. Usa Agregar acciones para armarlo.</p>`}
      ${basico ? ventaInline("plan") : ""}
      <p class="hint p5-nota">Precios aproximados de clínicas en México; cambian por ciudad y por médico. Los procedimientos y medicamentos con receta se deciden con un médico certificado.</p>
    </section>`;
  arrastre(); fotos();
}
// ---------- the detail of an action, like FaceIQ: what it is, what it raises, what it fixes, price, time, cautions
function verAccion(id) {
  const p = pasos().find(x => x.id === id); if (!p) return;
  const c = p.cat || catDe(p), [tn, tc] = TIPO5[p.tipo] || TIPO5.basico, hecho = hechos().has(p.id), proc = p.tipo === "min_inv" || p.tipo === "cirugia";
  const por = PIL.map(([k, n]) => [n, ((p.porPilar || {})[k] || 0) / 4]).filter(([, v]) => v > 0.004);
  const fila = x => { const val = x.tipo === "medida" ? valorTxt(x) : ""; return `<div class="p5d-f"><span class="p5d-pt ${color(x.puntaje)}"></span><div><b>${esc(problema(x))}</b><small>${esc(x.tipo === "medida" ? `${x.nombre}${val ? " · tú " + val : ""}${x.ideal ? ` · ideal ${x.ideal[0]} a ${x.ideal[1]}` : ""}` : (x.grupo || PIL.find(q => q[0] === x.pilar)?.[1] || ""))}</small></div><em class="mono ${color(x.puntaje)}">${f1(x.puntaje)}</em></div>`; };
  const cajas = [["PRECIO APROX.", c ? rango(c.id) : "–"], ["RESULTADOS", (c && c.t) || "–"], ["RECUPERACIÓN", (c && c.rec) || "Ninguna"], ["EFECTIVIDAD", c ? EF[c.ef][0] : "–"]];
  const box = $("#p2Modal .p2-modal-c");
  box.innerHTML = `<div class="p5d">
    <div class="p2-h"><span class="p5-tipo ${tc}">${tn}</span><button type="button" class="p2-x" data-cerrar-modal aria-label="Cerrar">×</button></div>
    <div class="p5d-t"><h3>${esc(p.titulo)}</h3>${p.sube > 0 ? `<span class="p5d-sube">+${f2(p.sube)}<small>a tu general</small></span>` : ""}</div>
    ${c && c.que ? `<p class="p5d-que">${esc(c.que)}</p>` : ""}
    ${p.F > 0.005 || p.Pf > 0.005 || por.length ? `<div class="p5d-imp">${p.F > 0.005 ? `<div><small>FRENTE</small><b>+${f2(p.F)}</b></div>` : ""}${p.Pf > 0.005 ? `<div><small>PERFIL</small><b>+${f2(p.Pf)}</b></div>` : ""}${por.map(([n, v]) => `<div><small>${esc(n.toUpperCase())}</small><b>+${f2(v)}</b></div>`).join("")}</div>` : ""}
    <div class="p3-cajas p5d-cajas">${cajas.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    ${(p.areasTodas || []).length ? `<p class="label p2-sub">Lo que corrige en tu cara</p><div class="p5d-l">${p.areasTodas.slice(0, 8).map(fila).join("")}</div>` : ""}
    ${c && c.como ? `<p class="label p2-sub">Cómo funciona</p><p class="hint p5d-p">${esc(c.como)}</p>` : ""}
    ${p.considerar ? `<p class="label p2-sub">Antes de decidir</p><p class="hint p5d-p">${esc(p.considerar)}</p>` : ""}
    ${c && c.ojo ? `<p class="label p2-sub">Ten en cuenta</p><p class="hint p5d-p">${esc(c.ojo)}</p>` : ""}
    <div class="p5d-b">${S.o.tier === "hard" && proc && c && c.sim ? `<button type="button" class="btn btn-primary" data-ir="simular" data-sim="${esc(c.sim)}">◐ Verlo en mi cara</button>` : ""}
      <button type="button" class="btn btn-ghost" data-hecho-m="${esc(p.id)}">${hecho ? "✓ Hecho" : "Marcar como hecho"}</button>
      <button type="button" class="btn btn-ghost" data-preguntar="Háblame de ${esc(p.titulo.toLowerCase())} para mi cara">✦ Pregúntale a Resalta GPT</button>
      <button type="button" class="p2-link p5d-q" data-quitar="${esc(p.id)}" data-cerrar-modal>Quitar del plan</button></div>
    ${proc ? `<p class="hint p5d-nota">Es información para orientarte, no una indicación médica. Un procedimiento se decide con un médico certificado.</p>` : ""}
  </div>`;
  $("#p2Modal").hidden = false;
}
// what they marked as done, kept on this device
const kHecho = () => "rs_hecho_" + S.o.id;
function hechos() { try { return new Set(JSON.parse(localStorage.getItem(kHecho()) || "[]")); } catch (e) { return new Set(); } }
function marcarHecho(id) { const h = hechos(); if (h.has(id)) h.delete(id); else h.add(id); try { localStorage.setItem(kHecho(), JSON.stringify([...h])); } catch (e) {} }

// ---------- the look that suits the face, drawn (from the report's haircut, beard, brows, glasses and colors)
function look() {
  const cb = S.r.cabello_barba || {}, col = S.r.color || {}, piel = S.r.piel || {}, m = esMujer();
  const txt = xs => (Array.isArray(xs) ? xs : []).map(String);
  const cortes = txt(cb.cortes), barba = txt(cb.barba), cejas = txt(cb.cejas), lentes = txt(cb.lentes);
  // why it suits this face: the reason the report gives ("…para alargar un poco la cara"), else one from the face shape
  const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/[.\s]*$/, ".") : "";
  const razon = t => { const r = String(t || "").match(/(?:,\s*|\s)(para|que|porque|as[ií])\s(.+)$/i); return r ? cap(r[1].toLowerCase() === "que" ? "Porque " + r[2] : r[1] + " " + r[2]) : ""; };
  const forma = (() => { const f = ((S.b2 && S.b2.frente) || []).find(x => x.id === "fwhr"); return f && f.valor != null ? (f.valor > f.ideal[1] ? "larga" : f.valor < f.ideal[0] ? "ancha" : "media") : "media"; })();
  const FORMA = { larga: "tu cara es más larga que ancha", ancha: "tu cara es más ancha que larga", media: "tu cara tiene proporciones equilibradas" };
  const out = [];
  if (cortes.length) { const kk = corteDe(cortes[0], m); out.push({ id: "corte", t: "Tu corte", k: kk, foto: fotoDe(kk), dib: dibujoCorte(kk), nombre: nombreDe(kk), porque: razon(cortes[0]) || cap(`Como ${FORMA[forma]}, este corte equilibra el largo y el ancho`), pide: cortes, tips: peinarDe(kk), pideT: m ? "Pídele a tu estilista" : "Pídele a tu barbero" }); }
  if (barba.length && !m) { const kk = barbaDe(barba[0]); out.push({ id: "barba", t: "Tu barba", k: kk, foto: fotoDe(kk), dib: dibujoBarba(kk), nombre: nombreDe(kk), porque: razon(barba[0]) || "Le da peso a la parte de abajo de tu cara y marca la mandíbula.", pide: barba, pideT: "Cómo llevarla" }); }
  if (lentes.length) {
    const si = lentes.filter(x => !evita(x)), no = lentes.filter(evita);
    const kk = lentesDe(si.join(" ")) || "rectangular", nk = no.map(lentesDe).filter(Boolean)[0];
    const pq = { larga: "Como tu cara es más larga que ancha, un marco ancho y con algo de altura la equilibra.", ancha: "Como tu cara es más ancha que larga, un marco con ángulos y un poco más ancho que tu cara la afina.", media: "Tu cara está equilibrada: un marco con líneas marcadas le da carácter sin cambiar sus proporciones." }[forma];
    out.push({ id: "lentes", t: "Tus lentes", k: kk, foto: fotoDe(kk), dib: dibujoLentes(kk), nombre: nombreDe(kk), porque: razon(si[0]) || pq, pide: si.length ? si : lentes, pideT: "Qué buscar", evita: nk ? { dib: dibujoLentes(nk, true), nombre: nombreDe(nk), txt: no } : no.length ? { txt: no } : null });
  }
  // the skin routine the report wrote for this skin, split into morning and night, with what it read in the skin
  const acc = txt(piel.acciones);
  if (acc.length) {
    const man = acc.filter(t => /^ma[ñn]ana/i.test(t)), noc = acc.filter(t => /^noche/i.test(t)), otras = acc.filter(t => !/^(ma[ñn]ana|noche)/i.test(t));
    const limpia = t => cap(t.replace(/^(ma[ñn]ana|noche)\s*:\s*/i, ""));
    out.push({ id: "piel", t: "Tu rutina de piel", nombre: "Para tu tipo de piel", porque: String(piel.lectura || "").split(/(?<=\.)\s/).slice(0, 2).join(" "), rutina: { man: man.map(limpia), noc: noc.map(limpia), otras: otras.map(limpia) }, pide: acc, pideT: "Tu rutina" });
  }
  if (cejas.length) { const kk = cejasDe(cejas.join(" ")); out.push({ id: "cejas", t: "Tus cejas", k: kk, dib: dibujoCejas(kk), nombre: nombreDe(kk), porque: razon(cejas[0]), pide: cejas, pideT: "Cómo arreglarlas", chico: true }); }
  if (barba.length && m) out.push({ id: "barba", t: "Tu maquillaje", dib: `<span class="p3-look-ic" aria-hidden="true">◐</span>`, nombre: barba[0].split(/[.,;:]/)[0], pide: barba, pideT: "Cómo hacerlo", chico: true });
  const pal = Array.isArray(col.paleta) ? col.paleta : [];
  if (pal.length) out.push({ id: "color", t: "Tus colores", chico: true, dib: `<span class="p3-sws-g">${pal.slice(0, 6).map(c => `<i style="background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#ccc"}"></i>`).join("")}</span>`, nombre: col.subtono ? `Subtono ${col.subtono}` : "Tu paleta", pal, evitaC: Array.isArray(col.evitar) ? col.evitar : [] });
  return out;
}
function lookHTML() {
  const xs = look(); if (!xs.length) return "";
  const grande = xs.filter(x => !x.chico), chico = xs.filter(x => x.chico);
  const tarjeta = x => x.rutina ? `<article class="card p4-lk p4-piel">
      <div class="p4-lk-b"><p class="label">${esc(x.t)}</p><h3>${esc(x.nombre)}</h3>${x.porque ? `<p class="p4-pq"><b>Por qué.</b> ${esc(x.porque)}</p>` : ""}
        <div class="p4-rut">${x.rutina.man.length ? `<div><p class="p4-rut-t">☀ Mañana</p>${x.rutina.man.map(t => `<p>${esc(t)}</p>`).join("")}</div>` : ""}${x.rutina.noc.length ? `<div><p class="p4-rut-t">☾ Noche</p>${x.rutina.noc.map(t => `<p>${esc(t)}</p>`).join("")}</div>` : ""}</div>
        ${x.rutina.otras.length ? `<ul class="p4-extra">${x.rutina.otras.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        <p class="hint p4-nota">Productos de venta libre. Si tienes acné fuerte o una mancha que cambia, ve con un dermatólogo.</p></div></article>`
    : `<article class="card p4-lk">${x.foto ? `<div class="p4-lk-f"><img src="${esc(x.foto)}" alt="${esc(x.nombre)}" loading="lazy"><span class="p4-lk-d">${x.dib}</span></div>` : ""}
      <div class="p4-lk-b"><p class="label">${esc(x.t)}</p><h3>${esc(x.nombre)}</h3>${x.porque ? `<p class="p4-pq"><b>Por qué te va.</b> ${esc(x.porque)}</p>` : ""}
        ${x.pide && x.pide.length > 1 ? `<p class="p4-pt">${esc(x.pideT)}</p><ul class="p4-l">${x.pide.slice(1, 3).map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        <button type="button" class="p2-link" data-look="${x.id}">Ver cómo pedirlo →</button></div></article>`;
  return `<section class="p3-sec p4-look"><div class="p3-sec-h"><div><h2 class="p2-t">Tu look</h2><p class="hint">Lo primero, y lo que más rápido cambia cómo te ves: elegido para la forma de tu cara.</p></div></div>
    <div class="p4-grid">${grande.map(tarjeta).join("")}</div>
    ${chico.length ? `<div class="p3-look p4-chicos">${chico.map(x => `<button type="button" class="card p3-look-c" data-look="${x.id}"><span class="p3-look-d">${x.dib}</span><small>${esc(x.t)}</small><b>${esc(x.nombre)}</b></button>`).join("")}</div>` : ""}</section>`;
}
function verLook(id) {
  const x = look().find(q => q.id === id); if (!x) return;
  const sw = cs => cs.map(c => `<span class="p2-sw"><i style="background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#ccc"}"></i>${esc(c.nombre)}</span>`).join("");
  const c = $("#p2Modal .p2-modal-c");
  c.innerHTML = `<div class="p2-h"><h3>${esc(x.t)}</h3><button type="button" class="p2-x" data-cerrar-modal aria-label="Cerrar">×</button></div>
    <div class="p3-lk">${x.foto ? `<img class="p4-lk-mf" src="${esc(x.foto)}" alt="${esc(x.nombre)}">` : x.dib ? `<div class="p3-lk-d">${x.dib}</div>` : ""}<div><b class="p3-lk-n">${esc(x.nombre)}</b>${x.porque ? `<p class="hint">${esc(x.porque)}</p>` : ""}
      ${x.pal ? `<div class="p2-sws">${sw(x.pal)}</div>${x.evitaC.length ? `<p class="label p2-sub">Mejor evita</p><div class="p2-sws">${sw(x.evitaC)}</div>` : ""}` : ""}
    </div></div>
    ${x.pide ? `<p class="label p2-sub">${esc(x.pideT)}</p><ul class="p3-lk-l">${x.pide.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${x.tips ? `<p class="label p2-sub">Cómo peinarlo cada día</p><ul class="p3-lk-l">${x.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${x.evita ? `<p class="label p2-sub">Mejor evita</p><div class="p3-lk p3-lk-no">${x.evita.dib ? `<div class="p3-lk-d sm">${x.evita.dib}</div>` : ""}<ul class="p3-lk-l">${x.evita.txt.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
    ${x.id === "corte" ? `<p class="hint p3-lk-tip">Tip: enséñale esta foto y lo de arriba a tu ${esMujer() ? "estilista" : "barbero"}; es más fácil que explicar el nombre.</p>` : ""}`;
  $("#p2Modal").hidden = false;
}

function pasoHTML(p, i, basico) {
  const bloqueado = basico && p.tipo !== "basico", H = hechos(), hecho = H.has(p.id), c = catDe(p);
  const fp = (p.F > 0.005 || p.Pf > 0.005) ? `<span class="p3-fp mono">F +${f2(p.F)} · P +${f2(p.Pf)}</span>` : "";
  const meta = [c ? `<span title="Costo">${COSTO[c.costo]}${c.costo ? "" : ""}</span>` : "", c && c.t ? `<span>◷ ${esc(c.t)}</span>` : "", c && c.rec ? `<span>Recuperación: ${esc(c.rec)}</span>` : ""].filter(Boolean).join("");
  const proc = p.tipo === "min_inv" || p.tipo === "cirugia";
  return `<li class="p2-step ${bloqueado ? "borroso" : ""}${hecho ? " hecho" : ""}" draggable="${bloqueado ? "false" : "true"}" data-paso="${esc(p.id)}">${bloqueado ? `<span class="p2-n">${i + 1}</span>` : `<button type="button" class="p3-box p3-box-n" data-hecho="${esc(p.id)}" aria-pressed="${hecho}" aria-label="Marcar como hecho"><span>${i + 1}</span></button>`}
    <details class="card"><summary>
      <div class="p2-step-t"><b>${esc(p.titulo)}</b><span class="p2-tipo ${p.tipo}">${esc(NIVEL_N[p.tipo].toUpperCase())}</span>${p.sube > 0 ? `<span class="p2-imp mono" title="${esc(Object.entries(p.porPilar || {}).map(([k, v]) => `${(PIL.find(q => q[0] === k) || [k, k])[1]} +${f2(v / 4)}`).join(" · "))}">+${f2(p.sube)}</span>` : ""}${fp}${S._top && S._top.has(p.id) ? `<span class="p3-mas">★ De lo que más te sube</span>` : ""}</div>
      <p class="hint">${esc(p.cat ? p.cat.que : p.proc ? p.texto : p.texto || p.fase)}</p>
      ${meta ? `<p class="p3-meta">${meta}</p>` : ""}
      ${bloqueado ? "" : `<span class="p2-acc"><button type="button" class="p2-x" data-quitar="${esc(p.id)}" aria-label="Quitar del plan">×</button></span>`}<span class="p2-mas-s">Más ⌄</span></summary>
      <div class="p2-step-b">
        ${p.areas && p.areas.length ? `<p class="label p2-sub">Lo que atiende</p><p class="p2-corr">${p.areas.map(x => `<span>✓ ${esc(problema(x))}</span>`).join("")}</p>` : ""}
        ${c ? `<div class="p3-cajas"><div><small>EFECTIVIDAD</small><b>${esc(EF[c.ef][0])}</b></div><div><small>RESULTADOS</small><b>${esc(c.t || "–")}</b></div><div><small>RECUPERACIÓN</small><b>${esc(c.rec || "Ninguna")}</b></div></div>` : ""}
        ${c && c.como ? `<p class="hint"><b>Cómo funciona.</b> ${esc(c.como)}</p>` : ""}
        ${!p.cat && p.texto && p.texto !== p.fase && !p.proc ? `<p class="hint">${esc(p.texto)}</p>` : ""}
        ${p.proc && p.considerar ? `<p class="hint"><b>Antes de decidir.</b> ${esc(p.considerar)}</p>` : c && c.ojo ? `<p class="hint"><b>Ten en cuenta.</b> ${esc(c.ojo)}</p>` : ""}
        <div class="p2-step-a">${S.o.tier === "hard" && proc ? `<button type="button" class="btn btn-primary p2-btn-s" data-ir="simular" data-sim="${esc(c && c.sim ? c.sim : p.titulo)}">◐ Verlo en mi cara</button>` : ""}<button type="button" class="btn btn-ghost p2-btn-s" data-preguntar="Cuéntame más sobre esta acción de mi plan: ${esc(p.titulo)}">✦ Pregúntale a Resalta GPT</button></div>
      </div></details></li>`;
}
function arrastre() { $$("#p2Plan .p2-tl").forEach(arrastreEn); }
function arrastreEn(ol) {
  let arr = null;
  ol.addEventListener("dragstart", e => { arr = e.target.closest(".p2-step"); if (arr) arr.classList.add("drag"); });
  ol.addEventListener("dragend", () => { if (arr) arr.classList.remove("drag"); arr = null; reordenar(); });
  ol.addEventListener("dragover", e => {
    e.preventDefault(); if (!arr) return;
    const sig = [...ol.querySelectorAll(".p2-step:not(.drag)")].find(li => { const r = li.getBoundingClientRect(); return e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2); });
    if (sig) ol.insertBefore(arr, sig); else ol.appendChild(arr);
  });
}
function reordenar() {
  const ids = $$("#p2Plan .p2-tl .p2-step").map(li => li.dataset.paso), pos = Object.fromEntries(ids.map((id, i) => [id, i]));
  S._pasos.sort((a, b) => (pos[a.id] ?? 999) - (pos[b.id] ?? 999)); guardarOrden(); pintarPlan();
}
const aceptoAviso = () => { try { return !!localStorage.getItem("rs_aviso_plan_" + S.o.id); } catch (e) { return true; } };
function avisoPlan() {
  return `<section class="card p2-card p2-aviso-c"><p class="label">Antes de ver tu plan</p><h3>Tu plan es orientación, no una indicación médica</h3>
    <p class="hint">Los pasos salen de tus fotos y de lo que nos contaste. Antes de cualquier tratamiento o procedimiento, consúltalo con un médico certificado que te revise en persona. Los precios son rangos de referencia y cambian por clínica y ciudad.</p>
    <button type="button" class="btn btn-primary" data-aviso="1">Entendido, ver mi plan</button></section>`;
}

// ---------- sale pages for Esencial (8.5, 8.6) and the locked part of the plan (8.7)
function ventaInline(donde) {
  const U = (window.RESALTA || {}).UPSELL || {};
  const T = { hard: ["Hardmaxxing viene con el Plan Completo", "Los rellenos, el bótox y las cirugías que se suelen considerar para tu cara: cuánto te sube cada uno, qué corrige y qué pensar antes, y el simulador para verlo en tu foto."], plan: ["Ve tu plan completo", "Todos los pasos de tu plan con lo que corrige cada uno, los procedimientos que se suelen considerar para tu cara y en qué orden."], simular: ["Simula los cambios en tu cara", "Elige un procedimiento y ve tu cara antes y después, de frente y de perfil, con tu puntaje y las medidas que mejoran."], chat: ["Pregúntale a Resalta GPT", "Un chat que conoce todas tus medidas. Pregunta qué hacer primero, qué corte te queda o qué esperar de un procedimiento."] }[donde];
  return `<section class="card p2-venta"><div><p class="label">Plan Completo</p><h3>${T[0]}</h3><p class="hint">${T[1]}</p></div><div class="p2-venta-r"><p class="mono">${U.now ? `${esc(U.now)}` : ""}</p><button type="button" class="btn btn-primary" data-upgrade="1">Pasar a Completo</button><div class="msg" data-up-msg></div></div></section>`;
}
function ventas() {
  const sinSim = S.o.tier !== "hard", sinChat = !S.chatIncluido;
  for (const [id, donde, sin] of [["p2SimVenta", "simular", sinSim], ["p2ChatVenta", "chat", sinChat]]) {
    const el = $("#" + id); if (!el) continue;
    el.hidden = !sin; el.innerHTML = sin ? ventaInline(donde) : "";
    const resto = el.parentElement.querySelector("[data-solo-completo]"); if (resto) resto.hidden = sin;
  }
}

// ---------- photos: signed links, shared by every place that shows them
async function fotos() {
  if (!S.urls) {
    S.urls = {};
    const pf = (S.o.medidas && S.o.medidas.perfil && S.o.medidas.perfil.foto) || "perfil_izq";
    const firmar = k => S.sb.storage.from("fotos").createSignedUrl(`${S.user.id}/${S.o.id}/${k}.jpg`, 3600).then(x => x.data ? x.data.signedUrl : "").catch(() => "");
    S.urlsP = Promise.all([firmar("frente"), firmar(pf)]).then(([a, b]) => { S.urls = { frente: a, perfil: b }; });
  }
  await S.urlsP;
  $$("[data-foto]").forEach(el => { const u = S.urls[el.dataset.foto]; if (u) el.style.backgroundImage = `url("${u}")`; });
  // every photo of the face is framed the same way, whatever the shape of its box
  const M = S.o.medidas || {};
  $$("[data-foto]").forEach(el => {
    const pf = el.dataset.foto === "perfil", r = pf ? M.perfil : M, c = r && r.caja; if (!c || !r.ancho || !r.alto) return;
    const q = el.getBoundingClientRect(), cs = getComputedStyle(el).aspectRatio.match(/([\d.]+)\s*\/\s*([\d.]+)/);
    const asp = q.width && q.height ? q.width / q.height : cs ? cs[1] / cs[2] : 0.8, d = pf ? (r.mira === "derecha" ? -0.1 : 0.1) * (c.y1 - c.y0) : 0; // the back of the head counts too
    const e = encuadre({ ...c, x0: c.x0 + d, x1: c.x1 + d }, r.ancho, r.alto, asp, pf);
    el.style.backgroundSize = `${r.ancho / e.w * 100}% auto`;
    el.style.backgroundPosition = `${r.ancho - e.w > 0.5 ? e.x / (r.ancho - e.w) * 100 : 0}% ${r.alto - e.h > 0.5 ? e.y / (r.alto - e.h) * 100 : 0}%`;
  });
}

// ---------- reports from before Beta 2: run the 66 measurements on their saved photos, once, and keep them
// The front of an analysis measured with an older version: measured again from its photo. If the photo can't be read
// any more, the numbers it had stay.
async function medirFrenteOtraVez() {
  const yo = S;
  try {
    const sexo = S.b2.sexo || (S.o.answers || {}).sexo || "hombre";
    const [{ analizar }, { extrasFrente }, img] = await Promise.all([import("/assets/js/medidas.js?v=25"), import("/assets/js/perfil.js?v=30"), cargarImg("frente")]);
    const fr = await analizar(img, sexo);
    const ex = await extrasFrente(img, fr.puntos).catch(() => ({}));
    if (yo !== S) return;
    const f = A.medirFrente(fr.puntos, sexo, { ...ex, pose: fr.pose, gestos: fr.gestos });
    Object.assign(S.b2, { frente: f, vf: A.VERSION_FRENTE, pose: fr.pose || null, gestos: fr.gestos || null, Tr: ex.Tr || null, puntos: fr.puntos.map(q => [r1(q.x), r1(q.y)]), ancho: fr.ancho, alto: fr.alto });
    S.b2.resumen = A.resumenArmonia(f, S.b2.perfil);
    S.P = puntajes(S.r, S.b2); S.items = itemsPorPilar(S.r, S.b2); S._pasos = null;
    await S.sb.functions.invoke("guardar-armonia", { body: { order_id: S.o.id, beta2: S.b2 } }).catch(() => {});
    if (yo === S) { pintarResumen(); pintarAnalisis(); pintarPlan(); }
  } catch (e) { /* kept as it was; tried again next time */ }
}
async function completarArmonia() {
  try {
    const sexo = (S.o.answers || {}).sexo || "hombre";
    const carga = async k => { const { data } = await S.sb.storage.from("fotos").createSignedUrl(`${S.user.id}/${S.o.id}/${k}.jpg`, 600); if (!data) throw new Error("sin_foto"); return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = data.signedUrl; }); };
    const pfk = (S.o.medidas.perfil && S.o.medidas.perfil.foto) || "perfil_izq";
    const [{ analizar }, { analizarPerfil, extrasFrente }, imgF] = await Promise.all([import("/assets/js/medidas.js?v=25"), import("/assets/js/perfil.js?v=30"), carga("frente")]);
    const fr = await analizar(imgF, sexo);
    const ex = await extrasFrente(imgF, fr.puntos).catch(() => ({}));
    const f = A.medirFrente(fr.puntos, sexo, { ...ex, pose: fr.pose, gestos: fr.gestos });
    let pf = null, pp = null;
    const r1 = v => Math.round(v * 10) / 10;
    try { const imgP = await carga(pfk); const p = await analizarPerfil(imgP, sexo); if (p && p.puntos) { pf = A.medirPerfilPuntos(p.puntos, p.d, sexo, p.ocultos); pp = ppDe(p); } } catch (e) { S.pfEstado = e && e.message ? motivoPerfil(e) : "sin_foto"; }
    const b2 = { v: 1, vp: A.VERSION_PERFIL, vf: A.VERSION_FRENTE, pose: fr.pose || null, gestos: fr.gestos || null, sexo, frente: f, perfil: pf, resumen: A.resumenArmonia(f, pf), Tr: ex.Tr || null, puntos: fr.puntos.map(q => [r1(q.x), r1(q.y)]), ancho: fr.ancho, alto: fr.alto, pp, despues: true };
    S.o.medidas = { ...S.o.medidas, beta2: b2 }; S.b2 = b2;
    // kept for next time (and for the list and Resalta GPT): a paid order is saved through the server
    S.sb.functions.invoke("guardar-armonia", { body: { order_id: S.o.id, beta2: b2 } }).then(() => {}, () => {});
    S.P = puntajes(S.r, b2); S.items = itemsPorPilar(S.r, b2); S._pasos = null;
    pintarResumen(); pintarAnalisis(); pintarPlan();
  } catch (e) { console.warn("armonia panel", e); const l = $("#p2An .p2-espera p"); if (l) l.textContent = "No pudimos medir tu foto con el sistema nuevo. Tus otras secciones siguen igual."; }
}

// ---------- opening a measurement draws it on the photo (and in its own card on a phone)
document.addEventListener("toggle", e => {
  const d = e.target; if (!S || !S.b2 || !d.classList || !d.classList.contains("p2-med") || !d.open || !d.dataset.id) return;
  const m = [...(S.b2.frente || []), ...(S.b2.perfil || [])].find(x => x.id === d.dataset.id); if (!m) return;
  S.medSel = m; dibujarMedida($("#p2Cv"), m.vista, m);
  const mini = d.querySelector(".p2-det-cv"); if (mini && getComputedStyle(mini).display !== "none") dibujarMedida(mini, m.vista, m);
}, true);
addEventListener("resize", () => { if (!S || !$("#p2Cv")) return; if (S.medSel) dibujarMedida($("#p2Cv"), S.medSel.vista, S.medSel); else if (S.pil.an !== "armonia") dibujarMedida($("#p2Cv"), "frente", null, true); });
// "Lo que puedes mejorar": opening a problem draws its measurement on the photo, like FaceIQ
document.addEventListener("toggle", e => {
  const d = e.target; if (!S || !S.b2 || !d.classList || !d.classList.contains("p2-mej-row") || !d.open || !d.dataset.mid) return;
  const m = [...(S.b2.frente || []), ...(S.b2.perfil || [])].find(x => x.id === d.dataset.mid); if (!m) return;
  const cv = d.querySelector(".p2-mej-cv"); if (cv) requestAnimationFrame(() => dibujarMedida(cv, m.vista, m));
}, true);

// ---------- clicks
document.addEventListener("click", async e => {
  if (!S) return;
  const t = e.target;
  // leaving the detail window for another place (simulator, chat) or removing the action closes it
  if (t.closest("#p2Modal .p5d") && t.closest("[data-ir],[data-preguntar],[data-quitar]")) $("#p2Modal").hidden = true;
  const chip = t.closest(".p2-chips button");
  if (chip && chip.closest("[data-grupo]")) { const g = chip.closest(".p2-chips").dataset.grupo; S.pil[g] = chip.dataset.k; ({ res: general, fort: fortalezas, mej: mejorar, pot: potencial, plan: pintarPlan })[g](); return; }
  const mas = t.closest("[data-mas]");
  if (mas) { const g = mas.dataset.mas; S.abiertos[g] = !S.abiertos[g]; ({ fort: fortalezas, mej: mejorar, an: pintarAnalisis })[g](); return; }
  const an = t.closest("[data-an]"); if (an) { S.pil.an = an.dataset.an; S.abiertos.an = false; pintarAnalisis(); return; }
  const vi = t.closest("[data-vista]"); if (vi) { S.pil.an = "armonia"; S.pil.anVista = vi.dataset.vista; S.abiertos.an = false; pintarAnalisis(); return; }
  const irAn = t.closest("[data-ir-an]"); if (irAn) { S.pil.an = irAn.dataset.irAn; S.irA("analisis"); pintarAnalisis(); return; }
  const ver = t.closest("[data-ver]");
  if (ver) {
    const [pil, id] = ver.dataset.ver.split("|"); S.pil.an = pil;
    const m = pil === "armonia" && S.b2 ? [...(S.b2.frente || []), ...(S.b2.perfil || [])].find(x => x.id === id) : null;
    if (m) S.pil.anVista = m.vista; S.abiertos.an = true;
    S.irA("analisis"); pintarAnalisis();
    const d = $(`#p2An .p2-med[data-id="${CSS.escape(id)}"]`) || $$("#p2An .p2-med").find(x => x.textContent.includes(id));
    if (d) { d.open = true; d.scrollIntoView({ block: "center" }); d.classList.add("flash"); }
    return;
  }
  const que = t.closest("[data-que]"); if (que) { const q = (S.anBox || $("#p2An")).querySelector(".p2-que"); q.hidden = !q.hidden; return; }
  const pr = t.closest("[data-preguntar]"); if (pr) { e.preventDefault(); S.preguntar(pr.dataset.preguntar); return; }
  const aj = t.closest("[data-ajustar]"); if (aj) { const b = document.querySelector(`#peBtns [data-pe="${aj.dataset.ajustar}"]`); if (b && !b.hidden) b.click(); return; }
  const q = t.closest("[data-quitar]");
  if (q) { e.preventDefault(); const i = S._pasos.findIndex(x => x.id === q.dataset.quitar); if (i >= 0) { if (S._pasos[i].cat) S._pasos.splice(i, 1); else S._pasos[i].fuera = true; guardarOrden(); pintarPlan(); potencial(); } return; }
  if (t.closest("[data-agregar]")) { agregar(); return; }
  const gp = t.closest("[data-grafica]"); if (gp) { S.graficaPlan = gp.dataset.grafica; pintarPlan(); return; }
  const m2 = t.closest("[data-modo2]"); if (m2) { try { localStorage.setItem(kModo(), m2.dataset.modo2); } catch (er) {} pintarPlan(); return; }
  const na = t.closest("[data-nivel-ag]"); if (na) { agregar(na.dataset.nivelAg); return; }
  const su = t.closest("[data-sumar]"); if (su) { sumar(su.dataset.sumar); return; }
  const lk = t.closest("[data-look]"); if (lk) { verLook(lk.dataset.look); return; }
  const hc = t.closest("[data-hecho]"); if (hc && t.closest("#p2Plan")) { e.preventDefault(); marcarHecho(hc.dataset.hecho); const y = scrollY; pintarPlan(); scrollTo(0, y); return; }
  const ab = t.closest("[data-abrir-paso]"); if (ab) { const li = document.querySelector(`#p2Plan .p2-step[data-paso="${CSS.escape(ab.dataset.abrirPaso)}"]`); if (li) { const d = li.querySelector("details"); if (d) d.open = true; li.scrollIntoView({ behavior: "smooth", block: "center" }); li.classList.add("p3-luz"); setTimeout(() => li.classList.remove("p3-luz"), 1600); } return; }
  const ag = t.closest("[data-volver]"); if (ag) { const p = S._pasos.find(x => x.id === ag.dataset.volver); if (p) { p.fuera = false; guardarOrden(); pintarPlan(); if (S._pasos.some(x => x.fuera)) agregar(); else $("#p2Modal").hidden = true; } return; }
  if (t.closest("[data-aviso]")) { try { localStorage.setItem("rs_aviso_plan_" + S.o.id, "1"); } catch (er) {} pintarPlan(); return; }
  if (t.closest("#p2VerTar")) { const c = $("#protoCard"); if (c) { $("#p2Modal .p2-modal-c").innerHTML = ""; $("#p2Modal .p2-modal-c").appendChild(c); c.hidden = false; $("#p2Modal").hidden = false; } return; }
  if (t.closest("[data-cerrar-modal]") || t.id === "p2Modal") { $("#p2Modal").hidden = true; return; }
  const up = t.closest("[data-upgrade]"); if (up) { S.upgrade(up); return; }
  const hm = t.closest("[data-hecho-m]"); if (hm) { marcarHecho(hm.dataset.hechoM); pintarPlan(); verAccion(hm.dataset.hechoM); return; }
  // a card opens its detail (but not when the click was on one of its buttons)
  const card = t.closest("#p2Plan .p5-c"); if (card && !t.closest("button,a") && !card.classList.contains("borroso")) { verAccion(card.dataset.paso); return; }
  if (card && card.classList.contains("borroso") && !t.closest("button,a")) { const u = $("#p2Plan [data-upgrade]"); if (u) u.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  const ir = t.closest("[data-ir]");
  if (ir && t.closest("#p2Res,#p2An,#p2Plan,#p2Modal")) {
    // "Verlo en mi cara" opens the simulator with that treatment already applied
    if (ir.dataset.sim) { window.rsSimPedido = ir.dataset.sim; import("/assets/js/simular.js?v=66").then(m => m.pedir(ir.dataset.sim)).catch(() => {}); }
    S.irA(ir.dataset.ir); return;
  }
});
// like FaceIQ's "Add actions": the whole library by level, with what each one would take back on this face
let nivelAg = "basico";
function agregar(nv) {
  if (nv) nivelAg = nv;
  if (!enModo({ tipo: nivelAg })) nivelAg = "basico";
  const basico = S.o.tier !== "hard", ps = pasos(), en = new Set(ps.filter(p => !p.fuera).map(p => p.id));
  // a library action the report already has as a step (its "Rinoplastia o rinoseptoplastia") is that step
  ps.forEach(p => { if (!p.cat) { const c = catDe(p); if (c) en.add(c.id); } });
  const cuantos = k => catalogo().filter(c => c.tipo === k && !en.has(c.id)).length + ps.filter(p => p.fuera && p.tipo === k).length;
  const xs = [...ps.filter(p => p.fuera && p.tipo === nivelAg), ...catalogo().filter(c => c.tipo === nivelAg && !en.has(c.id))].sort((a, b) => (b.sube || 0) - (a.sube || 0));
  const cerrado = basico && (nivelAg === "min_inv" || nivelAg === "cirugia");
  const c = $("#p2Modal .p2-modal-c");
  c.innerHTML = `<div class="p2-h"><div><h3>Agregar acciones</h3><p class="hint">Elige qué sumar a tu plan. El número es lo que te subiría en tu cara.</p></div><button type="button" class="p2-x" data-cerrar-modal aria-label="Cerrar">×</button></div>
    <div class="p2-chips p3-ag-t">${NIVELES.filter(([k]) => enModo({ tipo: k })).map(([k, n]) => `<button type="button" data-nivel-ag="${k}" class="${k === nivelAg ? "on" : ""}">${esc(n)} <small>${cuantos(k)}</small></button>`).join("")}</div>
    <p class="hint p3-ag-d">${esc(NIVELES.find(q => q[0] === nivelAg)[2])}</p>
    ${cerrado ? ventaInline("hard") : xs.length ? `<div class="p3-ag">${xs.map(p => { const cc = catDe(p); return `<div class="p3-ag-r"><div><b>${esc(p.titulo)}</b><p class="hint">${esc(p.cat ? p.cat.que : p.texto || "")}</p><p class="p3-meta">${cc ? `<span>${COSTO[cc.costo]}</span>` : ""}${cc && cc.t ? `<span>◷ ${esc(cc.t)}</span>` : ""}${cc && cc.ef === "limitada" ? `<span class="p3-ev">Evidencia limitada</span>` : ""}</p></div><span class="p3-ag-g mono ${p.sube > 0.005 ? "verde" : ""}">${p.sube > 0.005 ? "+" + f2(p.sube) : "—"}</span><button type="button" class="btn btn-ghost p2-btn-s" data-sumar="${esc(p.id)}">+ Agregar</button></div>`; }).join("")}</div>` : `<p class="hint">Ya tienes todo lo de este nivel en tu plan.</p>`}`;
  $("#p2Modal").hidden = false;
}
function sumar(id) {
  const ps = pasos(); let p = ps.find(x => x.id === id);
  if (p) p.fuera = false;
  else {
    const c = catalogo().find(x => x.id === id); if (!c) return;
    p = { ...c };
    // by what it raises: before the first action that raises less
    const at = ps.findIndex(x => (x.sube || 0) < (p.sube || 0)); ps.splice(at < 0 ? ps.length : at, 0, p);
  }
  guardarOrden(); pintarPlan(); potencial(); agregar();
}

// ---------- 9.2b: each measurement drawn on the photo, with the same points it was measured from
const r1 = v => Math.round(v * 10) / 10;
function ppDe(p) { return { d: p.d, ancho: p.ancho, alto: p.alto, pts: Object.fromEntries(Object.entries(p.puntos || {}).filter(([k, q]) => q && !(p.ocultos || []).includes(k)).map(([k, q]) => [k, [r1(q.x), r1(q.y)]])) }; }
// front: MediaPipe indices (as in armonia.js). l = line, a = angle at the middle point, h = horizontal across the face, p = point
const TF = {
  cejas_ancho: [["l", 107, 70], ["l", 336, 300], ["l", 54, 284]],
  puente_nariz: [["l", 64, 294], ["l", 188, 412]],
  inclinacion_cejas: [["l", 107, 105], ["l", 336, 334], ["h", 468]],
  tercio_inferior_pct: [["h", "Tr"], ["h", "browMid"], ["h", 2], ["h", 152]],
  tercio_medio_pct: [["h", "Tr"], ["h", "browMid"], ["h", 2], ["h", 152]],
  tercio_superior_pct: [["h", "Tr"], ["h", "browMid"], ["h", 2], ["h", 152]],
  separacion_ojos_pct: [["l", 468, 473], ["l", 234, 454]],
  ojo_aspecto: [["l", 33, 133], ["l", 159, 145], ["l", 362, 263], ["l", 386, 374]],
  arco_cupido: [["l", 37, 0], ["l", 0, 267]],
  menton_filtrum: [["l", 2, 0], ["l", 17, 152]],
  labios_proporcion: [["l", 0, 13], ["l", 13, 17]],
  boca_nariz: [["l", 61, 291], ["l", 64, 294]],
  comisuras: [["l", 61, 291], ["p", 13]],
  cejas_altura: [["l", 52, 159], ["l", 282, 386]],
  tercio_inferior_prop: [["h", 2], ["h", 13], ["h", 152]],
  intercantal_nariz: [["l", 133, 362], ["l", 98, 327]],
  mandibula_pendiente: [["a", 152, 172, 397]],
  fwhr: [["l", 234, 454], ["l", 168, 0]],
  fwhr_total: [["l", "Tr", 152], ["l", 234, 454]],
  tercio_medio_prop: [["l", 468, 473], ["l", "pupilas", 0]],
  sienes: [["l", 54, 284], ["l", 234, 454]],
  un_ojo: [["l", 130, 243], ["l", 133, 362], ["l", 359, 463]],
  inclinacion_ojos: [["l", 133, 33], ["l", 362, 263]],
  punta_nariz: [["l", "pupilas", 152], ["p", 1]],
  pupilas_boca: [["l", 468, 473], ["l", 61, 291]],
  mandibula_frontal: [["a", 152, 132, 361]],
  bigonial: [["l", 58, 288], ["l", 234, 454]],
};
// profile: the silhouette points from perfil.js
const TP = {
  cervicomentoniano: [["a", "C", "Me", "Ne"]], rotacion_punta: [["l", "Sn", "Cm"]], holdaway: [["l", "Pog", "Ls"], ["p", "Li"]],
  burstone_inf: [["l", "Sn", "Pog"], ["p", "Li"]], burstone_sup: [["l", "Sn", "Pog"], ["p", "Ls"]], sline_inf: [["l", "S", "Pog"], ["p", "Li"]], sline_sup: [["l", "S", "Pog"], ["p", "Ls"]],
  eline_inf: [["l", "Prn", "Pog"], ["p", "Li"]], eline_sup: [["l", "Prn", "Pog"], ["p", "Ls"]], ceja_osea: [["l", "G", "Tr"]],
  convexidad_nasion: [["a", "Sn", "N", "Pog"]], convexidad_glabela: [["a", "Sn", "G", "Pog"]], convexidad_total: [["a", "Prn", "G", "Pog"]],
  angulo_z: [["l", "Ls", "Pog"], ["l", "Li", "Pog"]], nasolabial: [["a", "Sn", "Cm", "Ls"]], nasofacial: [["l", "N", "Prn"], ["l", "G", "Pog"]],
  nasomentoniano: [["a", "Prn", "N", "Pog"]], mentolabial: [["a", "B", "Li", "Pog"]],
};
const PUNTOS_F = [10, 52, 282, 33, 133, 362, 263, 2, 1, 61, 291, 0, 17, 152, 234, 454, 172, 397];
const PUNTOS_P = ["G", "N", "Prn", "Sn", "Ls", "Li", "Pog", "Me"];
const IMGS = {};
function cargarImg(v) {
  if (!IMGS[v]) IMGS[v] = (async () => { await (S.urlsP || fotos()); const u = S.urls[v]; if (!u) throw new Error("sin_foto"); return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = u; }); })();
  return IMGS[v];
}
// profile points for analyses measured before they were kept
async function puntosPerfil() {
  if (S.b2 && S.b2.pp) return S.b2.pp;
  if (!S._pp) S._pp = (async () => {
    const [{ analizarPerfil }, img] = await Promise.all([import("/assets/js/perfil.js?v=30"), cargarImg("perfil")]);
    const p = await analizarPerfil(img, (S.o.answers || {}).sexo || "hombre");
    const pp = ppDe(p); if (S.b2) S.b2.pp = pp; return pp;
  })();
  return S._pp;
}
// The part of a photo to show for a face: centred on it, with the hair and a bit of air above. The measured points stop
// at the forehead, so the hair is allowed for as a share of the face's height. b = box of the points, asp = width / height
function encuadre(b, W, H, asp, perfil) {
  const fw = b.x1 - b.x0, fh = b.y1 - b.y0, arriba = perfil ? 0.4 : 0.52, abajo = perfil ? 0.12 : 0.24;
  let h = Math.max(fh * (1 + arriba + abajo), fw * (perfil ? 1.15 : 1.25) / asp), w = h * asp;
  const f = Math.min(1, W / w, H / h); w *= f; h *= f;
  const libre = h - fh, t = libre > 0 ? libre * arriba / (arriba + abajo) : libre / 2; // keep the same balance above and below
  return { x: Math.max(0, Math.min(W - w, (b.x0 + b.x1) / 2 - w / 2)), y: Math.max(0, Math.min(H - h, b.y0 - t)), w, h };
}
async function dibujarMedida(cv, vista, m, limpia) {
  if (!cv || !S.b2) return;
  const tok = (cv._tok = (cv._tok || 0) + 1);
  let img, pts, esc = 1;
  try {
    img = await cargarImg(vista);
    if (vista === "frente") { if (!S.b2.puntos) return; esc = img.naturalWidth / (S.b2.ancho || img.naturalWidth); pts = S.b2.puntos.map(q => ({ x: q[0] * esc, y: q[1] * esc })); }
    else { const pp = await puntosPerfil(); esc = img.naturalWidth / (pp.ancho || img.naturalWidth); pts = Object.fromEntries(Object.entries(pp.pts).map(([k, q]) => [k, { x: q[0] * esc, y: q[1] * esc }])); if (pts.Prn && pts.Sn) pts.S = { x: (pts.Prn.x + pts.Sn.x) / 2, y: (pts.Prn.y + pts.Sn.y) / 2 }; }
  } catch (e) { return; }
  if (tok !== cv._tok) return;
  const W = cv.clientWidth || 400, H = cv.clientHeight || 600, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // crop around the face, keeping the canvas proportions
  const lista = vista === "frente" ? pts : Object.values(pts);
  let x0 = Math.min(...lista.map(p => p.x)), x1 = Math.max(...lista.map(p => p.x)), y0 = Math.min(...lista.map(p => p.y)), y1 = Math.max(...lista.map(p => p.y));
  const Tr = vista === "frente" && S.b2.Tr ? { x: S.b2.Tr.x * esc, y: S.b2.Tr.y * esc } : null; 
  if (vista !== "frente") { const hacia = pts.Prn && pts.Tr && pts.Prn.x < pts.Tr.x ? 1 : (pts.Prn && pts.C && pts.Prn.x < pts.C.x ? 1 : -1), ext = (y1 - y0) * 0.55; if (hacia > 0) x1 += ext; else x0 -= ext; }
  const { x: sx, y: sy, w, h } = encuadre({ x0, x1, y0, y1 }, img.naturalWidth, img.naturalHeight, W / H, vista !== "frente");
  const k = W / w;
  c.fillStyle = "#1d2228"; c.fillRect(0, 0, W, H);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.drawImage(img, sx, sy, w, h, 0, 0, W, H);
  if (limpia) return; // only the photo, without points
  const T = p => [(p.x - sx) * k, (p.y - sy) * k];
  const P = id => {
    if (vista !== "frente") return pts[id];
    if (id === "Tr") return Tr; if (id === "browMid") return { x: (pts[52].x + pts[282].x) / 2, y: (pts[52].y + pts[282].y) / 2 };
    if (id === "pupilas") return { x: (pts[468].x + pts[473].x) / 2, y: (pts[468].y + pts[473].y) / 2 };
    return pts[id];
  };
  const u = vista === "frente" ? (() => { const a = pts[468], b = pts[473], L = Math.hypot(b.x - a.x, b.y - a.y); return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; })() : { x: 1, y: 0 };
  const lw = Math.max(1.6, W / 240), rr = Math.max(2.6, W / 150);
  const VERDE = "#34E07A", AMARILLO = "#F2C94C";
  const punto = (p, col = "#fff") => { const [x, y] = T(p); c.beginPath(); c.arc(x, y, rr, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1.5; c.strokeStyle = VERDE; c.stroke(); };
  // the key points, faint, so the face reads as measured
  c.fillStyle = "rgba(255,255,255,.55)";
  (vista === "frente" ? PUNTOS_F : PUNTOS_P).forEach(i => { const p = P(i); if (!p) return; const [x, y] = T(p); c.beginPath(); c.arc(x, y, rr * 0.6, 0, 7); c.fill(); });
  const spec = m ? (vista === "frente" ? TF : TP)[m.id] : null;
  if (!spec) return;
  c.lineCap = "round"; c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = 3;
  const cent = [];
  for (const [t, a, b, d] of spec) {
    const A = P(a), B = b != null ? P(b) : null, D = d != null ? P(d) : null;
    if (!A || (t !== "p" && t !== "h" && !B)) continue;
    c.strokeStyle = VERDE; c.lineWidth = lw;
    if (t === "l") { const [ax, ay] = T(A), [bx, by] = T(B); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); punto(A); punto(B); cent.push([(ax + bx) / 2, (ay + by) / 2]); }
    if (t === "h") {
      const L = P(234), R = P(454), tA = vista === "frente" && L && R ? (L.x - A.x) * u.x + (L.y - A.y) * u.y : -200, tB = vista === "frente" && L && R ? (R.x - A.x) * u.x + (R.y - A.y) * u.y : 200;
      const e1 = { x: A.x + u.x * tA * 1.1, y: A.y + u.y * tA * 1.1 }, e2 = { x: A.x + u.x * tB * 1.1, y: A.y + u.y * tB * 1.1 };
      const [ax, ay] = T(e1), [bx, by] = T(e2); c.setLineDash([lw * 3, lw * 2.5]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); cent.push([(ax + bx) / 2, (ay + by) / 2]);
    }
    if (t === "p") { punto(A, AMARILLO); cent.push(T(A)); }
    if (t === "a" && D) {
      const [vx, vy] = T(A), [ax, ay] = T(B), [bx, by] = T(D);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(vx, vy); c.lineTo(bx, by); c.stroke();
      const a1 = Math.atan2(ay - vy, ax - vx), a2 = Math.atan2(by - vy, bx - vx); let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const R = Math.min(Math.hypot(ax - vx, ay - vy), Math.hypot(bx - vx, by - vy)) * 0.32;
      c.strokeStyle = AMARILLO; c.lineWidth = lw; c.beginPath(); c.arc(vx, vy, R, a1, a1 + da, da < 0); c.stroke();
      [B, A, D].forEach(q => punto(q)); cent.push([vx, vy]);
    }
  }
  c.shadowBlur = 0;
  // the value chip next to the drawing
  if (cent.length && m.valor != null) {
    const txt = valorTxt(m), fs = Math.max(11, W / 30);
    c.font = `600 ${fs}px "JetBrains Mono", monospace`;
    const tw = c.measureText(txt).width + fs, th = fs * 1.7;
    let [x, y] = cent.reduce(([sx2, sy2], [a, b]) => [sx2 + a / cent.length, sy2 + b / cent.length], [0, 0]);
    x = Math.max(8, Math.min(W - tw - 8, x + fs)); y = Math.max(8, Math.min(H - th - 8, y - th * 1.6));
    c.fillStyle = VERDE; c.beginPath(); c.roundRect(x, y, tw, th, th / 2); c.fill();
    c.fillStyle = "#0f1a14"; c.textBaseline = "middle"; c.fillText(txt, x + fs / 2, y + th / 2 + 1);
  }
}

// ---------- Resalta GPT: what the chat knows about this face, and the cards it can show in an answer
// The chat gets the same problems (with their points) and plan steps the panel shows, so its answers match
// the panel number for number; it refers to them by id and the page draws them as cards.
export function contextoChat() {
  if (!S) return null;
  const probs = [];
  for (const [pk] of PIL) {
    const n = (S.items[pk] || []).length || 1, vistos = new Set();
    for (const x of listaPilar(pk, x => x.puntaje < 7, (a, b) => a.puntaje - b.puntaje)) {
      const t = problema(x); if (vistos.has(t.toLowerCase())) continue; vistos.add(t.toLowerCase());
      probs.push({ id: String(x.id || x.nombre), problema: t, pilar: pk, severidad: x.tipo === "medida" && x.vista === "perfil" && x.puntaje < 2 ? "dudosa (puede ser la foto)" : sev(x.puntaje), resta_al_pilar: +((10 - x.puntaje) / n).toFixed(2) });
    }
  }
  probs.sort((a, b) => b.resta_al_pilar - a.resta_al_pilar);
  const fuertes = Object.values(S.items).flat().filter(x => x.puntaje >= 8.5).sort((a, b) => b.puntaje - a.puntaje).slice(0, 8).map(x => x.nombre);
  const ps = pasos().map(p => ({ id: p.id, paso: p.titulo, tipo: TIPO_L[p.tipo], hardmaxxing: p.tipo === "min_inv" || p.tipo === "cirugia", sube: +(p.sube || 0).toFixed(2), en_su_plan: !p.fuera }));
  const pd = potencialDe("general"), r1 = v => v == null ? null : +(+v).toFixed(1);
  return { puntajes: Object.fromEntries(Object.entries(S.P).map(([k, v]) => [k, r1(v)])), potencial: { sin_procedimientos: r1(pd.meta), con_procedimientos: r1(pd.max) },
    problemas: probs.slice(0, 24), fortalezas: fuertes, pasos: ps.slice(0, 30) };
}
// a card for a problem ([[problema:id]]) or a plan step ([[paso:id]]); null when the id is not this face's
export function tarjetaChat(tipo, id) {
  if (!S) return null;
  if (tipo === "problema") {
    let x = null, pk = null;
    for (const [k] of PIL) { const f = (S.items[k] || []).find(y => String(y.id || y.nombre) === id); if (f) { x = f; pk = k; break; } }
    if (!x) return null;
    const n = (S.items[pk] || []).length || 1, s = sev(x.puntaje) || "leve", resta = -((10 - x.puntaje) / n), pil = PIL.find(q => q[0] === pk)[1].toLowerCase();
    const m = x.tipo === "medida" && S.b2 ? [...(S.b2.frente || []), ...(S.b2.perfil || [])].find(y => y.id === x.id) : null;
    const html = `<div class="rg-card rg-prob ${s}">${m ? `<canvas class="rg-cv" aria-hidden="true"></canvas>` : `<div class="p2-img rg-cv" data-foto="frente"></div>`}
      <div class="rg-card-t"><span class="p2-sev ${s}">${SEV_T[s].toUpperCase()}</span><b>${esc(problema(x))}</b><small class="mono rojo">${f2(resta)} pts de ${esc(pil)}</small></div>
      <button type="button" class="p2-link" data-ver="${esc(pk)}|${esc(x.id || x.nombre)}">Ver en mi cara →</button></div>`;
    return { html, despues: el => { const cv = el.querySelector("canvas.rg-cv"); if (cv && m) requestAnimationFrame(() => dibujarMedida(cv, m.vista, m)); else fotos(); } };
  }
  if (tipo === "paso") {
    const p = pasos().find(y => y.id === id); if (!p) return null;
    const html = `<div class="rg-card rg-paso"><span class="p2-tipo ${p.tipo}">${TIPO_L[p.tipo]}</span><b>${esc(p.titulo)}</b>${p.sube > 0 ? `<span class="rg-sube mono">↗ +${f2(p.sube)} pts</span>` : ""}
      <span class="rg-plan">${p.fuera ? `<button type="button" class="p2-link" data-volver="${esc(p.id)}">Agregar a mi plan</button>` : `<em class="p2-enplan">EN TU PLAN</em>`}</span></div>`;
    return { html, despues: () => {} };
  }
  return null;
}
