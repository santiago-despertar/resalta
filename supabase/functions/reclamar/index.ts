// Beta 2: someone who started an analysis without an account and then signs in to an account they already had.
// The draft order and its photos move from the temporary (anonymous) user to the signed-in user, and the
// temporary user is deleted. The caller proves both: its own session (Authorization) and the anonymous token.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://resalta.co",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user || user.is_anonymous) return json({ error: "No autorizado" }, 401);
  const body = await req.json().catch(() => ({}));
  const { data: { user: anon } } = await admin.auth.getUser(String(body.token_anonimo ?? ""));
  if (!anon || !anon.is_anonymous) return json({ error: "Sesión temporal no válida" }, 400);
  const id = String(body.order_id ?? "");
  const { data: order } = await admin.from("orders").select("id,status").eq("id", id).eq("user_id", anon.id).maybeSingle();
  if (!order) return json({ error: "Pedido no encontrado" }, 404);

  const bucket = admin.storage.from("fotos");
  const { data: lista } = await bucket.list(`${anon.id}/${order.id}`, { limit: 100 });
  for (const f of lista ?? []) {
    if (!f.metadata) continue;
    const { error } = await bucket.move(`${anon.id}/${order.id}/${f.name}`, `${user.id}/${order.id}/${f.name}`);
    if (error) return json({ error: "No se pudieron mover las fotos" }, 500);
  }
  const { error } = await admin.from("orders").update({ user_id: user.id }).eq("id", order.id);
  if (error) return json({ error: "No se pudo mover el análisis" }, 500);
  await admin.from("orders").delete().eq("user_id", anon.id).eq("status", "borrador");
  await admin.auth.admin.deleteUser(anon.id).catch(() => {});
  return json({ ok: true });
});
