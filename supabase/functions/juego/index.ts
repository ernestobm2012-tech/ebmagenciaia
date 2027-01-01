// Contador del videojuego de Chozas, sin cookies y sin guardar la IP.
//   {a:"visita", r, j, v} -> 204   (j = "clasico" | "creed" | "vice"; v = "nochevieja" | "reyes"; el menú se cuenta con track)
//   {a:"uvas", t}   -> {id}   (alguien ha cogido las 12 uvas en t segundos)
//   {a:"nombre", id, n} -> 204 (nombre que escribe quien las ha cogido)
//   {a:"ranking"}   -> {top:[{id,nombre,segundos}], total}   (público: los 20 más rápidos)
//   {a:"sombra", t, p, x} -> {id}   (las 12 uvas en modo sombra: segundos, puntos y veces pillado)
//   {a:"ranking", m:"sombra"} -> los 20 mejores de esta semana (más puntos y, a igualdad, menos tiempo)
//   {a:"vice", t, p}  -> {id}   (las 12 uvas en coche de Chozas Vice; su ranking: {a:"ranking", m:"vice"}, de la semana)
//   {a:"ranking", s:true}      -> como el primero, pero solo de esta semana (menú de juegos)
//   Reyes (?v=reyes): {a:"reyes"|"reyes-sombra"|"reyes-vice"} como uvas, sombra y vice; su ranking con m igual, de la semana
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|^whatsapp|telegrambot|curl|wget|python|node-fetch|axios|monitor|pingdom|pagespeed/i;

async function hmac(data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: CORS });
  const ok = () => new Response(null, { status: 204, headers: CORS });
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return ok();

  let body: { a?: unknown; r?: unknown; t?: unknown; id?: unknown; n?: unknown; j?: unknown; v?: unknown; m?: unknown; s?: unknown; p?: unknown; x?: unknown } = {};
  try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch { return ok(); }

  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  const ip = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida";
  const visitor = await hmac(`juego|${day}|${ip}|${ua}`);
  const device = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "móvil" : "ordenador";
  const full = async (table: string, max: number) =>
    ((await db.from(table).select("id", { count: "exact", head: true }).eq("day", day).eq("visitor", visitor)).count ?? 0) >= max;

  if (body.a === "ranking") {
    const modo = ["sombra", "vice", "reyes", "reyes-sombra", "reyes-vice"].includes(body.m as string) ? body.m as string : "uvas";
    let q = db.from("juego_records").select("id, nombre, segundos, puntos", { count: "exact" }).eq("modo", modo);
    if (modo !== "uvas" || body.s === true) {
      const lunes = new Date(`${day}T00:00:00Z`);
      lunes.setUTCDate(lunes.getUTCDate() - (lunes.getUTCDay() + 6) % 7);
      q = q.gte("day", lunes.toISOString().slice(0, 10));
    }
    if (modo === "sombra" || modo === "reyes-sombra") q = q.order("puntos", { ascending: false });
    const { data, count } = await q.order("segundos").order("created_at").limit(20);
    return new Response(JSON.stringify({ top: data ?? [], total: count ?? 0 }), { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  if (body.a === "visita") {
    if (await full("juego_visitas", 120)) return ok();
    let referrer: string | null = null;
    if (typeof body.r === "string" && body.r) {
      try {
        const host = new URL(body.r).hostname.replace(/^www\./, "");
        if (host && host !== "ernestobm2012-tech.github.io" && host !== "ebmagenciaia.es") referrer = host.slice(0, 100);
      } catch { /* sin origen */ }
    }
    const juego = ["clasico", "creed", "vice"].includes(body.j as string) ? body.j as string : "clasico";
    const version = body.v === "reyes" ? "reyes" : "nochevieja";
    await db.from("juego_visitas").insert({ day, visitor, referrer, device, juego, version });
  } else if (body.a === "uvas" || body.a === "reyes") {
    const t = Math.round(Number(body.t));
    if (!(t >= 20 && t <= 86400) || await full("juego_records", 20)) return ok();
    const { data } = await db.from("juego_records").insert({ day, visitor, segundos: t, device, modo: body.a }).select("id").single();
    return new Response(JSON.stringify({ id: data?.id }), { headers: { ...CORS, "Content-Type": "application/json" } });
  } else if (body.a === "sombra" || body.a === "reyes-sombra") {
    const t = Math.round(Number(body.t)), p = Number(body.p), x = Math.round(Number(body.x)) || 0;
    if (!(t >= 60 && t <= 86400 && p >= 1200 && p <= 1800 && p % 50 === 0 && x >= 0 && x <= 999) || await full("juego_records", 20)) return ok();
    const { data } = await db.from("juego_records").insert({ day, visitor, segundos: t, device, modo: body.a, puntos: p, pillajes: x }).select("id").single();
    return new Response(JSON.stringify({ id: data?.id }), { headers: { ...CORS, "Content-Type": "application/json" } });
  } else if (body.a === "vice" || body.a === "reyes-vice") {
    const t = Math.round(Number(body.t)), p = Math.round(Number(body.p)) || 0;
    if (!(t >= 60 && t <= 420 && p >= 0 && p <= 20000) || await full("juego_records", 20)) return ok();
    const { data } = await db.from("juego_records").insert({ day, visitor, segundos: t, device, modo: body.a, puntos: p }).select("id").single();
    return new Response(JSON.stringify({ id: data?.id }), { headers: { ...CORS, "Content-Type": "application/json" } });
  } else if (body.a === "nombre" && typeof body.id === "string" && typeof body.n === "string") {
    const nombre = body.n.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 24);
    if (nombre) await db.from("juego_records").update({ nombre }).eq("id", body.id).eq("visitor", visitor);
  }
  return ok();
});
