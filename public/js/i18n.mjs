import { STRINGS } from './strings.mjs';

const KEY = 'uftbLang';
const listeners = new Set();
let current = 'en';

export function detectLang(saved, navLang) {
  if (saved === 'en' || saved === 'bn') return saved;
  return String(navLang || '').toLowerCase().startsWith('bn') ? 'bn' : 'en';
}
export const getLang = () => current;
export function t(key, vars) {
  let s = (STRINGS[current] && STRINGS[current][key]) ?? STRINGS.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', String(v));
  return s;
}
export function onLangChange(fn) { listeners.add(fn); }
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}
export function setLang(l) {
  current = l === 'bn' ? 'bn' : 'en';
  try { localStorage.setItem(KEY, current); } catch { /* private mode */ }
  document.documentElement.lang = current;
  document.querySelectorAll('#langSwitch [data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === current)));
  applyI18n();
  listeners.forEach(fn => fn(current));
}
export function initLang() {
  let saved = null; try { saved = localStorage.getItem(KEY); } catch { /* ignore */ }
  document.querySelectorAll('#langSwitch [data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  setLang(detectLang(saved, navigator.language));
}
