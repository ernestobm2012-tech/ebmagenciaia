import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { h, q, toast, errorText, field, icon } from './ui.js';
import { adminRoutes, adminNav } from './admin.js';
import { clientRoutes, clientNav } from './client.js';
import { pushCard, registerWorker } from './push.js';
import { credentialsCard } from './credentials.js';
import { initSampleFlag, sampleOn, makeSampleDb, sampleBanner } from './sample.js';

const root = document.getElementById('root');
registerWorker();
initSampleFlag();
// Con marca de partner (p. ej. Palmo), su logo sustituye al de EBM.
const logo = () => (session.brand?.logo_url
  ? h('img', { src: session.brand.logo_url, alt: session.brand.name, class: 'logo' })
  : h('img', { src: '../assets/logo-ebm.png', alt: 'EBM', class: 'logo' }));

export let db = null;
let realDb = null;
export let session = { user: null, profile: null, client: null, clients: [], brand: null };
// Mientras se cambia la contraseña desde el enlace del correo no se entra al panel.
let recovering = false;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  root.replaceChildren(h('div', { class: 'auth' }, h('div', { class: 'auth-card' }, logo(),
    h('h1', {}, 'Falta conectar Supabase'),
    h('p', {}, 'Rellena SUPABASE_URL y SUPABASE_KEY en js/config.js con los datos del proyecto.'))));
} else {
  // Quien llega desde el enlace de invitación aún no tiene contraseña: se la pedimos.
  let invited = /type=invite/.test(location.hash);
  db = realDb = createClient(SUPABASE_URL, SUPABASE_KEY);
  db.auth.onAuthStateChange((event, s) => {
    // Fuera del callback: supabase-js no permite llamadas a la API dentro de él.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY' || (invited && s)) {
        invited = false;
        renderNewPassword();
      }
      else if (event === 'SIGNED_OUT') renderLogin();
      else if (event === 'INITIAL_SESSION' || (event === 'SIGNED_IN' && !session.user)) start(s);
    }, 0);
  });
  window.addEventListener('hashchange', route);
}

// «Ver como cliente» (solo administración): ?ver=<id> abre el panel de ese negocio tal como lo ve su gente.
// Se recuerda solo en esa pestaña; los datos son los reales (el administrador puede con todo).
try {
  const ver = new URLSearchParams(location.search).get('ver');
  if (ver && /^[0-9a-f-]{36}$/.test(ver)) { sessionStorage.setItem('ebm-ver', ver); history.replaceState(null, '', location.pathname + location.hash); }
} catch { /* sin almacenamiento: no hay modo */ }
const viewAsId = () => { try { return sessionStorage.getItem('ebm-ver'); } catch { return null; } };
export const viewingAs = () => !!session.viewing;

async function start(s) {
  if (!s) return renderLogin();
  try {
    let profile = await q(db.from('profiles').select('*').eq('id', s.user.id).maybeSingle());
    if (!profile) throw new Error('Tu usuario no tiene perfil. Avisa al administrador.');
    // Administrador mirando el panel de un negocio: se comporta como un usuario de ese negocio.
    let viewing = null;
    const verId = profile.role === 'admin' ? viewAsId() : null;
    if (verId) {
      viewing = await q(db.from('clients').select('*').eq('id', verId).maybeSingle());
      if (viewing) profile = { ...profile, role: 'client', modules: null, team_admin: true, full_name: profile.full_name || 'Administración' };
    }
    // No admin: sus clientes (uno, o varios si es partner) y la marca que debe ver.
    const isAdmin = profile.role === 'admin';
    if (viewing) {
      session = { user: s.user, profile, clients: [{ ...viewing, is_own: true }], client: { ...viewing, is_own: true }, brand: null,
        services: viewing.services || [], clientLogo: viewing.logo_url || null, theme: viewing.theme || null, viewing };
      db = realDb;
      applyBrand();
      return renderShell();
    }
    const [clients, brands, services] = isAdmin ? [[], [], []]
      : await Promise.all([q(db.rpc('my_clients')), q(db.rpc('my_brand')), q(db.rpc('my_client_services'))]);
    // El logo del negocio (si lo tiene) sale arriba en el menú; sin él, solo el nombre.
    const clientLogo = isAdmin ? null : await q(db.rpc('my_client_logo')).catch(() => null);
    // Colores y tipografía de la marca del negocio (manual de marca), si los tiene.
    const theme = isAdmin ? null : await q(db.rpc('my_client_theme')).catch(() => null);
    if (recovering) return;
    session = { user: s.user, profile, clients, client: clients.find((c) => c.is_own) || null, brand: brands[0] || null,
      services: [...new Set(services.flatMap((c) => c.services || []))], clientLogo, theme };
    // Modo de ejemplo (solo panel del cliente): datos inventados en memoria, no se guarda nada.
    db = (sampleOn() && !isAdmin && session.client)
      ? await makeSampleDb(realDb, { clientId: session.client.id, clientName: session.client.name, services: session.services })
      : realDb;
    applyBrand();
    renderShell();
  } catch (err) {
    renderLogin(errorText(err));
  }
}

// Colores y título de la marca del partner; sin marca, los de EBM. Si el negocio tiene
// su propio manual de marca (clients.theme), el panel de su gente usa sus colores y letras.
function applyBrand() {
  const root = document.documentElement;
  const style = root.style;
  const theme = session.theme && !session.brand ? session.theme : null;
  const color = theme?.accent || session.brand?.color;
  for (const name of ['--blue', '--blue-strong']) color ? style.setProperty(name, name === '--blue-strong' && theme?.accent_strong ? theme.accent_strong : color) : style.removeProperty(name);
  color ? style.setProperty('--blue-wash', `color-mix(in srgb, ${color} 12%, white)`) : style.removeProperty('--blue-wash');
  const map = { '--cyan': 'accent_soft', '--ink': 'ink', '--ink-soft': 'ink_soft', '--line': 'line', '--surface': 'surface', '--navy': 'deep' };
  for (const [name, key] of Object.entries(map)) theme?.[key] ? style.setProperty(name, theme[key]) : style.removeProperty(name);
  for (const c of [...root.classList]) if (c.startsWith('theme-')) root.classList.remove(c);
  if (theme?.preset) root.classList.add(`theme-${theme.preset}`);
  document.title = `${session.brand?.name || 'EBM'} · Panel de agentes`;
}

function renderLogin(message) {
  session = { user: null, profile: null, client: null, clients: [], brand: null, theme: null };
  applyBrand();
  const note = h('p', { class: message ? 'error' : 'muted' }, message || '');
  const form = h('form', { class: 'auth-card', onsubmit: submit }, logo(),
    h('h1', {}, 'Panel de agentes'),
    h('p', { class: 'muted' }, 'Entra con tu correo y contraseña.'),
    field('Correo', h('input', { type: 'email', name: 'email', required: true, autocomplete: 'username' })),
    field('Contraseña', h('input', { type: 'password', name: 'password', required: true, autocomplete: 'current-password' })),
    h('button', { class: 'btn primary', type: 'submit' }, 'Entrar'),
    h('button', { class: 'btn link', type: 'button', onclick: forgot }, 'He olvidado mi contraseña'),
    note);

  async function submit(e) {
    e.preventDefault();
    note.className = 'muted';
    note.textContent = 'Entrando…';
    const { error } = await db.auth.signInWithPassword({ email: form.email.value, password: form.password.value });
    if (error) {
      note.className = 'error';
      note.textContent = 'Correo o contraseña incorrectos.';
    }
  }

  async function forgot() {
    if (!form.email.value) {
      note.className = 'error';
      note.textContent = 'Escribe tu correo y vuelve a pulsar.';
      return;
    }
    const { error } = await db.auth.resetPasswordForEmail(form.email.value,
      { redirectTo: location.origin + location.pathname });
    note.className = error ? 'error' : 'muted';
    note.textContent = error ? errorText(error) : 'Si el correo existe, te llegará un enlace para cambiarla.';
  }

  root.replaceChildren(h('div', { class: 'auth' }, form));
}

function renderNewPassword() {
  const note = h('p', { class: 'error' });
  const form = h('form', { class: 'auth-card', onsubmit: submit }, logo(),
    h('h1', {}, 'Nueva contraseña'),
    field('Contraseña nueva', h('input', { type: 'password', name: 'password', required: true, minlength: 8, autocomplete: 'new-password' })),
    h('button', { class: 'btn primary', type: 'submit' }, 'Guardar'), note);

  async function submit(e) {
    e.preventDefault();
    const { error } = await db.auth.updateUser({ password: form.password.value });
    if (error) return (note.textContent = errorText(error));
    toast('Contraseña cambiada.');
    recovering = false;
    const { data } = await db.auth.getSession();
    start(data.session);
  }

  recovering = true;
  root.replaceChildren(h('div', { class: 'auth' }, form));
}

let outlet;

// Menú de un usuario no admin: lo que tiene contratado su negocio y lo que tú le has dejado ver.
function allowedClientNav() {
  const modules = session.profile?.modules;
  return clientNav.filter((n) => n.team ? !!session.profile?.team_admin : (!n.needs || session.services?.includes(n.needs))
    && (!modules || modules.includes(n.module)) && (!n.key || can(n.key)));
}

function renderShell() {
  const isAdmin = session.profile.role === 'admin';
  const nav = isAdmin ? adminNav : allowedClientNav();
  outlet = h('main', { class: 'main' });
  const link = (n) => h('a', { href: n.href, 'data-nav': n.href }, n.icon ? icon(n.icon) : null, h('span', {}, n.label));
  const name = session.profile.full_name || session.profile.email;
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const sidebar = isAdmin
    ? h('aside', { class: 'sidebar' },
      h('a', { href: '#/', class: 'brand' }, logo()),
      h('div', { class: 'who' }, 'Administración'),
      h('nav', {}, nav.map(link)),
      h('div', { class: 'sidebar-foot' },
        h('div', { class: 'muted small' }, session.profile.email),
        h('button', { class: 'btn link', type: 'button', onclick: () => db.auth.signOut() }, 'Cerrar sesión')))
    : h('aside', { class: 'sidebar' },
      h('a', { href: '#/', class: 'brand' }, logo()),
      h('a', { href: '#/', class: 'client-card' },
        session.clientLogo ? h('img', { src: session.clientLogo, alt: session.client?.name || '', class: 'client-logo' }) : null,
        h('span', { class: 'client-name' }, session.client?.name || 'Sin cliente asignado')),
      h('nav', {}, nav.map(link)),
      h('div', { class: 'sidebar-foot' },
        h('span', { class: 'av' }, initials || '?'),
        h('div', { class: 'me' }, h('b', {}, name), h('small', {}, session.profile.email)),
        h('button', { class: 'btn link', type: 'button', title: 'Cerrar sesión', 'aria-label': 'Cerrar sesión', onclick: () => db.auth.signOut() }, icon('out'), h('span', {}, 'Cerrar sesión'))));
  // En el móvil el menú va abajo, al alcance del pulgar: cuatro accesos y «Más» con el resto.
  const tabbar = buildTabbar(nav, isAdmin);
  root.replaceChildren(h('div', { class: isAdmin ? 'shell admin' : 'shell client' }, sidebar, outlet, tabbar));
  route();
}

// Barra inferior del panel del cliente (solo se ve en pantallas pequeñas).
function buildTabbar(nav, isAdmin = false) {
  const first = isAdmin ? ['#/', '#/clientes', '#/actividad', '#/contactos'] : ['#/', '#/contactos', '#/calendarios', '#/presupuestos'];
  const main = first.map((href) => nav.find((n) => n.href === href)).filter(Boolean);
  const rest = nav.filter((n) => !main.includes(n));
  const tab = (n, extra = {}) => h('a', { href: n.href, 'data-nav': n.href, class: 'tab-item', ...extra }, n.icon ? icon(n.icon) : null, h('span', {}, n.short || n.label));
  const sheet = h('div', { class: 'more-sheet', hidden: true },
    rest.map((n) => h('a', { href: n.href, 'data-nav': n.href, onclick: () => { sheet.hidden = true; } }, n.icon ? icon(n.icon) : null, h('span', {}, n.label))));
  const more = rest.length ? h('button', { type: 'button', class: 'tab-item', onclick: () => { sheet.hidden = !sheet.hidden; } }, icon('more'), h('span', {}, 'Más')) : null;
  const bar = h('nav', { class: 'tabbar', onclick: (e) => { if (e.target.closest('a')) sheet.hidden = true; } }, main.map((n) => tab(n)), more);
  // Tocar fuera de la hoja «Más» la cierra.
  document.addEventListener('click', (e) => { if (!sheet.hidden && !e.target.closest('.more-sheet') && !e.target.closest('.tabbar')) sheet.hidden = true; });
  return h('div', { class: 'tabbar-wrap' }, sheet, bar);
}

// La ruta sin lo que va detrás de «?» (por ejemplo «#/?ejemplo» enseña datos de muestra).
const currentPath = () => (location.hash.replace(/^#/, '') || '/').split('?')[0];

let lastPath = null;
async function route() {
  if (!session.user || !outlet) return;
  const isAdmin = session.profile.role === 'admin';
  const path = currentPath();
  const routes = isAdmin ? adminRoutes : clientRoutes;

  document.querySelectorAll('[data-nav]').forEach((a) => {
    const target = a.dataset.nav.slice(1);
    a.classList.toggle('active', target === '/' ? path === '/' : path.startsWith(target));
  });

  if (!isAdmin) {
    const allowed = allowedClientNav();
    const here = allowed.find((n) => (n.href === '#/' ? path === '/' : path.startsWith(n.href.slice(1))));
    if (!here) {
      if (allowed.length && location.hash !== allowed[0].href) { location.hash = allowed[0].href; return; }
      if (!allowed.length) {
        return outlet.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Aún no tienes nada que ver aquí'),
          h('p', {}, 'Pide a quien te dio acceso que te active alguna sección.')));
      }
    }
  }

  if (!isAdmin && !session.client) {
    return outlet.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Tu cuenta está casi lista'),
      h('p', {}, 'Todavía no tienes un negocio asignado. Escríbenos y lo activamos.')));
  }

  for (const [pattern, view] of routes) {
    const match = path.match(pattern);
    if (!match) continue;
    outlet.replaceChildren(h('p', { class: 'empty' }, 'Cargando…'));
    try {
      const node = await view(...match.slice(1));
      // Si el usuario ya navegó a otra ruta mientras cargaba, no pisar.
      if (currentPath() === path) {
        // En el Resumen, justo debajo del título: instalar la app y activar los avisos.
        if (path === '/' && node.children.length >= 2) {
          // En el panel de un cliente la tarjeta de avisos va al final, para que lo primero sea su trabajo.
          if (session.viewing) { /* el administrador no activa avisos desde aquí */ }
          else if (!isAdmin && node.classList.contains('home')) node.append(pushCard(db));
          else node.children[1].after(pushCard(db));
          if (isAdmin) node.children[1].after(credentialsCard(db));
        }
        if (sampleOn() && !isAdmin) node.prepend(sampleBanner());
        if (session.viewing) node.prepend(viewBanner());
        outlet.replaceChildren(node);
        // Al cambiar de pantalla se empieza por arriba (no donde estaba la anterior); al refrescar la misma, se queda donde estaba.
        if (path !== lastPath) { window.scrollTo(0, 0); document.querySelector('.main')?.scrollTo?.(0, 0); }
        lastPath = path;
      }
    } catch (err) {
      outlet.replaceChildren(h('p', { class: 'error' }, errorText(err)));
    }
    return;
  }
  location.hash = '#/';
}

export const refresh = route;

function viewBanner() {
  return h('div', { class: 'sample-banner' }, icon('target'),
    `Estás viendo el panel de ${session.viewing.name} tal como lo ve su equipo (datos reales). `,
    h('a', { href: '#/', onclick: (e) => { e.preventDefault(); try { sessionStorage.removeItem('ebm-ver'); } catch {} location.href = location.pathname + '#/clientes'; } }, 'Volver a administración'));
}

// ¿Puede este usuario ver esta parte del panel? Admin y quien no tiene lista (null) lo ven todo.
export function can(key) {
  const p = session.profile;
  return !p || p.role === 'admin' || !p.modules || p.modules.includes(key);
}
