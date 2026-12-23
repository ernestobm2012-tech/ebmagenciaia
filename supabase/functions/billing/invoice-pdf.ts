// Dibuja la factura en PDF. Recibe la librería pdf-lib como parámetro para poder probarla igual en Node y en Deno.
export interface InvoiceData {
  number: string;
  issueDate: string; // «05/01/2027»
  issuer: { name: string; brand: string; tax_id: string; address: string[]; email: string; web: string; iban: string };
  client: { display_name: string; tax_id: string; address_lines: string[] };
  lines: { concept: string; amount: number }[];
  base: number; vat_pct: number; vat: number; irpf_pct: number; irpf: number; total: number;
  pay_text: string;
  draft?: boolean;
}

export const eur = (x: number) => {
  const [i, d] = Math.abs(x).toFixed(2).split(".");
  return `${x < 0 ? "-" : ""}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${d} \u20AC`;
};

// deno-lint-ignore no-explicit-any
export async function renderInvoice(L: any, d: InvoiceData): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb, degrees } = L;
  const doc = await PDFDocument.create();
  doc.setTitle(`Factura ${d.number}`);
  doc.setAuthor(d.issuer.name);
  const page = doc.addPage([595.28, 841.89]);
  const H = page.getHeight(), W = page.getWidth();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const blue = rgb(0.078, 0.514, 0.863), ink = rgb(0.11, 0.15, 0.2), gray = rgb(0.42, 0.47, 0.53), line = rgb(0.84, 0.87, 0.9);
  const M = 48, R = W - M;
  const y = (top: number) => H - top; // coordenada desde arriba
  const text = (s: string, x: number, top: number, size = 10, font = reg, color = ink) =>
    page.drawText(s, { x, y: y(top), size, font, color });
  const right = (s: string, xr: number, top: number, size = 10, font = reg, color = ink) =>
    text(s, xr - font.widthOfTextAtSize(s, size), top, size, font, color);
  const label = (s: string, x: number, top: number) => {
    let cx = x;
    for (const ch of s.toUpperCase()) { text(ch, cx, top, 7, reg, gray); cx += reg.widthOfTextAtSize(ch, 7) + 0.9; }
  };

  if (d.draft) {
    page.drawText("BORRADOR", { x: 100, y: y(540), size: 78, font: bold, color: rgb(0.91, 0.95, 0.99), rotate: degrees(24) });
  }

  // Cabecera
  text("FACTURA", M, 78, 28, bold, blue);
  text(d.issuer.brand, M, 94, 9, reg, gray);
  right(d.number, R, 62, 15, bold);
  right("N\u00BA", R - bold.widthOfTextAtSize(d.number, 15) - 6, 62, 9, reg, gray);
  const fe = `Fecha: ${d.issueDate}`;
  right(d.issueDate, R, 80, 11, bold);
  right("Fecha:", R - bold.widthOfTextAtSize(d.issueDate, 11) - 5, 80, 9, reg, gray);
  void fe;
  page.drawRectangle({ x: M, y: y(110), width: R - M, height: 2.2, color: blue });

  // Emisor y cliente
  const colX = [M, 312];
  label("Emisor", colX[0], 140); label("Cliente", colX[1], 140);
  const issuerLines = [d.issuer.name, d.issuer.brand, d.issuer.tax_id, ...d.issuer.address, d.issuer.email, d.issuer.web];
  issuerLines.forEach((s, i) => text(s, colX[0], 156 + i * 14, 10, i === 0 ? bold : reg));
  const clientLines = [d.client.display_name, d.client.tax_id, ...d.client.address_lines];
  let ct = 156;
  clientLines.forEach((s, i) => {
    const words = s.split(" "); let cur = "";
    const rows: string[] = [];
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if ((i === 0 ? bold : reg).widthOfTextAtSize(t, 10) > R - colX[1]) { rows.push(cur); cur = w; } else cur = t;
    }
    rows.push(cur);
    for (const r of rows) { text(r, colX[1], ct, 10, i === 0 ? bold : reg); ct += 14; }
  });

  // Conceptos
  let top = 270;
  label("Concepto", M, top); const imp = "IMPORTE";
  { let cx = R; const chars = imp.split("").reverse(); for (const ch of chars) { cx -= reg.widthOfTextAtSize(ch, 7); text(ch, cx, top, 7, reg, gray); cx -= 0.9; } }
  top += 8;
  page.drawRectangle({ x: M, y: y(top), width: R - M, height: 0.7, color: line });
  top += 20;
  for (const l of d.lines) {
    const words = l.concept.split(" "); let cur = ""; const rows: string[] = [];
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (reg.widthOfTextAtSize(t, 10) > 360) { rows.push(cur); cur = w; } else cur = t;
    }
    rows.push(cur);
    rows.forEach((r, i) => text(r, M, top + i * 13, 10));
    right(eur(l.amount), R, top, 10);
    top += rows.length * 13 + 9;
    page.drawRectangle({ x: M, y: y(top - 7), width: R - M, height: 0.5, color: rgb(0.93, 0.95, 0.97) });
    top += 12;
  }

  // Totales
  top += 6;
  const tx = 312;
  const trow = (a: string, b: string, bd = false) => { text(a, tx, top, 10, bd ? bold : reg); right(b, R, top, 10, bd ? bold : reg); top += 18; };
  trow("Base imponible", eur(d.base));
  trow(`IVA ${d.vat_pct} %`, eur(d.vat));
  trow(`Retenci\u00F3n IRPF ${d.irpf_pct} %`, eur(-d.irpf));
  page.drawRectangle({ x: tx, y: y(top - 6), width: R - tx, height: 1.6, color: ink });
  top += 12;
  text("Total a pagar", tx, top, 13, bold); right(eur(d.total), R, top, 13, bold);
  top += 40;

  // Forma de pago
  const boxH = 86;
  page.drawRectangle({ x: M, y: y(top + boxH), width: R - M, height: boxH, color: rgb(0.953, 0.973, 0.992) });
  label("Forma de pago", M + 16, top + 20);
  text(d.pay_text, M + 16, top + 38, 10);
  text("Transferencia al IBAN", M + 16, top + 56, 10);
  text(d.issuer.iban, M + 16 + reg.widthOfTextAtSize("Transferencia al IBAN", 10) + 6, top + 56, 11, bold);
  text("Indica el n\u00FAmero de factura en el concepto.", M + 16, top + 72, 9, reg, gray);
  top += boxH + 24;

  const foot = `Factura sujeta a retenci\u00F3n del ${d.irpf_pct} % de IRPF a ingresar por el cliente en la Agencia Tributaria. Para cualquier duda: ${d.issuer.email}.`;
  const fw = reg.widthOfTextAtSize(foot, 8);
  if (fw > R - M) {
    const cut = foot.lastIndexOf(" ", Math.floor(foot.length * (R - M) / fw));
    text(foot.slice(0, cut), M, top, 8, reg, gray); text(foot.slice(cut + 1), M, top + 11, 8, reg, gray);
  } else text(foot, M, top, 8, reg, gray);

  return await doc.save();
}
