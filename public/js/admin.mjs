import { initThemeButton, $ } from './ui.mjs';

const out = $('#out'), signOut = $('#signOut');
let token = sessionStorage.getItem('uftbAdmin') || '';
const REASONS = { 'personal-info': 'Personal details', harassment: 'Harassment', inappropriate: 'Inappropriate', other: 'Other' };
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

async function call(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  let json = {}; try { json = await r.json(); } catch { /* empty */ }
  return { code: r.status, ...json };
}
function login(message) {
  signOut.hidden = true; out.replaceChildren();
  const f = make('form', 'login'), i = make('input', 'field'), b = make('button', 'btn btn-primary btn-block', 'Sign in');
  i.type = 'password'; i.placeholder = 'Admin token'; i.autocomplete = 'current-password'; i.required = true; b.type = 'submit';
  f.append(make('h1', '', 'Moderation'), make('p', '', 'Enter the admin token to review reports and manage bans.'));
  if (message) f.append(make('p', 'err', message));
  f.append(i, b);
  f.onsubmit = e => { e.preventDefault(); token = i.value; sessionStorage.setItem('uftbAdmin', token); load(); };
  out.append(f); i.focus();
}
async function act(path, body) { await call(path, body); load(); }

async function load() {
  let res; try { res = await call('/api/admin/overview'); } catch { return login('Network error. Try again.'); }
  if (res.code !== 200) {
    sessionStorage.removeItem('uftbAdmin');
    return login(res.code === 404 ? 'Admin is disabled. Set ADMIN_TOKEN on the server.' : res.code === 429 ? 'Too many attempts. Wait a few minutes.' : 'Wrong token.');
  }
  signOut.hidden = false; out.replaceChildren();
  const stats = make('div', 'stats');
  [['Online', res.presence.online], ['Chatting', res.presence.chatting], ['Waiting', res.waiting], ['Active rooms', res.activeRooms], ['Bans', res.bans.length]].forEach(([k, v]) => {
    const s = make('div', 'stat'); s.append(make('b', '', String(v)), make('span', '', k)); stats.append(s);
  });
  const note = make('div', 'note');
  note.append(make('span', 'pill ' + (res.verification ? 'on' : 'off'), res.verification ? 'Email verification on' : 'Email verification off'),
    make('span', '', res.verification ? 'Bans apply to the verified email.' : 'Bans are easy to bypass without verification.'), make('span', '', 'Data lives in memory and resets when the server restarts.'));
  out.append(stats, note, make('h2', '', 'Recent reports'));
  if (!res.reports.length) out.append(make('div', 'empty', 'No reports yet.'));
  res.reports.forEach(r => {
    const c = make('div', 'report'), head = make('div', 'report-head'), snap = make('div', 'snap');
    head.append(make('span', 'pill', REASONS[r.reason] || r.reason), make('span', '', new Date(r.time).toLocaleString()), make('span', '', 'user ' + r.short),
      make('span', '', 'reported ' + r.timesReported + '×'), ...(r.banned ? [make('span', 'pill off', 'Banned')] : []));
    r.snapshot.forEach(m => { const l = make('div', 'line ' + m.who); l.append(make('small', '', m.who === 'reported' ? 'Reported user' : 'Reporter'), document.createTextNode(m.text)); snap.append(l); });
    c.append(head, snap);
    if (!r.banned) { const b = make('button', 'btn btn-danger btn-sm', 'Ban this user'); b.type = 'button'; b.onclick = () => { if (confirm('Ban user ' + r.short + '?')) act('/api/admin/ban', { reportId: r.id }); }; c.append(b); }
    out.append(c);
  });
  if (res.bans.length) {
    out.append(make('h2', '', 'Banned users'));
    res.bans.forEach(x => {
      const row = make('div', 'ban-row'), b = make('button', 'btn btn-ghost btn-sm', 'Unban'); b.type = 'button'; b.onclick = () => act('/api/admin/unban', { short: x.short });
      row.append(make('span', '', 'user ' + x.short + ' · ' + new Date(x.time).toLocaleString()), b); out.append(row);
    });
  }
}
initThemeButton();
signOut.addEventListener('click', () => { sessionStorage.removeItem('uftbAdmin'); token = ''; login(); });
token ? load() : login();
setInterval(() => { if (token && !document.hidden) load(); }, 15000);
