import { letterName } from '../content.js';
import { header, dots, shuffle, celebrate, wiggle, ICON } from '../ui.js';
import { wordPool } from './words.js';

const PER_SET = 4;

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let set;
  let cards;
  let placed;
  let selected = null;
  let showControl = false;
  let firstTry = true;
  let pressTimer = null;

  function next() {
    set = wordPool(s).slice(0, 3);
    cards = shuffle(set.map((w) => w.w));
    placed = [null, null, null];
    selected = null;
    showControl = false;
    firstTry = true;
    draw();
    app.instruct('Přečti si kartičky a polož každou pod správný obrázek. Ťukni na kartičku a pak na místo pod obrázkem.');
  }

  function draw() {
    const tray = cards.filter((c) => !placed.includes(c));
    root.innerHTML = `
      ${header('Přečti a přiřaď kartičku', dots(PER_SET, index))}
      <main class="read-layout">
        <div class="read-main">
          <div class="pictures">
            ${set
              .map(
                (w, i) => `<div class="pic-col">
                  <div class="picture">${w.e}</div>
                  ${showControl ? `<div class="control">${w.w}</div>` : ''}
                  <button class="drop ${placed[i] ? 'full' : selected ? 'target' : ''}" data-drop="${i}">${placed[i] ?? ''}</button>
                </div>`,
              )
              .join('')}
          </div>
          <section class="panel tray">
            <strong>Kartičky</strong>
            <div class="cards">
              ${tray.map((c) => `<button class="word ${selected === c ? 'on' : ''}" data-card="${c}">${c}</button>`).join('') || '<span class="small">Všechny kartičky jsou na místě.</span>'}
            </div>
          </section>
        </div>
        <aside class="side">
          <button class="btn btn-toggle ${showControl ? 'on' : ''}" id="control" aria-pressed="${showControl}">
            ${ICON.help}<span>${showControl ? 'Schovat kontrolní kartu' : 'Ukaž kontrolní kartu'}</span>
          </button>
          ${showControl ? '<p class="small control-note">Kontrolní karta je vidět (zelená slova pod obrázky).</p>' : ''}
          <p class="small">Když nevíš, podrž prst na kartičce a uslyšíš písmena.</p>
        </aside>
      </main>`;

    root.querySelectorAll('[data-card]').forEach((b) => {
      b.addEventListener('click', () => {
        selected = selected === b.dataset.card ? null : b.dataset.card;
        draw();
      });
      b.addEventListener('pointerdown', () => {
        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => alive() && app.say([...b.dataset.card].map(letterName).join(', ')), 600);
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(pressTimer));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    root.querySelectorAll('[data-drop]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.drop);
        if (placed[i]) {
          placed[i] = null;
        } else if (selected) {
          placed[i] = selected;
          selected = null;
        } else {
          app.say('Nejdřív ťukni na kartičku.');
          return;
        }
        draw();
        if (!placed.includes(null)) check();
      }),
    );
    root.querySelector('#control').addEventListener('click', () => {
      showControl = !showControl;
      if (showControl) firstTry = false;
      draw();
    });
  }

  async function check() {
    const ok = placed.every((w, i) => w === set[i].w);
    if (ok) {
      set.forEach((w) => app.store.record('words', w.w, firstTry));
      app.store.result('read', firstTry, 3, 3);
      await celebrate(app, 'Všechno sedí. Výborně!', 1500);
      if (!alive()) return;
      if (app.taskCompleted('read')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      showControl = true;
      draw();
      wiggle(root.querySelector('.pictures'));
      app.say('Porovnej kartičky s kontrolní kartou. | Kartičku vrátíš ťuknutím. | Když slovo nevíš, podrž na kartičce prst a uslyšíš písmena.');
    }
  }

  next();
  return () => clearTimeout(pressTimer);
}
