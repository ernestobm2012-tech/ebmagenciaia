const { chromium } = require('playwright'); const fs = require('fs');
const U = 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'rec', size: { width: 1280, height: 720 } } });
  const T0 = Date.now(); const marks = [];
  const cap = (t) => { marks.push({ t: (Date.now() - T0) / 1000, text: t }); console.log(((Date.now() - T0) / 1000).toFixed(1), t); };
  await ctx.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      const c = document.createElement('div'); c.id = '__cur';
      c.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;pointer-events:none;transition:transform .12s';
      c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#fff" stroke="#24266E" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      document.body.appendChild(c);
      const x = +(sessionStorage.getItem('cx') || 640), y = +(sessionStorage.getItem('cy') || 400); c.style.left = x + 'px'; c.style.top = y + 'px';
      document.addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; sessionStorage.setItem('cx', e.clientX); sessionStorage.setItem('cy', e.clientY); }, true);
      document.addEventListener('mousedown', () => { c.style.transform = 'scale(.8)'; }, true);
      document.addEventListener('mouseup', () => { c.style.transform = ''; }, true);
    });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  let mx = 640, my = 400;
  const move = async (x, y, ms = 700) => { const n = Math.max(8, Math.round(ms / 16)); for (let i = 1; i <= n; i++) { const k = i / n, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; await p.mouse.move(mx + (x - mx) * e, my + (y - my) * e); await p.waitForTimeout(16); } mx = x; my = y; };
  const at = async (sel, ms) => { const el = p.locator(sel).first(); await el.scrollIntoViewIfNeeded(); const bb = await el.boundingBox(); await move(bb.x + bb.width / 2, bb.y + bb.height / 2, ms); return el; };
  const click = async (sel, ms) => { await at(sel, ms); await p.waitForTimeout(150); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); };
  const type = async (sel, txt) => { await click(sel, 500); for (const ch of txt) { await p.keyboard.type(ch); await p.waitForTimeout(55); } };
  const scrollTo = async (y, ms = 1400) => { await p.evaluate(([y, ms]) => new Promise(r => { const s = scrollY, t0 = performance.now(); document.documentElement.style.scrollBehavior = 'auto'; const f = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, s + (y - s) * e); k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }), [y, ms]); };
  const scrollEl = async (sel, off = 70, ms) => { const y = await p.evaluate(([s, o]) => document.querySelector(s).getBoundingClientRect().top + scrollY - o, [sel, off]); await scrollTo(y, ms); };
  const W = ms => p.waitForTimeout(ms);
  const modalScroll = async (y, ms = 1000) => p.evaluate(([y, ms]) => new Promise(r => { const m = document.querySelector('#modal') || document.querySelector('.modal.on, .modal'); const s = m.scrollTop, t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms); m.scrollTop = s + (y - s) * k; k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }), [y, ms]);

  // ---------- WEB ----------
  await p.goto(U + 'index.html'); await p.waitForLoadState('networkidle'); await W(600);
  cap('S01'); await W(3200);
  await move(900, 300, 900); await W(1200);
  cap('S02'); await scrollEl('#sala', 60, 1600); await W(2200); await scrollEl('.amen', 200, 900); await W(2200);
  cap('S03'); await scrollEl('#tarifas', 50, 1400); await W(3400);
  cap('S04'); await scrollEl('#packs', 40, 1400); await at('#packs-grid .pack, #packs-grid > *', 800); await W(3200);
  cap('S05'); await scrollEl('#eventos', 40, 1400); await W(3600);
  cap('S06'); await scrollEl('#galeria', 40, 1400); await W(3200);
  cap('S07'); await scrollEl('#reservar', 30, 1500); await W(1400);
  // elegir un sábado del mes que viene sin evento
  const sat = await p.evaluate(() => { const bs = [...document.querySelectorAll('#cal button[data-date]')].filter(b => new Date(b.dataset.date + 'T00:00:00').getDay() === 6 && !b.classList.contains('evd')); return bs[1]?.dataset.date || bs[0]?.dataset.date; });
  await click(`#cal button[data-date="${sat}"]`, 900); await W(1300);
  cap('S08'); await click('input[name="mode"][value="pack"] + span', 700); await W(1400);
  await modalScroll(260, 900); await W(800);
  await at('#event_type', 500); await p.selectOption('#event_type', { label: 'Cumpleaños' }).catch(() => {});
  await type('#birthday_child', 'Martina, 5 años'); await W(300);
  await type('#full_name', 'Lucía Pérez'); await type('#phone', '612 345 678'); await W(500);
  const email = await p.$('#email'); if (email) await type('#email', 'lucia@ejemplo.com');
  await type('#guests', '30'); await type('#kids', '14');
  await modalScroll(2000, 1200); await W(900);
  await click('label:has(#privacy) span', 500); if (!(await p.isChecked('#privacy'))) await p.check('#privacy');
  await W(400); await click('#submitBtn', 700); await W(800);  cap('S09'); await W(3200);

  // ---------- PANEL ----------
  await p.goto(U + 'admin.html'); await p.waitForTimeout(900);
  cap('S10'); await W(1200);
  await p.evaluate(() => { const r = S.res.filter(x => x.full_name === 'Lucía Pérez').pop(); if (r) toast('Nueva solicitud desde la web · ahora', resTitle(r), fmtD(r.event_date, { weekday: 'long', day: 'numeric', month: 'long' })); });
  await W(3800);
  cap('S11'); await click('#nav a[data-v="reservas"]', 800); await W(1200);
  const rid = await p.evaluate(() => S.res.filter(x => x.full_name === 'Lucía Pérez').pop()?.event_date.slice(0, 7));
  const cur = await p.evaluate(() => today().slice(0, 7)); if (rid && rid !== cur) { await click('[data-month="1"]', 600); await W(900); }
  await click('[data-f="pendientes"]', 600); await W(900);
  const rcId = await p.evaluate(() => S.res.filter(x => x.full_name === 'Lucía Pérez').pop()?.id);
  await click(`[data-res="${rcId}"]`, 800); await W(2200);
  cap('S12'); await modalScroll(560, 1200); await W(1200); await at('#modal a.btn-wa', 600); await W(1600);
  await click('#modal [data-st="confirmada"]', 700); await W(1600);
  p.on('dialog', d => d.accept());
  await p.keyboard.press('Escape'); await W(500);
  cap('S13'); await click('#nav a[data-v="calendario"]', 800); await W(4200);
  cap('S14'); await click('#nav a[data-v="clientes"]', 800); await W(3800);
  cap('S15'); await click('#nav a[data-v="precios"]', 800); await W(1500);
  await scrollEl('[data-pack]', 90, 1200); await W(600);
  const pr = p.locator('[data-pack] input[type="number"]').first();
  await at('[data-pack] input[type="number"]', 600); await pr.click({ clickCount: 3 }); await W(300); for (const ch of '420') { await p.keyboard.type(ch); await W(120); }
  await W(500);
  const sv = p.locator('[data-pack] button', { hasText: /Guardar/ }).first(); const bb = await sv.boundingBox(); if (bb) { await move(bb.x + bb.width / 2, bb.y + bb.height / 2, 600); await sv.click(); }
  await W(2600);
  cap('S16'); await click('#nav a[data-v="eventos"]', 800); await W(3400);
  cap('S17'); await click('#nav a[data-v="cupones"]', 800); await W(3000);
  cap('S18'); await click('#nav a[data-v="contratos"]', 800); await W(2400);
  const sigBtn = p.locator('[data-act="viewsig"]').first(); if (await sigBtn.count()) { await click('[data-act="viewsig"]', 700); await W(2600); await p.keyboard.press('Escape'); await W(400); }
  cap('S19'); await click('#nav a[data-v="facturas"]', 800); await W(2200);
  const ib = p.locator('[data-act="printinv"]').first(); if (await ib.count()) { await click('[data-act="printinv"]', 700); await W(2600); await p.keyboard.press('Escape'); await W(400); }
  cap('S20'); await click('#nav a[data-v="impuestos"]', 800); await W(3200);
  cap('S21'); await click('#nav a[data-v="estadisticas"]', 800); await W(2200); await scrollTo(500, 1600); await W(1800);
  cap('S22'); await click('#nav a[data-v="invitaciones"]', 800); await W(3200);
  cap('END'); await W(500);
  fs.writeFileSync('marks.json', JSON.stringify(marks, null, 1));
  const v = p.video(); await ctx.close(); fs.renameSync(await v.path(), 'rec/raw.webm'); await b.close();
})();
