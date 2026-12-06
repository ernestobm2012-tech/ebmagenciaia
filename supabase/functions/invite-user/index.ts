// Alta de un usuario de negocio desde la base (tabla user_invites, migración 0059).
// POST {job_id} (lo llama el trigger). Si la fila no está pendiente, no hace nada.
// Crea el usuario (invitación), le pone rol client + negocio + acceso a todo su negocio,
// lo enlaza con su ficha del equipo y le manda el enlace para elegir contraseña con la marca del negocio.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const PANEL_URL = Deno.env.get("PANEL_URL") ?? "https://ebmagenciaia.es/admin/";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

async function run(jobId: string) {
  const { data: job } = await db.from("user_invites").update({ status: "working" })
    .eq("id", jobId).eq("status", "pending").select("*").maybeSingle();
  if (!job) return { skipped: "not_pending" };
  try {
    const email = String(job.email).trim().toLowerCase();
    const { data: c } = await db.from("clients").select("name").eq("id", job.client_id).maybeSingle();
    const { data: st } = await db.from("site_settings").select("data").eq("client_id", job.client_id).maybeSingle();
    const biz = st?.data?.name || c?.name || "tu negocio";
    const salonPanel = job.panel_url || st?.data?.admin_url || null;

    const { data, error } = await db.auth.admin.generateLink({
      type: "invite", email, options: { redirectTo: PANEL_URL, data: job.full_name ? { full_name: job.full_name } : undefined },
    });
    if (error) throw new Error(/already|registered|exists/i.test(error.message) ? "Ya hay un usuario con ese correo." : error.message);
    const id = data.user.id;
    const { error: pe } = await db.from("profiles").upsert({
      id, email, full_name: job.full_name, role: "client", client_id: job.client_id,
      agenda_scope: "all", team_admin: job.team_admin, modules: null,
    });
    if (pe) throw pe;
    if (job.member_id) await db.from("team_members").update({ profile_id: id }).eq("id", job.member_id);

    const link = data.properties.action_link;
    const key = Deno.env.get("RESEND_API_KEY");
    let emailed = false;
    if (key) {
      const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#3F2E20;max-width:520px">
<h2 style="font-size:20px;margin:0 0 12px">${esc(job.full_name ? `Hola, ${job.full_name}` : "Hola")}</h2>
<p>Ya tienes acceso al panel de <b>${esc(biz)}</b>${job.panel_features ? `: ${esc(job.panel_features)}` : ""}.</p>
<p><b>1.</b> Pulsa el botón y elige tu contraseña:</p>
<p style="margin:18px 0"><a href="${esc(link)}" style="background:#6C2A14;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;display:inline-block">Elegir mi contraseña</a></p>
${salonPanel ? `<p><b>2.</b> Después entra en tu panel con este correo y esa contraseña:<br><a href="${esc(salonPanel)}" style="color:#6C2A14">${esc(salonPanel)}</a></p>
<p style="color:#6b5b4e;font-size:13px">Consejo: ábrelo en el móvil y, en el menú del navegador, elige «Añadir a pantalla de inicio». Te queda como una app.</p>` : ""}
<p style="color:#6b5b4e;font-size:13px">El enlace del botón caduca y solo sirve una vez. Si no lo esperabas, ignora este correo.</p></div>`;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: `${biz} <reservas@ebmagenciaia.es>`, to: [email], subject: `Tu acceso al panel de ${biz}`, html }),
      });
      emailed = res.ok;
      if (!res.ok) console.error(await res.text());
    }
    const result = { user_id: id, emailed };
    await db.from("user_invites").update({ status: "done", result }).eq("id", job.id);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.from("user_invites").update({ status: "error", result: { error: msg } }).eq("id", job.id);
    return { error: msg };
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const body = await req.json().catch(() => ({}));
  return json(await run(String(body.job_id ?? "")));
});
