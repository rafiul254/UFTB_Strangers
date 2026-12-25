import { t, onLangChange } from './i18n.mjs';

export const $ = (sel, root = document) => root.querySelector(sel);

export function initThemeButton(btn = $('#themeBtn')) {
  const sync = () => btn.setAttribute('aria-label', t(window.UFTBTheme.get() === 'dark' ? 'theme_to_light' : 'theme_to_dark'));
  btn.addEventListener('click', () => window.UFTBTheme.toggle());
  document.addEventListener('themechange', sync);
  onLangChange(sync); sync();
}

export function toast(key, vars) {
  const box = $('#toasts'), el = document.createElement('div');
  el.className = 'toast'; el.textContent = t(key, vars); box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3000);
}

/* Native <dialog> helpers: [data-open="id"] opens, [data-close] closes, a click on the backdrop closes. */
export function openSheet(id) { const d = document.getElementById(id); if (d && !d.open) d.showModal(); return d; }
export function closeSheet(id) { const d = document.getElementById(id); if (d && d.open) d.close(); }
export function bindDialogs() {
  document.addEventListener('click', e => {
    const opener = e.target.closest('[data-open]'); if (opener) { openSheet(opener.dataset.open); return; }
    if (e.target.closest('[data-close]')) { const d = e.target.closest('dialog'); if (d) d.close(); return; }
    if (e.target.matches('dialog.sheet')) e.target.close();
  });
}

export function confirmSheet({ titleKey, bodyKey, confirmKey, cancelKey = 'cancel', tone = 'primary' }) {
  const dlg = $('#sheet-confirm'), yes = $('#confirmYes'), no = $('#confirmNo');
  $('#confirmTitle').textContent = t(titleKey); $('#confirmBody').textContent = t(bodyKey);
  yes.textContent = t(confirmKey); no.textContent = t(cancelKey);
  yes.className = 'btn ' + (tone === 'danger' ? 'btn-danger' : 'btn-primary');
  return new Promise(resolve => {
    const done = () => { dlg.removeEventListener('close', done); resolve(dlg.returnValue === 'yes'); };
    dlg.returnValue = 'no'; dlg.addEventListener('close', done);
    yes.onclick = () => dlg.close('yes'); no.onclick = () => dlg.close('no'); dlg.showModal();
  });
}
export function showInfo(titleKey, bodyKey) { $('#infoTitle').textContent = t(titleKey); $('#infoBody').textContent = t(bodyKey); openSheet('sheet-info'); }
