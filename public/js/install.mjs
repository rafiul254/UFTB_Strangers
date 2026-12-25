import { t } from './i18n.mjs';
import { $, openSheet, toast } from './ui.mjs';
import { isIosUa } from './features.mjs';

let deferred = null;
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

export function initInstall(btn) {
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  if (standalone()) return;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { deferred = null; btn.hidden = true; toast('installed'); });
  if (isIosUa(navigator.userAgent)) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch { /* dismissed */ } deferred = null; btn.hidden = true; return; }
    $('#installBody').textContent = t(isIosUa(navigator.userAgent) ? 'install_body_ios' : 'install_body_generic');
    openSheet('sheet-install');
  });
}
