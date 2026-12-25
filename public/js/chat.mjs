import { t, getLang, onLangChange } from './i18n.mjs';
import { formatTime, isNearBottom } from './format.mjs';
import { lastSeenId } from './features.mjs';

export function createThread(el) {
  let lastWho = null, typingEl = null, seenEl = null, mine = [];
  const stamp = ms => { const s = document.createElement('span'); s.className = 'time'; s.dataset.ms = String(ms); s.textContent = formatTime(ms, getLang()); return s; };
  const row = (who, text, ms) => {
    const r = document.createElement('div'), b = document.createElement('div');
    r.className = 'msg ' + who + (lastWho === who ? ' cont' : ''); b.className = 'bubble'; b.textContent = text;
    r.append(b, stamp(ms)); lastWho = who; return r;
  };
  const place = node => { const stick = isNearBottom(el); if (typingEl) el.insertBefore(node, typingEl); else el.appendChild(node); return stick; };
  onLangChange(() => el.querySelectorAll('.time').forEach(s => { s.textContent = formatTime(Number(s.dataset.ms), getLang()); }));
  return {
    clear() { el.replaceChildren(); lastWho = null; typingEl = null; seenEl = null; mine = []; },
    addHello() { const d = document.createElement('div'); d.className = 'sys'; d.dataset.i18n = 'chat_hello'; d.textContent = t('chat_hello'); el.appendChild(d); lastWho = null; },
    addMine(text, ms = Date.now()) {
      const r = row('me', text, ms); r.classList.add('pending'); const entry = { el: r, id: null }; mine.push(entry);
      place(r); el.scrollTop = el.scrollHeight; return entry;
    },
    markSent(entry, id) { entry.id = Number.isInteger(id) ? id : null; entry.el.classList.remove('pending', 'failed'); entry.el.querySelector('.retry')?.remove(); },
    markFailed(entry, onRetry) {
      entry.el.classList.remove('pending'); entry.el.classList.add('failed');
      if (entry.el.querySelector('.retry')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'retry'; b.dataset.i18n = 'retry'; b.textContent = t('retry');
      b.addEventListener('click', () => onRetry(entry)); entry.el.appendChild(b);
    },
    markRetrying(entry) { entry.el.classList.remove('failed'); entry.el.classList.add('pending'); entry.el.querySelector('.retry')?.remove(); },
    remove(entry) { entry.el.remove(); mine = mine.filter(m => m !== entry); },
    setSeen(peerSeen) {
      const id = lastSeenId(mine, peerSeen); if (id === null) return;
      const entry = mine.find(m => m.id === id); if (!entry || (seenEl && seenEl.parentNode === entry.el)) return;
      seenEl?.remove(); seenEl = document.createElement('span'); seenEl.className = 'seen-tag'; seenEl.dataset.i18n = 'seen'; seenEl.textContent = t('seen'); entry.el.appendChild(seenEl);
    },
    setTyping(on) {
      if (on && !typingEl) {
        const stick = isNearBottom(el), r = document.createElement('div'), b = document.createElement('div');
        r.className = 'msg them typing'; r.setAttribute('role', 'status'); r.dataset.i18nAria = 'typing_aria'; r.setAttribute('aria-label', t('typing_aria'));
        b.className = 'bubble'; b.append(document.createElement('i'), document.createElement('i'), document.createElement('i')); r.append(b);
        typingEl = r; el.appendChild(r); if (stick) el.scrollTop = el.scrollHeight;
      } else if (!on && typingEl) { typingEl.remove(); typingEl = null; }
    },
    addTheirs(text, ms = Date.now()) { const stick = place(row('them', text, ms)); if (stick) el.scrollTop = el.scrollHeight; return stick; },
    addCard(text) {
      const c = document.createElement('div'), label = document.createElement('div'), name = document.createElement('span'), q = document.createElement('p');
      c.className = 'card-ice'; label.className = 'card-label'; name.dataset.i18n = 'ice_card'; name.textContent = t('ice_card');
      label.append('🎲 ', name); q.textContent = text; c.append(label, q);
      const stick = place(c); lastWho = null; if (stick) el.scrollTop = el.scrollHeight; return stick;
    },
    scrollToBottom() { el.scrollTop = el.scrollHeight; },
    nearBottom() { return isNearBottom(el); }
  };
}
