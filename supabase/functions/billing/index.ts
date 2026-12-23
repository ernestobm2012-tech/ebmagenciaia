// Facturación mensual automática (23/12/2026).
// La llama un cron cada día (08:05 de Madrid en invierno) con la cabecera x-billing-token.
// - Primera factura de cada cliente: el día `first_issue` (05/01/2027, el día siguiente al alta de autónomo).
// - Después: el día 1 de cada mes. Cada una se crea con numeración correlativa, se guarda en Documentos
//   del cliente (tipo factura) y se manda por correo desde administracion@ con copia a Ernesto.
// - Nada sale antes de `first_issue`, ni si `enabled` es false en billing_settings › config.
// Los datos del emisor, los clientes y sus importes están en la base (billing_*), no en el código.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as PDFLib from "npm:pdf-lib@1.17.1";
import { eur, renderInvoice } from "./invoice-pdf.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pad = (n: number, l = 2) => String(n).padStart(l, "0");
const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const madridToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date()); // AAAA-MM-DD
const monthOf = (d: string) => `${d.slice(0, 7)}-01`;
const nextMonth = (p: string) => { const y = +p.slice(0, 4), m = +p.slice(5, 7); return m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`; };
const esDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const yesterdayOf = (d: string) => new Date(Date.parse(d + "T12:00:00Z") - 86400000).toISOString().slice(0, 10);

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function setting(key: string): Promise<Row> {
  const { data } = await db.from("billing_settings").select("value").eq("key", key).maybeSingle();
  if (!data) throw new Error(`Falta billing_settings.${key}`);
  return data.value as Row;
}

const issueDateOf = (period: string, cfg: Row) => (period === cfg.first_period ? cfg.first_issue : period) as string;

function deadlineOf(issue: string, period: string) {
  const day = +issue.slice(8, 10), mes = MESES[+period.slice(5, 7) - 1], y = period.slice(0, 4);
  return day === 1
    ? { pdf: `Pago por transferencia. Debe abonarse entre el 1 y el 5 de ${mes}.`, mail: `Debe abonarse entre el 1 y el 5 de ${mes}` }
    : { pdf: `Pago por transferencia. Esta factura debe ser abonada antes del día ${day + 3} de ${mes} de ${y}.`, mail: `Debe ser abonada antes del día ${day + 3} de ${mes}` };
}

async function linesFor(clientId: string, period: string) {
  const { data } = await db.from("billing_items").select("*").eq("client_id", clientId)
    .lte("from_period", period).order("sort");
  const mes = MESES[+period.slice(5, 7) - 1], y = period.slice(0, 4);
  return (data ?? []).filter((i) => !i.to_period || i.to_period >= period)
    .map((i) => ({ concept: String(i.concept).replaceAll("{mes}", mes).replaceAll("{año}", y), amount: Number(i.amount) }));
}

function totals(lines: { amount: number }[], vatPct: number, irpfPct: number) {
  const base = round2(lines.reduce((s, l) => s + l.amount, 0));
  const vat = round2(base * vatPct / 100), irpf = round2(base * irpfPct / 100);
  return { base, vat, irpf, total: round2(base + vat - irpf) };
}

function emailBody(c: Row, inv: Row, issuer: Row, issue: string) {
  const mes = MESES[+String(inv.period).slice(5, 7) - 1], y = String(inv.period).slice(0, 4);
  const dl = deadlineOf(issue, String(inv.period)).mail;
  const pl = c.plural;
  return `<p>Hola, ${c.greeting}:</p>` +
    `<p>Te adjunto la factura <b>${inv.number}</b>, correspondiente a ${mes} de ${y}. El importe a pagar es de <b>${eur(Number(inv.total))}</b> (${eur(Number(inv.base))} + IVA, con la retención de IRPF del ${Number(inv.irpf_pct)} %).</p>` +
    `<p>${dl}, por transferencia al IBAN <b>${issuer.iban}</b>, poniendo el número de factura en el concepto.</p>` +
    `<p>Si ${pl ? "necesitáis" : "necesitas"} cualquier cosa, ${pl ? "escribidme" : "escríbeme"} a este mismo correo.</p><p>Un saludo.</p>`;
}

const safe = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");

// Renderiza el PDF, lo sube, lo apunta en Documentos y manda el correo. Se puede repetir sin duplicar.
async function finishInvoice(inv: Row, c: Row, clientName: string, issuer: Row, cfg: Row, preview = false) {
  const lines = inv.lines as { concept: string; amount: number }[];
  const issue = String(inv.issue_date);
  const { pdf } = deadlineOf(issue, String(inv.period));
  let docId = inv.document_id as string | null;
  if (!docId) {
    const bytes = await renderInvoice(PDFLib, {
      number: inv.number, issueDate: esDate(issue), issuer: issuer as never,
      client: { display_name: c.display_name, tax_id: c.tax_id, address_lines: c.address_lines },
      lines, base: Number(inv.base), vat_pct: Number(inv.vat_pct), vat: Number(inv.vat),
      irpf_pct: Number(inv.irpf_pct), irpf: Number(inv.irpf), total: Number(inv.total),
      pay_text: pdf, draft: preview,
    });
    const docName = `${preview ? "[prueba-interna] " : ""}Factura ${inv.number} ${clientName}`;
    const path = `${inv.client_id}/${crypto.randomUUID()}-${safe(docName)}.pdf`;
    const up = await db.storage.from("client-docs").upload(path, bytes, { contentType: "application/pdf" });
    if (up.error) throw new Error(`No se pudo guardar el PDF: ${up.error.message}`);
    const { data: doc, error } = await db.from("client_documents")
      .insert({ client_id: inv.client_id, name: docName, kind: "factura", storage_path: path, size_bytes: bytes.length, created_by: null })
      .select("id").single();
    if (error) throw new Error(`No se pudo apuntar el documento: ${error.message}`);
    docId = doc.id;
    if (!preview) await db.from("invoices").update({ document_id: docId }).eq("id", inv.id);
  }
  if (!preview && inv.mail_id) return;
  const to = preview ? [cfg.owner_email] : (c.email_to as string[]);
  const cc = preview ? [] : [...new Set([...(c.email_cc as string[]), cfg.owner_email])];
  const subject = `${preview ? "[PRUEBA] " : ""}Factura ${inv.number} · EBM Agencia IA`;
  const { data: mail, error: mErr } = await db.from("outgoing_mail").insert({
    account: "administracion", mode: "send", to_addr: to, cc_addr: cc, subject,
    body_html: emailBody(c, inv, issuer, issue), document_ids: [docId], client_id: inv.client_id,
  }).select("id").single();
  if (mErr) throw new Error(`No se pudo preparar el correo: ${mErr.message}`);
  if (!preview) await db.from("invoices").update({ mail_id: mail.id }).eq("id", inv.id);
}

async function logError(msg: string, clientId?: string) {
  await db.from("error_log").insert({ source: "billing", message: msg.slice(0, 500), client_id: clientId ?? null });
}

async function run(cfg: Row, issuer: Row) {
  const today = madridToday();
  const out: string[] = [];
  if (!cfg.enabled) return { skipped: "desactivado (billing_settings › config › enabled)" };
  if (today < cfg.first_issue) {
    // Aviso a Ernesto el día antes de la primera tanda.
    if (today === yesterdayOf(cfg.first_issue) && !cfg.reminder_sent) {
      const { data: cl } = await db.from("billing_clients").select("*, clients(name)").eq("active", true).order("invoice_order");
      const items = await Promise.all((cl ?? []).map(async (c) => {
        const t = totals(await linesFor(c.client_id, cfg.first_period), c.vat_pct, c.irpf_pct);
        return `<li>${c.clients?.name ?? c.display_name}: ${eur(t.total)} → ${(c.email_to as string[]).join(", ")}</li>`;
      }));
      await db.from("outgoing_mail").insert({
        account: "administracion", mode: "send", to_addr: [cfg.owner_email],
        subject: "Mañana salen las primeras facturas",
        body_html: `<p>Hola, Ernesto:</p><p>Mañana, ${esDate(cfg.first_issue)}, a primera hora de la mañana salen las primeras facturas, con copia a ti:</p><ul>${items.join("")}</ul><p>Si algo no está listo, para pararlo solo hay que poner <code>enabled</code> en <code>false</code> en <code>billing_settings › config</code> o decírmelo. Si el alta de autónomo no está hecha, no las dejes salir.</p>`,
      });
      await db.from("billing_settings").update({ value: { ...cfg, reminder_sent: true } }).eq("key", "config");
      out.push("aviso enviado");
    }
    return { waiting_until: cfg.first_issue, out };
  }

  const { data: clients } = await db.from("billing_clients").select("*, clients(name)").eq("active", true).order("invoice_order");
  for (const c of clients ?? []) {
    const clientName = c.clients?.name ?? c.display_name;
    try {
      // 1) Retomar facturas a medias (sin PDF o sin correo).
      const { data: open } = await db.from("invoices").select("*").eq("client_id", c.client_id).eq("status", "creada")
        .or("document_id.is.null,mail_id.is.null");
      for (const inv of open ?? []) { await finishInvoice(inv, c, clientName, issuer, cfg); out.push(`retomada ${inv.number}`); }

      // 2) Periodos que toca facturar: desde el primero hasta el mes en curso.
      for (let p = cfg.first_period as string; p <= monthOf(today); p = nextMonth(p)) {
        const issue = issueDateOf(p, cfg);
        if (issue > today) continue;
        const { data: exists } = await db.from("invoices").select("id").eq("client_id", c.client_id).eq("period", p).maybeSingle();
        if (exists) continue;
        // Si llega muy tarde (más de 7 días), no manda nada solo: avisa.
        if (Date.parse(today) - Date.parse(issue) > 7 * 86400000) {
          await logError(`Factura de ${p} de ${clientName} sin hacer y fuera de plazo (${issue}). Revísala a mano.`, c.client_id);
          continue;
        }
        const lines = await linesFor(c.client_id, p);
        if (!lines.length) continue;
        const t = totals(lines, Number(c.vat_pct), Number(c.irpf_pct));
        const year = +issue.slice(0, 4);
        const { data: seq, error: sErr } = await db.rpc("billing_next_seq", { p_year: year });
        if (sErr || typeof seq !== "number") throw new Error(`No se pudo numerar: ${sErr?.message}`);
        const { data: inv, error } = await db.from("invoices").insert({
          number: `${year}-${pad(seq, 4)}`, year, seq, client_id: c.client_id, period: p, issue_date: issue, lines,
          base: t.base, vat_pct: c.vat_pct, vat: t.vat, irpf_pct: c.irpf_pct, irpf: t.irpf, total: t.total,
          pay_text: deadlineOf(issue, p).pdf,
        }).select("*").single();
        if (error) throw new Error(`No se pudo crear la factura: ${error.message}`);
        await finishInvoice(inv, c, clientName, issuer, cfg);
        out.push(`creada ${inv.number} (${clientName}, ${p})`);
      }
    } catch (e) {
      const m = `Facturación de ${clientName}: ${(e as Error).message}`;
      await logError(m, c.client_id); out.push(m);
    }
  }
  return { today, out };
}

// Marca como enviadas (o con error) las facturas cuyo correo ya se ha procesado.
async function reconcile() {
  const { data: pend } = await db.from("invoices").select("id, number, client_id, mail_id").eq("status", "creada").not("mail_id", "is", null);
  for (const inv of pend ?? []) {
    const { data: m } = await db.from("outgoing_mail").select("status, error, processed_at").eq("id", inv.mail_id).maybeSingle();
    if (m?.status === "done") await db.from("invoices").update({ status: "enviada", sent_at: m.processed_at, error: m.error }).eq("id", inv.id);
    else if (m?.status === "error") {
      await db.from("invoices").update({ status: "error", error: m.error }).eq("id", inv.id);
      await logError(`El correo de la factura ${inv.number} falló: ${m.error}`, inv.client_id);
    }
  }
}

// Borra los PDF de prueba de más de un día.
async function cleanup() {
  const limit = new Date(Date.now() - 86400000).toISOString();
  const { data: old } = await db.from("client_documents").select("id, storage_path").like("name", "[prueba-interna] Factura%").lt("created_at", limit);
  for (const d of old ?? []) {
    await db.storage.from("client-docs").remove([d.storage_path]);
    await db.from("client_documents").delete().eq("id", d.id);
  }
}

// Prueba: manda a Ernesto (y solo a él) cómo saldría la factura de un cliente en un mes, con marca «BORRADOR».
async function preview(slug: string, period: string, cfg: Row, issuer: Row) {
  const { data: client } = await db.from("clients").select("id, name").eq("slug", slug).maybeSingle();
  if (!client) throw new Error(`No existe el cliente ${slug}`);
  const { data: c } = await db.from("billing_clients").select("*").eq("client_id", client.id).maybeSingle();
  if (!c) throw new Error(`${slug} no tiene datos de facturación`);
  const lines = await linesFor(client.id, period);
  if (!lines.length) throw new Error(`Sin conceptos para ${period}`);
  const t = totals(lines, Number(c.vat_pct), Number(c.irpf_pct));
  const issue = issueDateOf(period, cfg);
  const inv = {
    number: "PRUEBA", client_id: client.id, period, issue_date: issue, lines, base: t.base, vat_pct: c.vat_pct, vat: t.vat,
    irpf_pct: c.irpf_pct, irpf: t.irpf, total: t.total,
  };
  await finishInvoice(inv, c, client.name, issuer, cfg, true);
  return { ok: true, total: t.total, issue };
}

Deno.serve(async (req) => {
  try {
    const cfg = await setting("config");
    if (!cfg.token || req.headers.get("x-billing-token") !== cfg.token) return json({ error: "forbidden" }, 403);
    const issuer = await setting("issuer");
    const url = new URL(req.url);
    const action = url.searchParams.get("action") ?? "run";
    if (action === "preview") return json(await preview(url.searchParams.get("slug") ?? "", url.searchParams.get("period") ?? "", cfg, issuer));
    if (action === "status") {
      const { data } = await db.from("invoices").select("number, period, status, total, sent_at, error").order("created_at");
      return json({ enabled: cfg.enabled, first_issue: cfg.first_issue, today: madridToday(), invoices: data });
    }
    await reconcile();
    const res = await run(cfg, issuer);
    await cleanup();
    return json(res);
  } catch (e) {
    const m = (e as Error).message ?? String(e);
    await logError(`Facturación: ${m}`);
    return json({ error: m }, 500);
  }
});
