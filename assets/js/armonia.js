// Resalta Beta 2: the harmony pillar, following Matías's spec ("Instrucciones para Claude Code", Dec 16 2026).
// 66 measurements (33 front, 33 profile) with ideal ranges per sex taken from FaceIQ, the score curve
// 10 / (1 + (u / A)^B) with u = distance outside the ideal / K, and simple averages per view.
// Ranges and the curve live in DATOS so they can be tuned without touching the formulas.
// Measurements that a normal photo can't give (ears, gonion, Frankfort plane...) come back as null:
// they are shown as "no se pudo medir" and don't count in any average.

export const CURVA = { A: 0.30, B: 2.5 };

// [id, vista, nombre, nombre técnico, unidad, ideal hombre, ideal mujer, K, defecto]
const T = [
  ["cejas_ancho", "frente", "Largo de cejas contra ancho de cara", "Brow Length to Face Width Ratio", "", [0.69, 0.76], [0.65, 0.72], 0.36, "Cejas cortas"],
  ["puente_nariz", "frente", "Ancho de nariz contra puente nasal", "Nose Bridge to Nose Width", "", [2.06, 2.14], [2.16, 2.24], 0.9, "Puente nasal muy angosto"],
  ["inclinacion_cejas", "frente", "Inclinación de cejas", "Eyebrow Tilt", "°", [6.5, 11], [10.5, 15], 20.5, "Cejas muy hacia arriba"],
  ["tercio_inferior_pct", "frente", "Tercio inferior", "Lower Third", "%", [33.9, 37], [30, 33.1], 7.7, "Tercio inferior largo"],
  ["separacion_ojos_pct", "frente", "Separación de ojos", "Eye Separation Ratio", "%", [45.7, 46.8], [46.4, 47.5], 8.3, "Ojos juntos"],
  ["ojo_aspecto", "frente", "Ancho contra alto del ojo", "Eye Aspect Ratio", "", [3, 3.5], [2.8, 3.3], 1.48, "Ojos muy redondos"],
  ["arco_cupido", "frente", "Profundidad del arco de Cupido", "Cupid's Bow Depth", " mm", [2.3, 4], [2.3, 4], 4.45, "Arco de Cupido poco marcado"],
  ["menton_filtrum", "frente", "Mentón contra filtrum", "Chin to Philtrum Ratio", "", [2.15, 2.45], [2.1, 2.4], 1.37, "Mentón largo o filtrum corto"],
  ["tercio_medio_pct", "frente", "Tercio medio", "Middle Third", "%", [31.4, 33.4], [32.4, 34.4], 9.2, "Tercio medio corto"],
  ["altura_pomulos", "frente", "Altura de pómulos", "Cheekbone Height", "%", [83, 100], [84, 101], 33.5, "Pómulos a media altura"],
  ["labios_proporcion", "frente", "Labio inferior contra superior", "Lower Lip to Upper Lip Ratio", "", [1.55, 1.85], [1.55, 1.85], 2.09, "Labios desproporcionados"],
  ["orejas_angulo", "frente", "Ángulo de las orejas", "Ear Protrusion Angle", "°", [10, 11.5], [10, 11.5], 22.3, "Orejas salidas"],
  ["boca_nariz", "frente", "Ancho de boca contra nariz", "Mouth Width to Nose Width Ratio", "", [1.42, 1.5], [1.52, 1.6], 0.34, "Boca angosta para la nariz"],
  ["comisuras", "frente", "Posición de las comisuras", "Mouth Corner Position", " mm", [0, 4], [0, 4], 12.94, "Comisuras caídas"],
  ["cejas_altura", "frente", "Altura de cejas sobre los ojos", "Eyebrow Low Setedness", "", [0, 0.45], [0.45, 0.9], 2.36, "Cejas altas"],
  ["tercio_inferior_prop", "frente", "Proporción del tercio inferior", "Lower Third Proportion", "%", [31, 33.5], [31.6, 34.1], 4.8, "Labio superior largo o corto"],
  ["intercantal_nariz", "frente", "Distancia entre ojos contra nariz", "Intercanthal-Nasal Width Ratio", "", [1.04, 1.16], [0.94, 1.06], 0.57, "Nariz ancha para la distancia entre ojos"],
  ["cuello_ancho", "frente", "Ancho de cuello", "Neck Width", "%", [92, 98], [74, 80], 25.8, "Cuello delgado"],
  ["mandibula_pendiente", "frente", "Pendiente de la mandíbula", "Jaw Slope", "°", [140, 142.5], [142, 144.5], 24.5, "Mandíbula muy inclinada"],
  ["tercio_superior_pct", "frente", "Tercio superior", "Top Third", "%", [30, 32], [31, 33], 10.2, "Frente alta o baja"],
  ["fwhr", "frente", "Ancho contra alto de la cara", "Face Width to Height Ratio", "", [1.96, 2], [1.94, 1.98], 0.41, "Cara alargada"],
  ["fwhr_total", "frente", "Alto total contra ancho", "Total Facial Width to Height Ratio", "", [1.34, 1.37], [1.32, 1.35], 0.27, "Cara larga o corta"],
  ["tercio_medio_prop", "frente", "Proporción del tercio medio", "Midface Ratio", "", [0.97, 1], [1.04, 1.07], 0.35, "Tercio medio largo"],
  ["sienes", "frente", "Ancho de sienes", "Bitemporal Width", "%", [86.5, 92.5], [80.5, 86.5], 18.2, "Sienes angostas"],
  ["un_ojo", "frente", "Un ojo de distancia", "One Eye Apart Test", "", [0.95, 1], [0.98, 1.03], 0.38, "Ojos juntos o separados"],
  ["inclinacion_ojos", "frente", "Inclinación de los ojos", "Lateral Canthal Tilt", "°", [6, 7.7], [6.8, 8.5], 10.3, "Ojos caídos"],
  ["punta_nariz", "frente", "Posición de la punta nasal", "Nose Tip Position", " mm", [0, 3], [0, 3], 5.32, "Punta nasal desviada"],
  ["alar", "frente", "Ángulo alar", "Ipsilateral Alar Angle", "°", [86.5, 92.5], [87.5, 93.5], 16.3, "Nariz ancha"],
  ["alar_mandibula", "frente", "Diferencia entre ángulo alar y mandibular", "Deviation of IAA & JFA", "°", [0, 2.5], [0, 2.5], 22.2, "Nariz y mandíbula sin armonía"],
  ["pupilas_boca", "frente", "Ancho de boca contra distancia de pupilas", "Interpupillary-Mouth Width Ratio", "", [0.83, 0.87], [0.75, 0.79], 0.41, "Boca angosta"],
  ["mandibula_frontal", "frente", "Ángulo frontal de la mandíbula", "Jaw Frontal Angle", "°", [86.5, 92.5], [87.5, 93.5], 31.7, "Mandíbula angosta o muy ancha"],
  ["bigonial", "frente", "Ancho de mandíbula", "Bigonial Width", "%", [87.5, 91.5], [84, 88], 18.9, "Mandíbula angosta"],
  ["orejas_salidas", "frente", "Orejas salidas", "Ear Protrusion Ratio", "%", [8, 12], [8, 12], 16, "Orejas salidas"],

  ["cervicomentoniano", "perfil", "Ángulo cervicomentoniano", "Submental Cervical Angle", "°", [94, 120], [94, 120], 38, "Cuello poco definido"],
  ["rotacion_punta", "perfil", "Rotación de la punta nasal", "Nose Tip Rotation Angle", "°", [11.5, 21.5], [20.5, 30.5], 26.6, "Punta nasal caída"],
  ["frankfort_punta", "perfil", "Ángulo Frankfort a punta nasal", "Frankfort-tip Angle", "°", [32, 38], [40, 46], 26.4, "Punta nasal caída"],
  ["holdaway", "perfil", "Línea H de Holdaway", "Holdaway H Line", " mm", [-0.2, 1.2], [-0.5, 0.9], 8.59, "Labios salidos o hundidos"],
  ["burstone_inf", "perfil", "Labio inferior a línea de Burstone", "Lower Lip Burstone Line", " mm", [-3.2, -0.8], [-3.9, -1.5], 5.27, "Labio inferior salido o hundido"],
  ["proyeccion_medio", "perfil", "Proyección del tercio medio", "Interior Midface Projection Angle", "°", [53, 60], [53, 60], 21.2, "Tercio medio plano"],
  ["sline_inf", "perfil", "Labio inferior a línea S", "Lower Lip S-Line Position", " mm", [-0.4, 1.4], [-1.1, 0.7], 6.79, "Labio inferior salido o hundido"],
  ["vector_orbitario", "perfil", "Vector orbitario", "Orbital Vector", " mm", [1, 10], [1, 10], 11.33, "Ojos hundidos"],
  ["proyeccion_nasal", "perfil", "Proyección nasal", "Nasal Projection", "", [0.58, 0.65], [0.55, 0.62], 0.42, "Nariz muy proyectada o corta"],
  ["nariz_ancho_alto", "perfil", "Ancho contra alto de la nariz", "Nasal W to H Ratio", "", [0.67, 0.83], [0.75, 0.91], 0.58, "Nariz desproporcionada"],
  ["ceja_osea", "perfil", "Inclinación de la ceja ósea", "Browridge Inclination Angle", "°", [15, 22], [13, 20], 15.7, "Ceja ósea poco marcada"],
  ["nasofrontal", "perfil", "Ángulo nasofrontal", "Nasofrontal Angle", "°", [116, 128], [139, 151], 41, "Entrecejo sin transición"],
  ["frente_inclinacion", "perfil", "Inclinación de la frente", "Upper Forehead Slope", "°", [0, 2], [7, 9], 13.3, "Frente inclinada"],
  ["convexidad_nasion", "perfil", "Convexidad facial (nasion)", "Facial Convexity (Nasion)", "°", [163, 166], [161, 164], 29.4, "Perfil convexo o cóncavo"],
  ["goniaco", "perfil", "Ángulo goníaco", "Gonial Angle", "°", [115, 121], [118, 124], 22.7, "Mandíbula abierta"],
  ["sline_sup", "perfil", "Labio superior a línea S", "Upper Lip S-Line Position", " mm", [-0.4, 1.4], [-1.1, 0.7], 6.79, "Labio superior salido o hundido"],
  ["gonion_boca", "perfil", "Gonion a línea de la boca", "Gonion to Mouth Line", " mm", [15, 45], [15, 45], 19.95, "Mandíbula alta"],
  ["profundidad_anterior", "perfil", "Profundidad facial anterior", "Anterior Facial Depth", "°", [64.5, 67.5], [64.5, 67.5], 32.4, "Cara poco proyectada"],
  ["eline_inf", "perfil", "Labio inferior a línea E", "Lower Lip E-Line Position", " mm", [1.1, 4.4], [0.4, 3.7], 7.84, "Labio inferior salido o hundido"],
  ["profundidad_alto", "perfil", "Profundidad contra alto de la cara", "Facial Depth to Height Ratio", "", [1.3, 1.44], [1.3, 1.44], 0.34, "Cara poco profunda"],
  ["retrusion_frankfort", "perfil", "Retrusión respecto al plano de Frankfort", "Recession Relative to Frankfort Plane", " mm", [1.5, 15], [1.5, 15], 25.58, "Mentón hacia atrás"],
  ["convexidad_glabela", "perfil", "Convexidad facial (glabela)", "Facial Convexity (Glabella)", "°", [170, 175], [168, 173], 17.7, "Perfil convexo o cóncavo"],
  ["convexidad_total", "perfil", "Convexidad facial total", "Total Facial Convexity", "°", [140, 147], [141, 148], 21.9, "Perfil convexo o cóncavo"],
  ["angulo_z", "perfil", "Ángulo Z", "Z Angle", "°", [78, 82], [76, 80], 23.8, "Mentón hacia atrás o labios salidos"],
  ["punta_angulo", "perfil", "Ángulo de la punta nasal", "Nasal Tip Angle", "°", [128.5, 138.5], [126.5, 136.5], 25.3, "Punta nasal poco definida"],
  ["nasolabial", "perfil", "Ángulo nasolabial", "Nasolabial Angle", "°", [97, 114], [101, 118], 37, "Punta nasal caída o respingada"],
  ["nasofacial", "perfil", "Ángulo nasofacial", "Nasofacial Angle", "°", [31, 35], [31, 35], 14.1, "Nariz muy o poco proyectada"],
  ["nasomentoniano", "perfil", "Ángulo nasomentoniano", "Nasomental Angle", "°", [126, 131], [126, 131], 21.7, "Mentón o nariz fuera de balance"],
  ["eline_sup", "perfil", "Labio superior a línea E", "Upper Lip E-Line Position", " mm", [1.2, 5.8], [0.5, 5.1], 7.76, "Labio superior salido o hundido"],
  ["burstone_sup", "perfil", "Labio superior a línea de Burstone", "Upper Lip Burstone Line", " mm", [-5.2, -1.8], [-5.8, -2.4], 5.74, "Labio superior salido o hundido"],
  ["mentolabial", "perfil", "Ángulo mentolabial", "Mentolabial Angle", "°", [111, 127], [116, 132], 54.9, "Surco del mentón marcado"],
  ["plano_mandibular", "perfil", "Ángulo del plano mandibular", "Mandibular Plane Angle", "°", [15, 22], [16, 23], 20.7, "Mandíbula inclinada"],
  ["rama_cuerpo", "perfil", "Rama contra cuerpo de la mandíbula", "Ramus to Mandible Ratio", "", [0.62, 0.75], [0.55, 0.68], 0.82, "Rama mandibular corta"],
];
export const DATOS = T.map(([id, vista, nombre, tecnico, unidad, h, m, K, defecto]) => ({ id, vista, nombre, tecnico, unidad, ideal: { hombre: h, mujer: m }, K, defecto }));
const POR_ID = Object.fromEntries(DATOS.map(d => [d.id, d]));

// ---------- the score curve
export function puntaje(v, lo, hi, K, curva = CURVA) {
  if (v == null || !isFinite(v)) return null;
  const d = v < lo ? lo - v : v > hi ? v - hi : 0;
  if (d === 0) return 10;
  const u = d / K;
  return 10 / (1 + Math.pow(u / curva.A, curva.B));
}
export const etiqueta = (p) => p >= 9 ? "Excepcional" : p >= 8 ? "Muy buena" : p >= 7 ? "Buena" : p >= 6 ? "Arriba del promedio" : p >= 4.5 ? "Promedio" : p >= 3 ? "Abajo del promedio" : "Baja";
export const severidad = (p) => p == null || p >= 7 ? null : p >= 5 ? "leve" : p >= 3 ? "moderado" : "severo";

// Percentile against a normal curve per pillar (starting values from the spec, to be recalculated with real data).
export const POBLACION = { armonia: [7.0, 1.0], angularidad: [5.0, 1.5], dimorfismo: [5.5, 1.5], rasgos: [6.5, 1.2], general: [6.0, 1.0] };
function normal(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
export function percentil(v, pilar = "armonia") {
  const [m, s] = POBLACION[pilar] || POBLACION.armonia;
  const arriba = 1 - normal((v - m) / s); // share of people above
  const top = Math.max(0.1, Math.min(99.9, arriba * 100));
  return { top: top < 1 ? +top.toFixed(1) : Math.round(top), uno_de: top <= 50 ? +(100 / top).toFixed(top < 10 ? 0 : 1) : null };
}

// ---------- geometry
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const deg = (r) => r * 180 / Math.PI;
function angleAt(v, a, b) { let x = Math.abs(deg(Math.atan2(a.y - v.y, a.x - v.x) - Math.atan2(b.y - v.y, b.x - v.x))); return x > 180 ? 360 - x : x; }
// signed distance of p from the line a-b; positive on the side given by `lado`
function aLinea(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y; return ((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.hypot(dx, dy); }

// ---------- front: MediaPipe Face Landmarker (478 points, with iris)
export const VERSION_FRENTE = 2;
// How each measure changes with the head turned (per degree of yaw, either side) and raised (per degree of pitch),
// fitted on 276 photos of 24 people, each against their own other photos. Only the measures where taking it out
// made the same person's photos agree better (checked on people left out of the fit) are corrected.
const PITCH_0 = 2.8;
const POSE = { cejas_ancho: [0.00046, -0.0011], inclinacion_cejas: [0.064, 0.34], tercio_inferior_pct: [0.024, -0.25], ojo_aspecto: [-0.021, 0.012],
  comisuras: [-0.12, 0.38], mandibula_pendiente: [-0.38, -0.4], mandibula_frontal: [-0.78, -0.51], sienes: [-0.077, 0.1], menton_filtrum: [-0.012, 0],
  tercio_medio_prop: [-0.0076, -0.0066] };
// What a clear expression or a turned head bends too much to measure: left out instead of scored wrong.
const NO_MIDE = [
  [x => x.gestos && x.gestos.sonrisa > 0.4, ["pupilas_boca", "boca_nariz", "comisuras", "labios_proporcion", "tercio_inferior_prop", "arco_cupido"]],
  [x => x.gestos && x.gestos.boca > 0.12, ["labios_proporcion", "tercio_inferior_prop", "menton_filtrum", "tercio_inferior_pct", "arco_cupido"]],
  [x => x.gestos && x.gestos.parpadeo > 0.5, ["ojo_aspecto", "un_ojo"]],
  [x => x.gestos && x.gestos.cejas > 0.4, ["cejas_altura", "inclinacion_cejas"]],
  [x => x.pose && Math.abs(x.pose.yaw) > 15, ["punta_nariz", "mandibula_frontal", "fwhr_total", "mandibula_pendiente", "tercio_medio_prop", "fwhr", "separacion_ojos_pct", "bigonial"]],
  [x => x.pose && Math.abs(x.pose.pitch - PITCH_0) > 13, ["tercio_inferior_pct", "inclinacion_cejas", "comisuras", "inclinacion_ojos", "arco_cupido", "tercio_medio_pct", "tercio_superior_pct"]],
];
// extra: { Tr: hairline point, cuello: neck width in px } from the segmentation, when found.
export function medirFrente(L, sexo, extra = {}) {
  const P = i => L[i];
  let pL = P(468), pR = P(473); if (pL.x > pR.x) [pL, pR] = [pR, pL];
  const ipd = dist(pL, pR), ux = (pR.x - pL.x) / ipd, uy = (pR.y - pL.y) / ipd;
  let vx = -uy, vy = ux; if ((P(152).x - P(9).x) * vx + (P(152).y - P(9).y) * vy < 0) { vx = -vx; vy = -vy; }
  const H = (a, b) => Math.abs((b.x - a.x) * ux + (b.y - a.y) * uy);   // horizontal in the face frame
  const V = (a, b) => (b.x - a.x) * vx + (b.y - a.y) * vy;             // vertical, positive downwards
  const ang = (a, b) => deg(Math.atan2(-V(a, b), H(a, b)));           // angle above the eye line, a to b
  const iris = (dist(P(469), P(471)) + dist(P(474), P(476))) / 2;
  const mm = 11.7 / iris;
  // landmark pairs calibrated on studio model photos so ideal faces land in FaceIQ's ideal ranges (Dec 2026)
  const zy = H(P(234), P(454)), gon = H(P(58), P(288)), tem = H(P(54), P(284));
  const nasion = P(168), glab = P(9), subn = P(2), ment = P(152), lsup = P(0), stom = P(13), linf = P(17);
  const browMid = mid(P(52), P(282)); // lower edge of the brows: the line between the upper and middle thirds
  // the hairline is only used when it is believable: hair over the forehead puts it far too low
  let Tr = extra.Tr || null;
  if (Tr) { const sup = V(Tr, mid(P(52), P(282))) / V(Tr, ment); if (!(sup > 0.26 && sup < 0.38)) Tr = null; }
  const altoTotal = Tr ? V(Tr, ment) : null;
  const ojoW = (dist(P(33), P(133)) + dist(P(362), P(263))) / 2;
  const ojoH = (dist(P(159), P(145)) + dist(P(386), P(374))) / 2;
  const nariz = H(P(64), P(294)), narizBase = H(P(98), P(327)), boca = H(P(61), P(291));
  const ojoAncho = (dist(P(130), P(243)) + dist(P(359), P(463))) / 2;
  const puente = H(P(188), P(412));
  const ceja = (a, b) => dist(P(a), P(b));
  const lado = (i, j) => (i + j) / 2;
  const v = {
    cejas_ancho: (ceja(107, 70) + ceja(336, 300)) / tem,
    puente_nariz: nariz / puente,
    inclinacion_cejas: lado(ang(P(107), P(105)), ang(P(336), P(334))),
    tercio_inferior_pct: altoTotal ? 100 * V(subn, ment) / altoTotal : null,
    separacion_ojos_pct: 100 * ipd / zy,
    ojo_aspecto: ojoW / ojoH,
    arco_cupido: mm * V(mid(P(37), P(267)), lsup),
    menton_filtrum: V(linf, ment) / V(subn, lsup),
    tercio_medio_pct: altoTotal ? 100 * V(browMid, subn) / altoTotal : null,
    altura_pomulos: null, // no landmark gives the cheekbone apex reliably; left out instead of biased
    labios_proporcion: V(stom, linf) / V(lsup, stom),
    orejas_angulo: null,
    boca_nariz: boca / nariz,
    comisuras: mm * V(mid(P(61), P(291)), stom),
    cejas_altura: lado(V(P(52), P(159)), V(P(282), P(386))) / ojoW,
    tercio_inferior_prop: 100 * V(subn, stom) / V(subn, ment),
    intercantal_nariz: H(P(133), P(362)) / narizBase,
    cuello_ancho: null, // collars and beards make the neck edge unreliable in a normal photo
    mandibula_pendiente: 180 - lado(Math.abs(ang(P(172), ment)), Math.abs(ang(ment, P(397)))),
    tercio_superior_pct: altoTotal ? 100 * V(Tr, browMid) / altoTotal : null,
    fwhr: zy / V(nasion, lsup),
    fwhr_total: altoTotal ? altoTotal / zy : null,
    tercio_medio_prop: ipd / V(mid(pL, pR), lsup),
    sienes: 100 * tem / zy,
    un_ojo: H(P(133), P(362)) / ojoAncho,
    inclinacion_ojos: lado(ang(P(133), P(33)), ang(P(362), P(263))),
    // the nose tip moves sideways about 0.95 mm per degree the head is turned
    punta_nariz: Math.abs(mm * ((P(1).x - mid(pL, pR).x) * ux + (P(1).y - mid(pL, pR).y) * uy) - (extra.pose ? 0.945 * extra.pose.yaw : 0)),
    alar: null,
    alar_mandibula: null,
    pupilas_boca: boca / ipd,
    mandibula_frontal: angleAt(ment, P(132), P(361)),
    bigonial: 100 * gon / zy,
    orejas_salidas: null,
  };
  if (extra.pose) for (const [id, [cy, cp]] of Object.entries(POSE)) if (v[id] != null) v[id] -= cy * Math.abs(extra.pose.yaw) + cp * (extra.pose.pitch - PITCH_0);
  for (const [si, ids] of NO_MIDE) if (si(extra)) ids.forEach(id => { v[id] = null; });
  return lista("frente", v, sexo);
}

// ---------- profile: points read from the silhouette (perfil.js). d = 1 when the face looks right.
// The silhouette has no ear, gonion or orbit, so the measurements built on those come back as null.
// How far the head leans in the photo, in degrees, read from the points themselves (brow to nose base and nasion to
// chin against an average face). A few degrees are mostly left
// alone, because that much can be the person's own profile; a clear tilt is taken out almost whole.
export function giroCabeza(P, d) {
  const lean = (a, b) => deg(Math.atan2(d * (b.x - a.x), b.y - a.y)), v = ((lean(P.G, P.Sn) - 5.2) + (lean(P.N, P.Pog) - 4.6)) / 2;
  return v ** 3 / (v * v + 36);
}
// the same points with the head upright, so what is measured against a vertical doesn't change with the photo
export function enderezar(P, d) {
  const g = (giroCabeza(P, d) * d * Math.PI) / 180, co = Math.cos(g), se = Math.sin(g), o = P.Sn;
  const gira = s => q => q && { x: o.x + (q.x - o.x) * co - s * (q.y - o.y) * se, y: o.y + s * (q.x - o.x) * se + (q.y - o.y) * co };
  return { puntos: Object.fromEntries(Object.entries(P).map(([k, q]) => [k, gira(1)(q)])), volver: gira(-1) };
}

// The version of the profile measurements. Analyses saved with an older one are measured again when they are opened.
export const VERSION_PERFIL = 2;
// which points each measurement needs, to leave out what depends on one that could not be seen (behind glasses, a hand...)
const USA = { holdaway: "Ls Li", burstone_inf: "Li", sline_inf: "Li", eline_inf: "Li", mentolabial: "Li B", burstone_sup: "Ls", sline_sup: "Ls", eline_sup: "Ls", nasolabial: "Ls",
  angulo_z: "Ls Li", ceja_osea: "G", convexidad_glabela: "G", convexidad_total: "G", nasofacial: "G N", convexidad_nasion: "N", nasomentoniano: "N" };
// the same saved values against today's ranges, for a photo that can't be measured again
export function recalificarPerfil(perfil, sexo) {
  return lista("perfil", Object.fromEntries((perfil || []).map(m => [m.id, m.valor])), sexo);
}

export function medirPerfilPuntos(P0, d, sexo, ocultos = []) {
  const Pt = enderezar(P0, d).puntos;
  const { G, N, Prn, Cm, Sn, Ls, Li, B, Pog, Me, C, Ne, Tr } = Pt;
  const mm = (sexo === "mujer" ? 115 : 125) / Math.abs(Me.y - N.y);
  const detras = (p, a, b) => { // mm behind the line a-b (towards the back of the head); negative = in front
    const s = aLinea(p, a, b); const ref = aLinea({ x: a.x + d * 100, y: (a.y + b.y) / 2 }, a, b);
    return mm * (Math.sign(ref) === Math.sign(s) ? -Math.abs(s) : Math.abs(s));
  };
  const vertical = (a, b) => deg(Math.atan2(d * (b.x - a.x), a.y - b.y)); // lean of a->b (b above a) forward from vertical
  const sMid = mid(Prn, Sn); // Steiner's S line starts halfway between the nose tip and the base of the nose
  const labioMas = (d * (Ls.x - Li.x) > 0) ? Ls : Li;
  const v = {
    cervicomentoniano: C && Ne ? angleAt(C, Me, Ne) : null,
    rotacion_punta: deg(Math.atan2(Sn.y - Cm.y, d * (Cm.x - Sn.x))),
    frankfort_punta: null,
    holdaway: detras(Li, Pog, Ls),
    burstone_inf: detras(Li, Sn, Pog),
    proyeccion_medio: null,
    sline_inf: detras(Li, sMid, Pog),
    vector_orbitario: null,
    proyeccion_nasal: null,
    nariz_ancho_alto: null,
    ceja_osea: Tr ? -vertical(G, mid(G, Tr)) : null, // how far the lower forehead leans back from the brow
    nasofrontal: null, // the silhouette's nasion is too shallow to compare with FaceIQ's range
    frente_inclinacion: null, // FaceIQ's reference line for this one is unclear; left out instead of guessed
    convexidad_nasion: angleAt(Sn, N, Pog),
    goniaco: null,
    sline_sup: detras(Ls, sMid, Pog),
    gonion_boca: null,
    profundidad_anterior: null,
    eline_inf: detras(Li, Prn, Pog),
    profundidad_alto: null,
    retrusion_frankfort: null,
    convexidad_glabela: angleAt(Sn, G, Pog),
    convexidad_total: angleAt(Prn, G, Pog),
    angulo_z: deg(Math.atan2(Math.abs(labioMas.y - Pog.y), d * (labioMas.x - Pog.x))),
    punta_angulo: null,
    nasolabial: angleAt(Sn, Cm, Ls),
    nasofacial: Math.abs(deg(Math.atan2(d * (Prn.x - N.x), Prn.y - N.y)) - deg(Math.atan2(d * (Pog.x - G.x), Pog.y - G.y))),
    nasomentoniano: angleAt(Prn, N, Pog),
    eline_sup: detras(Ls, Prn, Pog),
    burstone_sup: detras(Ls, Sn, Pog),
    mentolabial: angleAt(B, Li, Pog),
    plano_mandibular: null,
    rama_cuerpo: null,
  };
  if (ocultos.length) for (const id in USA) if (USA[id].split(" ").some(k => ocultos.includes(k))) v[id] = null;
  return lista("perfil", v, sexo);
}

function lista(vista, v, sexo) {
  const sx = sexo === "mujer" ? "mujer" : "hombre";
  return DATOS.filter(d => d.vista === vista).map(d => {
    const val = v[d.id];
    const ok = val != null && isFinite(val);
    const [lo, hi] = d.ideal[sx];
    const p = ok ? puntaje(val, lo, hi, d.K) : null;
    return { id: d.id, vista, nombre: d.nombre, tecnico: d.tecnico, unidad: d.unidad, valor: ok ? +val.toFixed(d.unidad === "°" ? 1 : 2) : null,
      ideal: [lo, hi], escala: [lo - d.K, hi + d.K], puntaje: p == null ? null : +p.toFixed(2), defecto: severidad(p) ? d.defecto : null, severidad: severidad(p) };
  });
}

// Pillar score: simple average of the measured ones (Reglas de calificación).
export function resumenArmonia(frente, perfil) {
  const prom = xs => { const ok = xs.filter(x => x.puntaje != null); return ok.length ? ok.reduce((s, x) => s + x.puntaje, 0) / ok.length : null; };
  const f = frente ? prom(frente) : null, p = perfil ? prom(perfil) : null;
  const a = f != null && p != null ? (f + p) / 2 : (f ?? p);
  const r1 = x => x == null ? null : Math.round(x * 10) / 10;
  return {
    frente: r1(f), perfil: r1(p), armonia: r1(a),
    medidas_frente: frente ? frente.filter(x => x.puntaje != null).length : 0,
    medidas_perfil: perfil ? perfil.filter(x => x.puntaje != null).length : 0,
    etiqueta: a == null ? null : etiqueta(a), percentil: a == null ? null : percentil(a, "armonia"),
    percentil_frente: f == null ? null : percentil(f, "armonia"),
  };
}
export { POR_ID };
