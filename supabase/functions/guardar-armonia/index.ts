// Saves the harmony measurements (medidas.beta2) the panel computes in the browser for an analysis that does not
// have them yet, so the list, the panel and Resalta GPT all show the same numbers. The account cannot write a paid
// order itself, so it goes through here: only the owner, only beta2, only a sane size.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://resalta.co",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const VERSION_PERFIL = 2, VERSION_FRENTE = 2; // same as in assets/js/armonia.js

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "No autorizado" }, 401);
    const body = await req.json().catch(() => ({}));
    const b2 = body.beta2;
    const ok = b2 && typeof b2 === "object" && Array.isArray(b2.frente) && b2.frente.length > 5 && b2.frente.length < 80
      && (b2.perfil == null || (Array.isArray(b2.perfil) && b2.perfil.length < 80)) && b2.resumen && typeof b2.resumen === "object"
      && JSON.stringify(b2).length < 120000;
    if (!ok) return json({ error: "datos" }, 400);
    // the user's own order (RLS on the user's client)
    const { data: order } = await userClient.from("orders").select("id,medidas").eq("id", String(body.order_id || "")).maybeSingle();
    if (!order || !order.medidas) return json({ error: "Pedido no válido" }, 400);
    // Fills what is missing. An analysis that already has its numbers keeps them, except the parts measured with an older
    // version of the detector (vf for the front, vp for the profile) or never measured: only those parts and the summary change.
    const antes = order.medidas.beta2;
    let nuevo = b2;
    if (antes) {
      nuevo = { ...antes };
      let cambia = false;
      if (b2.vp === VERSION_PERFIL && Array.isArray(b2.perfil) && !(Array.isArray(antes.perfil) && (antes.vp ?? 1) >= VERSION_PERFIL)) {
        Object.assign(nuevo, { perfil: b2.perfil, pp: b2.pp ?? null, vp: VERSION_PERFIL }); cambia = true;
      }
      if (b2.vf === VERSION_FRENTE && (antes.vf ?? 1) < VERSION_FRENTE) {
        for (const k of ["frente", "puntos", "ancho", "alto", "Tr", "pose", "gestos"]) nuevo[k] = b2[k] ?? null;
        nuevo.vf = VERSION_FRENTE; cambia = true;
      }
      if (!cambia) return json({ ok: true, ya: true });
      nuevo.resumen = b2.resumen;
    }
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error } = await admin.from("orders").update({ medidas: { ...order.medidas, beta2: nuevo } }).eq("id", order.id);
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: "No se pudo guardar" }, 500);
  }
});
