// Společné kousky rozhraní.
import { PRAISE } from './content.js';

export const ICON = {
  home: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>',
  speaker: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
  lock: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  undo: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  help: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>',
  play: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
  star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
};

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function header(title, right = '') {
  return `<header class="top">
    <a class="btn-icon" href="#home" aria-label="Domů">${ICON.home}</a>
    <button class="btn-voice" data-say aria-label="Přehrát zadání">${ICON.speaker}</button>
    <h1 class="top-title">${title}</h1>
    <div class="grow"></div>
    <div class="top-right">${right}</div>
  </header>`;
}

export function dots(total, current) {
  let h = '<div class="dots" aria-label="Úloha ' + (current + 1) + ' z ' + total + '">';
  for (let i = 0; i < total; i++) h += `<span class="dot ${i < current ? 'done' : i === current ? 'now' : ''}"></span>`;
  return h + '</div>';
}

export function rand(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** České tvary pro 1 / 2–4 / 5 a více, např. plural(n, ['den', 'dny', 'dní']). */
export function plural(n, [one, few, many]) {
  return n === 1 ? one : n >= 2 && n <= 4 ? few : many;
}

/** Písmena, která dítě už probírá: prvních 12 podle pořadí ze školy (rodič ho nastaví). */
export function learnedLetters(settings, count = 12) {
  return [...(settings.letterOrder || '')].filter((c) => /[A-Z]/.test(c)).slice(0, count);
}

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Oslava přes celou obrazovku. Skončí, až hlas dočte (nejméně `ms`, nejvýš 12 s).
 * `speech` = co má zaznít, pokud se liší od zobrazeného textu (např. jména písmen).
 */
export async function celebrate(app, text = pick(PRAISE), ms = 1300, speech = text) {
  const el = document.createElement('div');
  el.className = 'celebrate';
  el.innerHTML = `<div class="celebrate-badge">${ICON.check}</div><div class="celebrate-text">${esc(text)}</div>`;
  document.body.appendChild(el);
  await Promise.race([Promise.all([app.say(speech), sleep(ms)]), sleep(12000)]);
  await sleep(250);
  el.remove();
}

/** Jemné zatřesení prvkem (místo červeného křížku). */
export function wiggle(el) {
  if (!el) return;
  el.classList.remove('wiggle');
  void el.offsetWidth;
  el.classList.add('wiggle');
}
