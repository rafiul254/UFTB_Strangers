import { t, applyI18n } from './i18n.mjs';
import { $, openSheet, closeSheet, toast } from './ui.mjs';
import { api } from './api.mjs';
import { verifyErrorKey } from './errors.mjs';

export function openVerify(onDone) {
  const form = $('#verifyForm'), input = $('#verifyInput'), btn = $('#verifyBtn'), body = $('#verifyBody');
  let step = 'email', email = '';
  input.type = 'email'; input.value = ''; input.removeAttribute('maxlength'); input.setAttribute('inputmode', 'email');
  input.dataset.i18nPlaceholder = 'verify_email_ph'; btn.dataset.i18n = 'verify_send'; body.dataset.i18n = 'verify_body';
  applyI18n($('#sheet-verify')); openSheet('sheet-verify'); input.focus();
  form.onsubmit = async e => {
    e.preventDefault(); btn.disabled = true;
    try {
      if (step === 'email') {
        email = input.value.trim().toLowerCase();
        const r = await api('/api/verify/request', { email });
        if (r.status !== 200) return toast(verifyErrorKey(r.status));
        step = 'code'; delete body.dataset.i18n; body.textContent = t('verify_code_body', { email });
        input.type = 'text'; input.value = ''; input.maxLength = 6; input.setAttribute('inputmode', 'numeric');
        input.dataset.i18nPlaceholder = 'verify_code_ph'; btn.dataset.i18n = 'verify_confirm'; applyI18n($('#sheet-verify')); input.focus();
      } else {
        const r = await api('/api/verify/confirm', { email, code: input.value.trim() });
        if (r.status !== 200 || !r.token) return toast(verifyErrorKey(r.status));
        try { localStorage.setItem('uftbToken', r.token); } catch { /* ignore */ }
        closeSheet('sheet-verify'); onDone();
      }
    } finally { btn.disabled = false; }
  };
}
