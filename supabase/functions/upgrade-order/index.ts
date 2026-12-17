// One-click upgrade from Plan Esencial to Plan Completo after the first payment.
// Charges a discounted upgrade price to the card saved at checkout. If that is not possible
// (OXXO payment, bank asks for confirmation, card declined) it returns a normal checkout link instead.
import Stripe from "npm:stripe@16.12.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://resalta.co",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Local prices, in the smallest unit Stripe uses for each currency (CLP has no cents). Keep in sync with MONEDAS in assets/js/config.js.
const PRECIOS: Record<string, { soft: number; hard: number; up: number; sub: number }> = {
  MXN: { soft: 149900, hard: 299900, up: 99900, sub: 34900 },
  USD: { soft: 7900, hard: 15900, up: 4900, sub: 1900 },
  EUR: { soft: 6900, hard: 13900, up: 4500, sub: 1600 },
  COP: { soft: 25900000, hard: 51900000, up: 16900000, sub: 5900000 },
  CLP: { soft: 79990, hard: 159990, up: 49990, sub: 18990 },
  PEN: { soft: 27900, hard: 55900, up: 18900, sub: 6500 },
};
// Price levels by onboarding answers: [Esencial, Completo, upgrade to Completo], in each currency's own units
// (pesos, dollars...). Keep in sync with NIVELES and nivelPrecio in assets/js/config.js and the other functions.
const NIVELES: Record<string, Record<string, [number, number, number]>> = {
  MXN: { fijo: [199, 499, 300], bajo: [199, 399, 149], medio: [699, 1299, 449], normal: [1499, 2999, 999], alto: [2499, 4999, 1699] },
  USD: { fijo: [12, 29, 17], bajo: [10, 20, 8], medio: [35, 69, 25], normal: [79, 159, 49], alto: [129, 259, 85] },
  EUR: { fijo: [10, 25, 15], bajo: [9, 19, 7], medio: [29, 59, 22], normal: [69, 139, 45], alto: [119, 239, 79] },
  COP: { fijo: [35000, 85000, 50000], bajo: [35000, 69000, 25000], medio: [119000, 229000, 79000], normal: [259000, 519000, 169000], alto: [429000, 859000, 289000] },
  CLP: { fijo: [10990, 26990, 15990], bajo: [10990, 21990, 7990], medio: [36990, 69990, 23990], normal: [79990, 159990, 49990], alto: [129990, 259990, 84990] },
  PEN: { fijo: [39, 95, 56], bajo: [39, 79, 29], medio: [129, 249, 85], normal: [279, 559, 189], alto: [459, 919, 309] },
};
// Price test (Beta 2): in pesos, half the orders (decided by the order id, so the browser can't pick it) get the
// fixed prices Básico $199 / Completo $499 / upgrade $300; the other half keep the levels. Same rule as varianteDe() in config.js.
// Since Dec 17 2026 every order gets the fixed prices, in every currency (Matías's decision); the levels are no longer used.
const variante = (_id: string) => "fijo";
// Stripe amounts are in cents, except CLP, which has none.
const enStripe = (moneda: string, n: number) => Math.round(n * (moneda === "CLP" ? 1 : 100));
//   bajo:   18 to 21 years old, or the lowest monthly budget
//   alto:   the highest monthly budget, or $30,000 MXN (or the local equivalent) or more for procedures
//   medio:  the second monthly budget option
//   normal: everyone else
// deno-lint-ignore no-explicit-any
function nivelPrecio(a: any): string {
  a = a ?? {};
  const p = String(a.presupuesto ?? "").trim(), pp = String(a.presupuesto_procedimientos ?? "").trim(), edad = Number(a.edad) || 0;
  const DIA2 = ["$500 a $2,000 MXN", "$500 a $2,000", "US$25 a US$100", "25 € a 100 €", "$100.000 a $400.000 COP", "$25.000 a $100.000 CLP", "S/ 100 a S/ 350"];
  const PROC3 = ["$30,000 a $80,000 MXN", "$30,000 a $80,000", "US$1,500 a US$4,000", "1.500 € a 4.000 €", "$6.000.000 a $15.000.000 COP", "$1.500.000 a $4.000.000 CLP", "S/ 5,000 a S/ 15,000"];
  if ((edad >= 18 && edad <= 21) || /^menos/i.test(p)) return "bajo";
  if (/^m[aá]s/i.test(p) || /^m[aá]s/i.test(pp) || PROC3.includes(pp)) return "alto";
  if (DIA2.includes(p)) return "medio";
  return "normal";
}
const monedaDe = (m: unknown) => { const c = String(m ?? "").toUpperCase(); return PRECIOS[c] ? c : "MXN"; };
// Any charged amount expressed in pesos, using the same ratio as the price table. Commissions are always in pesos.
const aPesos = (amount: number | null | undefined, currency: string | null | undefined) => {
  const c = monedaDe(currency); if (!amount) return 0;
  return c === "MXN" ? Math.round(amount / 100) : Math.round(amount * 1499 / PRECIOS[c].soft);
};

// Test accounts (table "testers") pay $10 MXN for everything and get a 1-day free month, so live charges can be tested cheaply.
const PRUEBA_MXN = 1000;
async function esTester(db: any, userId: string) {
  const { data } = await db.from("testers").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "No autorizado" }, 401);

    const { order_id, luego } = await req.json();
    const { data: order } = await userClient.from("orders").select("id,status,tier,stripe_session_id,amount_mxn,answers").eq("id", order_id).single();
    if (!order || !["pagado", "listo"].includes(order.status) || order.tier !== "soft" || !order.stripe_session_id) return json({ error: "Pedido no válido" }, 400);

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id, { expand: ["payment_intent"] });
    const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
    const pi = session.payment_intent as Stripe.PaymentIntent | null;
    const pm = pi && (typeof pi.payment_method === "string" ? pi.payment_method : pi.payment_method?.id);
    // Charged in the same currency as the first payment, at the order's price level (from its saved answers).
    // At the regular level in pesos the UPGRADE_PRICE_MXN secret can override it.
    const moneda = monedaDe(session.currency);
    const nivel = variante(order.id) === "fijo" ? "fijo" : nivelPrecio(order.answers);
    const tester = moneda === "MXN" && await esTester(admin, user.id);
    const diff = tester ? PRUEBA_MXN
      : moneda === "MXN" && nivel === "normal" ? Math.round(Number(Deno.env.get("UPGRADE_PRICE_MXN") ?? "999") * 100)
      : enStripe(moneda, (NIVELES[moneda] ?? NIVELES.MXN)[nivel][2]);
    if (!(diff > 0)) return json({ error: "Mejora no disponible" }, 400);
    const pesos = aPesos(diff, moneda);

    if (customer && pm) {
      try {
        const charge = await stripe.paymentIntents.create({
          amount: diff,
          currency: moneda.toLowerCase(),
          customer,
          payment_method: pm,
          off_session: true,
          confirm: true,
          description: "Resalta: análisis avanzado",
          metadata: { order_id: order.id, user_id: user.id, upgrade: "true" },
        }, { idempotencyKey: `upgrade-${order.id}${tester ? "-t" : ""}` });
        if (charge.status === "succeeded") {
          await admin.from("orders").update({ tier: "hard", amount_mxn: (order.amount_mxn ?? 0) + pesos })
            .eq("id", order.id).eq("tier", "soft");
          // Affiliate commission on the upgrade too (unique per order, so it is never counted twice).
          const { data: o } = await admin.from("orders").select("afiliado_id,user_id").eq("id", order.id).single();
          if (o?.afiliado_id) {
            const { data: a } = await admin.from("afiliados").select("id,comision_pct,activo,user_id").eq("id", o.afiliado_id).single();
            if (a && a.activo && a.user_id !== o.user_id) {
              const venta = pesos;
              await admin.from("comisiones").insert({ afiliado_id: a.id, order_id: order.id, concepto: "mejora", venta_mxn: venta, comision_mxn: Math.round(venta * Number(a.comision_pct) / 100) });
            }
          }
          return json({ ok: true });
        }
      } catch (e) {
        console.error("one-click upgrade failed, sending to checkout", e);
      }
    }

    const site = Deno.env.get("SITE_URL") ?? "https://resalta.co";
    const fallback = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ quantity: 1, price_data: { currency: moneda.toLowerCase(), unit_amount: diff, product_data: { name: "Resalta: análisis avanzado" } } }],
      ...(customer ? { customer } : { customer_email: user.email }),
      client_reference_id: order.id,
      metadata: { order_id: order.id, user_id: user.id, upgrade: "true" },
      locale: "es-419",
      // "luego=sub": they also picked the monthly follow-up, so the thank-you page activates it on return.
      success_url: `${site}/gracias?pedido=${order.id}&mejora=1${luego === "sub" ? "&sub=1" : ""}`,
      cancel_url: `${site}/gracias?pedido=${order.id}`,
    });
    return json({ url: fallback.url });
  } catch (e) {
    console.error(e);
    return json({ error: "No se pudo completar la mejora" }, 500);
  }
});
