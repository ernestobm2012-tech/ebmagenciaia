// Tarjeta de fidelidad de los negocios con reservas (migración 0058).
//   POST {action:"card", token}    público: datos de la tarjeta para tarjeta.html?t=
//   POST {action:"wallet", token}  público: enlace «Guardar en Google Wallet» (si está configurado)
//   POST {action:"send", card_id}  usuario del panel: manda al cliente el enlace de su tarjeta por correo
//   POST {action:"event", event_id} lo llama el trigger de loyalty_events (una vez por sello):
//        correo a mitad de tarjeta y al completarla, y actualiza la tarjeta de Google Wallet.
// Google Wallet necesita los secretos GOOGLE_WALLET_ISSUER_ID y GOOGLE_WALLET_SA_KEY (JSON de la
// cuenta de servicio del proyecto «EBM Agentes»). Sin ellos, todo lo demás funciona igual.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const db = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const FROM_ADDRESS = "reservas@ebmagenciaia.es";
const ISSUER = Deno.env.get("GOOGLE_WALLET_ISSUER_ID") ?? "";
const SA_RAW = Deno.env.get("GOOGLE_WALLET_SA_KEY") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const first = (n: string) => (n || "").trim().split(/\s+/)[0] || "";
const okEmail = (e: unknown): e is string => typeof e === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const isToken = (t: unknown): t is string => typeof t === "string" && /^[0-9a-f]{24}$/.test(t);
const dateEs = (d: string) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

type Settings = Record<string, any>;
type Biz = { id: string; name: string; slug: string; s: Settings };

async function biz(clientId: string): Promise<Biz | null> {
  const [{ data: c }, { data: st }] = await Promise.all([
    db.from("clients").select("id, name, slug").eq("id", clientId).maybeSingle(),
    db.from("site_settings").select("data").eq("client_id", clientId).maybeSingle(),
  ]);
  return c ? { id: c.id, name: c.name, slug: c.slug, s: (st?.data ?? {}) as Settings } : null;
}
const siteUrl = (b: Biz) => { const u = String(b.s.site_url || ""); return u ? (u.endsWith("/") ? u : `${u}/`) : ""; };
const brand = (b: Biz) => String(b.s.brand_name || b.s.name || b.name);
const loyalty = (b: Biz) => ({ goal: Math.max(2, Number(b.s.loyalty?.goal) || 10), pct: Number(b.s.loyalty?.reward_pct ?? 30), months: Number(b.s.loyalty?.reward_months) || 6 });
const cardUrl = (b: Biz, token: string) => `${siteUrl(b)}tarjeta.html?t=${token}`;
const logoUrl = (b: Biz) => String(b.s.logo_url || (siteUrl(b) ? `${siteUrl(b)}assets/img/logo-512.png` : ""));

async function loadCard(token: string) {
  const { data } = await db.from("loyalty_cards").select("id, client_id, customer_id, token, stamps, rewards, customers(name, email)").eq("token", token).maybeSingle();
  return data as null | { id: string; client_id: string; customer_id: string; token: string; stamps: number; rewards: number; customers: { name: string; email: string | null } | null };
}

// Premios (cupones creados al completar la tarjeta) y si ya se han usado en alguna cita.
async function rewardsOf(cardId: string) {
  const { data: ev } = await db.from("loyalty_events").select("coupon_id, coupons(code, value, valid_until, active)").eq("card_id", cardId).eq("kind", "reward").order("created_at", { ascending: false });
  const list = (ev ?? []).filter((e: any) => e.coupons) as any[];
  const ids = list.map((e) => e.coupon_id);
  const { data: used } = ids.length ? await db.from("calendar_events").select("coupon_id").in("coupon_id", ids) : { data: [] };
  const usedSet = new Set((used ?? []).map((u: any) => u.coupon_id));
  return list.map((e) => ({ code: e.coupons.code, pct: Number(e.coupons.value), valid_until: e.coupons.valid_until, used: usedSet.has(e.coupon_id) || !e.coupons.active }));
}

// ---------- Correo (mismo estilo que citas-mensajes)
function layout(b: Biz, o: { title: string; body: string; button?: { text: string; href: string } }) {
  const ink = b.s.brand_color || "#684C33", bg = b.s.brand_bg || "#F1ECE8", logo = logoUrl(b);
  const contact = [b.s.address, b.s.phone && `Tel. ${String(b.s.phone).replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}`].filter(Boolean).join(" · ");
  return `<!doctype html><html lang="es"><body style="margin:0;background:${bg};padding:24px 12px">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;font-family:Helvetica,Arial,sans-serif;color:#242424">
  <div style="padding:26px 28px 6px;text-align:center">
    ${logo ? `<img src="${esc(logo)}" alt="${esc(brand(b))}" width="96" height="96" style="display:inline-block;border-radius:50%">` : `<div style="font-family:Georgia,serif;font-style:italic;font-size:30px;color:${ink}">${esc(brand(b))}</div>`}
  </div>
  <div style="padding:14px 28px 26px;font-size:15px;line-height:1.6">
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:23px;margin:10px 0 14px;color:#242424">${esc(o.title)}</h1>
    ${o.body}
    ${o.button ? `<p style="text-align:center;margin:26px 0 8px"><a href="${esc(o.button.href)}" style="background:${ink};color:#fff;text-decoration:none;padding:13px 26px;border-radius:999px;display:inline-block;font-size:15px">${esc(o.button.text)}</a></p>` : ""}
  </div>
  <div style="border-top:1px solid #eee;padding:16px 28px;font-size:12px;color:#8a7d75;text-align:center;line-height:1.5">${esc(contact)}</div>
</div></body></html>`;
}
const plain = (html: string) => html.replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, h, t) => `${t.replace(/<[^>]+>/g, "")}: ${h}`)
  .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h1)>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")
  .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();

async function sendMail(b: Biz, customerId: string, kind: string, to: string, subject: string, html: string) {
  const { data: row } = await db.from("message_log").insert({ client_id: b.id, customer_id: customerId, kind, to_email: to }).select("id").single();
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) { if (row) await db.from("message_log").update({ ok: false, error: "Falta RESEND_API_KEY" }).eq("id", row.id); return false; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `${brand(b)} <${FROM_ADDRESS}>`, to: [to], subject, html, text: plain(html), ...(b.s.email ? { reply_to: b.s.email } : {}) }),
  });
  if (!res.ok && row) await db.from("message_log").update({ ok: false, error: (await res.text()).slice(0, 300) }).eq("id", row.id);
  return res.ok;
}

// ---------- Google Wallet
function sa() { try { const k = JSON.parse(SA_RAW); return k.client_email && k.private_key ? k as { client_email: string; private_key: string } : null; } catch { return null; } }
const walletReady = () => !!(ISSUER && sa());
const b64u = (data: Uint8Array | string) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function signJwt(payload: Record<string, unknown>) {
  const key = sa()!;
  const pem = key.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" })), body = b64u(JSON.stringify(payload));
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64u(sig)}`;
}
const idPart = (s: string) => s.replace(/[^\w.-]/g, "_");
const classId = (b: Biz) => `${ISSUER}.${idPart(b.slug)}_fidelidad`;
const objectId = (token: string) => `${ISSUER}.tarjeta_${token}`;

function walletClass(b: Biz) {
  const l = loyalty(b);
  return {
    id: classId(b), issuerName: brand(b), programName: "Tarjeta de fidelidad", reviewStatus: "UNDER_REVIEW",
    programLogo: { sourceUri: { uri: logoUrl(b) }, contentDescription: { defaultValue: { language: "es", value: brand(b) } } },
    hexBackgroundColor: b.s.brand_color || "#6C2A14",
    localizedIssuerName: { defaultValue: { language: "es", value: brand(b) } },
    textModulesData: [{ id: "premio", header: "Premio", body: `Al completar ${l.goal} sellos, ${l.pct} % de descuento en tu siguiente servicio.` }],
  };
}
function walletObject(b: Biz, card: { token: string; stamps: number; customers: { name: string } | null }) {
  const l = loyalty(b), url = cardUrl(b, card.token);
  return {
    id: objectId(card.token), classId: classId(b), state: "ACTIVE",
    accountId: card.token.slice(0, 8).toUpperCase(), accountName: card.customers?.name || "",
    loyaltyPoints: { label: "Sellos", balance: { string: `${card.stamps} de ${l.goal}` } },
    barcode: { type: "QR_CODE", value: url, alternateText: card.token.slice(0, 8).toUpperCase() },
    textModulesData: [{ id: "faltan", header: "Te faltan", body: `${l.goal - card.stamps} sellos para tu premio` }],
    linksModuleData: { uris: [{ uri: url, description: "Ver mi tarjeta", id: "tarjeta" }] },
  };
}
async function walletSaveUrl(b: Biz, card: any) {
  const key = sa()!, origin = siteUrl(b) ? new URL(siteUrl(b)).origin : undefined;
  const jwt = await signJwt({
    iss: key.client_email, aud: "google", typ: "savetowallet", iat: Math.floor(Date.now() / 1000),
    ...(origin ? { origins: [origin] } : {}),
    payload: { loyaltyClasses: [walletClass(b)], loyaltyObjects: [walletObject(b, card)] },
  });
  return `https://pay.google.com/gp/v/save/${jwt}`;
}
async function walletToken() {
  const key = sa()!, now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({ iss: key.client_email, scope: "https://www.googleapis.com/auth/wallet_object.issuer", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const out = await res.json();
  if (!res.ok) throw new Error(`Google: ${out.error_description ?? out.error ?? res.status}`);
  return out.access_token as string;
}
// Si la persona guardó la tarjeta en Wallet, se actualizan los sellos (si no existe, Google da 404 y no pasa nada).
async function walletUpdate(b: Biz, card: any) {
  if (!walletReady()) return;
  const obj = walletObject(b, card), token = await walletToken();
  const res = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject/${encodeURIComponent(obj.id)}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ loyaltyPoints: obj.loyaltyPoints, textModulesData: obj.textModulesData }),
  });
  if (res.ok) await db.from("loyalty_cards").update({ wallet_saved: true }).eq("token", card.token);
}

// ---------- Acciones
async function cardInfo(token: string) {
  const card = await loadCard(token);
  if (!card) return json({ error: "Esta tarjeta no existe" }, 404);
  const b = (await biz(card.client_id))!;
  const l = loyalty(b);
  return json({
    business: { name: brand(b), tagline: b.s.tagline ?? null, logo: logoUrl(b), site: siteUrl(b), address: b.s.address ?? null, phone: b.s.phone ?? null, instagram: b.s.instagram ?? null, color: b.s.brand_color ?? null, bg: b.s.brand_bg ?? null },
    customer: first(card.customers?.name ?? ""), stamps: card.stamps, goal: l.goal, reward_pct: l.pct, reward_months: l.months,
    rewards: await rewardsOf(card.id), code: card.token.slice(0, 8).toUpperCase(), wallet: walletReady(),
  });
}

async function onEvent(eventId: string) {
  const { data: ev } = await db.from("loyalty_events").update({ notified: true }).eq("id", eventId).eq("notified", false)
    .select("id, kind, stamps_after, card_id, coupon_id, coupons(code, value, valid_until)").maybeSingle();
  if (!ev) return { skipped: true };
  const { data: card } = await db.from("loyalty_cards").select("id, client_id, customer_id, token, stamps, customers(name, email)").eq("id", ev.card_id).maybeSingle() as any;
  if (!card) return { skipped: "no_card" };
  const b = (await biz(card.client_id))!;
  const l = loyalty(b), url = cardUrl(b, card.token), name = first(card.customers?.name ?? "");
  const email = card.customers?.email;
  let mailed = false;
  if (okEmail(email) && b.s.loyalty?.emails !== false) {
    if (ev.kind === "stamp" && ev.stamps_after === Math.floor(l.goal / 2) && ev.stamps_after < l.goal) {
      const left = l.goal - ev.stamps_after;
      mailed = await sendMail(b, card.customer_id, "loyalty_half", email, `Ya vas por la mitad de tu tarjeta · ${brand(b)}`, layout(b, {
        title: `${name ? `${name}, ya` : "Ya"} vas por la mitad`,
        body: `<p>Llevas ${ev.stamps_after} sellos en tu tarjeta de fidelidad de ${esc(brand(b))}. Te quedan <b>${left}</b> para tu premio: un <b>${l.pct} % de descuento</b> en tu siguiente servicio.</p><p>Gracias por confiar en nosotros.</p>`,
        button: { text: "Ver mi tarjeta", href: url },
      }));
    } else if (ev.kind === "reward" && (ev as any).coupons) {
      const c = (ev as any).coupons;
      mailed = await sendMail(b, card.customer_id, "loyalty_reward", email, `¡Has completado tu tarjeta! · ${brand(b)}`, layout(b, {
        title: `${name ? `¡Enhorabuena, ${name}!` : "¡Enhorabuena!"} Tarjeta completa`,
        body: `<p>Has completado los ${l.goal} sellos de tu tarjeta de fidelidad. Tu premio es un <b>${Number(c.value)} % de descuento</b> en tu próximo servicio.</p>
<p style="text-align:center;margin:22px 0"><span style="display:inline-block;border:2px dashed #b9a99a;border-radius:10px;padding:12px 22px;font-size:22px;letter-spacing:.12em;font-weight:bold">${esc(c.code)}</span></p>
<p>Enséñalo en el salón o escríbelo al reservar en la web. Es válido hasta el ${esc(dateEs(c.valid_until))}. Tu tarjeta vuelve a empezar desde cero.</p>`,
        button: siteUrl(b) ? { text: "Reservar mi cita", href: `${siteUrl(b)}#reservar` } : { text: "Ver mi tarjeta", href: url },
      }));
    }
  }
  let wallet = "";
  try { await walletUpdate(b, card); } catch (e) { wallet = e instanceof Error ? e.message : String(e); }
  return { mailed, wallet: wallet || (walletReady() ? "ok" : "sin configurar") };
}

async function sendCard(req: Request, cardId: string) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt || !ANON) return json({ error: "Inicia sesión" }, 401);
  const user = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
  // Con la sesión de la persona: si no es de ese negocio, RLS no deja ver la tarjeta.
  const { data: card } = await user.from("loyalty_cards").select("id, client_id, customer_id, token, stamps, customers(name, email)").eq("id", cardId).maybeSingle() as any;
  if (!card) return json({ error: "Tarjeta no encontrada" }, 404);
  const email = card.customers?.email;
  if (!okEmail(email)) return json({ error: "Este cliente no tiene correo" }, 400);
  const b = (await biz(card.client_id))!, l = loyalty(b), name = first(card.customers?.name ?? "");
  const ok = await sendMail(b, card.customer_id, "loyalty_card", email, `Tu tarjeta de fidelidad · ${brand(b)}`, layout(b, {
    title: `${name ? `${name}, aquí` : "Aquí"} tienes tu tarjeta`,
    body: `<p>Con cada visita a ${esc(brand(b))} sumas un sello. Al llegar a <b>${l.goal}</b> te regalamos un <b>${l.pct} % de descuento</b> en tu siguiente servicio.</p><p>Llevas <b>${card.stamps}</b> ${card.stamps === 1 ? "sello" : "sellos"}. Guárdala en el móvil y enseña el código QR cuando vengas.</p>`,
    button: { text: "Abrir mi tarjeta", href: cardUrl(b, card.token) },
  }));
  return ok ? json({ ok: true }) : json({ error: "No se ha podido enviar el correo" }, 502);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "card") return isToken(body.token) ? await cardInfo(body.token) : json({ error: "Enlace no válido" }, 400);
    if (body.action === "wallet") {
      if (!isToken(body.token)) return json({ error: "Enlace no válido" }, 400);
      if (!walletReady()) return json({ error: "Google Wallet todavía no está activado" }, 501);
      const card = await loadCard(body.token);
      if (!card) return json({ error: "Esta tarjeta no existe" }, 404);
      const b = (await biz(card.client_id))!;
      return json({ url: await walletSaveUrl(b, card) });
    }
    if (body.action === "send") return await sendCard(req, String(body.card_id ?? ""));
    if (body.action === "event") return json(await onEvent(String(body.event_id ?? "")));
    return json({ error: "Acción no válida" }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "No se ha podido completar" }, 500);
  }
});
