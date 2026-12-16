import { THEMES } from '../content.js';
import { ICON, esc, plural } from '../ui.js';

const NUMBERS = [
  { id: 'beads', href: '#beads', title: 'Sčítání s korálky', art: '<span class="art-beads"><i style="background:#ec407a"></i><i style="background:#ec407a"></i><i style="background:#ec407a"></i><b>+</b><i style="background:#fdd835"></i><i style="background:#fdd835"></i></span>' },
  { id: 'subtract', href: '#subtract', title: 'Odčítání', art: '<span class="art-beads"><i style="background:#8e24aa"></i><i style="background:#8e24aa"></i><i style="background:#8e24aa"></i><i class="gone" style="background:#8e24aa"></i><i class="gone" style="background:#8e24aa"></i></span>' },
  { id: 'compare', href: '#compare', title: 'Co je víc?', art: '<span class="art-big">&lt; &gt; =</span>' },
  { id: 'count', href: '#count', title: 'Spočítej a napiš', art: '<span class="art-row">🚗🚗🚗 → <u>3</u></span>' },
  { id: 'dictNumbers', href: '#dictNumbers', title: 'Diktát čísel', art: '<span class="art-row">🔊 → 12</span>' },
  { id: 'decompose', href: '#decompose', title: 'Domeček čísel', art: '<span class="art-row">🏠 7 = 3 + <u>?</u></span>' },
  { id: 'numberline', href: '#numberline', title: 'Číselná osa', art: '<span class="art-row art-line">0 · · 🚗 · · 6</span>' },
  { id: 'missing', href: '#missing', title: 'Kde chybí číslo?', art: '<span class="art-row">4 5 <u>&nbsp;?&nbsp;</u> 7</span>' },
  { id: 'writeNumbers', href: '#write/numbers', title: 'Psaní číslic', art: '<span class="art-glyph">7</span>' },
];

const LETTERS = [
  { id: 'writeLetters', href: '#write/letters', title: 'Psaní písmen', art: '<span class="art-glyph">M</span>' },
  { id: 'dictLetters', href: '#dictLetters', title: 'Diktát písmen', art: '<span class="art-row">🔊 → <b class="c">L</b></span>' },
  { id: 'sounds', href: '#sounds', title: 'Kde slyšíš hlásku?', art: '<span class="art-row">👂 <i class="art-pos"><i class="on"></i><i></i><i></i></i></span>' },
  { id: 'syllables', href: '#syllables', title: 'Slabiky', art: '<span class="art-row"><b class="c">M</b><b class="v">A</b>&nbsp;<b class="c">L</b><b class="v">E</b></span>' },
  { id: 'first', href: '#first', title: 'První písmeno', art: '<span class="art-row">🦁 → L ?</span>' },
  { id: 'words', href: '#words', title: 'Skládám slova', art: '<span class="art-row"><b class="v">A</b><b class="c">U</b><b class="c">T</b><b class="v">O</b></span>' },
  { id: 'read', href: '#read', title: 'Čtu a přiřazuji', art: '<span class="art-row">🚀 ↔ RAKETA</span>' },
  { id: 'memory', href: '#memory', title: 'Pexeso', art: '<span class="art-row">🐶 ⇄ PES</span>' },
];

/** Dnešní stav hry: kolik úloh dítě udělalo (✓) a kolik z nich napoprvé (★). */
function status(t, id) {
  const n = t.counts[id] ?? 0;
  if (!n) return '';
  const good = Math.min(n, t.good?.[id] ?? 0);
  return `<span class="tile-status" aria-label="Dnes ${n}, napoprvé ${good}"><b class="st-done">${ICON.check}${n}</b>${good ? `<b class="st-good">${ICON.star}${good}</b>` : ''}</span>`;
}

function tiles(list, enabled, locked, t) {
  return list
    .map((x) => {
      const inner = `<span class="tile-art">${x.art}</span><strong>${x.title}</strong>${status(t, x.id)}`;
      const played = t.counts[x.id] ? 'tile-played' : '';
      return enabled[x.id] && !locked
        ? `<a class="tile ${played}" href="${x.href}">${inner}</a>`
        : `<div class="tile tile-off ${played}" aria-disabled="true">${inner}</div>`;
    })
    .join('');
}

export function render(root, app) {
  const s = app.settings;
  const t = app.store.today();
  const locked = app.isLocked();
  const pct = Math.min(100, Math.round((t.seconds / (s.goalMin * 60)) * 100));
  const mins = Math.floor(t.seconds / 60);
  const done = Object.values(t.counts).filter(Boolean);
  const games = done.length;
  const tasks = done.reduce((a, b) => a + b, 0);
  const hello = s.name ? `Ahoj, ${esc(s.name)}!` : 'Ahoj!';

  root.innerHTML = `
  <header class="top">
    <button class="btn-voice" data-say aria-label="Přehrát">${ICON.speaker}</button>
    <h1 class="top-title">${hello} ${locked ? 'Dnes máš hotovo.' : 'Co dnes zkusíš?'}</h1>
    <div class="grow"></div>
    <div class="today">
      <div class="today-label">Dnes ${mins} z ${s.goalMin} minut${games ? ` · ${games} ${plural(games, ['hra', 'hry', 'her'])}, ${tasks} ${plural(tasks, ['úloha', 'úlohy', 'úloh'])}` : ''}</div>
      <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>
    <button class="btn-lock" id="lock" aria-label="Pro rodiče (podržet 3 sekundy)">${ICON.lock}<span class="lock-fill"></span></button>
  </header>
  ${locked ? '<div class="locked-banner">Dnes máš hotovo, výborně! Zítra zase. <a href="#done">Co jsem dnes dělal</a></div>' : ''}
  <main class="home-grid">
    <section class="panel">
      <h2><span class="badge">12</span>Čísla 0–${s.maxNumber}</h2>
      <div class="tiles">${tiles(NUMBERS, s.enabled, locked, t)}</div>
    </section>
    <section class="panel">
      <h2><span class="badge">A</span>Písmena a slova</h2>
      <div class="tiles">${tiles(LETTERS, s.enabled, locked, t)}</div>
    </section>
  </main>
  <footer class="worlds">
    <strong>Můj svět:</strong>
    ${Object.entries(THEMES)
      .map(([id, th]) => `<button class="chip ${s.theme === id ? 'on' : ''}" data-theme="${id}">${th.helper} ${th.name}</button>`)
      .join('')}
  </footer>`;

  // Pozdrav nahlas jen při prvním otevření; při návratu domů se nečte znovu (přehraje ho tlačítko reproduktoru).
  app.instruct(locked ? `${hello} Dnes máš hotovo. Zítra zase!` : `${hello} Co dnes zkusíš? Vyber si, co tě baví.`, { silent: app.greeted });
  app.greeted = true;

  root.querySelectorAll('[data-theme]').forEach((b) =>
    b.addEventListener('click', () => {
      s.theme = b.dataset.theme;
      app.store.save();
      app.route();
      app.say(THEMES[s.theme].name);
    }),
  );

  // Rodičovský vstup: podržet zámek 3 sekundy.
  const lock = root.querySelector('#lock');
  let timer = null;
  const cancel = () => {
    clearTimeout(timer);
    lock.classList.remove('holding');
  };
  lock.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lock.classList.add('holding');
    timer = setTimeout(() => {
      cancel();
      app.go('parent');
    }, 3000);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) lock.addEventListener(ev, cancel);
  lock.addEventListener('contextmenu', (e) => e.preventDefault());
  return cancel;
}
