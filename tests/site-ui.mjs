import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const listeners = {};
const notice = { hidden: true };
const dismiss = { addEventListener(type, listener) { listeners[type] = listener; } };
const favicon = { href: 'data:,' };
let drawnEmoji = '';
const values = new Map();
const context = vm.createContext({
  document: {
    getElementById(id) { return id === 'cookie-notice' ? notice : id === 'dismiss-cookie' ? dismiss : null; },
    querySelector(selector) { return selector === 'link[rel="icon"]' ? favicon : null; },
    createElement(tag) { return tag === 'canvas' ? {
      getContext() { return { fillText(emoji) { drawnEmoji = emoji; } }; },
      toDataURL() { return 'data:image/png;base64,AAAA'; }
    } : null; }
  },
  localStorage: {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, value); }
  }
});

new vm.Script(fs.readFileSync('public/assets/site.js', 'utf8')).runInContext(context);
assert.equal(drawnEmoji, '🦖');
assert.equal(favicon.type, 'image/png');
assert.match(favicon.href, /^data:image\/png/);
assert.equal(notice.hidden, false);
listeners.click();
assert.equal(notice.hidden, true);
assert.equal(values.get('rab-perjadin-privacy-notice-v1'), 'dismissed');

console.log('PASS: privacy notice opens, dismisses, and remembers the choice locally');
