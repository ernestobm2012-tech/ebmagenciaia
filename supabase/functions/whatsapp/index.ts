// Agente de IA en WhatsApp (Cloud API de Meta). Mismo cerebro que el chat de la web (función `chat`).
//   GET  ?hub.mode=subscribe (Meta)       -> verificación del webhook
//   POST (con firma X-Hub-Signature-256)  -> mensaje nuevo: lo contesta
// Secretos: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET (secreto de la app de Meta),
//           WHATSAPP_TOKEN (token de acceso permanente de un usuario del sistema).
// Cada número está en `whatsapp_numbers` (phone_number_id -> cliente).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// deno-lint-ignore no-explicit-any
declare const EdgeRuntime: any;

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SUPABASE_URL, SERVICE_KEY);
const VERIFY_TOKEN = Deno.env.get("WHATSAPP_VERIFY_TOKEN") ?? "";
const APP_SECRET = Deno.env.get("WHATSAPP_APP_SECRET") ?? "";
const WA_TOKEN = Deno.env.get("WHATSAPP_TOKEN") ?? "";
const GRAPH = "https://graph.facebook.com/v22.0";
const CONVERSATION_HOURS = 12;
const MAX_TEXT = 3500;   // WhatsApp admite 4096 caracteres
const MAX_INPUT = 2000;

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}
function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function logError(message: string, clientId: string | null = null) {
  await db.from("error_log").insert({ client_id: clientId, source: "whatsapp", message: message.slice(0, 1000) });
}
async function visitorId(numberId: string, from: string) {
  const h = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`whatsapp:${numberId}:${from}`))).slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
function chunks(text: string) {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > MAX_TEXT) {
    let cut = rest.lastIndexOf("\n", MAX_TEXT);
    if (cut < MAX_TEXT / 2) cut = rest.lastIndexOf(". ", MAX_TEXT) + 1;
    if (cut < MAX_TEXT / 2) cut = MAX_TEXT;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

const GREETING = /^[\s¡!¿?.,]*(hola+|buenas|buenos d[ií]as|buenas tardes|buenas noches|hey|ey|buen d[ií]a|hello|hi)[\s¡!¿?.,]*$/i;
function madridGreeting(): string {
  const h = Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Madrid" }).format(new Date()));
  return h >= 6 && h < 14 ? "Buenos días" : h >= 14 && h < 21 ? "Buenas tardes" : "Buenas noches";
}
// El saludo del panel (agents.welcome_message) es el mismo que enseña el chat de la web.
async function welcomeText(slug: string): Promise<string | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
    body: JSON.stringify({ client: slug, action: "welcome" }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.welcome !== "string" || !data.welcome.trim()) return null;
  const g = madridGreeting();
  return data.welcome.replace(/\{saludo_min\}/gi, g.toLowerCase()).replace(/\{saludo\}/gi, g).trim();
}
// Marca el mensaje como leído y enseña «escribiendo…» mientras Laura piensa (no bloquea si falla).
async function typing(num: { phone_number_id: string }, messageId: string) {
  try {
    await fetch(`${GRAPH}/${num.phone_number_id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${WA_TOKEN}` },
      body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: messageId, typing_indicator: { type: "text" } }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch { /* solo es un detalle visual */ }
}

type Num = { id: string; client_id: string; phone_number_id: string; auto_reply: boolean; is_test?: boolean };

async function sendText(num: Num, to: string, text: string) {
  for (const part of chunks(text)) {
    const res = await fetch(`${GRAPH}/${num.phone_number_id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${WA_TOKEN}` },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: part } }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = `WhatsApp respondió ${res.status}: ${JSON.stringify(data).slice(0, 300)}`;
      await logError(message, num.client_id);
      await db.from("whatsapp_numbers").update({ last_error: message.slice(0, 300) }).eq("id", num.id);
      throw new Error(message);
    }
  }
}

// deno-lint-ignore no-explicit-any
async function handleMessage(num: Num, msg: any) {
  if (!msg?.id || !msg.from) return;
  // Meta repite avisos: cada mensaje se procesa una sola vez.
  const { error: dup } = await db.from("social_events").insert({ mid: String(msg.id) });
  if (dup) return;
  if (!num.auto_reply) return;
  const from = String(msg.from);
  const vid = await visitorId(num.phone_number_id, from);

  const { data: last } = await db.from("conversations").select("id, handed_off, last_message_at")
    .eq("client_id", num.client_id).eq("channel", "whatsapp").eq("visitor_id", vid)
    .order("last_message_at", { ascending: false }).limit(1).maybeSingle();
  const recent = last && Date.now() - new Date(last.last_message_at).getTime() < CONVERSATION_HOURS * 3_600_000;
  if (recent && last.handed_off) return;

  const text = msg.type === "text" && typeof msg.text?.body === "string" ? msg.text.body.trim() : "";
  if (!text) {
    await sendText(num, from, "Por aquí solo puedo leer mensajes de texto. ¿Me lo cuentas por escrito?");
    return;
  }
  const { data: client } = await db.from("clients").select("slug").eq("id", num.client_id).maybeSingle();
  if (!client) return;
  void typing(num, String(msg.id));
  // Solo en números de prueba: «prueba», «prueba 1»… empieza de cero (conversación y saludo nuevos).
  if (num.is_test && /^prueba\b/i.test(text)) {
    await db.from("conversations").update({ last_message_at: new Date(Date.now() - 24 * 3_600_000).toISOString() })
      .eq("client_id", num.client_id).eq("channel", "whatsapp").eq("visitor_id", vid);
    await db.from("social_events").delete().like("mid", `welcome:${vid}:%`);
    await sendText(num, from, `Hecho, empezamos de cero (${text.slice(0, 40)}). Escríbeme como lo haría un cliente.`);
    return;
  }
  // Si solo saluda al empezar, contesta el saludo del panel (una vez cada 12 h), igual que el chat de la web.
  if (!recent && GREETING.test(text)) {
    const bucket = Math.floor(Date.now() / (CONVERSATION_HOURS * 3_600_000));
    const { error: seen } = await db.from("social_events").insert({ mid: `welcome:${vid}:${bucket}` });
    if (!seen) {
      const welcome = await welcomeText(client.slug);
      if (welcome) { await sendText(num, from, welcome); return; }
    }
  }
  const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
    body: JSON.stringify({
      client: client.slug, visitor_id: vid, message: text.slice(0, MAX_INPUT),
      ...(recent ? { conversation_id: last!.id } : {}),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.reply) {
    await logError(`chat respondió ${res.status}: ${JSON.stringify(data).slice(0, 300)}`, num.client_id);
    return;
  }
  if (data.conversation_id) await db.from("conversations").update({ channel: "whatsapp" }).eq("id", data.conversation_id).eq("channel", "web");
  await sendText(num, from, data.reply);
  await db.from("whatsapp_numbers").update({ last_error: null }).eq("id", num.id).not("last_error", "is", null);
}

async function webhook(req: Request) {
  const raw = await req.text();
  const signature = (req.headers.get("x-hub-signature-256") ?? "").replace(/^sha256=/, "");
  if (!APP_SECRET || !signature || !sameString(signature, await hmac(APP_SECRET, raw))) {
    return new Response("Forbidden", { status: 403 });
  }
  // deno-lint-ignore no-explicit-any
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }
  // Rastro de diagnóstico: qué tipo de aviso llega (sin contenido de mensajes).
  try {
    const kinds = (payload.entry ?? []).flatMap((e: any) => (e.changes ?? []).map((c: any) =>
      `${c.field}:${Array.isArray(c.value?.messages) ? "messages" : Array.isArray(c.value?.statuses) ? "statuses" : "otro"}:${c.value?.metadata?.phone_number_id ?? "?"}`));
    await db.from("error_log").insert({ source: "whatsapp-debug", message: `aviso recibido ${kinds.join(", ")}`.slice(0, 300) });
  } catch { /* no bloquea */ }
  const work = (async () => {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const pid = String(value.metadata?.phone_number_id ?? "");
        if (!pid || !Array.isArray(value.messages)) continue; // estados de entrega, etc.
        const { data: num } = await db.from("whatsapp_numbers")
          .select("id, client_id, phone_number_id, auto_reply, is_test").eq("phone_number_id", pid).maybeSingle();
        if (!num) continue;
        for (const msg of value.messages) {
          try { await handleMessage(num as Num, msg); }
          catch (err) { await logError(`mensaje: ${err instanceof Error ? err.message : err}`, num.client_id); }
        }
      }
    }
  })();
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(work);
  else await work;
  return new Response("EVENT_RECEIVED", { status: 200 });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  try {
    if (req.method === "GET") {
      if (VERIFY_TOKEN && url.searchParams.get("hub.mode") === "subscribe" &&
          sameString(url.searchParams.get("hub.verify_token") ?? "", VERIFY_TOKEN)) {
        return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
      }
      return new Response("WhatsApp · EBM", { status: url.searchParams.has("hub.mode") ? 403 : 200 });
    }
    if (req.method === "POST" && url.searchParams.get("action")) {
      // Herramienta de administración: solo con una clave temporal guardada en app_assets (solo service_role).
      const { data: gate } = await db.from("app_assets").select("value").eq("key", "wa_admin").maybeSingle();
      const sent = req.headers.get("x-admin") ?? "";
      if (!gate?.value || !sameString(sent, String(gate.value))) return new Response("Forbidden", { status: 403 });
      const waba = url.searchParams.get("waba") ?? "";
      const method = url.searchParams.get("action") === "subscribe" ? "POST" : "GET";
      const r = await fetch(`${GRAPH}/${waba}/subscribed_apps`, { method, headers: { Authorization: `Bearer ${WA_TOKEN}` } });
      return new Response(await r.text(), { status: 200 });
    }
    if (req.method === "POST") return await webhook(req);
    return new Response("Método no permitido", { status: 405 });
  } catch (err) {
    await logError(`webhook: ${err instanceof Error ? err.message : err}`);
    return new Response("error", { status: 500 });
  }
});
