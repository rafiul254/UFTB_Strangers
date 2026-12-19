const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const people = new Map();
const rooms = new Map();
const queue = [];
const blockedPairs = new Map();
const skippedPairs = new Map();
const reportStats = new Map();
// ---------- configuration (all optional; see DEPLOY.md) ----------
const REQUIRE_VERIFICATION = process.env.REQUIRE_VERIFICATION === 'true';
const EMAIL_DOMAINS = (process.env.EMAIL_DOMAINS || 'uftb.ac.bd').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const EMAIL_MODE = process.env.EMAIL_MODE || 'console'; // 'console' (testing only) or 'brevo'
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DEPARTMENTS = (process.env.DEPARTMENTS || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 12);
const HASH_SECRET = process.env.HASH_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL = 7 * 24 * 3600 * 1000;
const bans = new Map();      // identity -> { short, time }
const reports = [];          // newest first, max 200, memory only
const otps = new Map();      // emailHash -> { ch, exp, tries }
const hitBuckets = new Map();
if (REQUIRE_VERIFICATION && !process.env.HASH_SECRET) console.warn('WARNING: set HASH_SECRET, otherwise verification tokens and bans reset on every restart.');
if (REQUIRE_VERIFICATION && EMAIL_MODE === 'console') console.warn('WARNING: EMAIL_MODE=console only prints codes in the log. Use EMAIL_MODE=brevo in production.');
function hmac(x) { return crypto.createHmac('sha256', HASH_SECRET).update(x).digest('hex'); }
function hit(key, max, ms) { const now = Date.now(); let b = hitBuckets.get(key); if (!b || b.reset < now) { b = { n: 0, reset: now + ms }; hitBuckets.set(key, b); } return ++b.n <= max; }
function emailHash(email) { return hmac('email:' + email).slice(0, 32); }
function signToken(eh) { const body = eh + '.' + (Date.now() + TOKEN_TTL); return body + '.' + hmac('tok:' + body).slice(0, 32); }
function verifyToken(t) {
  const parts = String(t || '').split('.'); if (parts.length !== 3) return null;
  const good = hmac('tok:' + parts[0] + '.' + parts[1]).slice(0, 32);
  if (parts[2].length !== good.length || !crypto.timingSafeEqual(Buffer.from(parts[2]), Buffer.from(good))) return null;
  return Number(parts[1]) > Date.now() ? parts[0] : null;
}
function emailAllowed(e) { const m = /^[a-z0-9._%+-]{1,64}@([a-z0-9.-]+\.[a-z]{2,})$/.exec(e); return !!m && EMAIL_DOMAINS.some(d => m[1] === d || m[1].endsWith('.' + d)); }
async function sendOtp(email, code) {
  if (EMAIL_MODE === 'brevo') {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY || '', 'content-type': 'application/json' }, body: JSON.stringify({ sender: { email: process.env.EMAIL_FROM, name: process.env.EMAIL_FROM_NAME || 'UFTB_strangers' }, to: [{ email }], subject: 'Your UFTB_strangers code', textContent: 'Your verification code is ' + code + '. It expires in 10 minutes. If you did not request it, ignore this email.' }) });
    if (!r.ok) throw new Error('mail provider ' + r.status);
  } else console.log('[OTP console mode] ' + email + ': ' + code);
}
function adminAuth(req) {
  if (!ADMIN_TOKEN) return false;
  const h = String(req.headers.authorization || ''), t = h.startsWith('Bearer ') ? h.slice(7) : '';
  return crypto.timingSafeEqual(Buffer.from(hmac('adm:' + t)), Buffer.from(hmac('adm:' + ADMIN_TOKEN)));
}

const joinBuckets = new Map();
const MAX_PEOPLE = Number(process.env.MAX_PEOPLE || 5000);
function clientIp(req) { return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
function joinAllowed(req) { const ip = clientIp(req), now = Date.now(); let b = joinBuckets.get(ip); if (!b || b.reset < now) { b = { n: 0, reset: now + 60000 }; joinBuckets.set(ip, b); } return ++b.n <= Number(process.env.JOIN_LIMIT || 60); }
// Ephemeral visitor presence: only browser IDs + last heartbeat are kept in memory.
const visitors = new Map();
const PRESENCE_TTL = 10_000;
function presenceCounts() {
  const cutoff = Date.now() - PRESENCE_TTL;
  let online = 0, chatting = 0;
  for (const [id, visitor] of visitors) {
    if (visitor.lastSeen < cutoff) { visitors.delete(id); continue; }
    online++;
    if (visitor.inChat) chatting++;
  }
  return { online, chatting };
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
}
function json(res, status, data) {
  const body = JSON.stringify(data);
  securityHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '', size = 0;
    req.on('data', c => { size += c.length; if (size > 12000) { reject(new Error('too large')); req.destroy(); return; } raw += c; });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function roomFor(sid) { const p = people.get(sid); return p && p.room ? rooms.get(p.room) : null; }
function pairKey(a, b) { return [a, b].sort().join('::'); }
function prefOk(a, b) { if (!a.dept || a.deptPref === 'any') return true; return a.deptPref === 'same' ? a.dept === b.dept : a.dept !== b.dept; }
function compatible(a, b) {
  const relaxed = Date.now() - Math.min(a.joinedAt, b.joinedAt) > 25000; // preferences relax after a short wait so nobody waits forever
  const interest = relaxed || !a.interests.length || !b.interests.length || a.interests.some(x => b.interests.includes(x));
  if (!relaxed && !(prefOk(a, b) && prefOk(b, a))) return false;
  if (a.identity && b.identity && a.identity === b.identity) return false;
  const key = pairKey(a.identity || a.sid, b.identity || b.sid), skipUntil = skippedPairs.get(key) || 0;
  if (skipUntil && skipUntil <= Date.now()) skippedPairs.delete(key);
  const blockUntil = blockedPairs.get(key) || 0;
  if (blockUntil && blockUntil <= Date.now()) blockedPairs.delete(key);
  return interest && blockUntil <= Date.now() && skipUntil <= Date.now();
}
const STALE_WAIT_MS = Number(process.env.STALE_WAIT_MS || 30000), STALE_CHAT_MS = Number(process.env.STALE_CHAT_MS || 75000);
const isFresh = p => !!p && Date.now() - (p.lastSeen || 0) < STALE_WAIT_MS;
function matchWaiting() {
  let attempts = queue.length;
  while (queue.length && attempts-- > 0) {
    const aId = queue.shift(), a = people.get(aId);
    if (!a || a.room || !a.waiting || !isFresh(a)) continue;
    const index = queue.findIndex(id => { const b = people.get(id); return b && b.waiting && !b.room && isFresh(b) && compatible(a, b); });
    if (index < 0) { queue.push(aId); continue; }
    const bId = queue.splice(index, 1)[0], b = people.get(bId), roomId = crypto.randomUUID();
    const room = { id: roomId, members: [aId, bId], messages: [], closed: false, createdAt: Date.now(), lastActivity: Date.now(), idExchange: null };
    rooms.set(roomId, room); a.room = roomId; b.room = roomId; a.waiting = false; b.waiting = false;
  }
}
const PLATFORMS = '(?:instagram|insta|ig|facebook|face book|fb|snapchat|snap|tiktok|telegram|whatsapp|whats app|discord|imo|messenger|linkedin|twitter)';
const SOCIAL_RE = [
  new RegExp('\\b(?:my|your|ur|amar|amr|tomar|tmr|apnar|apner)\\s+' + PLATFORMS + '\\b', 'i'),
  new RegExp('\\b' + PLATFORMS + '\\s*(?:id|link|handle|username|account|profile|number|dao|den)\\b', 'i'),
  /\b(?:add|follow|dm|text|message)\s+(?:me|us)\s+(?:on|at|in)\b/i,
  /\bsocial\s*(?:media\s*)?(?:id|link|handle|account|profile)s?\b/i,
  /(?:^|\s)@[a-z0-9_.]{3,}/i,
  /(?:https?:\/\/|www\.)\S+/i,
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
  /\b(?:[a-z0-9-]{2,}\.)+(?:com|net|org|io|me|app|co|info|xyz|bd)\b(?![a-z0-9-])/i,
  /(?:আমার|তোমার|আপনার|তুমার)\s*(?:ফেসবুক|ইনস্টাগ্রাম|ইন্সটাগ্রাম|হোয়াটসঅ্যাপ|টেলিগ্রাম|স্ন্যাপচ্যাট)/,
  /সোশ্যাল\s*মিডিয়া\s*আইডি/
];
function inspect(text) {
  const raw = String(text || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[’‘]/g, "'").trim();
  const t = raw.toLowerCase().replace(/\s+/g, ' ');
  const compact = t.replace(/[\s\p{P}\p{Z}_]+/gu, '');
  const nameAsk = /\b(?:what(?:'s| is|s) your (?:full |real |good )?name|tell me your name|may i know your name|can i (?:know|have) your name|your real name|(?:tomar|tumar|tmr|tomr|apnar|apner)\s*naa?me?\b|naa?m\s*ki\b|naam kya|aapka naam)/i;
  const nameAskBn = /(?:তোমার|তুমার|আপনার)\s*নাম|নাম\s*(?:কী|কি|বলো|টা বলো)/;
  const nameShare = /\b(?:my (?:full |real )?name is|you can call me|call me (?!maybe|later|back|when|if|tomorrow|tonight|now|please)|i am called|i go by|(?:amar|amr)\s*naa?me?\b)/i;
  const nameShareBn = /আমার\s*নাম/;
  const compactName = /(?:whatsyourname|tellmeyourname|yourfullname|mynameis|আমারনাম|তোমারনামকি|আপনারনামকি)/.test(compact);
  const addressAsk = /\b(?:where do you live|where are you from|what(?:'s| is|s) your (?:address|location)|your (?:home )?address|current location|exact location|which area do you live|what area do you live|what district are you from|(?:tumi|apni)\s*kothay\s*thak\w*|kothay\s*thak\w*|(?:basa|bari|thikana)\s*kothay|(?:tomar|tmr|apnar)\s*(?:basa|bari|thikana|address))\b/i;
  const addressAskBn = /বাসা\s*কোথায়|কোথায়\s*থাক|ঠিকানা|কোন\s*এলাকায়\s*থাক|কোথায়\s*বাস\s*কর/;
  const addressShare = /\b(?:i live in|i stay in|my address is|my home is in|(?:amar|amr)\s*(?:basa|bari|thikana)\b)/i;
  const addressShareBn = /আমার\s*(?:বাসা|বাড়ি|ঠিকানা)|আমি.{0,40}থাকি/;
  const compactAddress = /(?:wheredoyoulive|whereareyoufrom|homeaddress|youraddress|kothaythako|বাসাকোথায়|কোথায়থাকো)/.test(compact);
  const postalOrCoordinates = /\b(?:house|road|street|apartment|flat)\s*(?:no|number|#)?\s*[0-9][a-z0-9/-]*\b|[-+]?\d{1,2}\.\d{3,}\s*,\s*[-+]?\d{1,3}\.\d{3,}/i.test(t);
  const contactAsk = /\b(?:phone number|mobile number|cell number|your number|give me your number|contact info|email address|number dao|tomar number|tmr number)\b/i;
  const contactAskBn = /(?:তোমার|আপনার)\s*(?:ফোন|মোবাইল)?\s*নাম্বার|নাম্বার\s*দাও|ফোন\s*নাম্বার|মোবাইল\s*নাম্বার/;
  const phone = /(?:\+?\d[\d\s().-]{8,}\d)/;
  const intentionalId = /\b(?:student|university|campus)\s*id\b|(?:^|\b)id\s*[:#-]|স্টুডেন্ট আইডি/i.test(t);
  if (addressAsk.test(t) || addressAskBn.test(t) || addressShare.test(t) || addressShareBn.test(t) || compactAddress || postalOrCoordinates) return 'location';
  if (nameAsk.test(t) || nameAskBn.test(t) || nameShare.test(t) || nameShareBn.test(t) || compactName) return 'name';
  if (SOCIAL_RE.some(r => r.test(raw))) return 'social';
  if (contactAsk.test(t) || contactAskBn.test(t) || (phone.test(t) && !intentionalId)) return 'contact';
  return '';
}
// Student IDs must go through the mutual exchange. Set STUDENT_ID_REGEX (e.g. "^\\d{7}$") to match UFTB's real ID format.
const ID_RE = process.env.STUDENT_ID_REGEX ? new RegExp(process.env.STUDENT_ID_REGEX) : null;
function requiresStudentIdExchange(text) {
  const t = String(text || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').toLowerCase();
  const explicit = /\b(?:student|university|campus)\s*id\s*(?:is|:|#|-)|\bmy\s+id\s*(?:is|:|#)|স্টুডেন্ট আইডি|শিক্ষার্থী আইডি/i.test(t);
  const digits = t.replace(/\D/g, '');
  if (/^(?:01[3-9]\d{8}|8801[3-9]\d{8})$/.test(digits) && !explicit) return false;
  if (ID_RE) return explicit || t.split(/[^a-z0-9-]+/i).some(w => ID_RE.test(w));
  return explicit || /\b\d{7,12}\b/.test(t);
}
function removeFromQueue(sid) { let i; while ((i = queue.indexOf(sid)) !== -1) queue.splice(i, 1); }
function disconnect(sid, reason = 'left') {
  const p = people.get(sid); if (!p) return;
  removeFromQueue(sid); p.waiting = false;
  const room = roomFor(sid);
  if (room) {
    if (!room.closed) { room.lastActivity = Date.now(); room.closed = true; room.endedBy = sid; room.endReason = reason; }
    room.messages = []; room.idExchange = null;
  }
  p.room = null;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { securityHeaders(res); res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/health') return json(res, 200, { status: 'ok' });
  if (url.pathname.startsWith('/api/')) {
    try {

      if (req.method === 'GET' && url.pathname === '/api/config') return json(res, 200, { verification: REQUIRE_VERIFICATION, departments: DEPARTMENTS });
      if (req.method === 'POST' && url.pathname === '/api/verify/request') {
        const { email } = await readBody(req), e = String(email || '').trim().toLowerCase();
        if (!emailAllowed(e)) return json(res, 400, { error: 'Please use your university email address.' });
        const eh = emailHash(e);
        if (!hit('otp-ip:' + clientIp(req), 10, 600000) || !hit('otp-em:' + eh, 3, 600000)) return json(res, 429, { error: 'Too many codes requested. Try again in 10 minutes.' });
        const code = String(crypto.randomInt(100000, 1000000));
        otps.set(eh, { ch: hmac('otp:' + eh + ':' + code), exp: Date.now() + 600000, tries: 0 });
        try { await sendOtp(e, code); } catch (err) { console.error('OTP send failed:', err.message); return json(res, 502, { error: 'Could not send the email right now. Try again later.' }); }
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/verify/confirm') {
        const { email, code } = await readBody(req), e = String(email || '').trim().toLowerCase(), eh = emailHash(e), rec = otps.get(eh);
        if (!rec || rec.exp < Date.now()) return json(res, 400, { error: 'Code expired. Request a new one.' });
        if (++rec.tries > 5) { otps.delete(eh); return json(res, 429, { error: 'Too many wrong attempts. Request a new code.' }); }
        const ch = hmac('otp:' + eh + ':' + String(code || '').trim());
        if (ch.length !== rec.ch.length || !crypto.timingSafeEqual(Buffer.from(ch), Buffer.from(rec.ch))) return json(res, 400, { error: 'Wrong code.' });
        otps.delete(eh); return json(res, 200, { token: signToken(eh) });
      }
      if (url.pathname.startsWith('/api/admin/')) {
        const ip = clientIp(req);
        if (!ADMIN_TOKEN) return json(res, 404, { error: 'Not found' });
        if (!adminAuth(req)) { hit('adm-fail:' + ip, 1000, 600000); const f = hitBuckets.get('adm-fail:' + ip); if (f && f.n > 10) return json(res, 429, { error: 'Too many attempts' }); return json(res, 401, { error: 'Unauthorized' }); }
        if (req.method === 'GET' && url.pathname === '/api/admin/overview') {
          const counts = {}; for (const r of reports) counts[r.target] = (counts[r.target] || 0) + 1;
          return json(res, 200, { presence: presenceCounts(), waiting: queue.length, activeRooms: [...rooms.values()].filter(r => !r.closed).length, reportStats: Object.fromEntries(reportStats), verification: REQUIRE_VERIFICATION,
            reports: reports.slice(0, 60).map(r => ({ id: r.id, time: r.time, reason: r.reason, short: r.short, timesReported: counts[r.target], banned: bans.has(r.target), snapshot: r.snapshot })),
            bans: [...bans.values()].map(b => ({ short: b.short, time: b.time })) });
        }
        if (req.method === 'POST' && url.pathname === '/api/admin/ban') {
          const { reportId } = await readBody(req), r = reports.find(x => x.id === reportId);
          if (!r) return json(res, 404, { error: 'Report not found' });
          bans.set(r.target, { short: r.short, time: Date.now() });
          for (const [sid2, p2] of people) if (p2.identity === r.target) { disconnect(sid2); people.delete(sid2); }
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST' && url.pathname === '/api/admin/unban') {
          const { short } = await readBody(req); for (const [k, v] of bans) if (v.short === short) bans.delete(k);
          return json(res, 200, { ok: true });
        }
        return json(res, 404, { error: 'Not found' });
      }
      if (req.method === 'POST' && url.pathname === '/api/presence') {
        const { visitorId, inChat } = await readBody(req);
        if (!visitorId || String(visitorId).length > 100) return json(res, 400, { error: 'Invalid visitor session.' });
        visitors.set(String(visitorId), { lastSeen: Date.now(), inChat: Boolean(inChat) });
        return json(res, 200, presenceCounts());
      }
      if (req.method === 'GET' && url.pathname === '/api/presence') return json(res, 200, presenceCounts());
      if (req.method === 'POST' && url.pathname === '/api/join') {
        const { sid, browserId, interests = [], token, dept, deptPref } = await readBody(req);
        const validInterests = ['tech', 'music', 'movies', 'gaming', 'books', 'campus', 'career', 'food', 'sports'];
        const chosen = Array.isArray(interests) ? [...new Set(interests.filter(x => validInterests.includes(x)))].slice(0, 6) : [];
        if (!sid || String(sid).length > 100) return json(res, 400, { error: 'Invalid anonymous session.' });
        let identity = String(browserId || sid).slice(0, 100);
        if (REQUIRE_VERIFICATION) { const eh = verifyToken(token); if (!eh) return json(res, 401, { error: 'verification_required' }); identity = eh; }
        if (bans.has(identity)) return json(res, 403, { error: 'suspended' });
        if (!joinAllowed(req)) return json(res, 429, { error: 'Too many attempts. Wait a minute.' });
        if (!people.has(sid) && people.size >= MAX_PEOPLE) return json(res, 503, { error: 'Server is full right now.' });
        disconnect(sid);
        people.set(sid, { sid, browserId: String(browserId || sid).slice(0, 100), identity, joinedAt: Date.now(), dept: DEPARTMENTS.includes(dept) ? dept : '', deptPref: ['same', 'different'].includes(deptPref) ? deptPref : 'any', interests: chosen, room: null, waiting: true, cursor: 0, lastSeen: Date.now(), messageTimes: [] });
        queue.push(sid); matchWaiting();
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && url.pathname === '/api/state') {
        const sid = url.searchParams.get('sid'), p = people.get(sid);
        if (!p) return json(res, 404, { error: 'Session expired' });
        p.lastSeen = Date.now(); matchWaiting();
        const room = roomFor(sid);
        if (p.room && !room) { p.room = null; return json(res, 200, { status: 'ended', reason: 'lost', byMe: false }); }
        if (!room) return json(res, 200, { status: p.waiting ? 'waiting' : 'idle' });
        if (room.closed) return json(res, 200, { status: 'ended', reason: room.endReason, byMe: room.endedBy === sid });
        const messages = room.messages.slice(p.cursor).filter(m => m.from !== sid).map(m => ({ text: m.text, time: m.time })); p.cursor = room.messages.length;
        let exchange = null;
        const ex = room.idExchange;
        if (ex) {
          if (ex.status === 'complete') exchange = { status: 'complete', partnerId: ex.entries[room.members.find(id => id !== sid)] };
          else if (ex.status === 'pending') exchange = { status: 'pending', incoming: ex.requester !== sid };
          else exchange = { status: ex.status };
        }
        return json(res, 200, { status: 'matched', messages, exchange });
      }
      if (req.method === 'POST' && url.pathname === '/api/message') {
        const { sid, text } = await readBody(req), p = people.get(sid), room = roomFor(sid);
        if (!p || !room || room.closed) return json(res, 409, { error: 'Chat is no longer active.' });
        const message = String(text || '').trim();
        if (!message || message.length > 1000) return json(res, 400, { error: 'Messages must be 1–1000 characters.' });
        if (requiresStudentIdExchange(message)) return json(res, 200, { requiresExchange: true });
        const violation = inspect(message);
        if (violation) {
          room.lastActivity = Date.now(); room.closed = true; room.endedBy = sid; room.endReason = violation; room.messages = []; room.idExchange = null; p.room = null;
          return json(res, 200, { blocked: true, reason: violation });
        }
        const now = Date.now();
        p.messageTimes = (p.messageTimes || []).filter(time => now - time < 5000);
        if (p.messageTimes.length >= 8) return json(res, 429, { error: 'Please slow down and give the conversation a moment.' });
        p.messageTimes.push(now);
        const item = { from: sid, text: message, time: now };
        room.messages.push(item);
        if (room.messages.length > 300) room.messages.splice(0, room.messages.length - 300);
        room.lastActivity = now;
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/id-exchange') {
        const { sid, action, studentId } = await readBody(req), p = people.get(sid), room = roomFor(sid);
        if (!p || !room || room.closed) return json(res, 409, { error: 'Chat is no longer active.' });
        const validId = String(studentId || '').trim();
        const idLooksLikePhone = /^(?:01[3-9]\d{8}|8801[3-9]\d{8})$/.test(validId);
        if (action !== 'decline' && (!/^[A-Za-z0-9][A-Za-z0-9-]{2,29}$/.test(validId) || !/\d/.test(validId) || idLooksLikePhone)) return json(res, 400, { error: 'Enter a student ID with letters/numbers/hyphens and at least one digit, not a phone number.' });
        if (action === 'request') {
          if (room.idExchange && ['pending', 'complete'].includes(room.idExchange.status)) return json(res, 409, { error: room.idExchange.status === 'complete' ? 'IDs were already exchanged in this chat.' : 'An ID exchange request is already pending.' });
          room.idExchange = { status: 'pending', requester: sid, entries: { [sid]: validId } };
        }
        else if (action === 'accept' && room.idExchange && room.idExchange.status === 'pending' && room.idExchange.requester !== sid) {
          room.idExchange.entries[sid] = validId; room.idExchange.status = 'complete';
        } else if (action === 'decline' && room.idExchange && room.idExchange.status === 'pending' && room.idExchange.requester !== sid) {
          room.idExchange.status = 'declined'; room.idExchange.entries = {};
        } else return json(res, 409, { error: 'There is no exchange request to respond to.' });
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/action') {
        const { sid, action, reason } = await readBody(req), p = people.get(sid), room = roomFor(sid);
        if (!p || !room || room.closed || !['skip', 'block', 'report'].includes(action)) return json(res, 409, { error: 'Chat is no longer active.' });
        const partnerSid = room.members.find(id => id !== sid), partner = people.get(partnerSid);
        const matchKey = pairKey(p.identity || p.browserId || sid, partner?.identity || partner?.browserId || partnerSid);
        if (action === 'block' || action === 'report') blockedPairs.set(matchKey, Date.now() + 30 * 24 * 60 * 60 * 1000);
        if (action === 'skip') skippedPairs.set(matchKey, Date.now() + 60_000);
        if (action === 'report') { const key = ['inappropriate', 'personal-info', 'harassment', 'other'].includes(reason) ? reason : 'other'; reportStats.set(key, (reportStats.get(key) || 0) + 1);
          const target = partner?.identity || partner?.browserId || partnerSid;
          reports.unshift({ id: crypto.randomBytes(4).toString('hex'), time: Date.now(), reason: key, target, short: hmac('id:' + target).slice(0, 8), snapshot: room.messages.slice(-12).map(m => ({ who: m.from === sid ? 'reporter' : 'reported', text: m.text, time: m.time })) });
          if (reports.length > 200) reports.length = 200; }
        room.lastActivity = Date.now(); room.closed = true; room.endedBy = sid; room.endReason = action; room.messages = []; room.idExchange = null;
        p.room = null; p.waiting = true; p.joinedAt = Date.now(); p.cursor = 0; p.lastSeen = Date.now(); removeFromQueue(sid); queue.push(sid); matchWaiting();
        return json(res, 200, { ok: true, status: p.room ? 'matched' : 'waiting' });
      }
      if (req.method === 'POST' && url.pathname === '/api/leave') {
        const { sid } = await readBody(req); disconnect(sid); return json(res, 200, { ok: true });
      }
      return json(res, 404, { error: 'Not found' });
    } catch (e) { console.error('Request handler error:', e?.message || 'unknown'); return json(res, 400, { error: 'Invalid request' }); }
  }
  const PUBLIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/styles.css': ['styles.css', 'text/css; charset=utf-8'], '/uftb-mark.png': ['uftb-mark.png', 'image/png'], '/admin': ['admin.html', 'text/html; charset=utf-8'], '/admin.js': ['admin.js', 'text/javascript; charset=utf-8'] };
  const entry = PUBLIC[url.pathname];
  securityHeaders(res);
  if (!entry || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404, { 'Cache-Control': 'no-store' }); return res.end('Not found'); }
  fs.readFile(path.join(ROOT, entry[0]), (err, data) => {
    if (err) { res.writeHead(404, { 'Cache-Control': 'no-store' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': entry[0].endsWith('.png') ? 'public, max-age=86400' : 'no-cache' }); res.end(data);
  });
});

// Drop ghosts quickly: closed tabs, dead phones and lost connections must never be matched with real people.
setInterval(() => {
  const now = Date.now();
  for (const [sid, p] of people) if (p.lastSeen < now - (p.room ? STALE_CHAT_MS : STALE_WAIT_MS)) { disconnect(sid, 'inactive'); people.delete(sid); }
}, 5000).unref();
// Expire abandoned anonymous sessions and temporary matchmaking state.
setInterval(() => {
  presenceCounts();
  const cutoff = Date.now() - 20 * 60 * 1000;
  for (const [sid, p] of people) if (p.lastSeen < cutoff) {
    disconnect(sid); people.delete(sid);
  }
  for (const [key, until] of blockedPairs) if (until <= Date.now()) blockedPairs.delete(key);
  for (const [key, until] of skippedPairs) if (until <= Date.now()) skippedPairs.delete(key);
  for (const [id, room] of rooms) if ((room.closed && room.lastActivity < Date.now() - 5 * 60 * 1000) || room.lastActivity < Date.now() - 30 * 60 * 1000) rooms.delete(id);
  for (const [k, o] of otps) if (o.exp < Date.now()) otps.delete(k);
  for (const [k, b] of hitBuckets) if (b.reset < Date.now()) hitBuckets.delete(k);
  for (const [ip, b] of joinBuckets) if (b.reset < Date.now()) joinBuckets.delete(ip);
}, 60_000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`UFTB_strangers listening on ${PORT}`));
