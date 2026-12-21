// Side-profile measurements. The face landmark model does not work well at 90 degrees, so the
// profile is read from the silhouette: the photo is segmented, the front edge of the head is traced
// and the classic soft-tissue points are found as the bumps and dips of that edge.
import { ImageSegmenter, FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

let seg = null;
async function getSegmenter() {
  if (seg) return seg;
  const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  seg = await ImageSegmenter.createFromOptions(fs, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite" },
    runningMode: "IMAGE", outputCategoryMask: true, outputConfidenceMasks: true
  });
  return seg;
}
// Only to know how far the face is turned: the silhouette of a face seen at three quarters can pass for a small nose.
let lm = null;
async function giroCara(c) {
  try {
    if (!lm) {
      const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
      lm = await FaceLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" },
        runningMode: "IMAGE", numFaces: 1, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3, outputFacialTransformationMatrixes: true });
    }
    const o = lm.detect(c); if (!o.faceLandmarks.length || !o.facialTransformationMatrixes.length) return null;
    const m = o.facialTransformationMatrixes[0].data, q = o.faceLandmarks[0];
    return { grados: Math.abs(deg(Math.atan2(m[8], m[10]))), nariz: q[1], menton: q[152], frente: q[168] };
  } catch (e) { return null; } // without it the photo is still measured
}
export function precargarPerfil() { getSegmenter().catch(() => {}); }

import { enderezar } from "/assets/js/armonia.js?v=4";

const deg = (r) => (r * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function angleAt(v, a, b) {
  const a1 = Math.atan2(a.y - v.y, a.x - v.x), a2 = Math.atan2(b.y - v.y, b.x - v.x);
  let x = Math.abs(deg(a1 - a2)); if (x > 180) x = 360 - x; return x;
}
// signed distance from p to the line a-b; positive on the side the face points to
function lado(p, a, b, d) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  const s = ((p.x - a.x) * dy - (p.y - a.y) * dx) / L;
  // normal (dy,-dx) points anterior when the face looks right (d=1) and the line runs top to bottom
  return s * (dy >= 0 ? 1 : -1) * d;
}
const round = (v, n = 2) => +v.toFixed(n);
function estado(v, lo, hi) {
  if (v >= lo && v <= hi) return "dentro";
  const span = hi - lo, off = v < lo ? lo - v : v - hi;
  return off <= span * 0.5 ? "cerca" : "fuera";
}
function puntaje(v, lo, hi, tipo) {
  const half = (hi - lo) / 2 || 1;
  let z;
  if (tipo === "alto") z = Math.max(0, hi - v) / half;
  else if (tipo === "bajo") z = Math.max(0, v - lo) / half;
  else z = Math.abs(v - (lo + hi) / 2) / half;
  return Math.round(100 / (1 + Math.pow(z / 1.6, 2)));
}

// All profile measurements from the named points. d is 1 when the face looks to the right of the photo.
// Exported so the simulator can move the points and measure again.
// ocultos: names of points that could not be seen (behind glasses, a cap, a hand): what depends on them is left out.
export function medirPuntos(Pt, d, sexo, ocultos = []) {
  const { puntos: P0, volver } = enderezar(Pt, d), tapados = ocultos.map(k => P0[k]).filter(Boolean);
  const { G, N, Prn, Cm, Sn, Ls, Sto, Li, B, Pog, Me, C, Ne, Tr } = P0;
  const mm = (sexo === "mujer" ? 115 : sexo === "hombre" ? 125 : 120) / Math.abs(Me.y - N.y); // N-Me ≈ 120 mm
  const fwd = (p, q) => d * (p.x - q.x); // how far p sits in front of q, px
  const mujer = sexo === "mujer";

  const out = [];
  const add = (x) => {
    if (tapados.length && x.lineas.some(l => l.some(q => tapados.includes(q)))) return;
    x.valor = round(x.valor, x.unidad === "°" ? 1 : x.unidad === " mm" ? 1 : 2);
    x.estado = estado(x.valor, x.rango[0], x.rango[1]);
    x.puntaje = puntaje(x.valor, x.rango[0], x.rango[1], x.tipo);
    x.lineas = x.lineas.map(l => l.map(volver)); // drawn over the photo as it is
    out.push(x);
  };

  add({ id: "nasofrontal", zona: "nariz", nombre: "Ángulo nasofrontal", unidad: "°",
    valor: angleAt(N, G, Prn), rango: mujer ? [120, 140] : [115, 135],
    lineas: [[G, N], [N, Prn]],
    que: "El ángulo que forma la frente con el dorso de la nariz, medido en el punto más hundido entre los ojos.",
    significa: "Un ángulo dentro del rango marca bien el inicio de la nariz. Muy abierto, la nariz arranca sin transición desde la frente; muy cerrado, el entrecejo se ve hundido." });

  add({ id: "nasolabial", zona: "nariz", nombre: "Ángulo nasolabial", unidad: "°",
    valor: angleAt(Sn, Cm, Ls), rango: mujer ? [95, 115] : [90, 105],
    lineas: [[Cm, Sn], [Sn, Ls]],
    que: "El ángulo entre la parte de abajo de la nariz y el labio superior.",
    significa: "Dice si la punta de la nariz está caída, recta o levantada. Abierto de más se ve una punta respingada; cerrado, una punta que cae sobre el labio." });

  add({ id: "nasofacial", zona: "nariz", nombre: "Ángulo nasofacial", unidad: "°",
    valor: angleAt(N, Prn, Pog), rango: [30, 40],
    lineas: [[N, Prn], [N, Pog]],
    que: "El ángulo entre el dorso de la nariz y la línea que baja del entrecejo al mentón.",
    significa: "Mide qué tanto sobresale la nariz respecto a la cara. Por encima del rango la nariz se proyecta mucho; por debajo, se ve chica o plana de perfil." });

  add({ id: "nasomental", zona: "nariz", nombre: "Ángulo nasomental", unidad: "°",
    valor: angleAt(Prn, N, Pog), rango: [120, 132],
    lineas: [[Prn, N], [Prn, Pog]],
    que: "El ángulo con vértice en la punta de la nariz, entre el entrecejo y el mentón.",
    significa: "Relaciona nariz y mentón. Bajo, la nariz domina el perfil o el mentón queda atrás; alto, la nariz se ve pequeña para el perfil." });

  const eLs = lado(Ls, Prn, Pog, d) * mm, eLi = lado(Li, Prn, Pog, d) * mm;
  add({ id: "e_superior", zona: "labios", nombre: "Labio superior contra la línea E", unidad: " mm",
    valor: eLs, rango: [-6, -2],
    lineas: [[Prn, Pog], [Ls, Ls]],
    que: "Distancia del labio superior a la línea que va de la punta de la nariz al mentón. Negativo es detrás de la línea.",
    significa: "La referencia es que el labio quede unos milímetros detrás. Muy atrás, labios que se ven delgados o un perfil hundido; delante, labios que protruyen." });
  add({ id: "e_inferior", zona: "labios", nombre: "Labio inferior contra la línea E", unidad: " mm",
    valor: eLi, rango: [-4, 0],
    lineas: [[Prn, Pog], [Li, Li]],
    que: "Distancia del labio inferior a la misma línea de nariz a mentón.",
    significa: "Lo esperado es que quede justo detrás o tocando la línea. Delante de ella suele significar mentón retraído o labio protruido." });
  add({ id: "holdaway", zona: "labios", nombre: "Ángulo H de Holdaway", unidad: "°",
    valor: angleAt(Pog, Ls, N), rango: [7, 15],
    lineas: [[Pog, Ls], [Pog, N]],
    que: "El ángulo entre la línea labio superior a mentón y la línea entrecejo a mentón.",
    significa: "Resume el balance entre labios y mentón. Alto, labios adelantados o mentón atrás; bajo, labios retraídos." });
  add({ id: "labios_perfil", zona: "labios", nombre: "Labio superior por delante del inferior", unidad: " mm",
    valor: fwd(Ls, Li) * mm, rango: [0, 3],
    lineas: [[Ls, Li]],
    que: "Cuánto sobresale el labio superior respecto al inferior.",
    significa: "Lo común es que el superior vaya un poco por delante. Si el inferior sobresale más, suele haber mentón o mandíbula adelantados." });

  add({ id: "convexidad", zona: "menton", nombre: "Convexidad del perfil", unidad: "°",
    valor: angleAt(Sn, G, Pog), rango: [162, 172],
    lineas: [[G, Sn], [Sn, Pog]],
    que: "El ángulo entre la frente, la base de la nariz y el mentón. 180 sería un perfil totalmente recto.",
    significa: "Un perfil ligeramente convexo es lo más común y armónico. Muy bajo, mentón retraído o tercio medio adelantado; muy alto, perfil plano o mentón adelantado." });
  add({ id: "mentolabial", zona: "menton", nombre: "Ángulo mentolabial", unidad: "°",
    valor: angleAt(B, Li, Pog), rango: [110, 140],
    lineas: [[Li, B], [B, Pog]],
    que: "El ángulo del pliegue entre el labio inferior y el mentón.",
    significa: "Cerrado marca un pliegue profundo; abierto, una transición plana entre labio y mentón." });
  add({ id: "menton_vertical", zona: "menton", nombre: "Posición del mentón", unidad: " mm",
    valor: fwd(Pog, Sn) * mm, rango: mujer ? [-6, -1] : [-4, 1],
    lineas: [[Sn, { x: Sn.x, y: Pog.y }], [{ x: Sn.x, y: Pog.y }, Pog]],
    que: "Cuánto queda el mentón por delante o por detrás de una vertical que baja de la base de la nariz. Supone la cabeza derecha en la foto.",
    significa: "Un mentón un poco detrás de esa vertical es lo esperado. Mucho más atrás se percibe como mentón débil; delante, como mentón prominente." });

  if (Ne) add({ id: "cervicomental", zona: "cuello", nombre: "Ángulo cervicomental", unidad: "°",
    valor: angleAt(C, Me, Ne), rango: [100, 125],
    lineas: [[Me, C], [C, Ne]],
    que: "El ángulo entre la parte de abajo del mentón y el cuello.",
    significa: "Es lo que hace ver una mandíbula definida de perfil. Cerrado y marcado se ve definido; abierto, el contorno se pierde entre mentón y cuello." });
  if (Ne) add({ id: "submental", zona: "cuello", nombre: "Largo bajo el mentón", unidad: "",
    valor: dist(Me, C) / Math.abs(Me.y - N.y), rango: [0.38, 0.55],
    lineas: [[Me, C]],
    que: "Largo de la línea bajo el mentón, del mentón al cuello, en proporción a la altura de la cara.",
    significa: "Una línea larga y recta bajo el mentón da un perfil definido. Corta, el cuello empieza casi en el mentón." });

  add({ id: "tercio_inferior_perfil", zona: "proporciones", nombre: "Tercio inferior de perfil", unidad: "",
    valor: Math.abs(Me.y - Sn.y) / Math.abs(Me.y - N.y), rango: [0.53, 0.59],
    lineas: [[N, Sn], [Sn, Me]],
    que: "Altura de la base de la nariz al mentón dividida entre la altura del entrecejo al mentón.",
    significa: "Fuera del rango por arriba, el tercio inferior se ve largo; por abajo, corto." });
  add({ id: "nariz_largo", zona: "proporciones", nombre: "Largo de la nariz", unidad: "",
    valor: dist(N, Prn) / Math.abs(Me.y - N.y), rango: [0.38, 0.46],
    lineas: [[N, Prn]],
    que: "Largo del dorso de la nariz, del entrecejo a la punta, contra la altura de la cara.",
    significa: "Arriba del rango la nariz se percibe larga; abajo, corta." });

  add({ id: "convexidad_total", zona: "menton", nombre: "Convexidad total (con nariz)", unidad: "°",
    valor: angleAt(Prn, G, Pog), rango: [135, 145],
    lineas: [[G, Prn], [Prn, Pog]],
    que: "El ángulo entre la frente, la punta de la nariz y el mentón.",
    significa: "Incluye a la nariz en el balance del perfil. Bajo, la nariz sobresale mucho respecto a frente y mentón; alto, la nariz es discreta." });
  const labio = fwd(Ls, Li) >= 0 ? Ls : Li;
  add({ id: "angulo_z", zona: "menton", nombre: "Ángulo Z", unidad: "°",
    valor: 90 - deg(Math.atan2(fwd(labio, Pog), Math.abs(Pog.y - labio.y))), rango: [70, 80],
    lineas: [[Pog, labio], [Pog, { x: Pog.x - d * Math.abs(Pog.y - labio.y) * 0.8, y: Pog.y }]],
    que: "El ángulo entre la horizontal y la línea que va del mentón al labio más salido. Supone la cabeza derecha.",
    significa: "Resume el balance entre mentón y labios. Bajo, el mentón queda muy atrás de los labios; alto, el mentón domina." });
  add({ id: "meridiano", zona: "menton", nombre: "Mentón contra la vertical de la frente", unidad: " mm",
    valor: fwd(Pog, N) * mm, rango: mujer ? [-8, -2] : [-6, 0],
    lineas: [[N, { x: N.x, y: Pog.y }], [{ x: N.x, y: Pog.y }, Pog]],
    que: "Cuánto queda el mentón por delante o por detrás de una vertical que baja del entrecejo. Supone la cabeza derecha.",
    significa: "Es la referencia clásica de proyección del mentón. Muy atrás de la línea, el mentón se percibe corto." });
  const S = { x: (Prn.x + Sn.x) / 2, y: (Prn.y + Sn.y) / 2 }; // the S line starts halfway along the underside of the nose
  add({ id: "s_superior", zona: "labios", nombre: "Labio superior contra la línea S", unidad: " mm",
    valor: lado(Ls, S, Pog, d) * mm, rango: [-2, 2],
    lineas: [[S, Pog], [Ls, Ls]],
    que: "Distancia del labio superior a la línea que va de la mitad de la base de la nariz al mentón.",
    significa: "En un perfil balanceado los labios tocan esta línea. Delante, labios protruidos; detrás, labios retraídos." });
  add({ id: "s_inferior", zona: "labios", nombre: "Labio inferior contra la línea S", unidad: " mm",
    valor: lado(Li, S, Pog, d) * mm, rango: [-2, 2],
    lineas: [[S, Pog], [Li, Li]],
    que: "Distancia del labio inferior a la misma línea S.",
    significa: "Igual que el superior: lo esperado es que quede sobre la línea o muy cerca." });
  add({ id: "b_superior", zona: "labios", nombre: "Labio superior contra la línea de Burstone", unidad: " mm",
    valor: lado(Ls, Sn, Pog, d) * mm, rango: [2, 5],
    lineas: [[Sn, Pog], [Ls, Ls]],
    que: "Distancia del labio superior a la línea que va de la base de la nariz al mentón.",
    significa: "La referencia es que el labio quede unos 3.5 mm por delante de esta línea." });
  add({ id: "b_inferior", zona: "labios", nombre: "Labio inferior contra la línea de Burstone", unidad: " mm",
    valor: lado(Li, Sn, Pog, d) * mm, rango: [0.5, 4],
    lineas: [[Sn, Pog], [Li, Li]],
    que: "Distancia del labio inferior a la línea de la base de la nariz al mentón.",
    significa: "La referencia es que quede unos 2 mm por delante." });
  add({ id: "labio_vertical", zona: "labios", nombre: "Labio superior contra la vertical de la nariz", unidad: " mm",
    valor: fwd(Ls, Sn) * mm, rango: [0, 3],
    lineas: [[Sn, { x: Sn.x, y: Ls.y }], [{ x: Sn.x, y: Ls.y }, Ls]],
    que: "Cuánto sale el labio superior respecto a una vertical que baja de la base de la nariz.",
    significa: "Lo esperado es que salga 1 a 2 mm. Detrás de la vertical, el labio se ve hundido." });
  add({ id: "altura_labial", zona: "proporciones", nombre: "Labio superior contra labio inferior y mentón", unidad: "",
    valor: Math.abs(Sto.y - Sn.y) / Math.abs(Me.y - Sto.y), rango: [0.43, 0.55],
    lineas: [[Sn, Sto], [Sto, Me]],
    que: "Altura de la base de la nariz a la boca dividida entre la altura de la boca al mentón.",
    significa: "La referencia es 1 a 2. Por arriba, el labio superior es largo o el mentón corto." });
  if (Tr) {
    add({ id: "frente_inclinacion", zona: "proporciones", nombre: "Inclinación de la frente", unidad: "°",
      valor: deg(Math.atan2(fwd(G, Tr), Math.abs(G.y - Tr.y))), rango: mujer ? [3, 14] : [8, 20],
      lineas: [[G, Tr], [G, { x: G.x, y: Tr.y }]],
      que: "Qué tanto se inclina la frente hacia atrás, de la ceja a donde empieza el cabello.",
      significa: "Una frente más vertical se percibe más suave; una más inclinada, con arco de ceja marcado, más angulosa." });
  }
  add({ id: "punta_angulo", zona: "nariz", nombre: "Ángulo de la punta de la nariz", unidad: "°",
    valor: angleAt(Prn, N, Sn), rango: [90, 108],
    lineas: [[N, Prn], [Prn, Sn]],
    que: "El ángulo en la punta de la nariz entre el dorso y la parte de abajo.",
    significa: "Dentro del rango la punta se ve definida. Muy cerrado, la punta se ve afilada o caída; muy abierto, redonda o gruesa." });
  add({ id: "proyeccion_nasal", zona: "nariz", nombre: "Proyección de la punta (Goode)", unidad: "",
    valor: fwd(Prn, Sn) / dist(N, Prn), rango: [0.28, 0.42],
    lineas: [[Sn, { x: Prn.x, y: Sn.y }], [N, Prn]],
    que: "Cuánto sale la punta por delante de la base de la nariz, contra el largo del dorso.",
    significa: "Poca proyección se ve como nariz plana de lado; mucha, como nariz que sobresale." });
  add({ id: "convexidad_nasion", zona: "menton", nombre: "Convexidad desde el entrecejo", unidad: "°",
    valor: angleAt(Sn, N, Pog), rango: [160, 170],
    lineas: [[N, Sn], [Sn, Pog]],
    que: "El ángulo entre el entrecejo, la base de la nariz y el mentón.",
    significa: "Complementa la convexidad del perfil. Bajo, el mentón queda atrás; alto, el perfil es muy plano." });
  return out;
}

export const ZONAS_PERFIL = [
  ["nariz", "Nariz"],
  ["labios", "Labios"],
  ["menton", "Mentón y perfil"],
  ["cuello", "Cuello y mandíbula"],
  ["proporciones", "Proporciones"]
];

// ---------- reading the profile ----------
// The silhouette is read in three steps, so a tilted head, a beard, another person or a busy wall don't matter:
//  1. the model finds the skin of the face; the biggest face in the photo is the one measured
//  2. an average profile is laid over the front edge of that face at every tilt, size and height, on both sides.
//     The best fit says which way it looks, how much the head leans and where nose, mouth and chin have to be
//  3. the photo is turned until that face is upright and looking right, always at the same size, and each point is
//     searched only close to where it belongs. The points go back to the photo at the end.
// Average soft-tissue profile: t is the height (0 nasion, 1 bottom of the chin), the value is how far forward.
const MOLDE = [[-0.32, -0.02], [-0.25, 0.01], [-0.15, 0.035], [-0.09, 0.04], [-0.04, 0.02], [0, 0], [0.06, 0.012], [0.15, 0.07], [0.25, 0.14], [0.33, 0.205],
  [0.37, 0.225], [0.4, 0.205], [0.43, 0.14], [0.455, 0.09], [0.5, 0.1], [0.56, 0.12], [0.59, 0.11], [0.625, 0.085], [0.66, 0.1], [0.69, 0.108], [0.73, 0.085],
  [0.78, 0.05], [0.83, 0.062], [0.87, 0.07], [0.92, 0.055], [0.96, 0.02], [1, -0.06], [1.04, -0.22]];
const molde = t => { for (let i = 1; i < MOLDE.length; i++) if (t <= MOLDE[i][0]) { const [t0, v0] = MOLDE[i - 1], [t1, v1] = MOLDE[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0); } return MOLDE[MOLDE.length - 1][1]; };
const PASOS = []; for (let t = -0.22; t <= 1.045; t += 0.03) PASOS.push([t, molde(t), t > 0.1 && t < 0.5 ? 1.6 : 1]);

function segmentar(s, src) {
  const res = s.segment(src), m = res.categoryMask, cm = res.confidenceMasks || [];
  const o = { w: m.width, h: m.height, cat: m.getAsUint8Array().slice(), fondo: cm[0] ? cm[0].getAsFloat32Array().slice() : null };
  m.close && m.close(); cm.forEach(c => c.close && c.close()); return o;
}
// biggest connected patch of face skin (or the one that covers a given point)
// glasses (5) keep forehead and cheeks together, but are not counted as skin
function caraPrincipal({ w, h, cat }, en) {
  const id = new Int32Array(w * h), pila = []; let n = 0, mejor = null;
  for (let i = 0; i < w * h; i++) {
    if (cat[i] !== 3 || id[i]) continue;
    n++; pila.push(i); id[i] = n; const px = []; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (pila.length) {
      const j = pila.pop(), x = j % w, y = (j - x) / w; if (cat[j] === 3) { px.push(j);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && (cat[k] === 3 || cat[k] === 5) && !id[k]) { id[k] = n; pila.push(k); }
    }
    const c = { px, x0, x1, y0, y1 };
    const d = en ? Math.hypot((x0 + x1) / 2 - en.x, (y0 + y1) / 2 - en.y) / w : 0; c.v = px.length * (1 - Math.min(0.9, 2 * d));
    if (!mejor || c.v > mejor.v) mejor = c;
  }
  return mejor;
}
// lays the average profile over the front edge of the face; lados/giros/altos limit the search
function encajar({ w, h, cat }, F, lados, giros, alto0, alto1) {
  let mejor = null; const cx = w / 2, cy = h / 2, N = Math.ceil(Math.hypot(w, h)) + 4, M = N >> 1;
  for (const d of lados) for (const g of giros) {
    const r = g * Math.PI / 180, co = Math.cos(r), se = Math.sin(r), a = new Float32Array(N).fill(-1e4), pi = new Int32Array(N);
    for (const j of F.px) { const x = j % w - cx, y = ((j / w) | 0) - cy, u = d * (x * co + y * se), v = Math.round(-x * se + y * co) + M; if (u > a[v]) { a[v] = u; pi[v] = j; } }
    let v0 = 0; while (v0 < N && a[v0] < -9e3) v0++; let v1 = N - 1; while (v1 > v0 && a[v1] < -9e3) v1--;
    // what is just in front of the edge: the wall (0) or glasses (5) is a real profile edge, hair or neck is not
    const libre = new Uint8Array(N); for (let v = v0; v <= v1; v++) { if (a[v] < -9e3) continue; const x = Math.round(pi[v] % w + d * co * 3), y = Math.round(((pi[v] / w) | 0) + d * se * 3); libre[v] = x < 0 || y < 0 || x >= w || y >= h ? 0 : (cat[y * w + x] === 0 || cat[y * w + x] === 5) ? 1 : 0; }
    const al = v1 - v0;
    for (let L = alto0 * al; L <= alto1 * al; L += Math.max(0.8, 0.03 * al)) for (let n0 = v0 - 0.05 * al; n0 + 0.92 * L <= v1; n0 += Math.max(0.8, 0.02 * al)) {
      const q = []; for (const [t, m] of PASOS) { const v = Math.round(n0 + t * L); q.push(v >= 0 && v < N && a[v] > -9e3 ? a[v] / L - m : null); }
      const o = q.filter((z, i) => z !== null && PASOS[i][0] >= 0 && PASOS[i][0] <= 0.95).sort((x, y) => x - y); if (o.length < 24) continue; const med = o[o.length >> 1];
      let c = 0, p = 0;
      for (let i = 0; i < q.length; i++) { const [t, , k] = PASOS[i], v = Math.round(n0 + t * L);
        const e = q[i] === null ? (t > 0.98 ? 0.02 : 0.12) : Math.min(0.15, Math.abs(q[i] - med)); // under the chin the skin may simply end
        c += k * (e + (t > 0 && t < 0.95 && !(v >= 0 && v < N && libre[v]) ? 0.05 : 0)); p += k; }
      c = c / p + Math.abs(g) * 0.00015;
      if (!mejor || c < mejor.c) mejor = { c, d, g, L, n0: n0 - M, x0: med * L };
    }
  }
  if (!mejor) return null;
  // back to mask coordinates: the nasion of the average profile and the vertical unit vector of the face
  const r = mejor.g * Math.PI / 180, co = Math.cos(r), se = Math.sin(r), pt = (t, m) => { const u = mejor.d * (mejor.x0 + m * mejor.L), v = mejor.n0 + t * mejor.L; return { x: cx + u * co - v * se, y: cy + u * se + v * co }; };
  return { ...mejor, N: pt(0, 0), medio: pt(0.5, -0.25) };
}
const rango = (a, b, p) => { const o = []; for (let v = a; v <= b + 1e-9; v += p) o.push(v); return o; };

export async function analizarPerfil(image, sexo) {
  const s = await getSegmenter();
  const W = image.naturalWidth || image.width, Hh = image.naturalHeight || image.height;
  const falla = m => { throw new Error(m); };
  // 1. the face
  const p1 = segmentar(s, image), F1 = caraPrincipal(p1);
  if (!F1 || F1.px.length < Math.max(40, p1.w * p1.h * 0.0005)) falla("sin_cara");
  const kx = W / p1.w, ky = Hh / p1.h;
  let cx = (F1.x0 + F1.x1 + 1) / 2 * kx, cy = (F1.y0 + F1.y1 + 1) / 2 * ky, lado = 1.9 * Math.max((F1.x1 - F1.x0 + 1) * kx, (F1.y1 - F1.y0 + 1) * ky);
  // a square piece of the photo, turned g degrees and mirrored when the face looks left; outside the photo it stays gray
  const T = 1024;
  const recorte = (cx, cy, lado, g, d) => {
    const c = document.createElement("canvas"); c.width = c.height = T; const x = c.getContext("2d", { willReadFrequently: true }), k = T / lado, r = g * Math.PI / 180;
    x.fillStyle = "#808080"; x.fillRect(0, 0, T, T); x.imageSmoothingQuality = "high"; x.translate(T / 2, T / 2); x.scale(d, 1); x.rotate(-r); x.scale(k, k); x.translate(-cx, -cy); x.drawImage(image, 0, 0, W, Hh);
    const co = Math.cos(r), se = Math.sin(r);
    return { c, x, aFoto: p => { const u = d * (p.x - T / 2) / k, v = (p.y - T / 2) / k; return { x: cx + u * co - v * se, y: cy + u * se + v * co }; } };
  };
  // 2. the fit, first at any tilt, then twice more on the photo already turned upright
  let R = recorte(cx, cy, lado, 0, 1), M = segmentar(s, R.c), F = caraPrincipal(M, { x: M.w / 2, y: M.h / 2 });
  if (!F || F.px.length < 0.01 * M.w * M.h) falla("sin_cara");
  let E = encajar(M, F, [1, -1], rango(-48, 48, 6), 0.6, 1.1);
  if (!E) falla("perfil_no_claro");
  const d = E.d; let g = 0, esp = 1;
  for (let i = 0; i < 2; i++) {
    const e = T / M.w, c0 = R.aFoto({ x: E.medio.x * e, y: E.medio.y * e }), L0 = E.L * e * lado / T;
    g += esp * E.g; cx = c0.x; cy = c0.y; lado = 2.1 * L0; esp = d; // in a mirrored piece the tilt counts the other way
    R = recorte(cx, cy, lado, g, d); M = segmentar(s, R.c); F = caraPrincipal(M, { x: M.w / 2, y: M.h / 2 });
    if (!F) falla("perfil_no_claro");
    E = encajar(M, F, [1], rango(-12, 12, 2), 0.55, 1.15);
    if (!E) falla("perfil_no_claro");
    if (Math.abs(E.g) <= 2 && Math.abs(E.L / M.w * 2.1 - 1) < 0.06) break; // already straight and at the right size
  }
  const { cat, fondo, w: mw } = M, e = T / mw, L = E.L * e, yN0 = E.N.y * e;
  const cl = (x, y) => { x = Math.floor(x / e); y = Math.floor(y / e); return x < 0 || y < 0 || x >= mw || y >= mw ? 0 : cat[y * mw + x]; };
  const conf = (x, y) => { x = Math.max(0, Math.min(mw - 1.001, x / e - 0.5)); y = Math.max(0, Math.min(mw - 1.001, y / e - 0.5)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, f = (i, j) => fondo[j * mw + i];
    return 1 - ((f(x0, y0) * (1 - fx) + f(x0 + 1, y0) * fx) * (1 - fy) + (f(x0, y0 + 1) * (1 - fx) + f(x0 + 1, y0 + 1) * fx) * fy); };
  const enF = new Uint8Array(mw * mw); F.px.forEach(j => { enF[j] = 1; });
  const px = R.x.getImageData(0, 0, T, T).data;
  const cambio = (X, Y) => { let t = 0; for (let y = Math.max(0, Y - 1); y <= Math.min(T - 1, Y + 1); y++) { const a = (y * T + X - 1) * 4, b = (y * T + X + 1) * 4; t += Math.abs(px[b] - px[a]) + Math.abs(px[b + 1] - px[a + 1]) + Math.abs(px[b + 2] - px[a + 2]); } return t / 3; };
  // 3. front edge of the face row by row: the last face skin, on through a beard or moustache, to where the wall starts
  const y0 = Math.max(0, Math.round(yN0 - 0.55 * L)), y1 = Math.min(T - 1, Math.round(yN0 + 1.12 * L)), crudo = new Array(T).fill(null), tapa = new Uint8Array(T);
  for (let y = y0; y <= y1; y++) {
    const my = Math.min(mw - 1, Math.floor(y / e)); let mx = mw - 1; while (mx >= 0 && !enF[my * mw + mx]) mx--; if (mx < 0) continue;
    let x = mx, n = 0, l2 = 0, l4 = 0, l5 = 0; while (x + 1 < mw && cat[my * mw + x + 1] !== 0 && n < 0.3 * L / e) { x++; n++; const c = cat[my * mw + x]; if (c === 2) l2++; if (c === 4) l4++; if (c === 5) l5++; }
    // in front of the face skin: a thick piece of cloth or other skin is a sleeve, a hand or a phone, glasses are glasses, and a thin
    // layer is a beard, or a bit of chin or lip that the model took for the neck, so the face goes on
    if (l2 + l4 > 2 && n >= 0.08 * L / e) tapa[y] = 1; else if (l5 > 2) tapa[y] = 2; else if (n >= 0.06 * L / e && l2 + l4 < n / 2) tapa[y] = 3; else mx = x;
    let X = (mx + 0.5) * e;
    if (tapa[y]) { crudo[y] = X + e / 2; continue; } // glasses or a hand right in front: the skin ends there
    if (fondo) { let p = conf(X - e, y); for (let q = X - e + 1; q <= X + 2 * e; q++) { const r = conf(q, y); if (p >= 0.5 && r < 0.5) { X = q - 1 + (p - 0.5) / (p - r); break; } p = r; } }
    // the exact place is the strongest colour change close by, when there is a clear one
    let mejor = 0, mX = null; const v = 1.1 * e;
    for (let q = Math.round(X - 2 * v); q <= Math.round(X + 2 * v); q++) { if (q < 1 || q >= T - 1) continue; const c = cambio(q, y) * Math.exp(-0.5 * ((q - X) / v) ** 2); if (c > mejor) { mejor = c; mX = q; } }
    crudo[y] = mX !== null && mejor > 36 ? mX : X;
  }
  const mediana = crudo.map((v, y) => { if (v === null) return null; const q = []; for (let j = y - 5; j <= y + 5; j++) if (crudo[j] != null) q.push(crudo[j]); q.sort((a, b) => a - b); return q[q.length >> 1]; });
  const sg = Math.max(1.5, 0.007 * L), a = mediana.map((v, y) => { if (v === null) return null; let t = 0, k = 0; for (let j = Math.floor(y - 3 * sg); j <= y + 3 * sg; j++) if (mediana[j] != null) { const z = Math.exp(-0.5 * ((j - y) / sg) ** 2); t += z * mediana[j]; k += z; } return t / k; });
  // rows without skin (a cap, a fringe, glasses) are filled in, from their neighbours or from the average profile above the
  // first one, only so the rest can be read: whatever falls on them is not measured
  const falta = new Uint8Array(T); { let f0 = y0, f1 = y1; while (f0 < y1 && a[f0] === null) f0++; while (f1 > f0 && a[f1] === null) f1--;
    if (a[f0] !== null) {
      const rel = y => (y - yN0) / L; for (let y = f0 - 1; y >= Math.max(y0, yN0 - 0.32 * L); y--) { a[y] = a[f0] + (molde(rel(y)) - molde(rel(f0))) * L; falta[y] = 1; }
      let u = f0; for (let y = f0 + 1; y <= f1; y++) { if (a[y] === null) continue; for (let j = u + 1; j < y; j++) { a[j] = a[u] + (a[y] - a[u]) * (j - u) / (y - u); falta[j] = 1; } u = y; } } }
  const Y = t => Math.max(y0, Math.min(y1, Math.round(yN0 + t * L)));
  const busca = (t0, t1, f) => { let b = null, bv = -1e9; for (let y = t0; y <= t1; y++) { if (a[y] === null) continue; const v = f(y); if (v > bv) { bv = v; b = y; } } return b; };
  // how far a row sits in front of the straight line between two rows, at a right angle to it
  const cuerda = (p, q) => { const k = (a[q] - a[p]) / (q - p), n = Math.hypot(1, k); return y => (a[y] - a[p] - k * (y - p)) / n; };
  const yPrn = busca(Y(0.24), Y(0.48), y => a[y]);
  if (yPrn === null) falla("perfil_no_claro");
  // where the chin has clearly turned back towards the neck
  const yCh = busca(Y(0.8), Y(0.95), y => a[y]) ?? Y(0.87); let abajo = yCh; while (abajo < Y(1.08) && a[abajo + 1] !== null && a[abajo + 1] !== undefined && a[abajo + 1] > a[yCh] - 0.1 * L) abajo++;
  let ySn = Y(0.455), yPog = Y(0.87), yLs = Y(0.56), yLi = Y(0.69), yB = Y(0.78), ySto = Y(0.625);
  if ([ySn, yPog, yLs, yLi, yB].some(y => a[y] === null)) falla("perfil_no_claro");
  // mouth line, lower lip and the fold above the chin are one shape (in, out, in), so the three are chosen together:
  // the lip that stands out most from both dips, with a light pull towards where they usually are
  const boca = (p, q) => {
    const D = cuerda(p, q), F = [0.21, 0.42, 0.71], n = q - p, v = [], w = 0.4 * (n / L) ** 2, r = (y, k) => w * ((y - p) / n - F[k]) ** 2;
    for (let y = p + 2; y < q - 1; y += 2) if (a[y] !== null) v.push([y, D(y) / L]);
    const m1 = 0.025 * L, m2 = 0.03 * L; let mejor = -1e9, o = [ySto, yLi, yB];
    for (const [l, dl] of v) {
      let s1 = -1e9, ys = null, s2 = -1e9, yb = null;
      for (const [y, dy] of v) {
        if (y <= l - m1) { const z = -dy - r(y, 0); if (z > s1) { s1 = z; ys = y; } }
        else if (y >= l + m2 && y <= q - m2) { const z = -dy - r(y, 2); if (z > s2) { s2 = z; yb = y; } }
      }
      if (ys === null || yb === null) continue;
      const t = 2 * (dl - r(l, 1)) + s1 + s2; if (t > mejor) { mejor = t; o = [ys, l, yb]; }
    }
    return o;
  };
  for (let i = 0; i < 3; i++) { // each point is the bump or dip between its neighbours, so a few rounds settle them
    ySn = busca(yPrn + Math.round(0.03 * L), Math.min(Y(0.54), yLs - 2), (c => y => -c(y))(cuerda(yPrn, yLs))) ?? ySn;
    yLs = busca(ySn + Math.round(0.035 * L), Math.min(Y(0.66), yLi - Math.round(0.05 * L)), cuerda(ySn, yB)) ?? yLs;
    // chin point: the most forward row; when the chin falls back so much that there is none, the bump against the line from the lip
    const p0 = Math.max(Y(0.79), yLi + Math.round(0.09 * L)), m = busca(p0, abajo, y => a[y]);
    yPog = m !== null && m > p0 + 2 && m < abajo - 2 ? m : busca(p0, abajo - 1, cuerda(yLi, abajo)) ?? yPog;
    [ySto, yLi, yB] = boca(yLs, yPog);
  }
  const p = y => ({ x: a[y] ?? a[yPrn], y: y + 0.5 }), fuera = q => { const z = R.aFoto(q), m = 0.004 * Math.max(W, Hh); return z.x < m || z.y < m || z.x > W - m || z.y > Hh - m; };
  const yAlta = (() => { let y = Y(-0.3); while (y < Y(-0.1) && a[y] === null) y++; return y; })();
  if (a[yAlta] === null) falla("perfil_no_claro");
  let yG = Y(-0.1), yN = Y(0);
  for (let i = 0; i < 3; i++) {
    yN = busca(Math.max(yG + 2, Y(-0.09)), Y(0.13), (c => y => -c(y))(cuerda(yG, yPrn))) ?? yN;
    yG = busca(Math.max(yAlta, yN - Math.round(0.22 * L)), yN - Math.round(0.06 * L), cuerda(yAlta - 1 > 0 && a[yAlta - 1] !== null ? yAlta - 1 : yAlta, yN)) ?? yG;
  }
  // under the chin: bottom of the person column by column, from the chin back to the neck
  const persona = (x, y) => cl(x, y) !== 0, sub = [], xPog = a[yPog];
  const ropa = (X, y) => { for (let k = 1; k <= 0.08 * L / e; k++) if (cl(X, y - k * e) !== 4) return false; return true; }; // the collar, not a stray pixel or two
  for (let X = Math.floor(xPog); X > 0; X--) { let y = yPog; while (y < T && persona(X, y)) y++; if (y >= T || y - yPog > 0.75 * L || ropa(X, y)) break; sub.push({ x: X + 0.5, y }); }
  // lowest point of the chin: skin of the face in the columns behind the chin, tilted a little to the front so the jaw line behind doesn't win
  let me = null, mv = -1e9;
  for (let X = Math.floor(xPog); X > xPog - 0.3 * L; X--) { const mx = Math.floor(X / e); let my = Math.floor(yPog / e); if (!enF[my * mw + mx]) continue; while (my + 1 < mw && enF[(my + 1) * mw + mx]) my++;
    let y = (my + 1) * e; const q = sub.find(z => Math.abs(z.x - X - 0.5) < 0.1); if (q && Math.abs(q.y - y) < 2.5 * e) { y = q.y; if (fondo) { let c = conf(X, y - e); for (let j = y - e + 1; j <= y + e; j++) { const r = conf(X, j); if (c >= 0.5 && r < 0.5) { y = j; break; } c = r; } } }
    if (y - yPog > 0.3 * L) continue; const v = y + 0.45 * (X - xPog); if (v > mv) { mv = v; me = { x: X + 0.5, y }; } }
  if (!me || me.y <= yPog) falla("perfil_no_claro");
  // neck corner, only when the wall can be seen under the chin
  let c = null, ne = null, prof = 0; const detras = sub.filter(q => q.x < me.x);
  // a neck that drops almost straight down has no bottom to find column by column: from the last one, follow its front edge down
  if (detras.length > 0.12 * L) {
    const u = detras[detras.length - 1], fin = Math.min(T - 2, me.y + 0.5 * L); let ant = u.x;
    for (let y = Math.round(u.y) + 2; y < fin; y += 2) {
      let x = u.x - 0.12 * L; if (!persona(x, y) || cl(x, y) === 4) break; // the collar, or the neck ends here
      while (x < me.x && persona(x + 1, y)) x++;
      if ((cl(x - 1, y) === 4 && cl(x - 4 * e, y) === 4) || x > ant + 0.06 * L) break;
      ant = x; detras.push({ x, y });
    }
  }
  if (detras.length > 0.12 * L) {
    ne = detras[detras.length - 1]; const dx = ne.x - me.x, dy = ne.y - me.y, n = Math.hypot(dx, dy) || 1; let ic = 0;
    detras.forEach((q, i) => { const t = (-(q.x - me.x) * dy + (q.y - me.y) * dx) / n; if (t > prof) { prof = t; c = q; ic = i; } });
    // the neck line is read over the same stretch in every photo, not down to wherever the collar happens to be
    if (c) { const k = detras.findIndex((q, i) => i > ic && Math.hypot(q.x - c.x, q.y - c.y) >= 0.3 * L); if (k > 0) ne = detras[k]; else if (Math.hypot(ne.x - c.x, ne.y - c.y) < 0.1 * L) prof = 0; }
  }
  if (!c || prof < 0.03 * L || me.x - c.x < 0.1 * L) { c = { x: me.x - 0.38 * L, y: me.y + 0.06 * L }; ne = null; }
  // forehead: bare skin up from the brow until the hair starts
  let yT = yG; while (yT > 0 && a[yT - 1] !== null) { const x = Math.floor(a[yT - 1] / e), f = Math.floor((yT - 1) / e); if (x - 1 >= 0 && ![1, 2, 3].some(q => enF[f * mw + Math.max(0, x - q)])) break; yT--; }
  const conTr = yG - yT > 0.25 * L && yT > y0 + 2;

  // 4. does it look like a profile?
  const nariz = cuerda(yN, ySn)(yPrn) / Math.hypot(ySn - yN, a[ySn] - a[yN]), terc = (me.y - ySn) / (me.y - yN);
  if (nariz < 0.14) falla("perfil_de_frente");
  // the same piece with more room around it; the reading counts only if it is this same face
  const ancha = recorte(cx, cy, lado * 1.5, g, d), v = await giroCara(ancha.c), z = q => ({ x: (q.x - 0.5) * 1.5 * T + T / 2, y: (q.y - 0.5) * 1.5 * T + T / 2 });
  let giro = null; if (v) { const n = z(v.nariz), nx = Math.floor(n.x / e), ny = Math.floor(n.y / e); if (Math.hypot(n.x - a[yPrn], n.y - yPrn) < 0.25 * L || (nx >= 0 && ny >= 0 && nx < mw && ny < mw && enF[ny * mw + nx])) giro = v.grados; }
  if (giro !== null && giro < 35) falla("perfil_de_frente");
  // A photo that is only so-so is measured anyway, without the points that can't be seen. It is turned down only when the
  // nose or the chin are missing, half the face is covered, or what was found doesn't look like a face.
  let corte = 0, objeto = 0, filas = 0; for (let y = yN; y <= yPog; y += 4) { filas++; if (fuera(p(y))) corte++; if (tapa[y] === 1) objeto++; }
  const parte = (y, f) => { const r = Math.max(2, Math.round(0.02 * L)); let n = 0, k = 0; for (let j = y - r; j <= y + r; j++) if (j >= 0 && j < T) { k++; if (f(j)) n++; } return n / k > 0.6; };
  const cubre = y => parte(y, j => tapa[j] === 1), base = [yPrn, ySn, yPog];
  if (corte > 0.35 * filas || fuera(me) || base.some(y => fuera(p(y)))) falla("perfil_cortado");
  if (objeto > 0.5 * filas || base.some(cubre)) falla("perfil_objeto");
  if (E.c > 0.07 || terc < 0.38 || terc > 0.76) falla("perfil_no_claro");
  let entre = 0, lentes = 0, pelo = 0; for (let y = yG; y <= yN + 0.05 * L; y++) { entre++; if (tapa[y] === 2) lentes++; if (tapa[y] === 3 || falta[y]) pelo++; }
  const frente = lentes + pelo > 0.7 * entre, nove = y => fuera(p(y)) || parte(y, j => tapa[j] === 1 || falta[j]);
  const ocultos = Object.entries({ G: yG, N: yN, Ls: yLs, Sto: ySto, Li: yLi, B: yB }).filter(([k, y]) => nove(y) || (frente && (k === "G" || k === "N"))).map(([k]) => k);

  // columella: where the line from the base of the nose just touches the underside of the nose (not the round tip above it)
  let yCm = Math.round(ySn - 0.45 * (ySn - yPrn)), pend = 1e9;
  for (let y = yPrn; y < ySn - 1; y++) { const f = a[y] - a[ySn]; if (a[y] === null || f < 0.35 * (a[yPrn] - a[ySn])) continue; const q = (ySn - y) / f; if (q < pend) { pend = q; yCm = y; } }
  const aF = q => R.aFoto(q);
  const puntos = { G: aF(p(yG)), N: aF(p(yN)), Prn: aF(p(yPrn)), Cm: aF(p(yCm)), Sn: aF(p(ySn)), Ls: aF(p(yLs)), Sto: aF(p(ySto)), Li: aF(p(yLi)), B: aF(p(yB)), Pog: aF(p(yPog)), Me: aF(me), C: aF(c), Ne: ne ? aF(ne) : null, Tr: conTr && !ocultos.includes("G") ? aF(p(yT)) : null };
  const out = medirPuntos(puntos, d, sexo, ocultos), H = L * lado / T;
  const ps = Object.values(puntos).filter(Boolean), xs = ps.map(q => q.x), ys = ps.map(q => q.y);
  const caja = { x0: Math.min(...xs) - (d < 0 ? 0 : 0.35 * H), x1: Math.max(...xs) + (d > 0 ? 0 : 0.35 * H), y0: Math.min(...ys), y1: Math.max(...ys) };
  const zonas = ZONAS_PERFIL.map(([id, nombre]) => { const ms = out.filter(x => x.zona === id); return { id, nombre, puntaje: ms.length ? Math.round(ms.reduce((t, x) => t + x.puntaje, 0) / ms.length) : null }; }).filter(z => z.puntaje !== null);
  const avisos = [], arriba = ocultos.includes("G") || ocultos.includes("N"); // the most important first: the upload shows one
  if (giro !== null && giro < 52) avisos.push("Tu cara no está del todo de lado, así que las medidas son menos exactas. Gira hasta que ya no se vea tu otra ceja.");
  if (ocultos.some(k => k !== "G" && k !== "N")) avisos.push("Algo tapa tu boca o tu mentón, así que no medimos esa parte.");
  if (arriba) avisos.push("Los lentes, la gorra o el cabello tapan parte de tu frente, así que no medimos esa parte.");
  else if (pelo > 0.25 * entre) avisos.push("El cabello tapa tu ceja. Recógelo para que esa parte salga exacta.");
  else if (lentes > 0.25 * entre) avisos.push("Los lentes tapan el inicio de tu nariz. Quítatelos para que esa parte salga exacta.");
  if (H < 130) avisos.push("La cara se ve pequeña en la foto de perfil. Acércate un poco más.");
  return {
    tipo: "perfil", giro, ocultos, mira: d > 0 ? "derecha" : "izquierda", d, ancho: W, alto: Hh, caja, puntos,
    contorno: a.map((x, y) => x === null || y % 6 ? null : aF(p(y))).filter(Boolean),
    zonas: ZONAS_PERFIL.filter(([id]) => zonas.some(z => z.id === id)),
    medidas: out, avisos,
    resumen: { zonas, general: Math.round(zonas.reduce((t, z) => t + z.puntaje, 0) / zonas.length) }
  };
}

// Beta 2: two front measurements need what the face points don't have. With the same segmentation as the profile:
// the hairline above the forehead (top third) and the neck width under the chin. Either can come back null.
export async function extrasFrente(image, L) {
  try {
    const s = await getSegmenter();
    const W = image.naturalWidth || image.width, Hh = image.naturalHeight || image.height;
    // segment a square crop around the face, not the whole photo: the model sees 256 px, so on a whole photo
    // taken from a metre away the hairline and the neck were a few model pixels each
    const top = L[10], nas = L[168], men = L[152];
    const fw = Math.hypot(L[454].x - L[234].x, L[454].y - L[234].y), fh = Math.abs(men.y - top.y);
    const lado = Math.min(Math.max(W, Hh), Math.max(2.2 * fw, 2.3 * fh));
    const cx = (L[234].x + L[454].x) / 2, cy = (top.y + men.y) / 2 + 0.05 * fh;
    const x0 = Math.max(0, Math.min(W - Math.min(W, lado), cx - lado / 2)), y0 = Math.max(0, Math.min(Hh - Math.min(Hh, lado), cy - lado / 2));
    const cw = Math.min(W, lado), ch = Math.min(Hh, lado);
    const c = document.createElement("canvas"); const k0 = Math.min(1, 768 / Math.max(cw, ch)); c.width = Math.round(cw * k0); c.height = Math.round(ch * k0);
    c.getContext("2d").drawImage(image, x0, y0, cw, ch, 0, 0, c.width, c.height);
    const res = s.segment(c); const m = res.categoryMask;
    const mw = m.width, mh = m.height, cat = m.getAsUint8Array().slice(); m.close && m.close(); (res.confidenceMasks || []).forEach(q => q.close && q.close());
    const kx = mw / cw, ky = mh / ch;
    const at = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi < 0 || yi < 0 || xi >= mw || yi >= mh ? 0 : cat[yi * mw + xi]; };
    const aM = p => ({ x: (p.x - x0) * kx, y: (p.y - y0) * ky });
    // hairline: walk up the middle of the forehead while it is still face skin, in five columns across the
    // forehead, and keep the median: one column can stop at a stray hair or run up a parting
    const tops = [];
    for (const t of [-0.12, -0.06, 0, 0.06, 0.12]) {
      const base = aM({ x: top.x + t * fw, y: top.y });
      let trY = null;
      for (let yy = base.y; yy > 1; yy--) { if (at(base.x, yy) === 3) trY = yy; else break; }
      if (trY !== null && trY > 2 && at(base.x, trY - 2) === 1) tops.push(trY);
    }
    let Tr = null;
    if (tops.length >= 3) { tops.sort((p, q) => p - q); Tr = { x: top.x, y: y0 + tops[tops.length >> 1] / ky }; }
    // neck: a row a third of the nose-to-chin length below the chin, the width of the skin run under the chin
    const nyI = men.y + 0.35 * (men.y - nas.y), np = aM({ x: men.x, y: nyI });
    let cuello = null;
    if (np.y < mh - 1) {
      const piel = (xx) => { const q = at(xx, np.y); return q === 2 || q === 3; };
      if (piel(np.x)) { let a2 = np.x, b2 = np.x; while (a2 > 0 && piel(a2 - 1)) a2--; while (b2 < mw - 1 && piel(b2 + 1)) b2++; cuello = (b2 - a2 + 1) / kx; }
    }
    return { Tr, cuello };
  } catch (e) { return {}; }
}
