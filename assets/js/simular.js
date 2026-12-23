// Simulator: the front and the profile photo side by side, warped live by the same movements, and measured again,
// so the harmony of each view follows what you see. Movements are grouped by part of the face (like FaceIQ);
// treatments are ready-made combinations of movements whose values are searched for this face.
import { analizar, medir, resumen } from "/assets/js/medidas.js?v=25";
import { analizarPerfil, medirPuntos } from "/assets/js/perfil.js?v=30";
import * as AR from "/assets/js/armonia.js?v=4";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// harmony of a view: the average of its measures, 0 to 10, the same numbers and ranges as the analysis (armonia.js)
const conPuntaje = (ms) => ms.filter(m => m.puntaje != null);
const armonia = (ms) => { const ok = conPuntaje(ms); return ok.length ? ok.reduce((s, m) => s + m.puntaje, 0) / ok.length : 0; };
const cargar = (url) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error("sin_foto")); i.src = url; });
const sg = (x, d = 1) => { const r = +x.toFixed(d); return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toFixed(d); };
const mmTxt = (m, x) => `${x ? sg(x, 1).replace(".0", "") : "0"}${m.u === "°" ? "°" : " mm"}`;
// one slider; the same movement can show in two places (its zone and the treatment's panel), kept in step
const control = (m) => { const x = mov[m.id] || 0; return `<label class="sm-c${x ? " on" : ""}"><span class="sm-c-t"><span>${esc(m.n)}</span><em class="mono" data-mv="${m.id}">${mmTxt(m, x)}</em></span>
  <input type="range" min="${m.r[0]}" max="${m.r[1]}" step="0.5" value="${x}" data-m="${m.id}" aria-label="${esc(m.n)}"><span class="sm-c-e"><small>${esc(m.e[0])}</small><button type="button" class="sm-c-0" data-cero="${m.id}"${x ? "" : " hidden"}>Quitar</button><small>${esc(m.e[1])}</small></span></label>`; };

// ---------- what can be moved, by part of the face
const ZONAS = [
  ["frente", "Frente y cejas"], ["ojos", "Ojos"], ["nariz", "Nariz"], ["mejillas", "Pómulos y mejillas"], ["maxilar", "Maxilar superior"],
  ["mandibula", "Mandíbula"], ["menton", "Mentón"], ["labios", "Labios y boca"], ["cuello", "Cuello"], ["orejas", "Orejas"],
];
// one line icon per zone, all on the same 24px grid and stroke (.sm-ic in site.css)
const IC = {
  frente: '<path d="M3.500 9.500c1.900-2.300 4.300-2.900 6.700-1.500M20.500 9.500c-1.900-2.300-4.300-2.900-6.700-1.500"/><path d="M5 15.500c1.500-1.400 3.500-1.400 5 0M19 15.500c-1.500-1.400-3.500-1.400-5 0"/>',
  ojos: '<path d="M2.8 12.4C5.2 8.8 8.4 7 12 7s6.8 1.8 9.2 5.4C18.8 15.6 15.6 17.2 12 17.2s-6.800-1.600-9.200-4.800z"/><circle cx="12" cy="12" r="2.7"/>',
  nariz: '<path d="M13.4 3.800c-.2 4.200-1 6.600-3.200 9.200-1.300 1.500-2.400 2.500-2.400 3.900 0 1.700 1.500 2.500 3 2.200.9.900 2.200 1.100 3.200.4"/><path d="M14 19.500c1.700.2 3-.7 3-2.200 0-.9-.4-1.600-1-2.200"/>',
  mejillas: '<path d="M4.500 4.500v5.700c0 5.400 3.100 9.600 7.500 9.600s7.500-4.200 7.500-9.600V4.500"/><path d="M4.800 11.600c2 .1 3.500.9 4.500 2.500M19.200 11.600c-2 .1-3.500.9-4.500 2.500"/>',
  maxilar: '<path d="M4 7.500c2.300-1.700 5-2.500 8-2.500s5.700.8 8 2.500v3.700c-2.400 1.500-5 2.200-8 2.200s-5.600-.7-8-2.200z"/><path d="M12 9.300v4.100M8.200 9v3.800M15.800 9v3.800"/><path d="M12 20v-3.300M10.400 18.200 12 16.700l1.600 1.500"/>',
  mandibula: '<path d="M4.500 4v6.700l3.300 6.300c.7 1.300 2.300 2.500 4.200 2.500s3.500-1.200 4.200-2.500l3.300-6.300V4"/><path d="M9.300 13.200c1.700.9 3.700.9 5.400 0"/>',
  menton: '<path d="M5 6.500c.3 6.700 2.600 12.500 7 12.500s6.700-5.800 7-12.500"/><path d="M9.300 9.200c1.700.9 3.700.9 5.400 0"/><path d="M10 15.200c1.200-.8 2.800-.8 4 0"/>',
  labios: '<path d="M2.800 12c2.700-2.900 5-4.500 6.700-4.500 1 0 1.700.8 2.500.8s1.500-.8 2.500-.8c1.700 0 4 1.600 6.700 4.500-2.500 3.300-5.600 5-9.200 5s-6.700-1.700-9.200-5z"/><path d="M2.800 12c3 .3 6.100.5 9.200.5s6.200-.2 9.200-.5"/>',
  cuello: '<path d="M7.500 3.500v6.300c0 3.700-1.500 5.400-4.500 6.700M16.500 3.500v6.300c0 3.700 1.500 5.400 4.500 6.700"/><path d="M7.500 8.500c2.700 2.700 6.300 2.700 9 0"/><path d="M8 20.500c1.300-1 2.600-1.500 4-1.500s2.700.5 4 1.500"/>',
  orejas: '<path d="M7 9.500C7 6 9.300 3.500 12.500 3.500S18 6 18 9.300c0 4.200-3.300 5-3.700 8-.2 1.900-1.300 3.200-3 3.200-1.800 0-3-1.300-3-3"/><path d="M10 10c0-2 1-3.300 2.600-3.300s2.500 1.200 2.500 2.800c0 2-2.200 2.300-2.200 4.200"/>',
  extras: '<path d="M12 3.500c.6 4.700 2.800 6.900 7.500 7.500-4.700.6-6.900 2.800-7.500 7.500-.6-4.700-2.800-6.900-7.500-7.500 4.700-.6 6.900-2.800 7.500-7.500z"/><path d="M18.800 16.500v4M16.800 18.500h4"/>',
};
const icono = (z) => IC[z] ? `<svg class="sm-ic" viewBox="0 0 24 24" aria-hidden="true">${IC[z]}</svg>` : "";
// id, name, zone, [min, max], [low end, high end], unit, and how much it moves each warp of the front (f) and profile (p)
const MOV = [
  { id: "cejas_altura", n: "Altura de las cejas", z: "frente", r: [-4, 4], e: ["Más bajas", "Más altas"], f: { cejas_altura: 1 } },
  { id: "cejas_cola", n: "Cola de la ceja", z: "frente", r: [-4, 4], e: ["Más baja", "Más alta"], f: { cejas_cola: 1 } },
  { id: "ceja_osea", n: "Hueso de la ceja", z: "frente", r: [-4, 4], e: ["Más suave", "Más marcado"], p: { ceja: 1 } },
  { id: "sienes", n: "Ancho de sienes", z: "frente", r: [-3, 3], e: ["Más angostas", "Más llenas"], f: { sienes: 1 } },
  { id: "ojos_incl", n: "Inclinación de los ojos", z: "ojos", r: [-3, 3], e: ["Más caídos", "Más rasgados"], f: { ojos: 1 } },
  { id: "ojos_sep", n: "Separación de los ojos", z: "ojos", r: [-3, 3], e: ["Más juntos", "Más separados"], f: { ojos_sep: 1 } },
  { id: "nariz_ancho", n: "Ancho de las alas", z: "nariz", r: [-4, 4], e: ["Más angosta", "Más ancha"], f: { nariz_ancho: 1 } },
  { id: "nariz_puente", n: "Ancho del puente", z: "nariz", r: [-3, 3], e: ["Más angosto", "Más ancho"], f: { nariz_puente: 1 } },
  { id: "nariz_rot", n: "Rotación de la punta", z: "nariz", r: [-4, 4], e: ["Más caída", "Más arriba"], f: { nariz_punta: -1 }, p: { nariz_rot: 1 } },
  { id: "nariz_proy", n: "Proyección de la punta", z: "nariz", r: [-4, 4], e: ["Menos", "Más"], p: { nariz_proy: 1 } },
  { id: "nariz_dorso", n: "Giba del dorso", z: "nariz", r: [-4, 3], e: ["Más recto", "Más giba"], p: { nariz_dorso: 1 } },
  { id: "pomulos", n: "Ancho de pómulos", z: "mejillas", r: [-4, 4], e: ["Más angostos", "Más anchos"], f: { pomulos: 1 } },
  { id: "mejillas", n: "Volumen de mejillas", z: "mejillas", r: [-4, 3], e: ["Menos", "Más"], f: { mejillas: 1 } },
  { id: "max_avance", n: "Maxilar adelante o atrás", z: "maxilar", r: [-10, 10], e: ["Atrás (retroceso)", "Adelante (avance)"], p: { maxilar: 1 } },
  { id: "max_vert", n: "Impactación o descenso", z: "maxilar", r: [-4, 4], e: ["Sube, cara más corta", "Baja, cara más larga"], f: { cara_baja: 1 }, p: { cara_baja: 1 } },
  { id: "mand_avance", n: "Mandíbula adelante o atrás", z: "mandibula", r: [-10, 10], e: ["Atrás (retroceso)", "Adelante (avance)"], p: { mand_avance: 1 } },
  { id: "rotacion", n: "Rotación del plano oclusal", z: "mandibula", r: [-6, 6], u: "°", e: ["Horaria (mentón atrás)", "Antihoraria (mentón adelante)"], f: { menton_largo: -0.08 }, p: { giro: 1 } },
  { id: "mandibula", n: "Ancho de la mandíbula", z: "mandibula", r: [-5, 5], e: ["Más angosta", "Más ancha"], f: { mandibula: 1 } },
  { id: "menton_proy", n: "Avance del mentón", z: "menton", r: [-4, 8], e: ["Atrás", "Adelante"], p: { menton_proy: 1 } },
  { id: "menton_vert", n: "Largo del mentón", z: "menton", r: [-5, 5], e: ["Más corto", "Más largo"], f: { menton_largo: 1 }, p: { menton_vert: 1 } },
  { id: "menton_ancho", n: "Ancho del mentón", z: "menton", r: [-4, 4], e: ["Más angosto", "Más ancho"], f: { menton_ancho: 1 } },
  { id: "labios", n: "Volumen de labios", z: "labios", r: [-2, 4], e: ["Más delgados", "Más gruesos"], f: { labios: 1 }, p: { labios_proy: 0.4 } },
  { id: "labios_proy", n: "Proyección de labios", z: "labios", r: [-4, 4], e: ["Más atrás", "Más adelante"], p: { labios_proy: 1 } },
  { id: "lip_lift", n: "Espacio nariz-labio", z: "labios", r: [-4, 3], e: ["Más corto (lip lift)", "Más largo"], f: { boca_altura: 1 }, p: { boca_altura: 1 } },
  { id: "boca_ancho", n: "Ancho de la boca", z: "labios", r: [-4, 4], e: ["Más angosta", "Más ancha"], f: { boca_ancho: 1 } },
  { id: "comisuras", n: "Comisuras", z: "labios", r: [-3, 3], e: ["Más caídas", "Más arriba"], f: { comisuras: 1 } },
  { id: "cuello", n: "Línea bajo el mentón", z: "cuello", r: [-4, 8], e: ["Más suelta", "Más definida"], p: { cuello: 1 } },
  { id: "orejas", n: "Orejas", z: "orejas", r: [-6, 3], e: ["Más pegadas", "Más salidas"], f: { orejas: 1 } },
];
const MOVP = Object.fromEntries(MOV.map(m => [m.id, m]));

// changes without surgery, switched on and off; the first two move the face, the others retouch the photo
const EXTRAS = [
  { id: "magro", n: "Menos grasa en la cara", d: "Mandíbula, mejillas y cuello más marcados, como al bajar de peso.", f: { mejillas: -1.6, mandibula: -0.6, menton_ancho: -0.4 }, p: { cuello: 3.5, mand_avance: 0.3 } },
  { id: "orejas", n: "Orejas corregidas", d: "Orejas más pegadas a la cabeza.", f: { orejas: -4 } },
  { id: "piel", n: "Piel más limpia", d: "Menos marcas, poros y rojez, como con una buena rutina." },
  { id: "ojeras", n: "Ojeras corregidas", d: "Menos sombra y color bajo los ojos." },
  { id: "mewing", n: "Mewing", d: "Lengua en el paladar: la línea bajo el mentón un poco más definida. Efecto modesto.", p: { cuello: 2, menton_proy: 0.5 } },
  { id: "postura", n: "Postura del cuello", d: "La cabeza alineada en vez de hacia adelante: menos papada de lado.", p: { cuello: 2.5, mand_avance: 0.4 } },
  { id: "cejas", n: "Cejas arregladas", d: "La cola un poco más alta, como con un buen diseño de cejas.", f: { cejas_cola: 1.5 } },
  { id: "labios", n: "Labios hidratados", d: "Un poco más llenos y parejos, con bálsamo todos los días.", f: { labios: 0.5 } },
];

// treatments: which movements each one uses and in what range; the values are searched for this face
// [name, kind, zone, ranges, extras switched on, words that find it from the plan]
const TRAT = [
  ["Lifting de cejas", "cir", "frente", { cejas_altura: [0, 3], cejas_cola: [0, 3] }, null, /lifting de ceja|levantar.*ceja|brow lift/i],
  ["Contorno de frente", "cir", "frente", { ceja_osea: [-4, 0] }, null, /contorno de frente|feminiza/i],
  ["Implantes supraorbitarios", "cir", "frente", { ceja_osea: [0, 4] }, null, /supraorbit|reborde superior/i],
  ["Bótox para levantar cejas", "min", "frente", { cejas_cola: [0, 2.5] }, null, /(b[oó]tox|toxina).*ceja|ceja.*(b[oó]tox|toxina)/i],
  ["Relleno de sienes", "min", "frente", { sienes: [0, 3] }, null, /sien/i],
  ["Cantoplastia", "cir", "ojos", { ojos_incl: [0, 3] }, null, /canto/i],
  ["Osteotomía de caja orbitaria", "cir", "ojos", { ojos_sep: [-3, 3] }, null, /caja orbitaria|orbital box/i],
  ["Relleno de ojeras", "min", "ojos", {}, ["ojeras"], /ojera/i],
  ["Rinoplastia", "cir", "nariz", { nariz_ancho: [-3, 0], nariz_puente: [-2, 0], nariz_rot: [-1, 3], nariz_proy: [-3, 2], nariz_dorso: [-4, 0] }, null, /rinoplast|nariz/i],
  ["Rinomodelación", "min", "nariz", { nariz_dorso: [-2, 0], nariz_rot: [0, 2] }, null, /rinomodel|rinoplastia sin cirug/i],
  ["Implantes de pómulo", "cir", "mejillas", { pomulos: [0, 4] }, null, /implante.*p[oó]mulo|malar/i],
  ["Reducción de pómulos", "cir", "mejillas", { pomulos: [-4, 0] }, null, /reducci[oó]n de p[oó]mulo|cigom/i],
  ["Bichectomía", "cir", "mejillas", { mejillas: [-4, 0] }, null, /bichect/i],
  ["Relleno de pómulos", "min", "mejillas", { pomulos: [0, 3], mejillas: [0, 1.5] }, null, /relleno.*p[oó]mulo|p[oó]mulo.*relleno/i],
  ["Le Fort I", "cir", "maxilar", { max_avance: [-10, 10], max_vert: [-4, 2] }, null, /le ?fort|maxilar/i],
  ["Expansión maxilar (SARPE)", "cir", "maxilar", { boca_ancho: [0, 3] }, null, /sarpe|expansi[oó]n/i],
  ["Doble mandíbula (Bimax)", "cir", "maxilar", { max_avance: [-10, 10], max_vert: [-4, 2], mand_avance: [-10, 10], rotacion: [-6, 6] }, null, /bimax|doble mand|ortogn/i],
  ["Trimax (Bimax + genioplastia)", "cir", "maxilar", { max_avance: [-10, 10], max_vert: [-4, 2], mand_avance: [-10, 10], rotacion: [-6, 6], menton_proy: [0, 6], menton_vert: [-3, 3] }, null, /trimax/i],
  ["BSSO (avance o retroceso mandibular)", "cir", "mandibula", { mand_avance: [-10, 10], rotacion: [-4, 4] }, null, /bsso|avance mandibular|retroceso mandibular|setback/i],
  ["Implantes de mandíbula", "cir", "mandibula", { mandibula: [0, 5] }, null, /implante.*mand[ií]bula|[aá]ngulo mandibular/i],
  ["Reducción mandibular (V-line)", "cir", "mandibula", { mandibula: [-5, 0], menton_ancho: [-3, 0] }, null, /v-?line|reducci[oó]n mandibular/i],
  ["Relleno de mandíbula", "min", "mandibula", { mandibula: [0, 3] }, null, /relleno.*mand[ií]bula/i],
  ["Bótox de maseteros", "min", "mandibula", { mandibula: [-4, 0] }, null, /masetero/i],
  ["Genioplastia", "cir", "menton", { menton_proy: [0, 8], menton_vert: [-3, 3], menton_ancho: [-2, 2] }, null, /genioplast|mentoplast/i],
  ["Implante de mentón", "cir", "menton", { menton_proy: [0, 6], menton_ancho: [0, 2] }, null, /implante.*ment[oó]n/i],
  ["Reducción de mentón", "cir", "menton", { menton_proy: [-3, 0], menton_vert: [-4, 0] }, null, /reducci[oó]n de ment[oó]n/i],
  ["Relleno de mentón", "min", "menton", { menton_proy: [0, 4], menton_vert: [0, 2] }, null, /relleno.*ment[oó]n/i],
  ["Relleno de labios", "min", "labios", { labios: [0, 3], labios_proy: [0, 2] }, null, /relleno.*labio|labio.*relleno/i],
  ["Lip lift", "cir", "labios", { lip_lift: [-4, 0] }, null, /lip lift|lifting de labio/i],
  ["Comisuroplastia", "cir", "labios", { comisuras: [0, 3] }, null, /comisur/i],
  ["Lipo de papada", "cir", "cuello", { cuello: [0, 7] }, null, /papada|submentoniana|lipo/i],
  ["Lifting de cuello", "cir", "cuello", { cuello: [0, 6] }, null, /lifting (de )?cuello|lifting facial|facelift/i],
  ["Enzimas o Kybella", "min", "cuello", { cuello: [0, 4] }, null, /kybella|enzima|desoxic|grasa bajo el ment/i],
  ["Hilos tensores", "min", "cuello", { cuello: [0, 2], cejas_cola: [0, 1.5] }, null, /hilo/i],
  ["Otoplastia", "cir", "orejas", { orejas: [-6, 0] }, null, /otoplast|oreja/i],
];
const TIPO = { cir: "Cirugía", min: "Sin cirugía" };

// ---------- front photo: its warp anchors (landmarks that move, direction, reach)
const OVALO = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
async function frente(url, sexo) {
  const img = await cargar(url);
  const base = await analizar(img, sexo);
  const L = base.puntos;
  let pL = L[468], pR = L[473]; if (pL.x > pR.x) [pL, pR] = [pR, pL];
  const ipd = Math.hypot(pR.x - pL.x, pR.y - pL.y);
  const u = [(pR.x - pL.x) / ipd, (pR.y - pL.y) / ipd];
  let v = [-u[1], u[0]]; if ((L[152].x - L[9].x) * v[0] + (L[152].y - L[9].y) * v[1] < 0) v = [-v[0], -v[1]];
  const c = { x: (pL.x + pR.x) / 2, y: (pL.y + pR.y) / 2 };
  const fuera = (p) => { const s = Math.sign((p.x - c.x) * u[0] + (p.y - c.y) * u[1]) || 1; return [s * u[0], s * u[1]]; };
  const abajo = v, arriba = [-v[0], -v[1]];
  const A = (i, dir, r, k = 1) => ({ p: L[i], dir: [dir[0] * k, dir[1] * k], r: r * ipd });
  const Ap = (p, dir, r, k = 1) => ({ p, dir: [dir[0] * k, dir[1] * k], r: r * ipd });
  const oreja = (i) => { const f = fuera(L[i]); return { x: L[i].x + f[0] * 0.22 * ipd, y: L[i].y + f[1] * 0.22 * ipd }; };
  return {
    vista: "frente", img, ancho: base.ancho, alto: base.alto, caja: base.caja, alto_marco: 1.9, mm: ipd / 63, L,
    anclas: {
      menton_largo: [A(152, abajo, .42), A(148, abajo, .3), A(377, abajo, .3)],
      menton_ancho: [148, 377, 176, 400].map(i => A(i, fuera(L[i]), .26)),
      mandibula: [172, 397, 136, 365, 58, 288].map(i => A(i, fuera(L[i]), .42)),
      pomulos: [234, 454, 116, 345].map(i => A(i, fuera(L[i]), .42)),
      mejillas: [205, 425, 50, 280, 187, 411].map(i => A(i, fuera(L[i]), .26)),
      sienes: [127, 356, 162, 389].map(i => A(i, fuera(L[i]), .3)),
      nariz_ancho: [129, 358, 64, 294].map(i => A(i, fuera(L[i]), .16)),
      nariz_puente: [122, 351, 188, 412].map(i => A(i, fuera(L[i]), .1)),
      nariz_punta: [A(1, abajo, .2), A(2, abajo, .16)],
      labios: [A(0, arriba, .16), A(37, arriba, .12), A(267, arriba, .12), A(17, abajo, .16), A(84, abajo, .12), A(314, abajo, .12)],
      boca_ancho: [61, 291].map(i => A(i, fuera(L[i]), .17)),
      boca_altura: [0, 13, 14, 17, 61, 291].map(i => A(i, abajo, .24)),
      comisuras: [61, 291].map(i => A(i, arriba, .09)),
      cejas_altura: [105, 334, 70, 300, 107, 336, 66, 296].map(i => A(i, arriba, .18)),
      cejas_cola: [70, 300, 63, 293].map(i => A(i, arriba, .15)),
      ojos: [A(33, arriba, .12), A(263, arriba, .12), A(133, abajo, .1, .35), A(362, abajo, .1, .35)],
      ojos_sep: [...[33, 133, 159, 145, 263, 362, 386, 374].map(i => A(i, fuera(L[i]), .14)), ...[105, 334].map(i => A(i, fuera(L[i]), .16, .7))],
      cara_baja: [A(0, abajo, .2, .35), A(13, abajo, .2, .45), A(14, abajo, .2, .55), A(17, abajo, .22, .7), A(152, abajo, .4), A(148, abajo, .3), A(377, abajo, .3)],
      orejas: [234, 454, 127, 356].map(i => Ap(oreja(i), fuera(L[i]), .2)),
    },
    antes: AR.medirFrente(L, sexo, { pose: base.pose, gestos: base.gestos }),
    medir: (mover) => AR.medirFrente(L.map(mover), sexo, { pose: base.pose, gestos: base.gestos }),
    zonas: (ms) => resumen(ms).zonas,
    // skin to retouch: the face oval; eyes and lips are left sharp
    piel: (mover) => OVALO.map(i => mover(L[i])),
    huecos: (mover) => [[33, 160, 158, 133, 153, 144], [263, 387, 385, 362, 380, 373], [61, 37, 0, 267, 291, 314, 17, 84], [70, 63, 105, 66, 107], [300, 293, 334, 296, 336]].map(ix => ix.map(i => mover(L[i]))),
    ojeras: (mover) => [[145, 0.08], [374, 0.08]].map(([i, k]) => { const p = mover(L[i]); return { x: p.x + abajo[0] * k * ipd, y: p.y + abajo[1] * k * ipd, rx: 0.2 * ipd, ry: 0.09 * ipd }; }),
  };
}

// ---------- profile photo: the silhouette points and their anchors
async function perfil(url, sexo, pp) {
  const img = await cargar(url);
  // the profile engine can refuse a photo it accepted before (a mirror selfie, a new engine version): then the points
  // saved with the analysis are used, so the simulator still shows the profile
  let base;
  try { base = await analizarPerfil(img, sexo); }
  catch (e) {
    if (!pp || !pp.pts) throw e;
    const k = img.naturalWidth / (pp.ancho || img.naturalWidth);
    const puntos = Object.fromEntries(Object.entries(pp.pts).map(([n, q]) => [n, q ? { x: q[0] * k, y: q[1] * k } : null]));
    const xs = Object.values(puntos).filter(Boolean).map(q => q.x), ys = Object.values(puntos).filter(Boolean).map(q => q.y);
    if (!puntos.Me || !puntos.N) throw e;
    base = { puntos, d: pp.d, ancho: img.naturalWidth, alto: img.naturalHeight, caja: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }, medidas: medirPuntos(puntos, pp.d, sexo) };
  }
  const P = base.puntos, d = base.d, Hf = Math.abs(P.Me.y - P.N.y);
  const mm = Hf / (sexo === "mujer" ? 115 : sexo === "hombre" ? 125 : 120);
  const fw = [d, 0], dn = [0, 1], up = [0, -1];
  const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const A = (p, dir, r, k = 1) => p ? { p, dir: [dir[0] * k, dir[1] * k], r: r * Hf } : null;
  const mitad = (a, b, t = .5) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const dorso = mitad(P.N, P.Prn, .55);
  const t = norm(P.Prn.x - P.N.x, P.Prn.y - P.N.y); let nOut = [t[1], -t[0]]; if (Math.sign(nOut[0]) !== d) nOut = [-t[1], t[0]];
  const levanta = norm(-d * .5, -1), sub = mitad(P.Me, P.C);
  const lista = (...xs) => xs.filter(Boolean);
  return {
    vista: "perfil", img, ancho: base.ancho, alto: base.alto, caja: base.caja, alto_marco: 1.2, mm, P, d, Hf,
    // frame from the face itself: the nose a fifth in from the front edge, the root of the nose a bit above the middle
    enfoque: (() => { const h = 2.7 * Hf, w = 0.8 * h; return { vx: P.Prn.x - d * 0.3 * w - w / 2, vy: P.N.y - 0.4 * h, vw: w, vh: h }; })(),
    // the occlusal plane turns around a point just behind the base of the nose
    giro: { eje: { x: P.Sn.x - d * 0.08 * Hf, y: P.Sn.y }, puntos: [[P.Ls, .07, .9], [P.Sto, .08, 1], [P.Li, .09, 1], [P.B, .11, 1], [P.Pog, .13, 1], [P.Me, .13, 1], [P.C, .09, .4]].filter(q => q[0]).map(([p, r, k]) => ({ p, r: r * Hf, k })) },
    anclas: {
      menton_proy: lista(A(P.Pog, fw, .11), A(P.Me, fw, .08, .8), A(P.B, fw, .07, .35)),
      menton_vert: lista(A(P.Me, dn, .1), A(P.Pog, dn, .08, .6)),
      cuello: lista(A(sub, levanta, .1), A(P.C, levanta, .08, .7)),
      nariz_proy: lista(A(P.Prn, fw, .07), A(P.Cm, fw, .05, .6)),
      nariz_rot: lista(A(P.Prn, up, .07), A(P.Cm, up, .05, .8)),
      nariz_dorso: lista(A(dorso, nOut, .07)),
      labios_proy: lista(A(P.Ls, fw, .06), A(P.Li, fw, .06)),
      ceja: lista(A(P.G, fw, .08)),
      maxilar: lista(A(P.Sn, fw, .06, .7), A(P.Ls, fw, .07), A(P.Cm, fw, .05, .4), A(P.Sto, fw, .06, .8)),
      cara_baja: lista(A(P.Ls, dn, .06, .4), A(P.Sto, dn, .06, .6), A(P.Li, dn, .07, .7), A(P.B, dn, .08, .85), A(P.Pog, dn, .1), A(P.Me, dn, .1)),
      mand_avance: lista(A(P.Li, fw, .06, .6), A(P.B, fw, .08, .9), A(P.Pog, fw, .1), A(P.Me, fw, .1), A(P.C, fw, .08, .45)),
      boca_altura: lista(A(P.Ls, dn, .05), A(P.Sto, dn, .05, .6), A(P.Li, dn, .05, .4)),
    },
    antes: AR.medirPerfilPuntos(P, d, sexo, base.ocultos || []),
    medir: (mover) => { const Q = {}; for (const k in P) Q[k] = P[k] ? mover(P[k]) : P[k]; return AR.medirPerfilPuntos(Q, d, sexo, base.ocultos || []); },
    // skin: the profile outline from the forehead to the neck, closed towards the back of the head
    piel: (mover) => {
      const pts = ["Tr", "G", "N", "Prn", "Sn", "Ls", "Li", "B", "Pog", "Me", "C"].map(k => P[k]).filter(Boolean).map(mover);
      const atras = -d * 0.4 * Hf, ult = pts[pts.length - 1], pri = pts[0];
      return [...pts, { x: ult.x + atras, y: ult.y }, { x: pri.x + atras, y: pri.y }];
    },
    // the eye, the nostril and the mouth stay sharp (ellipses placed from the silhouette)
    huecos: (mover) => {
      const elipse = (p, bx, by, rx, ry) => [...Array(16)].map((_, i) => { const t = i / 16 * 2 * Math.PI; return mover({ x: p.x - d * bx * Hf + Math.cos(t) * rx * Hf, y: p.y + by * Hf + Math.sin(t) * ry * Hf }); });
      return [elipse(P.N, .2, .02, .16, .1), P.Sn && elipse(P.Sn, .05, -.05, .07, .05), P.Sto && elipse(P.Sto, .1, 0, .13, .07)].filter(Boolean);
    },
    ojeras: () => [],
  };
}

// ---------- state: one session per view, movement values, switched-on extras
const V = { frente: null, perfil: null };
const mov = {};          // movement id -> value
const extras = new Set(); // extra ids switched on
let antesVista = false;   // the original photos, while the person holds a photo down
const activos = new Set(); // treatment indexes switched on

// the value of each warp anchor of a view, from the movements and the extras
function valoresDe(S) {
  const out = {}, lado = S.vista === "frente" ? "f" : "p";
  for (const m of MOV) { const x = mov[m.id]; if (!x || !m[lado]) continue; for (const k in m[lado]) out[k] = (out[k] || 0) + x * m[lado][k]; }
  for (const e of EXTRAS) { if (!extras.has(e.id) || !e[lado]) continue; for (const k in e[lado]) out[k] = (out[k] || 0) + e[lado][k]; }
  return out;
}
function campo(S, vals, x, y) {
  let dx = 0, dy = 0;
  if (vals.giro && S.giro) {
    // a real turn, in degrees: the lips, the jaw and the chin go around a fixed point by the base of the nose, so what
    // is further from it moves more. Counterclockwise (seen facing right) takes the chin forward.
    let sw = 0;
    for (const an of S.giro.puntos) { const d2 = ((x - an.p.x) ** 2 + (y - an.p.y) ** 2) / (an.r * an.r); if (d2 <= 9) sw += an.k * Math.exp(-d2); }
    if (sw) {
      const t = vals.giro * Math.PI / 180, s = Math.sin(t) * S.d, c = Math.cos(t) - 1, qx = x - S.giro.eje.x, qy = y - S.giro.eje.y, w = Math.min(1, sw);
      dx += w * (qx * c + qy * s); dy += w * (qy * c - qx * s);
    }
  }
  for (const k in vals) {
    const a = vals[k]; if (!a || !S.anclas[k]) continue;
    let sx = 0, sy = 0, sw = 0;
    for (const an of S.anclas[k]) {
      const d2 = ((x - an.p.x) ** 2 + (y - an.p.y) ** 2) / (an.r * an.r); if (d2 > 9) continue;
      const w = Math.exp(-d2); sx += w * an.dir[0]; sy += w * an.dir[1]; sw += w;
    }
    if (!sw) continue;
    const n = Math.max(1, sw); dx += a * S.mm * sx / n; dy += a * S.mm * sy / n;
  }
  return [dx, dy];
}
const mover = (S, vals) => (p) => { const [dx, dy] = campo(S, vals, p.x, p.y); return { x: p.x + dx, y: p.y + dy }; };

// ---------- drawing
function marco(S, cv) {
  const W = S.ancho, H = S.alto, b = S.caja, fw = b.x1 - b.x0, fh = b.y1 - b.y0;
  if (S.enfoque) {
    let { vx, vy, vw, vh } = S.enfoque;
    if (vw > W) { const k = W / vw; vw *= k; vh *= k; } if (vh > H) { const k = H / vh; vw *= k; vh *= k; }
    vx = Math.max(0, Math.min(W - vw, vx)); vy = Math.max(0, Math.min(H - vh, vy));
    const cw = 720, ch = Math.round(cw * vh / vw);
    cv.width = cw; cv.height = ch; cv.parentElement.style.aspectRatio = cw + " / " + ch;
    S.cv = cv; S.v = { vx, vy, vw, vh, cw, ch, k: cw / vw, g: cv.getContext("2d") };
    return;
  }
  let vh = Math.min(H, fh * S.alto_marco), vw = vh * 0.8;
  if (vw > W) { vw = W; vh = Math.min(H, vw / 0.8); }
  if (vw < fw * 1.15) { vw = Math.min(W, fw * 1.15); vh = Math.min(H, vw / 0.8); }
  const vx = Math.max(0, Math.min(W - vw, (b.x0 + b.x1) / 2 - vw / 2)), vy = Math.max(0, Math.min(H - vh, (b.y0 + b.y1) / 2 - fh * (S.vista === "frente" ? 0.1 : 0.04) - vh / 2));
  const cw = 720, ch = Math.round(cw * vh / vw);
  cv.width = cw; cv.height = ch; cv.parentElement.style.aspectRatio = cw + " / " + ch;
  S.cv = cv; S.v = { vx, vy, vw, vh, cw, ch, k: cw / vw, g: cv.getContext("2d") };
}
function tri(g, img, W, H, s0, s1, s2, d0, d1, d2) {
  const den = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]); if (!den) return;
  const f = (q0, q1, q2) => [
    (q0 * (s1[1] - s2[1]) + q1 * (s2[1] - s0[1]) + q2 * (s0[1] - s1[1])) / den,
    (q0 * (s2[0] - s1[0]) + q1 * (s0[0] - s2[0]) + q2 * (s1[0] - s0[0])) / den,
    (q0 * (s1[0] * s2[1] - s2[0] * s1[1]) + q1 * (s2[0] * s0[1] - s0[0] * s2[1]) + q2 * (s0[0] * s1[1] - s1[0] * s0[1])) / den];
  const [a, c, e] = f(d0[0], d1[0], d2[0]), [b, dd, ff] = f(d0[1], d1[1], d2[1]);
  // grow the clip a little so neighbouring triangles overlap and no seams show
  const mx = (d0[0] + d1[0] + d2[0]) / 3, my = (d0[1] + d1[1] + d2[1]) / 3, k = 1.06;
  g.save(); g.beginPath();
  g.moveTo(mx + (d0[0] - mx) * k, my + (d0[1] - my) * k); g.lineTo(mx + (d1[0] - mx) * k, my + (d1[1] - my) * k); g.lineTo(mx + (d2[0] - mx) * k, my + (d2[1] - my) * k);
  g.closePath(); g.clip(); g.setTransform(a, b, c, dd, e, ff);
  const x0 = Math.max(0, Math.min(s0[0], s1[0], s2[0]) - 2), y0 = Math.max(0, Math.min(s0[1], s1[1], s2[1]) - 2);
  const x1 = Math.min(W, Math.max(s0[0], s1[0], s2[0]) + 2), y1 = Math.min(H, Math.max(s0[1], s1[1], s2[1]) + 2);
  g.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  g.restore();
}
function pintar(S, original = false) {
  if (!S || !S.v) return;
  const { vx, vy, vw, vh, cw, ch, k, g } = S.v;
  g.setTransform(1, 0, 0, 1, 0, 0); g.filter = "none"; g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(S.img, vx, vy, vw, vh, 0, 0, cw, ch);
  if (original) return;
  const vals = valoresDe(S);
  if (Object.values(vals).some(Boolean)) {
    const NX = 36, NY = Math.round(NX * vh / vw), gx = vw / NX, gy = vh / NY, Sx = [], D = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const x = vx + i * gx, y = vy + j * gy, [dx, dy] = campo(S, vals, x, y);
      Sx.push([x, y]); D.push([(x + dx - vx) * k, (y + dy - vy) * k, dx || dy]);
    }
    const n = NX + 1;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      if (!(D[a][2] || D[b][2] || D[c][2] || D[d][2])) continue; // untouched cells keep the original pixels
      tri(g, S.img, S.ancho, S.alto, Sx[a], Sx[b], Sx[c], D[a], D[b], D[c]); tri(g, S.img, S.ancho, S.alto, Sx[b], Sx[d], Sx[c], D[b], D[d], D[c]);
    }
  }
  retoques(S, vals);
}
// retouching on top of the warped photo: smoother skin and lighter under-eyes (no pixel reads, so the
// picture can still be exported)
function retoques(S, vals) {
  const { vx, vy, k, g, cw, ch } = S.v, mv = mover(S, vals), aV = (p) => [(p.x - vx) * k, (p.y - vy) * k];
  const poli = (pts) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = aV(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  if (extras.has("piel")) {
    // a soft copy (made smaller and stretched back, which blurs it in every browser) laid over the skin only,
    // through a mask with feathered edges so no outline shows
    const copia = (s) => { const c = document.createElement("canvas"); c.width = Math.round(cw / s); c.height = Math.round(ch / s); const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(S.cv, 0, 0, c.width, c.height); return c; };
    const chico = copia(6), tono = copia(40);
    const capa = document.createElement("canvas"); capa.width = cw; capa.height = ch; const gk = capa.getContext("2d");
    const borde = Math.max(6, cw / 30), lejos = cw * 3;
    const forma = (pts) => { gk.beginPath(); pts.forEach((p, i) => { const [x, y] = aV(p); i ? gk.lineTo(x - lejos, y) : gk.moveTo(x - lejos, y); }); gk.closePath(); };
    // only the shadow of a shape drawn far to the left lands on the canvas: a blurred copy of the shape
    gk.shadowColor = "#000"; gk.shadowBlur = borde; gk.shadowOffsetX = lejos; gk.fillStyle = "#000";
    forma(S.piel(mv)); gk.fill();
    gk.globalCompositeOperation = "destination-out"; gk.shadowBlur = borde / 2;
    for (const h of S.huecos(mv)) { forma(h); gk.fill(); }
    gk.shadowColor = "transparent"; gk.globalCompositeOperation = "source-in";
    gk.imageSmoothingQuality = "high"; gk.drawImage(chico, 0, 0, cw, ch);
    // marks and pores: most of the soft copy, so some of the skin's own texture stays
    g.save(); g.globalAlpha = 0.62; g.drawImage(capa, 0, 0); g.restore();
    // redness: the color of each spot moves towards the skin around it; light and shadow stay as they were
    gk.drawImage(tono, 0, 0, cw, ch);
    g.save(); g.globalCompositeOperation = "color"; g.globalAlpha = 0.6; g.drawImage(capa, 0, 0); g.restore();
    g.save(); g.globalCompositeOperation = "soft-light"; g.globalAlpha = 0.1; gk.fillStyle = "#fff"; gk.fillRect(0, 0, cw, ch); g.drawImage(capa, 0, 0); g.restore();
  }
  if (extras.has("ojeras")) {
    for (const o of S.ojeras(mv)) {
      const [x, y] = aV(o), rx = o.rx * k, ry = o.ry * k;
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, "rgba(255,236,220,0.30)"); gr.addColorStop(1, "rgba(255,236,220,0)");
      g.globalCompositeOperation = "soft-light"; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "screen"; g.globalAlpha = 0.35; g.fill(); g.restore();
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
}

// ---------- numbers: harmony of each view, anchored to the report's numbers
let base = null; // { frente, perfil, armonia, nF, nP }
function puntaje(S, vals) { return armonia(S.medir(mover(S, vals))); }
function calcular() {
  const out = {};
  for (const k of ["frente", "perfil"]) {
    const S = V[k]; if (!S) continue;
    S.r0 ??= armonia(S.antes);
    const ahora = S.medir(mover(S, valoresDe(S)));
    out[k] = { ahora, d: armonia(ahora) - S.r0 };
  }
  return out;
}
function numeros() {
  const r = calcular(), b = base || {};
  const f0 = typeof b.frente === "number" ? b.frente : V.frente ? V.frente.r0 : null;
  const p0 = typeof b.perfil === "number" ? b.perfil : V.perfil ? V.perfil.r0 : null;
  const cl = (x) => Math.max(0, Math.min(10, x));
  const f1 = r.frente && f0 != null ? cl(f0 + r.frente.d) : null, p1 = r.perfil && p0 != null ? cl(p0 + r.perfil.d) : null;
  // one score per photo, right under it
  const nota = (a, z) => a == null ? "" : `<span class="sm-de mono">${a.toFixed(1)} →</span><b class="mono">${z.toFixed(1)}</b><em class="sm-d ${z - a > 0.04 ? "sube" : z - a < -0.04 ? "baja" : ""}">${sg(z - a)}</em>`;
  $("#smFrenteN").innerHTML = nota(f0, f1);
  $("#smPerfilN").innerHTML = V.perfil ? nota(p0, p1) : "";
  // the measures that moved most, front and profile together
  const cambios = [];
  for (const k of ["frente", "perfil"]) {
    const S = V[k]; if (!S || !r[k]) continue;
    const porId = Object.fromEntries(S.antes.map(m => [m.id, m]));
    for (const m of r[k].ahora) { const o = porId[m.id]; if (!o || m.puntaje == null || o.puntaje == null) continue; const d = m.puntaje - o.puntaje; if (Math.abs(d) >= 0.2) cambios.push({ k, m, o, d }); }
  }
  cambios.sort((p, q) => Math.abs(q.d) - Math.abs(p.d));
  $("#smDelta").innerHTML = cambios.length ? cambios.slice(0, 10).map(x => `<div class="sm-row"><span>${esc(x.m.nombre)}<small><i>${x.k === "frente" ? "Frente" : "Perfil"}</i> <span class="mono">${x.o.valor}${x.o.unidad || ""} → ${x.m.valor}${x.m.unidad || ""}</span></small></span><em class="sm-d ${x.d > 0 ? "sube" : "baja"}">${sg(x.d)}</em><b class="mono">${x.m.puntaje.toFixed(1)}</b></div>`).join("")
    : '<p class="hint">Mueve un control o elige un tratamiento para ver qué medidas cambian.</p>';
}

let raf = false;
const refrescar = () => { if (raf) return; raf = true; requestAnimationFrame(() => { raf = false; pintar(V.frente, antesVista); pintar(V.perfil, antesVista); numeros(); pintarActivos(); }); };

// ---------- searching values: the best amounts of a treatment's movements for this face
function gananciaDe(vals) {
  // combined harmony change for a set of movement values, weighted like the overall harmony
  const guard = { ...mov }; for (const k in mov) delete mov[k]; Object.assign(mov, vals);
  let num = 0, den = 0;
  for (const k of ["frente", "perfil"]) {
    const S = V[k]; if (!S) continue; S.r0 ??= armonia(S.antes);
    const lado = k === "frente" ? "f" : "p";
    if (!Object.keys(vals).some(id => vals[id] && MOVP[id] && MOVP[id][lado])) continue;
    const n = conPuntaje(S.antes).length; num += (puntaje(S, valoresDe(S)) - S.r0) * n; den += n;
  }
  for (const k in mov) delete mov[k]; Object.assign(mov, guard);
  const nTot = (V.frente ? conPuntaje(V.frente.antes).length : 0) + (V.perfil ? conPuntaje(V.perfil.antes).length : 0);
  return den ? num / (nTot || den) : 0;
}
// each millimetre costs a little, so it keeps only what really helps instead of pushing everything to the end
const COSTO_MM = 0.02;
function optimizar(rangos) {
  const v = {}; for (const k in rangos) v[k] = 0;
  const total = (x) => Object.values(x).reduce((t, n) => t + Math.abs(n), 0);
  let mejor = 0;
  for (let pasada = 0; pasada < 3; pasada++) {
    let cambio = false;
    for (const k in rangos) {
      const [lo, hi] = rangos[k], paso = (hi - lo) > 10 ? 1 : 0.5;
      for (let x = lo; x <= hi + 1e-9; x += paso) {
        if (x === v[k]) continue;
        const prueba = { ...v, [k]: x };
        const r = gananciaDe(prueba) - COSTO_MM * total(prueba);
        if (r > mejor + 0.003) { mejor = r; v[k] = x; cambio = true; }
      }
    }
    if (!cambio) break;
  }
  return { v, gana: gananciaDe(v) };
}
const optimos = {};
function optimoDe(i) {
  const llave = i + "|" + (V.frente ? 1 : 0) + (V.perfil ? 1 : 0);
  return optimos[llave] ||= optimizar(Object.fromEntries(Object.entries(TRAT[i][3]).filter(([id]) => { const m = MOVP[id]; return (m.f && V.frente) || (m.p && V.perfil); })));
}

// ---------- the controls
let orden = "zona", abierta = null, busca = "";
const tratAbiertas = new Set(); // zones open in the treatments list
let tarjetaT = null; // one treatment as a button, shared with the phone panel
function pintarTratamientos() {
  const box = $("#smTrat"); if (!box) return;
  const q = busca.trim().toLowerCase();
  const items = TRAT.map((t, i) => ({ t, i, g: (optimos[i + "|" + (V.frente ? 1 : 0) + (V.perfil ? 1 : 0)] || {}).gana })).filter(x => !q || x.t[0].toLowerCase().includes(q) || (ZONAS.find(z => z[0] === x.t[2]) || [, ""])[1].toLowerCase().includes(q));
  const tarjeta = tarjetaT = ({ t, i, g }) => `<button type="button" class="sm-t${activos.has(i) ? " on" : ""}" data-t="${i}" aria-pressed="${activos.has(i)}"><span class="sm-t-n">${esc(t[0])}</span><span class="sm-t-k ${t[1]}">${TIPO[t[1]]}</span><span class="sm-t-g mono${g != null && g >= 0.05 ? " sube" : ""}">${g == null ? "…" : g >= 0.05 ? "+" + g.toFixed(1) : "—"}</span></button>`;
  if (orden === "mejora") {
    const xs = [...items].sort((a, b) => (b.g ?? -1) - (a.g ?? -1));
    box.innerHTML = `<div class="sm-t-l">${xs.map(tarjeta).join("")}</div>`;
  } else {
    // one row per part of the face; tap it to see its treatments inside (all open while searching)
    box.innerHTML = ZONAS.map(([z, n]) => {
      const xs = items.filter(x => x.t[2] === z); if (!xs.length) return "";
      const on = xs.filter(x => activos.has(x.i)).length, mejor = Math.max(...xs.map(x => x.g ?? -1));
      const abre = q || tratAbiertas.has(z);
      return `<details class="sm-z sm-tz"${abre ? " open" : ""} data-tz="${z}"><summary>${icono(z)}<b>${esc(n)}</b><small>${xs.length} ${xs.length === 1 ? "tratamiento" : "tratamientos"}</small>${on ? `<span class="sm-z-n">${on}</span>` : ""}${mejor >= 0.05 ? `<em class="sm-tz-g mono">hasta +${mejor.toFixed(1)}</em>` : ""}<i aria-hidden="true">⌄</i></summary><div class="sm-t-l">${xs.map(tarjeta).join("")}</div></details>`;
    }).join("") || '<p class="hint">No encontramos ese tratamiento.</p>';
  }
}
// gains of every treatment, worked out a few at a time so the page never freezes
let calculando = false;
function calcularGanancias() {
  if (calculando) return; calculando = true;
  const pend = TRAT.map((_, i) => i);
  const uno = () => {
    const i = pend.shift(); if (i == null) { calculando = false; return; }
    try { optimoDe(i); } catch (e) {}
    pintarTratamientos(); if (!zonaM) pintarMovil();
    setTimeout(uno, 0);
  };
  setTimeout(uno, 60);
}
const extrasTrat = new Set(); // extras switched on by a treatment (not by hand)
function aplicarTratamientos() {
  for (const k in mov) delete mov[k];
  extrasTrat.forEach(e => extras.delete(e)); extrasTrat.clear();
  const nota = $("#smNota");
  if (!activos.size) { nota.hidden = true; pintarZonas(); pintarExtras(); refrescar(); pintarTratamientos(); return; }
  const ids = [...activos].sort((a, b) => a - b), nombres = ids.map(i => TRAT[i][0]);
  // the chosen treatments together: each movement in the widest range any of them allows, searched as one
  const rangos = {};
  ids.forEach(i => { const r = TRAT[i][3]; for (const k in r) { const [lo, hi] = r[k]; rangos[k] = rangos[k] ? [Math.min(rangos[k][0], lo), Math.max(rangos[k][1], hi)] : [lo, hi]; } (TRAT[i][4] || []).forEach(e => { if (!extras.has(e)) { extras.add(e); extrasTrat.add(e); } }); });
  const util = Object.fromEntries(Object.entries(rangos).filter(([id]) => { const m = MOVP[id]; return (m.f && V.frente) || (m.p && V.perfil); }));
  const soloPerfil = !Object.keys(util).length && Object.keys(rangos).length && !V.perfil;
  const o = Object.keys(util).length ? (ids.length === 1 ? optimoDe(ids[0]) : optimizar(util)) : { v: {}, gana: 0 };
  if (soloPerfil) {
    nota.textContent = `${nombres.join(", ")} se nota de perfil, y no pudimos leer tu foto de perfil. Con una foto de perfil nueva lo verías aquí.`;
  } else if (!Object.keys(util).length) {
    nota.textContent = `${nombres.join(", ")}: lo aplicamos como retoque sobre tu foto. No cambia las proporciones, así que tu armonía no se mueve.`;
  } else {
    // A treatment has to be seen: a change of half a millimetre is invisible and reads as "it doesn't work".
    // Every movement it uses goes to at least a visible amount (70% of its range); when the best amount for the score
    // is bigger, that one. If on this face it does not raise the score, say it plainly with the number.
    const lado = (k, x) => { const [lo, hi] = util[k]; return x !== 0 ? Math.sign(x) : (Math.abs(hi) >= Math.abs(lo) ? 1 : -1); };
    const minimo = k => { const [lo, hi] = util[k]; return 0.7 * Math.max(Math.abs(lo), Math.abs(hi)); };
    const r5 = x => Math.round(x * 2) / 2;
    const v = {};
    if (o.gana >= 0.05) {
      // the best amount for the score, made as visible as it can be while still raising it (keeps 80% of the gain)
      Object.assign(v, o.v);
      for (const k of Object.keys(util)) {
        if (!v[k]) continue;
        const [lo, hi] = util[k], tope = Math.max(Math.abs(lo), Math.abs(hi));
        for (const f of [0.7, 0.55, 0.4]) { const x = r5(Math.sign(v[k]) * f * tope); if (Math.abs(x) <= Math.abs(v[k])) break; const g = gananciaDe({ ...v, [k]: x }); if (g >= Math.max(0.05, o.gana * 0.8)) { v[k] = x; break; } }
      }
    } else Object.keys(util).forEach(k => { v[k] = r5(lado(k, 0) * minimo(k)); });
    Object.assign(mov, v);
    const g = gananciaDe(v), quien = ids.length === 1 ? nombres[0] : "Esta combinación", quienMin = ids.length === 1 ? nombres[0].toLowerCase() : "esta combinación";
    nota.textContent = g >= 0.05 ? (ids.length === 1 ? `Calculado para tu cara: ${quien}. Ajusta los milímetros de cada movimiento arriba, o suma otro tratamiento.` : `Combinando ${nombres.join(", ")}. Ajusta cada uno arriba o quítalo con su botón.`)
      : g <= -0.05 ? `Así se vería ${quienMin}. En tu cara bajaría tu armonía (${(g).toFixed(1).replace("-", "−")}) porque esa zona ya está en su rango ideal. Ajusta los milímetros arriba.`
      : `Así se vería ${quienMin}. En tu cara casi no cambia tu armonía. Ajusta los milímetros arriba.`;
  }
  nota.hidden = false;
  // open the zone of the newest treatment so its movements (for example the 4 of a double jaw) are in view
  abierta = TRAT[ids[ids.length - 1]][2];
  tratAbiertas.add(abierta);
  pintarZonas(); pintarExtras(); refrescar(); pintarTratamientos();
}
function pintarZonas() {
  const box = $("#smZonas"); if (!box) return;
  const disp = (m) => (m.f && V.frente) || (m.p && V.perfil);
  box.innerHTML = ZONAS.map(([z, n]) => {
    const ms = MOV.filter(m => m.z === z && disp(m)); if (!ms.length) return "";
    const n1 = ms.filter(m => mov[m.id]).length;
    return `<details class="sm-z"${abierta === z ? " open" : ""} data-z="${z}"><summary><b>${esc(n)}</b>${n1 ? `<span class="sm-z-n">${n1}</span>` : ""}<i aria-hidden="true">⌄</i></summary><div class="sm-z-b">${ms.map(control).join("")}</div></details>`;
  }).join("");
  pintarTratCtl(); pintarMovil();
}
// the movements of the chosen treatments, together (a double jaw's 4 movements side by side)
function pintarTratCtl() {
  const box = $("#smTratCtl"); if (!box) return;
  // one block per treatment, with its name and a button to remove it; a movement two treatments share shows once,
  // under the first one. A movement that only shows from the side says so when there is no profile photo.
  const vistos = new Set(), ids = [...activos].sort((a, b) => a - b);
  const fila = m => (m.f && V.frente) || (m.p && V.perfil) ? control(m) : `<div class="sm-c sm-c-perfil"><span class="sm-c-t"><span>${esc(m.n)}</span><em class="mono">de perfil</em></span><small class="hint">Este movimiento se ve de lado. ${V.perfil ? "" : "Carga tu foto de perfil para verlo y moverlo."}</small></div>`;
  const bloques = ids.map(i => {
    const ms = MOV.filter(m => TRAT[i][3][m.id] !== undefined && !vistos.has(m.id)); ms.forEach(m => vistos.add(m.id));
    return `<div class="sm-tb"><div class="sm-tb-h"><b>${esc(TRAT[i][0])}</b><span class="sm-t-k ${TRAT[i][1]}">${TRAT[i][1] === "cir" ? "Cirugía" : "Sin cirugía"}</span><button type="button" class="sm-tb-x" data-t="${i}" aria-label="Quitar ${esc(TRAT[i][0])}">Quitar</button></div>${ms.length ? ms.map(fila).join("") : `<p class="hint sm-tb-v">Se aplica como retoque sobre tu foto.</p>`}</div>`;
  });
  box.hidden = !ids.length;
  box.innerHTML = ids.length ? `<p class="sm-tc-h">${ids.length === 1 ? "Tu tratamiento" : `Tus ${ids.length} tratamientos`}</p>${bloques.join("")}` : "";
}
const extrasHTML = () => EXTRAS.filter(e => (e.f && V.frente) || (e.p && V.perfil) || (!e.f && !e.p)).map(e => `<button type="button" class="sm-x${extras.has(e.id) ? " on" : ""}" data-x="${e.id}" aria-pressed="${extras.has(e.id)}"><b>${esc(e.n)}</b><small>${esc(e.d)}</small></button>`).join("");
function pintarExtras() {
  const box = $("#smExtras"); if (box) box.innerHTML = extrasHTML();
  pintarMovil();
}
function pintarActivos() {
  const box = $("#smActivos"); if (!box) return;
  const xs = MOV.filter(m => mov[m.id]);
  const ex = EXTRAS.filter(e => extras.has(e.id));
  box.hidden = !xs.length && !ex.length;
  box.innerHTML = xs.map(m => `<span class="sm-a"><b>${esc(m.n)}</b><small>${esc((ZONAS.find(z => z[0] === m.z) || [, ""])[1])}</small><span class="sm-paso"><button type="button" data-paso="${m.id}" data-d="-0.5" aria-label="Menos ${esc(m.n)}">−</button><em class="mono">${mmTxt(m, mov[m.id])}</em><button type="button" data-paso="${m.id}" data-d="0.5" aria-label="Más ${esc(m.n)}">+</button></span><button type="button" data-cero="${m.id}" aria-label="Quitar ${esc(m.n)}">×</button></span>`).join("")
    + ex.map(e => `<span class="sm-a"><b>${esc(e.n)}</b><button type="button" data-x="${e.id}" aria-label="Quitar ${esc(e.n)}">×</button></span>`).join("");
}

// ---------- on a phone: the zones as a sideways row of cards; a card opens that zone in the same place, under the photos
let zonaM = null, modoM = "ajustar";
function pintarMovil() {
  const box = $("#smMovil"); if (!box) return;
  const disp = m => (m.f && V.frente) || (m.p && V.perfil);
  const llave = (V.frente ? 1 : 0) + "" + (V.perfil ? 1 : 0), gan = i => (optimos[i + "|" + llave] || {}).gana;
  const cabeza = n => `<button type="button" class="sm-m-back" data-zm="">← Todas las zonas</button><h4 class="sm-m-t">${esc(n)}</h4>`;
  if (!zonaM) {
    const cards = ZONAS.map(([z, n]) => {
      const ts = TRAT.map((t, i) => [t, i]).filter(([t]) => t[2] === z), ms = MOV.filter(m => m.z === z && disp(m));
      if (!ts.length && !ms.length) return "";
      const on = ts.filter(([, i]) => activos.has(i)).length + ms.filter(m => mov[m.id]).length, mejor = Math.max(-1, ...ts.map(([, i]) => gan(i) ?? -1));
      return `<button type="button" class="sm-zc${on ? " on" : ""}" data-zm="${z}">${icono(z)}<b>${esc(n)}</b><small>${ts.length ? `${ts.length} ${ts.length === 1 ? "tratamiento" : "tratamientos"}` : `${ms.length} ajustes`}</small>${mejor >= 0.05 ? `<em class="mono">hasta +${mejor.toFixed(1)}</em>` : ""}${on ? `<span class="sm-z-n">${on}</span>` : ""}</button>`;
    }).join("");
    const nx = EXTRAS.filter(x => extras.has(x.id)).length;
    box.innerHTML = `<p class="sm-m-h">Elige una zona</p><div class="sm-zcs">${cards}<button type="button" class="sm-zc${nx ? " on" : ""}" data-zm="extras">${icono("extras")}<b>Sin cirugía</b><small>Grasa, piel, postura</small>${nx ? `<span class="sm-z-n">${nx}</span>` : ""}</button></div>`;
    return;
  }
  if (zonaM === "extras") { box.innerHTML = cabeza("Sin cirugía") + `<div class="sm-extras">${extrasHTML()}</div>`; return; }
  const n = (ZONAS.find(q => q[0] === zonaM) || [, ""])[1];
  const ts = TRAT.map((t, i) => ({ t, i, g: gan(i) })).filter(x => x.t[2] === zonaM), ms = MOV.filter(m => m.z === zonaM && disp(m));
  box.innerHTML = cabeza(n)
    + (ts.length && tarjetaT ? `<p class="sm-m-s">Tratamientos</p><div class="sm-t-l">${ts.map(tarjetaT).join("")}</div>` : "")
    + (ms.length ? `<p class="sm-m-s">Ajustar en milímetros</p><div class="sm-z-b">${ms.map(control).join("")}</div>` : "");
}

// ---------- export: before and after, front and profile, with the numbers, as one picture
async function exportar() {
  const b = $("#smExport"); b.disabled = true; b.classList.add("cargando");
  try {
    const vistas = ["frente", "perfil"].filter(k => V[k]);
    const cw = 520, pad = 36, head = 120, pie = 150, gap = 18;
    const altos = vistas.map(k => Math.round(cw * V[k].v.ch / V[k].v.cw)), ch = Math.max(...altos);
    const W = pad * 2 + vistas.length * 2 * cw + (vistas.length * 2 - 1) * gap, H = head + ch + 46 + pie;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    g.fillStyle = "#F4F2EE"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#1E2328"; g.font = "600 34px Inter, Helvetica, Arial, sans-serif"; g.fillText("resalta", pad, 64);
    g.font = "400 22px Inter, Helvetica, Arial, sans-serif"; g.fillStyle = "#5B6470"; g.fillText("Simulación · antes y después", pad, 98);
    let x = pad;
    for (const k of vistas) {
      const S = V[k];
      pintar(S, true); const antes = document.createElement("canvas"); antes.width = S.v.cw; antes.height = S.v.ch; antes.getContext("2d").drawImage(S.cv, 0, 0);
      pintar(S, false);
      for (const [img, rot] of [[antes, "Antes"], [S.cv, "Después"]]) {
        const h = Math.round(cw * img.height / img.width);
        g.save(); g.beginPath(); if (g.roundRect) g.roundRect(x, head, cw, h, 18); else g.rect(x, head, cw, h); g.clip(); g.drawImage(img, x, head, cw, h); g.restore();
        g.fillStyle = "#1E2328"; g.font = "500 20px Inter, Helvetica, Arial, sans-serif"; g.fillText(`${rot} · ${k === "frente" ? "Frente" : "Perfil"}`, x, head + h + 32);
        x += cw + gap;
      }
    }
    // the numbers and what was changed
    const sc = [["Frente", "#smFrenteN"], ["Perfil", "#smPerfilN"]].map(([n, q]) => { const t = [...$(q).children].map(e => e.textContent); return t.length ? `${n} ${t[0]} ${t[1]}  (${t[2]})` : ""; }).filter(Boolean);
    g.fillStyle = "#1E2328"; g.font = "500 24px Inter, Helvetica, Arial, sans-serif"; g.fillText(sc.join("     "), pad, head + ch + 92);
    const cambios = [...TRAT.filter((_, i) => activos.has(i)).map(t => t[0]), ...MOV.filter(m => mov[m.id]).map(m => `${m.n} ${sg(mov[m.id], 1).replace(".0", "")}${m.u === "°" ? "°" : " mm"}`), ...EXTRAS.filter(e => extras.has(e.id)).map(e => e.n)];
    g.fillStyle = "#5B6470"; g.font = "400 18px Inter, Helvetica, Arial, sans-serif";
    let linea = "", y = head + ch + 126;
    for (const p of cambios) { const prueba = linea ? linea + "  ·  " + p : p; if (g.measureText(prueba).width > W - pad * 2) { g.fillText(linea, pad, y); y += 26; linea = p; } else linea = prueba; }
    if (linea) g.fillText(linea, pad, y);
    g.font = "400 15px Inter, Helvetica, Arial, sans-serif"; g.fillStyle = "#8A929B"; g.fillText("Simulación ilustrativa, no una promesa de resultado · resalta.co", pad, H - 18);
    const blob = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error("sin_imagen")), "image/png"));
    const archivo = new File([blob], "resalta-simulacion.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [archivo] }) && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ files: [archivo], title: "Mi simulación de Resalta" }); } catch (e) { /* closed the share sheet */ }
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "resalta-simulacion.png"; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
  } catch (e) {
    const m = $("#smMsg"); if (m) { m.textContent = "No pudimos exportar la imagen. Inténtalo de nuevo."; m.className = "msg show err"; }
  }
  refrescar();
  b.disabled = false; b.classList.remove("cargando");
}

// ---------- start
let listo = false, actuales = null;
const sesiones = {};
async function cargarVista(k, url, sexo, pp) {
  const llave = k + "|" + String(url).split("?")[0];
  return sesiones[llave] ||= (k === "perfil" ? perfil(url, sexo, pp) : frente(url, sexo)).catch(e => { delete sesiones[llave]; throw e; });
}
export async function iniciar(datos) {
  actuales = datos; base = datos.base || null;
  for (const k in mov) delete mov[k]; extras.clear(); extrasTrat.clear(); activos.clear(); abierta = null; zonaM = null; antesVista = false;
  for (const k in optimos) delete optimos[k];
  V.frente = await cargarVista("frente", datos.url, datos.sexo);
  V.perfil = null;
  if (datos.urlPerfil) { try { V.perfil = await cargarVista("perfil", datos.urlPerfil, datos.sexo, datos.pp); } catch (e) { V.perfil = null; } }
  marco(V.frente, $("#smCvF"));
  $("#smColP").hidden = !V.perfil;
  if (V.perfil) marco(V.perfil, $("#smCvP"));
  $("#smSinPerfil").hidden = !!V.perfil;
  pintarExtras(); pintarZonas(); pintarTratamientos(); refrescar();
  if (!listo) { listo = true; eventos(); }
  calcularGanancias();
  pendiente();
}
// a plan step's "Verlo en mi cara" leaves the treatment's name here
function pendiente() {
  const p = window.rsSimPedido; if (!p || !V.frente) return; window.rsSimPedido = null;
  // every treatment the text names; with a filler or botox only the non-surgical ones, with surgery words the surgical ones
  let xs = TRAT.map((t, i) => t[5].test(p) ? i : -1).filter(i => i >= 0);
  const sinCir = /relleno|hialur|toxina|b[oó]tox|hilos|enzima|kybella/i.test(p), cir = /plastia|implante|cirug|lipo|ectom|osteot|lift/i.test(p);
  if (sinCir && !cir && xs.some(i => TRAT[i][1] === "min")) xs = xs.filter(i => TRAT[i][1] === "min");
  else if (cir && !sinCir && xs.some(i => TRAT[i][1] === "cir")) xs = xs.filter(i => TRAT[i][1] === "cir");
  xs = xs.slice(0, 2);
  const i = xs.length ? xs[0] : -1;
  if (i < 0) { const n = $("#smNota"); if (n) { n.textContent = `“${p}” no cambia la forma de la cara, así que no se puede simular aquí. Prueba otro tratamiento o mueve cada zona.`; n.hidden = false; } return; }
  activos.clear(); xs.forEach(j => activos.add(j)); aplicarTratamientos();
  const el = $(`#smTrat [data-t="${i}"]`); if (el) el.scrollIntoView({ block: "nearest" });
}
export function pedir(texto) { window.rsSimPedido = texto; if (listo) pendiente(); }

function eventos() {
  const raiz = $("#simBox");
  raiz.addEventListener("input", e => {
    const r = e.target.closest("input[data-m]"); if (!r) return;
    const id = r.dataset.m, x = +r.value, m = MOVP[id];
    if (x) mov[id] = x; else delete mov[id];
    raiz.querySelectorAll(`input[data-m="${id}"]`).forEach(o => {
      if (o !== r) o.value = x;
      const c = o.closest(".sm-c"); c.classList.toggle("on", !!x);
      const em = c.querySelector("[data-mv]"); if (em) em.textContent = mmTxt(m, x);
      const q = c.querySelector("[data-cero]"); if (q) q.hidden = !x;
    });
    const z = raiz.querySelector(`#smZonas .sm-z[data-z="${m.z}"]`); if (z) { const n1 = MOV.filter(x => x.z === z.dataset.z && mov[x.id]).length; let b = z.querySelector(".sm-z-n"); if (!b && n1) { b = document.createElement("span"); b.className = "sm-z-n"; z.querySelector("summary b").after(b); } if (b) { b.textContent = n1; b.hidden = !n1; } }
    refrescar();
  });
  raiz.addEventListener("click", e => {
    const t = e.target.closest("[data-t]");
    if (t) { const i = +t.dataset.t; if (activos.has(i)) activos.delete(i); else activos.add(i); aplicarTratamientos(); return; }
    const ps = e.target.closest("[data-paso]");
    if (ps) {
      // fine steps from the chip: half a millimetre (or half a degree) at a time, inside the movement's range
      const m = MOVP[ps.dataset.paso], x = Math.max(m.r[0], Math.min(m.r[1], (mov[m.id] || 0) + +ps.dataset.d));
      const r = raiz.querySelector(`input[data-m="${m.id}"]`);
      if (r) { r.value = x; r.dispatchEvent(new Event("input", { bubbles: true })); } else { if (x) mov[m.id] = x; else delete mov[m.id]; refrescar(); }
      return;
    }
    const c = e.target.closest("[data-cero]");
    if (c) { e.preventDefault(); delete mov[c.dataset.cero]; pintarZonas(); refrescar(); return; }
    const x = e.target.closest("[data-x]");
    if (x) { const id = x.dataset.x; extrasTrat.delete(id); if (extras.has(id)) extras.delete(id); else extras.add(id); pintarExtras(); refrescar(); return; }
    const o = e.target.closest("[data-orden]");
    if (o) { orden = o.dataset.orden; $$("#simBox [data-orden]").forEach(b => b.classList.toggle("on", b === o)); pintarTratamientos(); return; }
    if (e.target.closest("#smReset")) { for (const k in mov) delete mov[k]; extras.clear(); extrasTrat.clear(); activos.clear(); $("#smNota").hidden = true; pintarZonas(); pintarExtras(); pintarTratamientos(); refrescar(); return; }
    if (e.target.closest("#smExport")) { exportar(); return; }
  });
  raiz.addEventListener("toggle", e => {
    const d = e.target; if (!d.classList) return;
    if (d.dataset.tz) { if (busca.trim()) return; if (d.open) tratAbiertas.add(d.dataset.tz); else tratAbiertas.delete(d.dataset.tz); return; }
    if (d.classList.contains("sm-z") && d.open) abierta = d.dataset.z;
  }, true);
  const bq = $("#smBusca"); if (bq) bq.addEventListener("input", () => { busca = bq.value; pintarTratamientos(); });
  // on a phone: what the panel under the photos shows (adjust or the measures)
  raiz.addEventListener("click", e => {
    const md = e.target.closest("[data-smodo]");
    if (md) { modoM = md.dataset.smodo; $$("#simBox [data-smodo]").forEach(b => b.classList.toggle("on", b === md)); raiz.classList.toggle("sm-medidas", modoM === "medidas"); const d = $("#simBox .sm-med"); if (d && modoM === "medidas") d.open = true; return; }
    const zm = e.target.closest("[data-zm]");
    if (zm) { zonaM = zm.dataset.zm || null; pintarMovil(); const p = $("#smMovil"); if (p && innerWidth <= 900) p.scrollIntoView({ block: "nearest" }); return; }
  });
  const sel = $("#simBox .sm-pegado"); if (sel) sel.addEventListener("contextmenu", e => e.preventDefault());
  // hold a photo (or the button under them) to see the photos as they were; let go and the changes come back
  const ver = (si) => { if (antesVista === si) return; antesVista = si; raiz.classList.toggle("sm-viendo", si); pintar(V.frente, si); pintar(V.perfil, si); };
  for (const el of [$("#simBox .sm-fotos"), $("#smAntes")]) {
    if (!el) continue;
    el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button) return; ver(true); });
    el.addEventListener("pointerleave", () => ver(false));
  }
  ["pointerup", "pointercancel", "blur"].forEach(t => addEventListener(t, () => ver(false)));
  const ba = $("#smAntes");
  if (ba) { ba.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); ver(true); } }); ba.addEventListener("keyup", () => ver(false)); ba.addEventListener("blur", () => ver(false)); }
}
