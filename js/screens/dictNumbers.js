// Diktát čísel: hlas řekne číslo, dítě ho napíše perem.
import { header, dots, rand, celebrate, wiggle, ICON } from '../ui.js';
import { Pad, check, triesHtml, MAX_TRIES, GUIDE_AFTER } from '../pad.js';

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
  let tries = 0;

  function next() {
    task = makeTask(app.store.data.levels.dictNumbers, max, task.n);
    state = {};
    firstTry = true;
    shown = false;
    tries = 0;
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
            <div class="pad-head"><strong>Napiš číslo</strong><span id="tries">${triesHtml(tries)}</span></div>
            <div id="pad" class="pad-wrap"></div>
            <button class="btn btn-small" id="clear">${ICON.undo}Smazat</button>
          </section>
          <button class="btn btn-main" id="ok">${ICON.check}Hotovo</button>
        </aside>
      </main>`;
    pad?.destroy();
    pad = new Pad(root.querySelector('#pad'), { cells: 2 });
    if (tries >= GUIDE_AFTER) pad.setGuide(String(task.n));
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
    if (r.status === 'retry' && r.empty) return;
    if (r.status === 'correct') {
      app.store.record('seenNumbers', String(task.n), firstTry);
      app.store.result('dictNumbers', firstTry, 2);
      await celebrate(app, `${task.n}. Výborně!`, 1500);
      if (!alive()) return;
      finish();
      return;
    }
    // Nepovedený pokus (špatné číslo, nebo nečitelné): ubere kolečko a přidá nápovědu.
    firstTry = false;
    tries += 1;
    root.querySelector('#tries').innerHTML = triesHtml(tries);
    showHint();
    if (tries >= MAX_TRIES) return giveUp();
    const guideNow = tries === GUIDE_AFTER;
    if (tries >= GUIDE_AFTER) pad.setGuide(String(task.n));
    if (r.status === 'wrong') {
      app.say(
        guideNow
          ? `To je ${r.value}. | V okénkách je teď číslo ${task.n} z teček. | Obtáhni ho.`
          : `To je ${r.value}. Poslouchej: ${task.n}.${howToWrite(task.n)} Napiš ho podle předlohy.`,
      );
    } else if (guideNow) {
      setTimeout(() => alive() && app.say('Obtáhni tečky v okénkách.'), 2500);
    }
  }

  /** Po posledním pokusu: řekneme správné číslo a jdeme dál, aby dítě neuvázlo. */
  async function giveUp() {
    busy = true;
    pad.setGuide(String(task.n));
    app.store.record('seenNumbers', String(task.n), false);
    app.store.result('dictNumbers', false, 2);
    await app.say(`Nevadí. | Je to číslo ${task.n}. | Příště to půjde. Jdeme dál.`);
    busy = false;
    if (!alive()) return;
    finish();
  }

  function finish() {
    if (app.taskCompleted('dictNumbers')) return;
    index = (index + 1) % PER_SET;
    next();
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
