// Side-profile measurements. The face landmark model does not work well at 90 degrees, so the
// profile is read from the silhouette: the photo is segmented, the front edge of the head is traced
// and the classic soft-tissue points are found as the bumps and dips of that edge.
import { ImageSegmenter, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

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
export function precargarPerfil() { getSegmenter().catch(() => {}); }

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
export function medirPuntos(P0, d, sexo) {
  const { G, N, Prn, Cm, Sn, Ls, Sto, Li, B, Pog, Me, C, Ne, Tr } = P0;
  const mm = (sexo === "mujer" ? 115 : sexo === "hombre" ? 125 : 120) / Math.abs(Me.y - N.y); // N-Me ≈ 120 mm
  const fwd = (p, q) => d * (p.x - q.x); // how far p sits in front of q, px
  const mujer = sexo === "mujer";

  const out = [];
  const add = (x) => {
    x.valor = round(x.valor, x.unidad === "°" ? 1 : x.unidad === " mm" ? 1 : 2);
    x.estado = estado(x.valor, x.rango[0], x.rango[1]);
    x.puntaje = puntaje(x.valor, x.rango[0], x.rango[1], x.tipo);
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
  add({ id: "submental", zona: "cuello", nombre: "Largo bajo el mentón", unidad: "",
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
  add({ id: "s_superior", zona: "labios", nombre: "Labio superior contra la línea S", unidad: " mm",
    valor: lado(Ls, Cm, Pog, d) * mm, rango: [-2, 2],
    lineas: [[Cm, Pog], [Ls, Ls]],
    que: "Distancia del labio superior a la línea que va de la mitad de la base de la nariz al mentón.",
    significa: "En un perfil balanceado los labios tocan esta línea. Delante, labios protruidos; detrás, labios retraídos." });
  add({ id: "s_inferior", zona: "labios", nombre: "Labio inferior contra la línea S", unidad: " mm",
    valor: lado(Li, Cm, Pog, d) * mm, rango: [-2, 2],
    lineas: [[Cm, Pog], [Li, Li]],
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

// image: HTMLImageElement / ImageBitmap / canvas. sexo: "hombre" | "mujer" | undefined
export async function analizarPerfil(image, sexo) {
  const s = await getSegmenter();
  const W = image.naturalWidth || image.width, Hh = image.naturalHeight || image.height;
  const mascara = (src) => {
    const res = s.segment(src); const m = res.categoryMask, cm = res.confidenceMasks || [];
    // background confidence, for the sub-pixel edge between the person and the background
    const fondo = cm[0] ? cm[0].getAsFloat32Array().slice() : null;
    const o = { mw: m.width, mh: m.height, cat: m.getAsUint8Array().slice(), fondo };
    m.close && m.close(); cm.forEach(c => c.close && c.close()); return o;
  };
  // First pass on the whole photo only to find the head, second pass on a close crop so the edge is finer.
  const p1 = mascara(image);
  // A photo taken at 2 meters (what the rules ask for) has a small head, so even a little face skin is enough here.
  // The box uses the 2nd to 98th percentile of the skin pixels, so a few stray pixels elsewhere don't stretch it.
  const pxs = [], pys = [];
  for (let y = 0; y < p1.mh; y++) for (let x = 0; x < p1.mw; x++) if (p1.cat[y * p1.mw + x] === 3) { pxs.push(x); pys.push(y); }
  const n1 = pxs.length;
  if (n1 < Math.max(40, p1.mw * p1.mh * 0.0005)) throw new Error("sin_cara");
  pxs.sort((u, v) => u - v); pys.sort((u, v) => u - v);
  const pc = (arr, q) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(q * (arr.length - 1))))];
  const bx0 = pc(pxs, 0.02), bx1 = pc(pxs, 0.98), by0 = pc(pys, 0.02), by1 = pc(pys, 0.98);
  const k1x = W / p1.mw, k1y = Hh / p1.mh, hs = (by1 - by0) * k1y;
  let cy0 = Math.max(0, by0 * k1y - 0.22 * hs), cy1 = Math.min(Hh, by1 * k1y + 0.6 * hs);
  // the crop has to hold the whole width of the face too (a close-up is wider than it is tall)
  const ancho0 = (bx1 - bx0) * k1x * 1.25, ccx = ((bx0 + bx1) / 2) * k1x;
  if (ancho0 > cy1 - cy0) { // squarer when the photo allows it
    const h0 = cy1 - cy0, meta = Math.min(Hh, ancho0); cy0 = Math.max(0, Math.min(Hh - meta, cy0 - (meta - h0) / 2)); cy1 = Math.min(Hh, cy0 + meta); }
  let lado0 = cy1 - cy0;
  let cw = Math.min(W, Math.max(lado0, ancho0)), cx0 = Math.max(0, Math.min(W - cw, ccx - cw / 2));
  const lienzo = document.createElement("canvas"); const esc = Math.min(1, 1024 / Math.max(cw, lado0));
  lienzo.width = Math.round(cw * esc); lienzo.height = Math.round(lado0 * esc);
  lienzo.getContext("2d").drawImage(image, cx0, cy0, cw, lado0, 0, 0, lienzo.width, lienzo.height);
  const { mw, mh, cat, fondo } = mascara(lienzo);
  const sx = cw / mw, sy = lado0 / mh, ox = cx0, oy = cy0;
  const at = (x, y) => cat[y * mw + x];
  const persona = (x, y) => at(x, y) !== 0;

  // which way the face looks: face skin sits in front of the hair
  let fx = 0, fn = 0, hx = 0, hn = 0, yTop = mh, yBotSkin = 0;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const c = at(x, y);
    if (c === 3) { fx += x; fn++; if (y < yTop) yTop = y; if (y > yBotSkin) yBotSkin = y; }
    else if (c === 1) { hx += x; hn++; }
  }
  if (fn < mw * mh * 0.01) throw new Error("sin_cara");
  // top and bottom of the face skin from the rows that really have it (a few stray pixels elsewhere, a hand or
  // the neck read as face, used to stretch the face height and every search window after it)
  { const filas = new Array(mh).fill(0);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (at(x, y) === 3) filas[y]++;
    const minimo = Math.max(2, 0.08 * Math.max(...filas));
    let t = 0; while (t < mh && filas[t] < minimo) t++;
    let b2 = mh - 1; while (b2 > t && filas[b2] < minimo) b2--;
    if (b2 > t) { yTop = Math.max(yTop, t); yBotSkin = Math.min(yBotSkin, b2); } }
  const fcx = fx / fn;
  const d = hn > fn * 0.1 ? Math.sign(fcx - hx / hn) || 1 : (fcx > mw / 2 ? 1 : -1);

  // front edge of the person in every row, as "how far forward" (a) and x
  const frente = new Array(mh).fill(null);
  for (let y = 0; y < mh; y++) {
    // Walk forward from the middle of the face and stop at the first gap, so something else in front of the face
    // (a hand holding the phone in a mirror photo, another person) is not taken as the nose or the chin.
    // Where the middle of the face is not the person in this row, start from the person pixel closest to it
    // (never from the edge of the photo, which in a mirror photo is the hand and the phone).
    let x0 = Math.round(fcx);
    if (!persona(x0, y)) {
      let hallado = null;
      for (let r = 1; r < mw && hallado === null; r++) {
        if (x0 - d * r >= 0 && x0 - d * r < mw && persona(x0 - d * r, y)) hallado = x0 - d * r; // behind first: the head
        else if (x0 + d * r >= 0 && x0 + d * r < mw && persona(x0 + d * r, y)) hallado = x0 + d * r;
      }
      if (hallado === null) continue;
      x0 = hallado;
    }
    let x = x0; while (x + d >= 0 && x + d < mw && persona(x + d, y)) x += d; frente[y] = x;
  }
  // Sub-pixel edge. The model sees the crop at 256 px, so its edge alone is off by up to a couple of millimetres.
  // First the point where the person confidence crosses one half, then the strongest colour change in the
  // full-resolution photo close to it (the skin against the wall), when there is a clear one.
  const nat = document.createElement("canvas");
  const kn = Math.min(1, 1600 / Math.max(cw, lado0)); nat.width = Math.max(1, Math.round(cw * kn)); nat.height = Math.max(1, Math.round(lado0 * kn));
  const gn = nat.getContext("2d", { willReadFrequently: true }); gn.drawImage(image, cx0, cy0, cw, lado0, 0, 0, nat.width, nat.height);
  const px = gn.getImageData(0, 0, nat.width, nat.height).data, NW = nat.width, NH = nat.height;
  const nx = nat.width / mw, ny = nat.height / mh; // native pixels per mask pixel
  const cambio = (X, Y) => { // colour change across X in native row Y, averaged over 3 rows
    let t = 0;
    for (let yy = Math.max(0, Y - 1); yy <= Math.min(NH - 1, Y + 1); yy++) {
      const i0 = (yy * NW + Math.max(0, X - 1)) * 4, i1 = (yy * NW + Math.min(NW - 1, X + 1)) * 4;
      t += Math.abs(px[i1] - px[i0]) + Math.abs(px[i1 + 1] - px[i0 + 1]) + Math.abs(px[i1 + 2] - px[i0 + 2]);
    }
    return t / 3;
  };
  const ventana = Math.max(2, Math.round(0.9 * Math.max(cw, lado0) * kn / 256)); // about one model pixel, in native px
  const fina = frente.map((x, y) => {
    if (x === null) return null;
    let xf = x;
    if (fondo) {
      const p0 = 1 - fondo[y * mw + x], x1 = x + d, p1 = x1 >= 0 && x1 < mw ? 1 - fondo[y * mw + x1] : 0;
      if (p0 >= 0.5 && p1 < 0.5 && p0 > p1) xf = x + d * Math.min(1, (p0 - 0.5) / (p0 - p1));
    }
    const Xe = (xf + 0.5) * nx, Y = Math.round((y + 0.5) * ny);
    let mejorX = null, mejor = 0;
    for (let X = Math.round(Xe - ventana); X <= Math.round(Xe + ventana); X++) {
      if (X < 1 || X >= NW - 1) continue;
      const g = cambio(X, Y) * Math.exp(-0.5 * ((X - Xe) / (ventana * 0.7)) ** 2);
      if (g > mejor) { mejor = g; mejorX = X; }
    }
    // a clear edge only: on a wall the colour of the skin there is none, and the confidence edge stays
    return mejorX !== null && mejor > 36 ? mejorX / nx - 0.5 : xf;
  });
  // the refined edge, lightly smoothed so one noisy row doesn't make a bump
  const fs2 = fina.map((v, y) => { if (v === null) return null; const w = [fina[y - 1], v, fina[y + 1]].filter(q => q != null).sort((p, q) => p - q); return w[Math.floor(w.length / 2)]; });
  const aRaw = fs2.map(x => x === null ? null : d * x);
  // light smoothing of the edge
  const k = Math.max(1, Math.round(mh * 0.004));
  const a = aRaw.map((v, y) => {
    if (v === null) return null;
    let s2 = 0, n = 0;
    for (let j = y - k; j <= y + k; j++) if (j >= 0 && j < mh && aRaw[j] !== null) { s2 += aRaw[j]; n++; }
    return s2 / n;
  });
  const P = (y) => ({ x: ox + (fs2[y] ?? frente[y]) * sx + sx / 2, y: oy + y * sy + sy / 2 });
  const arg = (y0, y1, fn2) => {
    y0 = Math.max(0, Math.round(y0)); y1 = Math.min(mh - 1, Math.round(y1));
    let best = null;
    for (let y = y0; y <= y1; y++) if (a[y] !== null && (best === null || fn2(a[y], a[best]))) best = y;
    return best;
  };
  const max = (y0, y1) => arg(y0, y1, (p, q) => p > q);
  const min = (y0, y1) => arg(y0, y1, (p, q) => p < q);

  // rough face height from the visible skin, refined once the chin is found
  let H = Math.max(10, (yBotSkin - yTop) * 1.05);
  const yPrn = max(yTop + 0.25 * H, yTop + 0.72 * H);
  if (yPrn === null) throw new Error("perfil_no_claro");
  // How far in front of the straight line between two rows each row in between sits (positive = in front).
  // The soft-tissue points between the nose and the chin are the bumps and dips relative to their neighbours,
  // which holds whatever the size of the lips or the tilt of the head; fixed windows did not.
  const fuera = (y1, y2, sgn) => {
    if (y1 === null || y2 === null || y2 - y1 < 2) return null;
    let best = null, bv = -1e9;
    for (let y = y1 + 1; y < y2; y++) { if (a[y] === null || a[y1] === null || a[y2] === null) continue;
      const v = sgn * (a[y] - (a[y1] + (a[y2] - a[y1]) * (y - y1) / (y2 - y1))); if (v > bv) { bv = v; best = y; } }
    return best;
  };
  // the chin: the most forward point before the edge falls back to the neck
  const yIni = Math.round(yPrn + 0.2 * H);
  let yFin = null, tope = -1e9;
  for (let y = yIni; y < mh; y++) {
    if (a[y] === null) continue; if (a[y] > tope) tope = a[y];
    if (a[y] < tope - 0.05 * H) {
      // a dip that comes forward again (between the lower lip and the chin) is not the end of the chin
      let vuelve = false, fondo2 = a[y];
      for (let j = y + 1; j < Math.min(mh, y + 0.15 * H); j++) { if (a[j] === null) continue; if (a[j] < fondo2) fondo2 = a[j]; else if (a[j] > fondo2 + 0.03 * H) { vuelve = true; break; } }
      // a deep fall is the end of the chin even if something further down comes forward again (a hand, the phone)
      if (!vuelve || tope - fondo2 > 0.1 * H) { yFin = y; break; }
      tope = -1e9; // measure the next drop from the chin, not from the lips
    }
  }
  if (yFin === null) throw new Error("perfil_no_claro");
  // the face must not touch the edge of the photo: a nose or chin cut by the frame gives a straight false edge
  { const borde = d > 0 ? mw - 1 : 0, tocaFoto = true; // the crop already holds the whole face, so its edge is the photo's
    const cerca = Math.max(2, Math.round(mw * 0.006));
    let n = 0; for (let y = Math.max(0, Math.round(yPrn - 0.1 * H)); y <= yFin; y++) if (frente[y] !== null && Math.abs(frente[y] - borde) <= cerca) n++;
    if (tocaFoto && n > 3) throw new Error("perfil_cortado"); }
  // provisional chin, only to find the contour under it: the most forward row just before the edge falls back
  const yC0 = max(Math.max(yIni, yFin - Math.round(0.08 * H)), yFin - 1);
  if (yC0 === null) throw new Error("perfil_no_claro");
  const xC0 = frente[yC0];
  // contour under the chin: bottom of the person in every column, walking from the chin back to the neck
  const sub = [];
  for (let i = 0; i < mw; i++) {
    const x = xC0 - d * i; if (x < 0 || x >= mw) break;
    let y = yC0; while (y < mh && persona(x, y)) y++;
    if (y >= mh || y - yC0 > 0.6 * H) break;
    sub.push({ x, y });
  }
  if (sub.length < 6) throw new Error("perfil_no_claro");
  let me = sub[0], mejor = -1e9;
  sub.forEach(p => { const v = p.y * sy + d * p.x * sx; if (v > mejor) { mejor = v; me = p; } });
  const ne = sub[sub.length - 1];
  // cervical point: the corner between the line under the chin and the neck
  let c = null, prof = 0;
  { const dx = ne.x - me.x, dy = ne.y - me.y, L = Math.hypot(dx * sx, dy * sy) || 1;
    sub.forEach(p => { if (d * (me.x - p.x) <= 0) return;
      const t = Math.abs((p.x - me.x) * sx * dy * sy - (p.y - me.y) * sy * dx * sx) / L;
      if (t > prof) { prof = t; c = p; } }); }
  if (!c) {
    // A neck that drops almost straight down: the lowest and furthest point above is the neck itself, not the chin.
    // Take the corner from the chin instead: the contour point furthest above the line from the chin to the neck.
    const p0 = { x: xC0, y: yC0 }, dx = (ne.x - p0.x) * sx, dy = (ne.y - p0.y) * sy, L = Math.hypot(dx, dy) || 1;
    sub.forEach(p => { if (d * (p0.x - p.x) <= 0) return;
      const t = ((p.x - p0.x) * sx * dy - (p.y - p0.y) * sy * dx) / L * -d;
      if (t > prof) { prof = t; c = p; } });
  }
  if (!c) throw new Error("perfil_no_claro");
  // menton: the bottom of the chin, the point furthest below the straight line from the chin to the cervical point
  { const p0 = { x: xC0, y: yC0 }, dx = (c.x - p0.x) * sx, dy = (c.y - p0.y) * sy, L = Math.hypot(dx, dy) || 1;
    let lejos = -1e9;
    sub.forEach(p => { if (d * (p0.x - p.x) < 0 || d * (p.x - c.x) < 0) return;
      const t = ((p.x - p0.x) * sx * dy - (p.y - p0.y) * sy * dx) / L * d;
      if (t > lejos) { lejos = t; me = p; } }); }

  // Lips and chin: how far in front of the straight line from the base of the nose to the menton each row sits.
  // The upper lip, the lower lip and the chin are the bumps of that curve and the mouth line and the dip above the
  // chin are the dips, whatever the size of the lips, a receding chin or the tilt of the head.
  let ySn = min(yPrn + 0.01 * H, yPrn + 0.14 * H);
  // On a tilted head the lips sit behind the base of the nose and the lowest row is just the end of the window.
  // Then the base of the nose is the first dip that comes forward again, once most of the fall has happened.
  if (ySn !== null && ySn >= Math.round(yPrn + 0.14 * H) - 1) {
    const caida = a[yPrn] - a[ySn]; let m = null;
    for (let y = Math.round(yPrn + 0.03 * H); y <= ySn; y++) { if (a[y] === null) continue;
      if (m === null || a[y] < a[m]) m = y;
      else if (a[y] - a[m] >= 0.003 * H && a[yPrn] - a[m] > 0.6 * caida) { ySn = m; break; } }
  }
  if (ySn === null) throw new Error("perfil_no_claro");
  const yMe = me.y, aMe = d * me.x, yTope = Math.min(yMe, yFin) - 1;
  const D = y => a[y] === null || a[ySn] === null ? null : a[y] - (a[ySn] + (aMe - a[ySn]) * (y - ySn) / Math.max(1, yMe - ySn));
  const ext = [];
  { const delta = Math.max(0.5, 0.004 * H); let tend = 1, e = { y: ySn, v: 0 };
    for (let y = ySn + 1; y <= yTope; y++) { const v = D(y); if (v === null) continue;
      if (tend === 1) { if (v > e.v) e = { y, v }; else if (e.v - v > delta) { ext.push({ ...e, t: 1 }); tend = -1; e = { y, v }; } }
      else { if (v < e.v) e = { y, v }; else if (v - e.v > delta) { ext.push({ ...e, t: -1 }); tend = 1; e = { y, v }; } } }
    if (tend === 1 && e.y > ySn) ext.push({ ...e, t: 1 }); }
  const cimas = ext.filter(q => q.t === 1);
  const valle = (y1, y2) => { let b = null; for (let y = y1 + 1; y < y2; y++) { const v = D(y); if (v !== null && (b === null || v < D(b))) b = y; } return b; };
  let yLs, yLi, yPog, ySto, yB;
  if (cimas.length >= 3) {
    yLs = cimas[0].y; yPog = cimas[cimas.length - 1].y; yLi = cimas[cimas.length - 2].y;
    ySto = valle(yLs, yLi); yB = valle(yLi, yPog);
  } else if (cimas.length === 2) {
    // the two lips read as one bump: upper lip and chin, and the lower lip as the bump between them
    yLs = cimas[0].y; yPog = cimas[1].y;
    const yB0 = valle(yLs, yPog);
    yLi = fuera(yLs, yB0, 1) ?? yB0; ySto = fuera(yLs, yLi, -1) ?? yLi; yB = valle(yLi, yPog) ?? yB0;
  } else {
    // very small or flat profiles: plain windows
    yPog = max(Math.max(yIni, yFin - Math.round(0.12 * H)), yFin - 1);
    yLs = max(ySn + 1, Math.min(ySn + 0.13 * H, yPog - 2));
    const yB0 = fuera(yLs, yPog, -1) ?? (yLs === null ? null : min(yLs + 1, yPog - 1));
    yLi = fuera(yLs, yB0, 1) ?? yB0; ySto = fuera(yLs, yLi, -1) ?? yLi; yB = fuera(yLi, yPog, -1) ?? yB0;
  }
  if ([yLs, yLi, yB, yPog, ySto].some(v => v === null || v === undefined)) throw new Error("perfil_no_claro");
  const toImg = (p) => ({ x: ox + p.x * sx + sx / 2, y: oy + p.y * sy + sy / 2 });
  const Me = toImg(me), C = toImg(c), Ne = prof > 0.02 * H * sy ? toImg(ne) : null;

  // nasion: deepest point between the brow and the nose tip, searched where the proportions say it should be
  const Lf = me.y - ySn;
  const yTopN = Math.max(yTop, Math.round(ySn - 1.2 * Lf)), yBotN = Math.round(yPrn - 0.3 * Lf);
  let yN = null, hondo = -1e9;
  if (a[yTopN] === null) throw new Error("perfil_no_claro");
  for (let y = yTopN; y <= yBotN; y++) { if (a[y] === null) continue;
    const t = (y - yTopN) / (yPrn - yTopN), cuerda = a[yTopN] + t * (a[yPrn] - a[yTopN]);
    if (cuerda - a[y] > hondo) { hondo = cuerda - a[y]; yN = y; } }
  if (yN === null) throw new Error("perfil_no_claro");
  const yG = max(yN - 0.32 * Lf, yN - 0.04 * Lf);
  if (yG === null) throw new Error("perfil_no_claro");

  const G = P(yG), N = P(yN), Prn = P(yPrn), Sn = P(ySn), Ls = P(yLs), Sto = P(ySto), Li = P(yLi), B = P(yB), Pog = P(yPog);
  const yCm = Math.round(ySn - 0.45 * (ySn - yPrn)), Cm = P(yCm);
  // order sanity check: every point below the previous one and the nose tip in front
  const orden = [G, N, Prn, Sn, Ls, Li, B, Pog, Me];
  for (let i = 1; i < orden.length; i++) if (orden[i].y < orden[i - 1].y - 2) throw new Error("perfil_no_claro");
  // The nose tip is the most forward point of a face seen from the side. If the chin or the lips come out
  // further than the nose, the edge picked up something in front of the face (the hand and phone of a mirror
  // selfie, another person) and every measure would be wrong: ask for another photo instead of keeping it.
  const alto = Math.max(1, Me.y - Prn.y), adelante = q => d * (q.x - Prn.x);
  if ([Ls, Li, B, Pog, Me].some(q => adelante(q) > 0.12 * alto)) throw new Error("perfil_objeto");

  // forehead: follow the bare skin up from the brow until the hair starts
  let yTr = yG; for (let y = yG; y >= 0 && frente[y] !== null; y--) { const c2 = at(Math.max(0, Math.min(mw - 1, frente[y] - d)), y); if (c2 === 3) yTr = y; else if (yG - y > 2 && c2 !== 3 && yTr - y > 3) break; }
  const Tr = yG - yTr > 0.3 * Lf ? P(yTr) : null;
  const out = medirPuntos({ G, N, Prn, Cm, Sn, Ls, Sto, Li, B, Pog, Me, C, Ne, Tr }, d, sexo);
  // Last guard: when most measures land far outside the normal range at once, it is the photo, not the face.
  const conValor = out.filter(x => x.valor != null);
  if (conValor.length >= 8 && conValor.filter(x => x.estado === "fuera").length / conValor.length > 0.6) throw new Error("perfil_no_claro");
  const puntos = { G, N, Prn, Cm, Sn, Ls, Sto, Li, B, Pog, Me, C, Ne, Tr };
  const ps = Object.values(puntos).filter(Boolean);
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
  const caja = { x0: Math.min(...xs) - (d < 0 ? 0 : 0.35 * H * sx), x1: Math.max(...xs) + (d > 0 ? 0 : 0.35 * H * sx), y0: Math.min(...ys), y1: Math.max(...ys) };
  const zonas = ZONAS_PERFIL.map(([id, nombre]) => {
    const ms = out.filter(x => x.zona === id);
    return { id, nombre, puntaje: ms.length ? Math.round(ms.reduce((t, x) => t + x.puntaje, 0) / ms.length) : null };
  }).filter(z => z.puntaje !== null);
  const avisos = [];
  if (yTop < 2) avisos.push("La cabeza queda cortada arriba en la foto.");
  if ((yPog - yTop) < mh * 0.25) avisos.push("La cara se ve pequeña en la foto de perfil. Acércate un poco más.");
  return {
    tipo: "perfil", mira: d > 0 ? "derecha" : "izquierda", d, ancho: W, alto: Hh, caja, puntos,
    contorno: fs2.map((x, y) => x === null ? null : { x: ox + x * sx + sx / 2, y: oy + y * sy + sy / 2 }).filter((q, i) => q && i % 2 === 0),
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
