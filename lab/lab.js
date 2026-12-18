// Landmark lab: runs the front and profile engines on test photos and draws every point, so they can be checked by eye.
// Usage (in a resalta.co tab): const m = await import(blobOf(lab.js)); await m.correr({ base, fotos, perfiles })
const cargar = (u) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error("img " + u)); i.src = u; });
export async function modulo(url) {
  // modules loaded from raw GitHub need absolute imports
  let t = await (await fetch(url, { cache: "no-store" })).text();
  t = t.replace(/(["'])\/assets\/js\//g, "$1https://resalta.co/assets/js/");
  return import(URL.createObjectURL(new Blob([t], { type: "text/javascript" })));
}
const IDX = { // front points worth seeing, with labels
  234: "zy", 454: "zy", 58: "go", 288: "go", 172: "go2", 397: "go2", 132: "j", 361: "j", 152: "me", 10: "10", 9: "gl", 168: "n", 2: "sn", 0: "ls", 13: "st", 17: "li",
  33: "", 133: "", 362: "", 263: "", 61: "", 291: "", 64: "al", 294: "al", 98: "", 327: "", 54: "t", 284: "t", 52: "", 282: "", 107: "", 336: "", 70: "", 300: "", 105: "", 334: "", 468: "", 473: "", 148: "", 377: "", 1: "prn", 37: "", 267: "",
};
export function lienzo() {
  let box = document.getElementById("labBox");
  if (!box) { box = document.createElement("div"); box.id = "labBox"; box.style.cssText = "position:fixed;inset:0;z-index:999999;background:#111;overflow:auto;display:flex;flex-wrap:wrap;gap:6px;padding:6px;font:12px monospace;color:#fff"; document.body.appendChild(box); }
  return box;
}
// draws a crop of the image around the given points; pts: [{x,y,c,t}]
export function dibujar(img, pts, titulo, ancho = 380, lineas = []) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const m = Math.max(x1 - x0, y1 - y0) * 0.12; x0 -= m; x1 += m; y0 -= m; y1 += m;
  const k = ancho / (x1 - x0), cv = document.createElement("canvas"); cv.width = ancho; cv.height = Math.round((y1 - y0) * k);
  const g = cv.getContext("2d"); g.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height);
  g.lineWidth = 1; g.strokeStyle = "rgba(0,255,255,.7)";
  for (const [a, b] of lineas) { g.beginPath(); g.moveTo((a.x - x0) * k, (a.y - y0) * k); g.lineTo((b.x - x0) * k, (b.y - y0) * k); g.stroke(); }
  for (const p of pts) { g.fillStyle = p.c || "#f0f"; g.beginPath(); g.arc((p.x - x0) * k, (p.y - y0) * k, p.r || 2.2, 0, 7); g.fill(); if (p.t) { g.fillStyle = "#ff0"; g.font = "10px monospace"; g.fillText(p.t, (p.x - x0) * k + 3, (p.y - y0) * k - 3); } }
  const f = document.createElement("figure"); f.style.cssText = "margin:0;background:#222;padding:4px"; f.appendChild(cv);
  const c = document.createElement("figcaption"); c.textContent = titulo; c.style.cssText = "max-width:" + ancho + "px;white-space:pre-wrap"; f.appendChild(c);
  lienzo().appendChild(f); return cv;
}
export async function frente(M, url, sexo = "hombre", ancho = 380) {
  const img = await cargar(url);
  const t0 = performance.now(); let r;
  try { r = await M.analizar(img, sexo); } catch (e) { dibujar(img, [{ x: 0, y: 0 }, { x: img.naturalWidth, y: img.naturalHeight }], url.split("/").pop() + " ERROR " + e.message, 200); return null; }
  const L = r.puntos;
  const pts = Object.entries(IDX).map(([i, t]) => ({ ...L[i], t, c: t ? "#f0f" : "#0f0" }));
  if (r.Tr) pts.push({ ...r.Tr, t: "Tr", c: "#f80", r: 3 });
  dibujar(img, pts, `${url.split("/").pop()} ${Math.round(performance.now() - t0)}ms ${r.pose ? "pose y" + r.pose.yaw.toFixed(1) + " p" + r.pose.pitch.toFixed(1) + " r" + r.pose.roll.toFixed(1) : ""}\n${(r.avisos || []).join(" | ")}`, ancho);
  return r;
}
export async function perfil(P, url, sexo = "hombre", ancho = 380) {
  const img = await cargar(url);
  const t0 = performance.now(); let r;
  try { r = await P.analizarPerfil(img, sexo); } catch (e) { dibujar(img, [{ x: 0, y: 0 }, { x: img.naturalWidth, y: img.naturalHeight }], url.split("/").pop() + " ERROR " + e.message, 200); return null; }
  const pts = Object.entries(r.puntos).filter(([, p]) => p).map(([k, p]) => ({ ...p, t: k, c: "#f0f", r: 2.5 }));
  dibujar(img, pts, `${url.split("/").pop()} ${Math.round(performance.now() - t0)}ms d=${r.d}`, ancho, r.contorno ? r.contorno.slice(1).map((p, i) => [r.contorno[i], p]) : []);
  return r;
}
