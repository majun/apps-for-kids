// Diktát písmen: hlas řekne písmeno, dítě ho napíše perem.
import { letterName } from '../content.js';
import { header, dots, pick, celebrate, wiggle, learnedLetters, ICON } from '../ui.js';
import { Pad, check } from '../pad.js';

const PER_SET = 6;

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const pool = learnedLetters(s).filter((c) => /[A-Z]/.test(c));
  let index = 0;
  let target = null;
  let state;
  let firstTry;
  let pad;
  let shown = false;

  function next() {
    const others = pool.filter((c) => c !== target);
    target = pick(others.length ? others : pool);
    state = {};
    firstTry = true;
    shown = false;
    draw();
    app.instruct(`Napiš písmeno ${letterName(target)}.`);
  }

  function draw() {
    root.innerHTML = `
      ${header('Diktát písmen', dots(PER_SET, index))}
      <main class="answer-layout">
        <section class="panel dict-mat">
          <button class="btn-listen" id="listen" aria-label="Poslechnout znovu">${ICON.speaker}<span>Poslechni si písmeno</span></button>
          <div class="dict-show ${shown ? 'on' : ''}" id="show">${shown ? target : '?'}</div>
        </section>
        <aside class="side side-wide">
          <section class="panel pad-panel">
            <strong>Napiš písmeno</strong>
            <div id="pad" class="pad-wrap pad-one"></div>
            <button class="btn btn-small" id="clear">${ICON.undo} Smazat</button>
          </section>
          <button class="btn btn-main" id="ok">Hotovo</button>
        </aside>
      </main>`;
    pad?.destroy();
    pad = new Pad(root.querySelector('#pad'), { cells: 1 });
    root.querySelector('#listen').addEventListener('click', () => app.say(`písmeno ${letterName(target)}`));
    root.querySelector('#clear').addEventListener('click', () => pad.clear());
    root.querySelector('#ok').addEventListener('click', submit);
  }

  let busy = false;
  async function submit() {
    if (busy) return;
    busy = true;
    const r = await check(app, pad, { kind: 'letter', expected: target, state, options: pool });
    busy = false;
    if (!alive()) return;
    if (r.status === 'retry') {
      if (!r.empty) showHint(); // i po nečitelném pokusu ukážeme předlohu k opsání
      return;
    }
    if (r.status === 'correct') {
      app.store.record('seenLetters', target, firstTry);
      await celebrate(app, `${target}. Výborně!`, 1400, `${letterName(target)}. Výborně!`);
      if (!alive()) return;
      if (app.taskCompleted('dictLetters')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      showHint();
      app.say(`To je ${letterName(r.value)}. | Poslouchej: ${letterName(target)}. | Napiš ho podle předlohy.`);
    }
  }

  function showHint() {
    const show = root.querySelector('#show');
    if (!show) return;
    shown = true;
    show.textContent = target;
    show.classList.add('on');
    wiggle(show);
  }

  next();
  return () => pad?.destroy();
}
