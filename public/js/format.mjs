export function formatTime(ms, lang, timeZone) {
  try {
    return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: true, ...(timeZone ? { timeZone } : {}) }).format(ms);
  } catch { return new Date(ms).toLocaleTimeString(); }
}
export function isNearBottom({ scrollTop, scrollHeight, clientHeight }, slack = 80) {
  return scrollHeight - scrollTop - clientHeight <= slack;
}
export function shouldShowPill({ nearBottom, unread }) { return !nearBottom && unread > 0; }
export function endedKey(reason) {
  if (reason === 'skip') return 'end_skip';
  if (['name', 'location', 'social', 'contact', 'filter'].includes(reason)) return 'end_filter';
  if (reason === 'lost') return 'end_lost';
  return 'end_left';
}
export function sendOutcome(r) {
  if (r.blocked) return 'filtered';
  if (r.status === 409) return 'ended';
  if (r.status === 429) return 'slow';
  return r.status === 200 && r.ok ? 'ok' : 'error';
}
export function iceOutcome(r) {
  if (r.status === 200 && r.ok) return 'ok';
  if (r.status === 429) return 'cooldown';
  if (r.status === 409) return 'ended';
  return 'error';
}
