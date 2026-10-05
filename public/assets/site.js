'use strict';

if (document.createElement && document.querySelector) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const icon = document.querySelector('link[rel="icon"]');
  if (context && icon) {
    context.font = '52px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('🦖', 32, 34);
    icon.type = 'image/png';
    icon.href = canvas.toDataURL('image/png');
  }
}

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
