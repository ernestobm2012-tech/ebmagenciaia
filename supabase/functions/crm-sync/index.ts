// Conexión del panel con el CRM de un cliente (DZZERO → CRM de Grupo Gestyde).
//   ?action=drain  Envía al CRM lo que hay pendiente en crm_outbox (POST /api/ebm/leads), con reintentos durante 24 h.
//   ?action=pull   Pregunta al CRM (GET /api/ebm/clientes/<teléfono>) por los contactos abiertos: si ya es cliente,
//                  lo marca «Cliente» en el panel y lo guarda en Clientes.
// La clave del CRM va en el secreto CRM_API_KEY (cabecera X-Api-Key); nunca en el código ni en la base de datos.
// Solo actúa si crm_connections.enabled es true y sync_since tiene fecha: el resto de contactos nunca se envían.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const KEY = Deno.env.get("CRM_API_KEY") ?? "";
const TIMEOUT_MS = 15_000;
const MAX_AGE_MS = 24 * 3600_000;
const BATCH = 25;
const PULL_BATCH = 40;
const RECHECK_MS = 10 * 60_000;
const WAIT_MIN = [1, 2, 5, 10, 20, 30, 60];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const phoneOf = (t: string | null) => {
  const d = (t ?? "").replace(/\D/g, "");
  if (d.length === 9) return d;
  const m = d.match(/^(?:0034|34)(\d{9})$/);
  return m ? m[1] : null;
};

async function connections() {
  const { data } = await db.from("crm_connections").select("client_id, base_url, sync_since").eq("enabled", true);
  return (data ?? []) as { client_id: string; base_url: string; sync_since: string | null }[];
}

async function crm(base: string, path: string, init: RequestInit = {}) {
  return await fetch(base.replace(/\/+$/, "") + path, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Api-Key": KEY, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function alertOnce(client_id: string, message: string) {
  // Un aviso al registro de errores como mucho cada 6 horas, para que no se acumule en silencio.
  const since = new Date(Date.now() - 6 * 3600_000).toISOString();
  const { data } = await db.from("error_log").select("id").eq("source", "crm-sync").gte("created_at", since).limit(1);
  if (!data?.length) await db.from("error_log").insert({ client_id, source: "crm-sync", message: message.slice(0, 500) });
}

async function drain() {
  if (!KEY) return { error: "CRM_API_KEY sin configurar", sent: 0 };
  const conns = new Map((await connections()).map((c) => [c.client_id, c]));
  if (!conns.size) return { sent: 0 };
  const now = new Date().toISOString();
  const { data: rows } = await db.from("crm_outbox").select("*").eq("status", "pending").lte("next_try_at", now)
    .in("client_id", [...conns.keys()]).order("created_at").limit(BATCH);
  let sent = 0, failed = 0, retried = 0;
  for (const row of rows ?? []) {
    // Reserva la fila para que otra ejecución a la vez no la envíe dos veces.
    const claim = await db.from("crm_outbox").update({ next_try_at: new Date(Date.now() + 2 * 60_000).toISOString() })
      .eq("id", row.id).eq("status", "pending").lte("next_try_at", now).select("id");
    if (!claim.data?.length) continue;
    const conn = conns.get(row.client_id)!;
    const attempts = row.attempts + 1;
    const tooOld = Date.now() - Date.parse(row.created_at) > MAX_AGE_MS;
    let error: string | null = null;
    let final = false;
    try {
      const res = await crm(conn.base_url, "/api/ebm/leads", { method: "POST", body: JSON.stringify(row.payload) });
      if (res.ok) {
        const body = await res.json().catch(() => ({}));
        await db.from("crm_outbox").update({ status: "done", attempts, done_at: new Date().toISOString(), last_error: null }).eq("id", row.id);
        if (body?.crm_id != null) await db.from("leads").update({ crm_id: String(body.crm_id) }).eq("id", row.lead_id);
        sent++;
        continue;
      }
      const text = (await res.text().catch(() => "")).slice(0, 200);
      error = `HTTP ${res.status} ${text}`;
      if (res.status === 400) final = true; // teléfono ausente o no válido: reintentar no arregla nada
    } catch (e) {
      error = `Sin respuesta del CRM: ${(e as Error).message}`;
    }
    if (final || tooOld) {
      await db.from("crm_outbox").update({ status: "failed", attempts, last_error: error }).eq("id", row.id);
      failed++;
      await alertOnce(row.client_id, `CRM: no se pudo enviar un contacto (${error})`);
    } else {
      const wait = WAIT_MIN[Math.min(attempts - 1, WAIT_MIN.length - 1)] * 60_000;
      await db.from("crm_outbox").update({ attempts, last_error: error, next_try_at: new Date(Date.now() + wait).toISOString() }).eq("id", row.id);
      retried++;
      if (attempts >= 4) await alertOnce(row.client_id, `CRM: sigue sin responder tras ${attempts} intentos (${error})`);
    }
  }
  return { sent, retried, failed };
}

async function pull() {
  if (!KEY) return { error: "CRM_API_KEY sin configurar", checked: 0 };
  let checked = 0, customers = 0;
  for (const conn of await connections()) {
    if (!conn.sync_since) continue;
    const recheck = new Date(Date.now() - RECHECK_MS).toISOString();
    const { data: leads } = await db.from("leads")
      .select("id, client_id, kind, name, contact, email, address, town, postal_code, province, status, closed_at")
      .eq("client_id", conn.client_id).eq("crm_is_customer", false).not("status", "in", "(won,lost)")
      .gte("created_at", conn.sync_since).not("contact", "is", null)
      .or(`crm_checked_at.is.null,crm_checked_at.lt.${recheck}`)
      .order("crm_checked_at", { ascending: true, nullsFirst: true }).limit(PULL_BATCH);
    for (const l of leads ?? []) {
      if (l.kind === "averia") { await db.from("leads").update({ crm_checked_at: new Date().toISOString() }).eq("id", l.id); continue; }
      const phone = phoneOf(l.contact);
      if (!phone) { await db.from("leads").update({ crm_checked_at: new Date().toISOString() }).eq("id", l.id); continue; }
      let res: Response;
      try { res = await crm(conn.base_url, `/api/ebm/clientes/${phone}`); }
      catch { continue; }
      if (res.status === 401) { await alertOnce(conn.client_id, "CRM: clave rechazada (401). Hay que revisar CRM_API_KEY."); return { error: "401", checked, customers }; }
      checked++;
      const patch: Record<string, unknown> = { crm_checked_at: new Date().toISOString() };
      if (res.ok) {
        const c = await res.json().catch(() => null);
        if (c?.crm_id != null) patch.crm_id = String(c.crm_id);
        if (c?.is_customer === true) {
          patch.status = "won"; patch.crm_is_customer = true; patch.closed_at = l.closed_at ?? new Date().toISOString();
          await db.from("customers").upsert({
            client_id: l.client_id, phone, name: c.name || l.name || "Cliente", email: c.email || l.email || null,
            address: l.address ?? null, town: c.town || l.town || null, postal_code: l.postal_code ?? null, province: l.province ?? null, lead_id: l.id,
          }, { onConflict: "client_id,phone", ignoreDuplicates: true });
          await db.from("lead_notes").insert({ lead_id: l.id, client_id: l.client_id, author_name: "CRM", body: "El CRM de DZZERO lo marca como cliente.", status_from: l.status, status_to: "won" });
          customers++;
        }
      }
      await db.from("leads").update(patch).eq("id", l.id);
    }
  }
  return { checked, customers };
}

Deno.serve(async (req) => {
  const action = new URL(req.url).searchParams.get("action");
  try {
    if (action === "drain") return json(await drain());
    if (action === "pull") return json(await pull());
    return json({ error: "acción desconocida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
