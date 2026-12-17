// Deletes temporary (anonymous, no email) users 7 days after their last unpaid analysis: their photos, their
// drafts and the user itself. Unpaid analyses of users with an account: photos and draft after 60 days, or after
// 1 day if the photos were never measured (unfinished).
// Rules decided by Matías on Dec 17 2026. Runs once a day from pg_cron.
// Safe to call by anyone: it only ever deletes what temporales_para_borrar() and borradores_viejos() return.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

Deno.serve(async () => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const bucket = admin.storage.from("fotos");

  // every file under a folder, at any depth
  async function archivos(prefijo: string): Promise<string[]> {
    const out: string[] = [];
    const { data } = await bucket.list(prefijo, { limit: 1000 });
    for (const x of data ?? []) {
      const ruta = `${prefijo}/${x.name}`;
      if (x.id === null || !x.metadata) out.push(...await archivos(ruta)); // a folder
      else out.push(ruta);
    }
    return out;
  }

  const { data: lista, error } = await admin.rpc("temporales_para_borrar", { lim: 200 });
  if (error) { console.error("lista", error); return new Response(JSON.stringify({ error: error.message }), { status: 500 }); }
  let usuarios = 0, fotos = 0;
  for (const { user_id } of lista ?? []) {
    try {
      const rutas = await archivos(user_id);
      for (let i = 0; i < rutas.length; i += 100) {
        const { error: e } = await bucket.remove(rutas.slice(i, i + 100));
        if (e) throw e;
      }
      fotos += rutas.length;
      await admin.from("orders").delete().eq("user_id", user_id).eq("status", "borrador");
      const { error: e2 } = await admin.auth.admin.deleteUser(user_id);
      if (e2) throw e2;
      usuarios++;
    } catch (e) { console.error("borrar", user_id, e); }
  }
  // unpaid analyses of users with an account: photos and draft go after 60 days, the account stays
  let borradores = 0;
  const { data: viejos, error: e3 } = await admin.rpc("borradores_viejos", { lim: 500 });
  if (e3) console.error("borradores", e3);
  for (const { order_id, user_id } of viejos ?? []) {
    try {
      const rutas = await archivos(`${user_id}/${order_id}`);
      for (let i = 0; i < rutas.length; i += 100) {
        const { error: e } = await bucket.remove(rutas.slice(i, i + 100));
        if (e) throw e;
      }
      fotos += rutas.length;
      await admin.from("orders").delete().eq("id", order_id).eq("status", "borrador");
      borradores++;
    } catch (e) { console.error("borrador", order_id, e); }
  }
  console.log(`limpiar-temporales: ${usuarios} usuarios, ${borradores} borradores, ${fotos} fotos`);
  return new Response(JSON.stringify({ usuarios, borradores, fotos }), { headers: { "Content-Type": "application/json" } });
});
