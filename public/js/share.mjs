import { t } from './i18n.mjs';
import { $, openSheet, toast } from './ui.mjs';
import { facebookShareUrl } from './features.mjs';

const siteUrl = () => location.origin + '/';

export function initShare() {
  $('#shareFb').href = facebookShareUrl(siteUrl());
  $('#shareCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(siteUrl()); toast('link_copied'); } catch { toast('err_generic'); }
  });
}
/* Mobile: the native share sheet with the story image attached (Facebook, Messenger, WhatsApp...). Otherwise: our own sheet. */
export async function shareApp() {
  const data = { title: t('share_title'), text: t('share_text'), url: siteUrl() };
  try {
    if (navigator.canShare) {
      const blob = await (await fetch('/img/share-story.png')).blob();
      const file = new File([blob], 'uftb-strangers.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ ...data, files: [file] }); return; }
    }
    if (navigator.share) { await navigator.share(data); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  openSheet('sheet-share');
}
