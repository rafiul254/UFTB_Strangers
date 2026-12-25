// Small pure helpers for the realtime and sharing features (unit-tested in test/features.test.mjs).
export const BASE_TITLE = 'UFTB_strangers';
export const SILENCE_MS = 20000;
export function tabTitle(unread, template, base = BASE_TITLE) { return unread > 0 ? template.replace('{n}', String(unread)) : base; }
export function shouldNotify({ hidden, focused }) { return !!hidden || !focused; }
export function shouldSuggest({ now, lastActivity, ended, shown, peerTyping, threshold = SILENCE_MS }) { return !ended && !shown && !peerTyping && now - lastActivity >= threshold; }
export function lastSeenId(mine, peerSeen) {
  let best = null;
  for (const m of mine) if (Number.isInteger(m.id) && m.id <= peerSeen && (best === null || m.id > best)) best = m.id;
  return best;
}
export function facebookShareUrl(url) { return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url); }
export function isIosUa(ua) { return /iphone|ipad|ipod/i.test(ua || ''); }
