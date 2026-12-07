// Supabase de mentira para la maqueta de Érase una vez (todo son datos de ejemplo, nada sale a internet).
(function () {
  const uid = () => 'x' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const T0 = new Date(); T0.setHours(0, 0, 0, 0);
  const day = n => { const d = new Date(T0); d.setDate(d.getDate() + n); return ymd(d); };
  const ago = (n, h = 10) => { const d = new Date(T0); d.setDate(d.getDate() - n); d.setHours(h, 12); return d.toISOString(); };

  const P = (g, l, h, p, s) => ({ id: `pl-${g}-${s}`, day_group: g, label: l, hours_range: h, price: p, sort_order: s, active: true });
  const plans = [
    P('lunes_jueves', 'Tarde', '17:00 - 21:00', 90, 1), P('lunes_jueves', 'Día completo', '12:00 - 21:00', 150, 2),
    P('viernes_visperas', 'Tarde', '17:00 - 22:00', 130, 1), P('viernes_visperas', 'Día completo', '12:00 - 22:00', 190, 2),
    P('finde_festivos', 'Mañana', '11:00 - 15:00', 140, 1), P('finde_festivos', 'Tarde', '16:30 - 21:30', 170, 2), P('finde_festivos', 'Día completo', '11:00 - 21:30', 240, 3),
  ];
  const packs = [
    { id: 'pk-1', name: 'Pack Érase una vez', subtitle: 'Nosotros lo preparamos todo', price: 390, tag: 'El más pedido', sort_order: 1, active: true,
      options: [{ title: '', items: ['Sala en exclusiva 4 horas', 'Decoración temática a elegir (arco de globos y photocall)', 'Merienda: perritos calientes y palomitas', 'Cajitas de cumpleaños individuales', 'Bebida para peques', 'Invitación digital'] }] },
    { id: 'pk-2', name: 'Pack Decoración', subtitle: 'Tu temática favorita, de principio a fin', price: 290, tag: null, sort_order: 2, active: true,
      options: [{ title: '', items: ['Sala en exclusiva 4 horas', 'Decoración temática: Patrulla Canina, Granja, Dinosaurios, K-pop…', 'Arco de globos y mesa dulce montada', 'Invitación digital'] }] },
    { id: 'pk-3', name: 'Pack Merienda', subtitle: 'Saltar, jugar… y a recargar energía', price: 240, tag: null, sort_order: 3, active: true,
      options: [{ title: '', items: ['Sala en exclusiva 4 horas', 'Perritos calientes recién hechos', 'Máquina de palomitas', 'Bebida para peques', 'Invitación digital'] }] },
  ];
  const events = [
    { id: 'ev-1', title: 'Show de Spiderman', event_date: day(13), start_time: '17:00:00', end_time: '19:30:00', price_adult: 18, price_companion: 8, includes: 'Show con Spiderman, fotos con el superhéroe, parque de bolas, merienda y regalito.', image_path: null, active: true, capacity: 30, created_at: ago(6) },
    { id: 'ev-2', title: 'Fiesta de fin de año peque', event_date: day(23), start_time: '12:00:00', end_time: '14:30:00', price_adult: 15, price_companion: 6, includes: 'Campanadas con gominolas, discoteca con luces, palomitas y photocall de fin de año.', image_path: null, active: true, capacity: 30, created_at: ago(4) },
  ];
  const types = ['Cumpleaños', 'Baby shower', 'Revelación de sexo', 'Bautizo', 'Comunión', 'Cumpleaños adultos', 'Reunión familiar', 'Otro'].map((n, i) => ({ id: 't' + i, name: n, image_path: null, sort_order: i + 1 }));

  const names = [['Laura Gómez', 'Sofía', 'Cumpleaños'], ['Javier Martín', 'Diego', 'Cumpleaños'], ['Cristina Ruiz', null, 'Baby shower'], ['Raquel Sanz', 'Alejandro', 'Cumpleaños'], ['Marta Díaz', 'Ydaira', 'Cumpleaños'],
    ['Sergio López', 'Lucas', 'Cumpleaños'], ['Nerea Fernández', null, 'Revelación de sexo'], ['Ana Belén Moreno', 'Carmen', 'Cumpleaños adultos'], ['David Navarro', 'Hugo', 'Cumpleaños'], ['Patricia Romero', 'Vega', 'Bautizo'],
    ['Iván Torres', 'Leo', 'Cumpleaños'], ['Rocío Vázquez', 'Martina', 'Cumpleaños'], ['Alberto Jiménez', null, 'Reunión familiar'], ['Lorena Castillo', 'Daniela', 'Comunión'], ['Rubén Ortega', 'Mateo', 'Cumpleaños'],
    ['Silvia Molina', 'Valeria', 'Cumpleaños'], ['Óscar Delgado', 'Pablo', 'Cumpleaños'], ['Beatriz Herrera', null, 'Baby shower'], ['Elena Prieto', 'Noa', 'Cumpleaños'], ['Carlos Rubio', 'Bruno', 'Cumpleaños'],
    ['Laura Gómez', 'Sofía', 'Cumpleaños'], ['Javier Martín', 'Diego', 'Cumpleaños']];
  const offs = [-62, -55, -48, -41, -34, -30, -27, -20, -13, -9, -6, -2, 3, 5, 6, 12, 13, 19, 20, 26, 33, 40];
  const res = names.map(([n, b, t], i) => {
    const date = day(offs[i]); const dow = new Date(date + 'T00:00:00').getDay();
    const g = dow === 0 || dow === 6 ? 'finde_festivos' : dow === 5 ? 'viernes_visperas' : 'lunes_jueves';
    const pl = plans.filter(p => p.day_group === g)[i % 2 ? 1 : 0] || plans[0];
    const [s, e] = pl.hours_range.split(' - ');
    const pack = i % 3 === 0 ? packs[i % 9 === 0 ? 0 : (i % 2 ? 1 : 2)] : null;
    const past = offs[i] < 0;
    return { id: 'r' + i, created_at: ago(Math.max(1, -offs[i] + 20 - (i % 7))), event_date: date, start_time: s + ':00', end_time: e + ':00', pricing_plan_id: pl.id, pack_id: pack?.id || null, pack_option: null,
      event_type: t, full_name: n, phone: '6' + String(10000000 + (i * 7919937) % 89999999).padStart(8, '0'), email: n.split(' ')[0].toLowerCase() + '@ejemplo.com', guests_estimate: 20 + (i * 7) % 25, kids_count: 8 + (i * 3) % 12,
      birthday_child: b, extra_hours: i % 5 === 0 ? 1 : 0, wants_cleaning: i % 4 === 1, message: '', status: i === 12 || i === 16 ? 'pendiente' : (i === 7 ? 'cancelada' : 'confirmada'), source: i % 3 ? 'web' : 'whatsapp',
      coupon_code: null, discount_amount: 0, deposit_paid: !(i === 12 || i === 16), deposit_method: i % 2 ? 'bizum' : 'efectivo', deposit_returned: past && i % 2 === 0, manual_price: null, admin_notes: '',
      contract_token: i < 15 ? 'tok' + i : null, contract_sent_at: i < 15 ? ago(-offs[i] + 5) : null, reminder_sent_at: null, review_requested_at: null, event_id: null, event_adults: null, event_companions: null };
  });
  // plazas pedidas para los eventos
  ['Noelia Prieto', 'Adrián Gil', 'Miriam Cano', 'Tania Ramos', 'Hugo Parra', 'Inés Lozano'].forEach((n, i) => res.push({ id: 're' + i, created_at: ago(3 - (i % 3)), event_date: events[i % 2].event_date, start_time: events[i % 2].start_time, end_time: events[i % 2].end_time,
    full_name: n, phone: '6' + (40000000 + i * 1234567), email: '', event_type: 'Evento: ' + events[i % 2].title, status: i === 5 ? 'pendiente' : 'confirmada', source: 'web', event_id: events[i % 2].id, event_adults: 1 + (i % 2), event_companions: i % 3, deposit_paid: false, discount_amount: 0 }));

  const sigs = res.filter(r => r.contract_token && Number(r.id.slice(1)) < 13).map(r => ({ id: 's' + r.id, reservation_id: r.id, client_dni: '5' + String(1234567 + Number(r.id.slice(1)) * 98765).slice(0, 7) + 'K', client_address: 'Calle Ejemplo, ' + (3 + Number(r.id.slice(1))), client_town: 'Fuenlabrada', client_full_name: r.full_name, client_phone: r.phone, client_email: r.email, signature_typed_name: r.full_name, signature_image: '', accepted_terms: true, signed_at: r.contract_sent_at, user_agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)' }));
  let inv = 1; const invoices = res.filter(r => r.status === 'confirmada' && r.event_date < day(0) && !r.event_id).map(r => ({ id: 'i' + r.id, invoice_number: `2026-${pad(inv++)}`, issue_date: r.event_date, reservation_id: r.id, client_name: r.full_name, client_dni: '', client_address: '', client_town: 'Fuenlabrada', client_phone: r.phone, client_email: r.email, concept: `Alquiler de sala · ${r.event_type}`, total_amount: r.pack_id ? packs.find(p => p.id === r.pack_id).price : (plans.find(p => p.id === r.pricing_plan_id)?.price || 150), iva_rate: 21, payment_method: r.deposit_method, created_at: r.event_date + 'T20:00:00Z' })).reverse();
  const gallery = [['sala', 'assets/img/photocall.webp'], ['sala', 'assets/img/entrada.webp'], ['sala', 'assets/img/sala.webp'], ['fiestas', 'assets/img/candybar.webp'], ['fiestas', 'assets/img/botellas.webp'], ['fiestas', 'assets/img/zapato.webp'], ['fiestas', 'assets/img/catering.webp'], ['fiestas', 'assets/img/packs.webp']]
    .map(([s, p], i) => ({ id: 'g' + i, section: s, image_path: p, caption: '', sort_order: i, created_at: ago(30) }));
  const coupons = [{ id: 'c1', code: 'COLEFUENLA', discount_type: 'porcentaje', discount_value: 10, description: 'AMPA de un cole de Fuenlabrada (ejemplo)', active: true, expires_at: null, applies_to: 'entre_semana', created_at: ago(20) },
    { id: 'c2', code: 'REPITE', discount_type: 'fijo', discount_value: 20, description: 'Familias que repiten', active: true, expires_at: null, applies_to: 'todos', created_at: ago(10) }];
  const invs = res.slice(9, 16).map((r, i) => ({ id: 'iv' + i, reservation_id: r.id, design_id: ['granja', 'patrulla', 'dinos', 'clasico'][i % 4], created_at: ago(i + 2) }));
  const settings = [{ key: 'owner', value: { name: 'Sala Érase una vez', business: 'Érase una vez · Sala de eventos', dni: 'B00000000', address: 'Calle Valladolid, 5', postal_code: '28942', town: 'Fuenlabrada', province: 'Madrid', phone: '641429920', email: 'reservas@ejemplo.com', instagram: 'sala_eraseunavez' } },
    { key: 'rules', value: { deposit: 50, capacity: 50, cleaning: 30, extra_hour: 25, cancel_days: 10, deposit_return_days: 5 } }];
  const fest = [{ event_date: '2026-12-08', nombre: 'Inmaculada' }, { event_date: '2026-12-25', nombre: 'Navidad' }, { event_date: '2027-01-01', nombre: 'Año Nuevo' }, { event_date: '2027-01-06', nombre: 'Reyes' }];

  const BASE = { emma_pricing_plans: plans, emma_packs: packs, emma_events: events, emma_event_types: types, emma_reservations: res, emma_contract_signatures: sigs, emma_invoices: invoices,
    emma_gallery_images: gallery, emma_coupons: coupons, emma_invitation_creations: invs, emma_settings: settings, emma_festivos: fest, emma_videos: [], emma_social_clicks: [], emma_extras: [],
    emma_partial_cancellations: [], clients: [{ id: 'cl1', slug: 'emma-magic-party' }] };
  // lo que se crea desde la web se guarda en el navegador para verlo en el panel
  let extra = {}; try { extra = JSON.parse(localStorage.getItem('erase_mock') || '{}'); } catch (e) {}
  const DB = {}; Object.keys(BASE).forEach(k => DB[k] = BASE[k].concat(extra[k] || []));
  const persist = (t, row) => { try { extra[t] = (extra[t] || []).concat(row); localStorage.setItem('erase_mock', JSON.stringify(extra)); } catch (e) {} };

  class Q {
    constructor(t) { this.t = t; this.f = []; this.o = []; this.lim = null; this.op = 'select'; this.one = 0; }
    select() { if (this.op === 'select') this.op = 'select'; else this.ret = true; return this; }
    eq(c, v) { this.f.push(r => r[c] === v); return this; } neq(c, v) { this.f.push(r => r[c] !== v); return this; }
    gte(c, v) { this.f.push(r => r[c] >= v); return this; } lte(c, v) { this.f.push(r => r[c] <= v); return this; }
    gt(c, v) { this.f.push(r => r[c] > v); return this; } lt(c, v) { this.f.push(r => r[c] < v); return this; }
    in(c, v) { this.f.push(r => v.includes(r[c])); return this; } is(c, v) { this.f.push(r => r[c] == v); return this; }
    not() { return this; } or() { return this; } ilike() { return this; } match() { return this; } filter() { return this; } range() { return this; }
    order(c, o = {}) { this.o.push([c, o.ascending !== false]); return this; } limit(n) { this.lim = n; return this; }
    maybeSingle() { this.one = 1; return this; } single() { this.one = 2; return this; }
    insert(row) { this.op = 'insert'; this.row = row; return this; } upsert(row) { this.op = 'upsert'; this.row = row; return this; }
    update(row) { this.op = 'update'; this.row = row; return this; } delete() { this.op = 'delete'; return this; }
    run() {
      const T = DB[this.t] = DB[this.t] || [];
      if (this.op === 'insert' || this.op === 'upsert') {
        const rows = (Array.isArray(this.row) ? this.row : [this.row]).map(r => ({ id: uid(), created_at: new Date().toISOString(), status: this.t === 'emma_reservations' ? 'pendiente' : undefined, ...r }));
        rows.forEach(r => { const k = this.op === 'upsert' && r.key ? T.findIndex(x => x.key === r.key) : -1; if (k >= 0) T[k] = r; else T.push(r); });
        if (this.t === 'emma_reservations') persist(this.t, rows);
        return { data: this.one ? rows[0] : rows, error: null };
      }
      let rows = T.filter(r => this.f.every(f => f(r)));
      if (this.op === 'update') { rows.forEach(r => Object.assign(r, this.row)); return { data: rows, error: null }; }
      if (this.op === 'delete') { DB[this.t] = T.filter(r => !rows.includes(r)); return { data: null, error: null }; }
      rows = rows.slice();
      for (const [c, asc] of this.o.slice().reverse()) rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
      if (this.lim != null) rows = rows.slice(0, this.lim);
      return { data: this.one ? (rows[0] || null) : rows, error: null };
    }
    then(a, b) { return Promise.resolve(this.run()).then(a, b); }
  }
  const session = { access_token: 'demo', user: { email: 'reservas@eraseunavez.es' } };
  const client = {
    from: t => new Q(t),
    rpc: async (fn, args) => {
      if (fn === 'emma_public_rules') return { data: settings[1].value, error: null };
      if (fn === 'emma_event_seats') return { data: events.map(e => ({ event_id: e.id, taken: [17, 21][events.indexOf(e)] })), error: null };
      if (fn === 'emma_check_coupon') { const c = coupons.find(c => c.code === String(args.p_code).toUpperCase() && c.active); return { data: c ? [c] : [], error: null }; }
      if (fn === 'client_web_stats') return { data: { totals: { views: 1874, visitors: 642 } }, error: null };
      return { data: null, error: null };
    },
    auth: {
      getSession: async () => ({ data: { session } }), signInWithPassword: async () => ({ error: null }), signOut: async () => ({}),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), updateUser: async () => ({ error: null }), resetPasswordForEmail: async () => ({}),
    },
    storage: { from: () => ({ upload: async p => ({ data: { path: p }, error: null }), remove: async () => ({}), getPublicUrl: p => ({ data: { publicUrl: p } }) }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
  };
  window.supabase = { createClient: () => client };
  window.fetch = (orig => (u, o) => /supabase\.co/.test(String(u)) ? Promise.resolve(new Response('{}', { status: 200 })) : orig(u, o))(window.fetch);
})();
