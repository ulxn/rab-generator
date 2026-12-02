'use strict';

const notice = document.getElementById('cookie-notice');
const dismiss = document.getElementById('dismiss-cookie');
const storageKey = 'rab-perjadin-privacy-notice-v1';

if (notice && dismiss) {
  let hasDismissed = false;
  try { hasDismissed = localStorage.getItem(storageKey) === 'dismissed'; } catch {}
  notice.hidden = hasDismissed;
  dismiss.addEventListener('click', () => {
    notice.hidden = true;
    try { localStorage.setItem(storageKey, 'dismissed'); } catch {}
  });
}
