// Spočítej obrázky a napiš číslo perem. Tablet číslo přečte.
import { THEMES } from '../content.js';
import { header, dots, rand, pick, celebrate, wiggle, ICON } from '../ui.js';
import { Pad, check } from '../pad.js';

const PER_SET = 6;

export function makeTask(level, max) {
  return { n: level === 1 ? rand(1, 10) : rand(5, Math.max(10, max)) };
}

/** Obrázky po pěticích, desítky vedle sebe (jako na počítadle). */
function itemsHtml(n, emoji) {
  let h = '';
  for (let t = 0; t < n; t += 10) {
    h += '<div class="frame">';
    for (let i = t; i < Math.min(n, t + 10); i++) h += `<button class="item" data-i="${i}">${emoji}</button>`;
    h += '</div>';
  }
  return h;
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const max = s.maxNumber;
  let index = 0;
  let task;
  let state;
  let firstTry;
  let pad;
  let counted;
  let shown;

  function next() {
    task = makeTask(app.store.data.levels.count, max);
    task.emoji = pick(THEMES[s.theme].items);
    state = {};
    firstTry = true;
    counted = 0;
    shown = false;
    draw();
    app.instruct('Kolik obrázků vidíš? | Spočítej je a napiš číslo do okének.');
  }

  function draw() {
    root.innerHTML = `
      ${header('Spočítej a napiš', dots(PER_SET, index))}
      <main class="answer-layout">
        <section class="panel count-mat">
          <div class="frames">${itemsHtml(task.n, task.emoji)}</div>
          <button class="btn btn-small" id="again">Počítat znovu</button>
          ${shown ? `<div class="hint-number" id="show"><span>Napiš:</span> ${task.n}</div>` : ''}
        </section>
        <aside class="side side-wide">
          <section class="panel pad-panel">
            <strong>Napiš číslo</strong>
            <div id="pad" class="pad-wrap"></div>
            <button class="btn btn-small" id="clear">${ICON.undo} Smazat</button>
          </section>
          <button class="btn btn-main" id="ok">Hotovo</button>
        </aside>
      </main>`;
    pad?.destroy();
    pad = new Pad(root.querySelector('#pad'), { cells: 2 });
    root.querySelectorAll('[data-i]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.classList.contains('counted')) return;
        b.classList.add('counted');
        counted += 1;
        app.say(String(counted));
      }),
    );
    root.querySelector('#again').addEventListener('click', () => {
      counted = 0;
      root.querySelectorAll('.item.counted').forEach((b) => b.classList.remove('counted'));
    });
    root.querySelector('#clear').addEventListener('click', () => pad.clear());
    root.querySelector('#ok').addEventListener('click', submit);
  }

  let busy = false;
  async function submit() {
    if (busy) return;
    busy = true;
    const options = Array.from({ length: max + 1 }, (_, i) => String(i));
    const r = await check(app, pad, { kind: 'number', expected: String(task.n), state, options });
    busy = false;
    if (!alive()) return;
    if (r.status === 'retry') {
      if (!r.empty && !shown) {
        // i po nečitelném pokusu ukážeme správné číslo k opsání
        shown = true;
        draw();
        wiggle(root.querySelector('#show'));
      }
      return;
    }
    if (r.status === 'correct') {
      app.store.record('seenNumbers', String(task.n), firstTry);
      app.store.result('count', firstTry, 2);
      await celebrate(app, `Ano, ${task.n}! Výborně!`, 1600);
      if (!alive()) return;
      if (app.taskCompleted('count')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      // nápověda: ukážeme správné číslo jako předlohu k opsání
      firstTry = false;
      shown = true;
      draw();
      wiggle(root.querySelector('#show'));
      app.say(`To je ${r.value}. | Obrázků je ${task.n}. | Opiš číslo ${task.n} do okénka.`);
    }
  }

  next();
  return () => pad?.destroy();
}
