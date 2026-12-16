// Diktát písmen: hlas řekne písmeno, dítě ho napíše perem.
import { letterName } from '../content.js';
import { header, dots, pick, celebrate, wiggle, learnedLetters, ICON } from '../ui.js';
import { Pad, check, triesHtml, MAX_TRIES, GUIDE_AFTER } from '../pad.js';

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
  let tries = 0;

  function next() {
    const others = pool.filter((c) => c !== target);
    target = pick(others.length ? others : pool);
    state = {};
    firstTry = true;
    shown = false;
    tries = 0;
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
            <div class="pad-head"><strong>Napiš písmeno</strong><span id="tries">${triesHtml(tries)}</span></div>
            <div id="pad" class="pad-wrap pad-one"></div>
            <button class="btn btn-small" id="clear">${ICON.undo}Smazat</button>
          </section>
          <button class="btn btn-main" id="ok">${ICON.check}Hotovo</button>
        </aside>
      </main>`;
    pad?.destroy();
    pad = new Pad(root.querySelector('#pad'), { cells: 1 });
    if (tries >= GUIDE_AFTER) pad.setGuide(target);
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
    if (r.status === 'retry' && r.empty) return;
    if (r.status === 'correct') {
      app.store.record('seenLetters', target, firstTry);
      if (firstTry) app.store.goodToday('dictLetters');
      await celebrate(app, `${target}. Výborně!`, 1400, `${letterName(target)}. Výborně!`);
      if (!alive()) return;
      finish();
      return;
    }
    // Nepovedený pokus: ubere kolečko, ukáže předlohu, po 2. chybě i tečky k obtažení.
    firstTry = false;
    tries += 1;
    root.querySelector('#tries').innerHTML = triesHtml(tries);
    showHint();
    if (tries >= MAX_TRIES) return giveUp();
    const guideNow = tries === GUIDE_AFTER;
    if (tries >= GUIDE_AFTER) pad.setGuide(target);
    if (r.status === 'wrong') {
      app.say(
        guideNow
          ? `To je ${letterName(r.value)}. | V okénku je teď ${letterName(target)} z teček. | Obtáhni ho.`
          : `To je ${letterName(r.value)}. | Poslouchej: ${letterName(target)}. | Napiš ho podle předlohy.`,
      );
    } else if (guideNow) {
      setTimeout(() => alive() && app.say('Obtáhni tečky v okénku.'), 2500);
    }
  }

  /** Po posledním pokusu: řekneme správné písmeno a jdeme dál, aby dítě neuvázlo. */
  async function giveUp() {
    busy = true;
    pad.setGuide(target);
    app.store.record('seenLetters', target, false);
    await app.say(`Nevadí. | Je to písmeno ${letterName(target)}. | Příště to půjde. Jdeme dál.`);
    busy = false;
    if (!alive()) return;
    finish();
  }

  function finish() {
    if (app.taskCompleted('dictLetters')) return;
    index = (index + 1) % PER_SET;
    next();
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
