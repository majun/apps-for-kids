// Diktát čísel: hlas řekne číslo, dítě ho napíše perem.
import { header, dots, rand, celebrate, wiggle, ICON } from '../ui.js';
import { Pad, check } from '../pad.js';

const PER_SET = 6;

export function makeTask(level, max, prev = -1) {
  let n;
  do n = level === 1 ? rand(0, 10) : rand(0, max);
  while (n === prev);
  return { n };
}

/** „14 se píše 1 a 4“ – hlas přečte „jedna a čtyři“. */
const howToWrite = (n) => (n > 9 ? ` ${n} se píše ${[...String(n)].join(' a ')}.` : '');

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const max = s.maxNumber;
  let index = 0;
  let task = { n: -1 };
  let state;
  let firstTry;
  let pad;
  let shown = false;

  function next() {
    task = makeTask(app.store.data.levels.dictNumbers, max, task.n);
    state = {};
    firstTry = true;
    shown = false;
    draw();
    app.instruct(`Napiš číslo ${task.n}.`);
  }

  function draw() {
    root.innerHTML = `
      ${header('Diktát čísel', dots(PER_SET, index))}
      <main class="answer-layout">
        <section class="panel dict-mat">
          <button class="btn-listen" id="listen" aria-label="Poslechnout znovu">${ICON.speaker}<span>Poslechni si číslo</span></button>
          <div class="dict-show ${shown ? 'on' : ''}" id="show">${shown ? task.n : '?'}</div>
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
    root.querySelector('#listen').addEventListener('click', () => app.say(`${task.n}`));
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
      if (!r.empty) showHint(); // i po nečitelném pokusu ukážeme předlohu k opsání
      return;
    }
    if (r.status === 'correct') {
      app.store.record('seenNumbers', String(task.n), firstTry);
      app.store.result('dictNumbers', firstTry, 2);
      await celebrate(app, `${task.n}. Výborně!`, 1500);
      if (!alive()) return;
      if (app.taskCompleted('dictNumbers')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      // ukážeme správné číslo jako předlohu a dítě ho napíše znovu
      firstTry = false;
      showHint();
      app.say(`To je ${r.value}. Poslouchej: ${task.n}.${howToWrite(task.n)} Napiš ho podle předlohy.`);
    }
  }

  function showHint() {
    const show = root.querySelector('#show');
    if (!show) return;
    shown = true;
    show.textContent = task.n;
    show.classList.add('on');
    wiggle(show);
  }

  next();
  return () => pad?.destroy();
}
