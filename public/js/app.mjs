import { initLang, applyI18n, getLang, onLangChange, t } from './i18n.mjs';
import { $, initThemeButton, bindDialogs, openSheet, closeSheet, toast, confirmSheet, showInfo } from './ui.mjs';
import { initLanding } from './landing.mjs';
import { api, visitorId } from './api.mjs';
import { createThread } from './chat.mjs';
import { endedKey, sendOutcome, iceOutcome, shouldShowPill } from './format.mjs';
import { errorKey } from './errors.mjs';
import { openVerify } from './verify.mjs';
import { BASE_TITLE, tabTitle, shouldNotify, shouldSuggest } from './features.mjs';
import { unlockAudio, play, haptic, isMuted, setMuted } from './sound.mjs';
import { initShare, shareApp } from './share.mjs';
import { initInstall } from './install.mjs';

const views = { landing: $('#view-landing'), waiting: $('#view-waiting'), chat: $('#view-chat') };
const el = {
  back: $('#backBtn'), brand: $('#brand'), peer: $('#peerHead'), online: $('#onlinePill'), count: $('#onlineCount'),
  menuWrap: $('#menuWrap'), menu: $('#menu'), menuBtn: $('#menuBtn'), thread: $('#thread'), pill: $('#newPill'),
  ended: $('#endedNotice'), endedText: $('#endedText'), composer: $('#composer'), input: $('#msgInput'), send: $('#sendBtn'), ice: $('#iceBtn'),
  suggest: $('#suggest'), suggestChips: $('#suggestChips')
};
const thread = createThread(el.thread);
let config = { verification: false, departments: [] };
let view = 'landing', sid = null, pollTimer = null, polling = false, failures = 0, ended = false, lastOptions = null, unread = 0, forceScroll = false, hasCount = false;
let tabUnread = 0, lastActivity = Date.now(), suggestShown = false, peerTyping = false, needSeen = false, lastTypingSent = 0;

const newSid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
const token = () => { try { return localStorage.getItem('uftbToken') || ''; } catch { return ''; } };

function setView(v) {
  view = v;
  for (const [k, node] of Object.entries(views)) node.hidden = k !== v;
  const chat = v === 'chat';
  document.body.classList.toggle('in-chat', chat);
  el.back.hidden = !chat; el.brand.hidden = chat; el.peer.hidden = !chat; el.menuWrap.hidden = !chat; el.online.hidden = v !== 'landing' || !hasCount;
  closeMenu(); window.scrollTo(0, 0);
}
function toLanding() { stopPolling(); sid = null; thread.clear(); hideSuggest(); clearTabAlert(); setView('landing'); }

/* ---- matching ---- */
async function startMatching(options) {
  lastOptions = options; haptic('tap');
  if (config.verification && !token()) return openVerify(() => startMatching(options));
  stopPolling(); sid = newSid(); failures = 0; setView('waiting');
  const d = await api('/api/join', { sid, browserId: visitorId(), interests: options.interests, dept: options.dept, deptPref: options.deptPref, token: token() });
  if (d.status === 401 && d.error === 'verification_required') { try { localStorage.removeItem('uftbToken'); } catch { /* ignore */ } toLanding(); return openVerify(() => startMatching(options)); }
  if (d.status === 403) { toLanding(); return showInfo('suspended_title', 'suspended_body'); }
  if (d.status !== 200) { toLanding(); haptic('error'); return showInfo('err_title', errorKey(d.status, d.error)); }
  startPolling();
}
function startPolling() { stopPolling(); poll(); pollTimer = setInterval(poll, 1000); }
function stopPolling() { clearInterval(pollTimer); pollTimer = null; }
async function poll() {
  if (polling || !sid) return;
  polling = true;
  try { handleState(await api('/api/state?sid=' + encodeURIComponent(sid))); } finally { polling = false; }
}
function handleState(d) {
  if (typeof d.status === 'number') { // HTTP-level problem
    if (d.status === 404) { toLanding(); showInfo('expired_title', 'expired_body'); }
    else if (++failures >= 8) { toLanding(); showInfo('err_title', 'err_network'); }
    return;
  }
  failures = 0;
  if (d.status === 'matched') {
    if (view !== 'chat') enterChat();
    (d.messages || []).forEach(renderIncoming);
    peerTyping = !!d.peerTyping && !ended; thread.setTyping(peerTyping); thread.setSeen(d.peerSeen || 0); maybeSeen();
  }
  else if (d.status === 'ended') { if (view === 'chat' && !ended) endChat(d.reason); }
  else if (d.status === 'idle') { if (view === 'chat' && !ended) endChat('lost'); else if (view === 'waiting') { toLanding(); showInfo('expired_title', 'expired_body'); } }
}

/* ---- chat ---- */
function setComposerDisabled(b) { el.input.disabled = b; el.send.disabled = b; el.ice.disabled = b; }
function autosize() { el.input.style.height = 'auto'; el.input.style.height = Math.min(el.input.scrollHeight, 120) + 'px'; }
function touchActivity() { lastActivity = Date.now(); hideSuggest(); }
function enterChat() {
  thread.clear(); thread.addHello(); unread = 0; el.pill.hidden = true; ended = false; peerTyping = false; needSeen = false; el.ended.hidden = true;
  el.composer.classList.remove('is-ended'); setComposerDisabled(false); el.input.value = ''; autosize(); el.send.classList.remove('ready');
  setView('chat'); touchActivity(); play('match'); haptic('match'); if (matchMedia('(hover: hover)').matches) el.input.focus();
}
function endChat(reason) {
  if (ended) return; ended = true; stopPolling(); thread.setTyping(false); hideSuggest();
  el.endedText.dataset.i18n = endedKey(reason); applyI18n(el.ended); el.ended.hidden = false;
  el.composer.classList.add('is-ended'); setComposerDisabled(true); el.menuWrap.hidden = true; closeMenu(); thread.scrollToBottom();
}
function updatePill() { el.pill.hidden = !shouldShowPill({ nearBottom: thread.nearBottom(), unread }); }
function incomingAlert() {
  if (shouldNotify({ hidden: document.hidden, focused: document.hasFocus() })) {
    tabUnread++; document.title = tabTitle(tabUnread, t('title_new')); play('message');
  } else haptic('message');
}
function clearTabAlert() { if (tabUnread) { tabUnread = 0; document.title = BASE_TITLE; } }
function renderIncoming(m) {
  touchActivity(); needSeen = true;
  let stick;
  if (m.kind === 'icebreaker') {
    stick = thread.addCard(m.text);
    if (forceScroll) { thread.scrollToBottom(); forceScroll = false; play('ice'); return; }
  } else stick = thread.addTheirs(m.text, m.time);
  if (!stick) { unread++; updatePill(); }
  incomingAlert();
}
function maybeSeen() { if (needSeen && !document.hidden && view === 'chat' && !ended) { needSeen = false; api('/api/seen', { sid }); } }

async function deliver(entry, text) {
  const r = await api('/api/message', { sid, text }), o = sendOutcome(r);
  if (o === 'ok') return thread.markSent(entry, r.id);
  if (o === 'filtered') { thread.markSent(entry, null); return endChat('filter'); }
  if (o === 'ended') { thread.remove(entry); el.input.value = text; await poll(); if (!ended) endChat('lost'); return; }
  haptic('error'); toast('send_fail');
  thread.markFailed(entry, e => { thread.markRetrying(e); deliver(e, text); });
}
function sendText(text) {
  if (!text || ended) return;
  touchActivity(); haptic('send'); deliver(thread.addMine(text), text);
}
function sendMessage() {
  const text = el.input.value.trim(); if (!text) return;
  el.input.value = ''; autosize(); el.send.classList.remove('ready'); sendText(text);
}
async function sendIcebreaker() {
  if (ended) return;
  const o = iceOutcome(await api('/api/icebreaker', { sid, lang: getLang() }));
  if (o === 'ok') { forceScroll = true; haptic('ice'); poll(); }
  else if (o === 'cooldown') { haptic('error'); toast('ice_cooldown'); }
  else if (o === 'ended') { await poll(); if (!ended) endChat('lost'); }
  else toast('err_generic');
}
async function doAction(action, reason) {
  const r = await api('/api/action', { sid, action, reason });
  if (r.status !== 200) return startMatching(lastOptions || { interests: [], dept: '', deptPref: 'any' });
  thread.clear(); hideSuggest(); ended = false; failures = 0; setView('waiting'); if (!pollTimer) startPolling();
}
async function leaveRoom() { const old = sid; toLanding(); if (old) await api('/api/leave', { sid: old }); }

/* ---- smart first message: three suggestions after 20 s of silence ---- */
function renderSuggest(qs) {
  el.suggestChips.replaceChildren(...qs.map(q => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'suggest-chip'; b.textContent = q;
    b.addEventListener('click', () => sendText(q)); return b;
  }));
}
async function loadSuggest() {
  const r = await api('/api/icebreakers?lang=' + getLang() + '&n=3');
  if (r.status !== 200 || !r.questions || ended || view !== 'chat') return false;
  renderSuggest(r.questions); el.suggest.hidden = false; return true;
}
async function showSuggest() { suggestShown = true; if (!(await loadSuggest())) suggestShown = false; }
function hideSuggest() { if (!el.suggest.hidden) el.suggest.hidden = true; suggestShown = false; }
setInterval(() => { if (view === 'chat' && shouldSuggest({ now: Date.now(), lastActivity, ended, shown: suggestShown, peerTyping })) showSuggest(); }, 1000);
$('#suggestShuffle').addEventListener('click', loadSuggest);

/* ---- menu ---- */
function closeMenu() { el.menu.hidden = true; el.menuBtn.setAttribute('aria-expanded', 'false'); }
el.menuBtn.addEventListener('click', e => { e.stopPropagation(); const open = el.menu.hidden; el.menu.hidden = !open; el.menuBtn.setAttribute('aria-expanded', String(open)); });
document.addEventListener('click', e => { if (!e.target.closest('#menuWrap')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

/* ---- sound and haptics switch ---- */
function syncSound() {
  const label = t(isMuted() ? 'sound_off' : 'sound_on');
  $('#soundBtnLabel').textContent = label; $('#soundMenuLabel').textContent = label; $('#soundBtn').classList.toggle('off', isMuted());
}
function toggleSound() { setMuted(!isMuted()); unlockAudio(); syncSound(); if (!isMuted()) { play('match'); haptic('tap'); } }
$('#soundBtn').addEventListener('click', toggleSound);
$('#soundMenu').addEventListener('click', () => { closeMenu(); toggleSound(); });
onLangChange(syncSound);
for (const ev of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(ev, unlockAudio, { passive: true });

/* ---- events ---- */
el.thread.addEventListener('scroll', () => { if (thread.nearBottom()) { unread = 0; maybeSeen(); } updatePill(); });
el.pill.addEventListener('click', () => { thread.scrollToBottom(); unread = 0; updatePill(); });
el.composer.addEventListener('submit', e => { e.preventDefault(); sendMessage(); });
el.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); } });
el.input.addEventListener('input', () => {
  autosize(); const has = el.input.value.trim().length > 0; el.send.classList.toggle('ready', has);
  if (has) { touchActivity(); if (Date.now() - lastTypingSent > 2500 && sid && !ended) { lastTypingSent = Date.now(); api('/api/typing', { sid }); } }
});
el.ice.addEventListener('click', sendIcebreaker);
$('#skipBtn').addEventListener('click', () => { closeMenu(); haptic('tap'); doAction('skip'); });
$('#blockBtn').addEventListener('click', async () => { closeMenu(); if (await confirmSheet({ titleKey: 'block_title', bodyKey: 'block_body', confirmKey: 'block_yes', tone: 'danger' })) { haptic('confirm'); doAction('block'); } });
$('#reportBtn').addEventListener('click', () => { closeMenu(); openSheet('sheet-report'); });
$('#reportYes').addEventListener('click', () => {
  const reason = (document.querySelector('input[name="reason"]:checked') || {}).value || 'other';
  closeSheet('sheet-report'); haptic('confirm'); toast('report_done'); doAction('report', reason);
});
el.back.addEventListener('click', async () => {
  if (ended || await confirmSheet({ titleKey: 'leave_title', bodyKey: 'leave_body', confirmKey: 'leave_yes', cancelKey: 'leave_no', tone: 'danger' })) leaveRoom();
});
$('#cancelWait').addEventListener('click', leaveRoom);
$('#homeBtn').addEventListener('click', leaveRoom);
$('#againBtn').addEventListener('click', () => { el.input.value = ''; startMatching(lastOptions || { interests: [], dept: '', deptPref: 'any' }); });
$('#brand').addEventListener('click', e => { e.preventDefault(); });
$('#shareBtn').addEventListener('click', shareApp);
$('#inviteBtn').addEventListener('click', shareApp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { clearTabAlert(); if (sid) poll(); maybeSeen(); } });
window.addEventListener('focus', () => { clearTabAlert(); maybeSeen(); });
window.addEventListener('pagehide', () => { if (sid && view !== 'landing') navigator.sendBeacon('/api/leave', new Blob([JSON.stringify({ sid })], { type: 'application/json' })); });

/* ---- presence ---- */
async function ping() {
  if (document.hidden) return;
  const r = await api('/api/presence', { visitorId: visitorId(), inChat: view === 'chat' });
  if (r.status === 200) { hasCount = true; el.count.textContent = String(r.online); el.online.hidden = view !== 'landing'; }
}

/* ---- boot ---- */
bindDialogs(); initThemeButton(); initShare(); initInstall($('#installBtn'));
const cfg = await api('/api/config'); if (cfg.status === 200) config = cfg;
initLanding({ departments: config.departments || [], onStart: startMatching });
initLang(); syncSound(); setView('landing'); ping(); setInterval(ping, 5000);
document.documentElement.classList.add('ready');
