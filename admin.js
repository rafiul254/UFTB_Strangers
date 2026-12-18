const out = document.getElementById('out');
let token = sessionStorage.getItem('uftbAdmin') || '';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
async function call(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json() };
}
function login(msg) {
  out.replaceChildren();
  const f = el('form', 'admin-card'); f.append(el('div', 'meta', msg || 'Enter the admin token'));
  const i = el('input', 'dialog-input'); i.type = 'password'; i.placeholder = 'ADMIN_TOKEN'; const b = el('button', 'primary-btn', 'Sign in'); b.type = 'submit';
  f.append(i, b); f.onsubmit = e => { e.preventDefault(); token = i.value; sessionStorage.setItem('uftbAdmin', token); load(); }; out.append(f);
}
async function act(path, body) { await call(path, body); load(); }
async function load() {
  let res; try { res = await call('/api/admin/overview'); } catch (e) { return login('Network error'); }
  if (res.status !== 200) { sessionStorage.removeItem('uftbAdmin'); return login(res.status === 404 ? 'Admin is disabled (ADMIN_TOKEN not set).' : 'Wrong token or too many attempts.'); }
  const d = res.data; out.replaceChildren();
  const stats = el('div', 'admin-stats');
  [['Online', d.presence.online], ['Chatting', d.presence.chatting], ['Waiting', d.waiting], ['Active rooms', d.activeRooms], ['Bans', d.bans.length]].forEach(([k, v]) => { const s = el('div', 'admin-stat'); s.append(el('b', '', String(v)), el('span', '', k)); stats.append(s); });
  out.append(stats, el('div', 'meta', 'Verification: ' + (d.verification ? 'ON (bans apply to verified emails)' : 'OFF (bans are easy to bypass)') + '. Data lives in memory and resets on restart.'));
  out.append(el('h2', '', 'Recent reports'));
  if (!d.reports.length) out.append(el('div', 'meta', 'No reports yet.'));
  d.reports.forEach(r => {
    const c = el('div', 'admin-card'); c.append(el('div', 'meta', new Date(r.time).toLocaleString() + ' · ' + r.reason + ' · user ' + r.short + ' · reported ' + r.timesReported + 'x' + (r.banned ? ' · BANNED' : '')));
    r.snapshot.forEach(m => c.append(el('div', 'admin-msg ' + m.who, (m.who === 'reported' ? 'Reported user: ' : 'Reporter: ') + m.text)));
    if (!r.banned) { const b = el('button', 'secondary-btn', 'Ban this user'); b.onclick = () => confirm('Ban user ' + r.short + '?') && act('/api/admin/ban', { reportId: r.id }); c.append(b); }
    out.append(c);
  });
  if (d.bans.length) { out.append(el('h2', '', 'Banned')); d.bans.forEach(x => { const c = el('div', 'admin-card'); c.append(el('div', 'meta', 'user ' + x.short + ' · ' + new Date(x.time).toLocaleString())); const b = el('button', 'secondary-btn', 'Unban'); b.onclick = () => act('/api/admin/unban', { short: x.short }); c.append(b); out.append(c); }); }
}
token ? load() : login();
setInterval(() => token && load(), 15000);
