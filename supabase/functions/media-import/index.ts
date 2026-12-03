// Fotos públicas a la web de un negocio (tabla url_imports, migración 0057).
// POST {job_id} (lo llama el trigger de url_imports). La fila solo se puede crear desde la
// base, así que desde fuera no se puede pedir nada: si el trabajo no está pendiente, no hace
// nada. Solo descarga imágenes del CDN de Instagram/Facebook (o de nuestras webs en GitHub Pages) y las guarda en
// site-media/<client_id>/<name>; si publish, las añade a la galería (site_media).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Item = { url: string; name: string; title?: string; category?: string; sort?: number; publish?: boolean };
// También las webs de los clientes en GitHub Pages (fotos editadas que subimos al repo).
const HOST_OK = /(^|\.)(cdninstagram\.com|fbcdn\.net)$|^ernestobm2012-tech\.github\.io$/i;
const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAX_BYTES = 8 * 1024 * 1024;

async function run(jobId: string) {
  const { data: job } = await db.from("url_imports").update({ status: "working" })
    .eq("id", jobId).eq("status", "pending").select("id, client_id, items").maybeSingle();
  if (!job) return { skipped: "not_pending" };
  const done: string[] = [];
  const failed: Record<string, string> = {};
  for (const item of (job.items ?? []) as Item[]) {
    const name = String(item.name ?? "");
    const type = TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
    if (!type || !/^[\w.-]{1,80}$/.test(name)) { failed[name] = "nombre o tipo no válido"; continue; }
    let url: URL;
    try { url = new URL(String(item.url ?? "")); } catch { failed[name] = "dirección no válida"; continue; }
    if (url.protocol !== "https:" || !HOST_OK.test(url.hostname)) { failed[name] = "dirección no permitida"; continue; }
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) { failed[name] = `descarga ${res.status}`; continue; }
      const got = (res.headers.get("content-type") ?? "").split(";")[0];
      if (!got.startsWith("image/")) { failed[name] = `no es una imagen (${got})`; continue; }
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) { failed[name] = "demasiado grande"; continue; }
      const path = `${job.client_id}/${name}`;
      const { error } = await db.storage.from("site-media").upload(path, bytes, { contentType: got, upsert: true });
      if (error) { failed[name] = error.message; continue; }
      if (item.publish) {
        const { data: exists } = await db.from("site_media").select("id").eq("client_id", job.client_id).eq("storage_path", path).maybeSingle();
        if (!exists) {
          await db.from("site_media").insert({
            client_id: job.client_id, kind: "photo", storage_path: path,
            title: item.title ?? null, category: item.category ?? null, sort: item.sort ?? 0,
          });
        }
      }
      done.push(`${name} (${Math.round(bytes.length / 1024)} KB)`);
    } catch (err) {
      failed[name] = err instanceof Error ? err.message : String(err);
    }
  }
  const result = { done, failed };
  await db.from("url_imports").update({ status: Object.keys(failed).length && !done.length ? "error" : "done", result }).eq("id", job.id);
  return result;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    return json(await run(String(body.job_id ?? "")));
  } catch (err) {
    console.error(err);
    return json({ error: "No se ha podido completar" }, 500);
  }
});
