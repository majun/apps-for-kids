// Odčítání s korálky: ťuknutím korálky „odebírám“, zbytek spočítám.
import { BEAD_COLORS } from '../content.js';
import { header, dots, rand, plural, celebrate, wiggle, ICON } from '../ui.js';

const PER_SET = 8;
const BEADS = ['korálek', 'korálky', 'korálků'];
// „1 korálek“ by hlas přečetl „jedna korálek“, proto číslovku 1 píšeme slovem.
const beads = (n) => `${n === 1 ? 'jeden' : n} ${plural(n, BEADS)}`;

export function makeTask(level, max) {
  const a = level === 1 ? rand(2, 10) : rand(6, Math.max(10, max));
  const b = rand(1, level === 1 ? a - 1 : Math.min(a - 1, 10));
  return { a, b, diff: a - b };
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let task;
  let removed;
  let answer;
  let firstTry;

  function next() {
    task = makeTask(app.store.data.levels.subtract, s.maxNumber);
    removed = new Set();
    answer = null;
    firstTry = true;
    draw();
    app.instruct(
      `Máš ${beads(task.a)}. | Odeber ${beads(task.b)}: ťukni na ${task.b === 1 ? 'něj' : 'ně'}. | Kolik ti jich zůstane?`,
    );
  }

  function beadsHtml() {
    const color = BEAD_COLORS[task.a > 10 ? 10 : task.a];
    let h = '<div class="sub-beads">';
    for (let i = 0; i < task.a; i++) {
      const c = task.a > 10 && i >= 10 ? BEAD_COLORS[task.a - 10] : color;
      h += `<button class="sub-bead ${removed.has(i) ? 'gone' : ''}" data-i="${i}" aria-label="korálek"><i class="bead" style="--c:${c}"></i></button>`;
      if (i === 9 && task.a > 10) h += '<span class="count-gap"></span>';
    }
    return h + '</div>';
  }

  function draw() {
    const top = Math.min(task.a, s.maxNumber);
    const tilesHtml = Array.from({ length: top + 1 }, (_, n) => `<button class="num ${answer === n ? 'on' : ''}" data-num="${n}">${n}</button>`).join('');
    root.innerHTML = `
      ${header('Kolik zůstane?', dots(PER_SET, index))}
      <main class="beads-layout">
        <section class="panel mat">
          <div class="equation"><span>${task.a}</span><span class="op">−</span><span>${task.b}</span><span class="op">=</span><span class="answer-box" id="ans">${answer ?? ''}</span></div>
          ${beadsHtml()}
          <div class="hint" id="took">Odebráno: ${removed.size} z ${task.b}</div>
        </section>
        <aside class="side">
          <section class="panel">
            <strong>Odpověď</strong>
            <div class="num-grid">${tilesHtml}</div>
          </section>
          <button class="btn btn-main" id="ok" ${answer === null ? 'disabled' : ''}>${ICON.check}Hotovo</button>
        </aside>
      </main>`;

    root.querySelectorAll('[data-i]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        if (removed.has(i)) removed.delete(i);
        else removed.add(i);
        b.classList.toggle('gone', removed.has(i));
        root.querySelector('#took').textContent = `Odebráno: ${removed.size} z ${task.b}`;
        if (removed.has(i)) app.say(String(removed.size));
        // počítání zbytku necháváme na dítěti; jen zvýrazníme, co zůstalo
        root.querySelector('.sub-beads').classList.toggle('took-all', removed.size === task.b);
      }),
    );
    root.querySelectorAll('[data-num]').forEach((b) =>
      b.addEventListener('click', () => {
        answer = Number(b.dataset.num);
        app.say(String(answer));
        root.querySelectorAll('[data-num]').forEach((x) => x.classList.toggle('on', Number(x.dataset.num) === answer));
        root.querySelector('#ans').textContent = answer;
        root.querySelector('#ok').disabled = false;
      }),
    );
    root.querySelector('#ok').addEventListener('click', submit);
  }

  async function submit() {
    if (answer === task.diff) {
      app.store.result('subtract', firstTry, 2);
      app.store.record('seenNumbers', String(task.diff), firstTry);
      await celebrate(app, `${task.a} − ${task.b} = ${task.diff}. Výborně!`, 1800, `${task.a} minus ${task.b} je ${task.diff}. Výborně!`);
      if (!alive()) return;
      if (app.taskCompleted('subtract')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      answer = null;
      root.querySelector('#ans').textContent = '';
      root.querySelector('#ok').disabled = true;
      root.querySelectorAll('[data-num]').forEach((x) => x.classList.remove('on'));
      wiggle(root.querySelector('#ans'));
      app.say(
        removed.size === task.b
          ? 'Skoro. Spočítej korálky, které zůstaly, a zkus to znovu.'
          : removed.size > task.b
          ? `Skoro. Odebrat máš jen ${beads(task.b)}. Ťukni na zhasnuté korálky a vrať je zpátky.`
          : `Skoro. Ťukni na ${beads(task.b)}, ať zmizí. Pak spočítej, kolik jich zůstalo.`,
      );
    }
  }

  next();
}
