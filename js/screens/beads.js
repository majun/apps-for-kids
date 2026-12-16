import { BEAD_COLORS, THEMES } from '../content.js';
import { header, dots, rand, celebrate, wiggle, ICON } from '../ui.js';

const PER_SET = 8;

export function makeTask(level, max) {
  const limit = level === 1 ? 10 : max;
  let a;
  let b;
  do {
    a = rand(1, Math.min(10, limit - 1));
    b = rand(1, Math.min(10, limit - a));
  } while (level > 1 && a + b <= 10 && Math.random() < 0.6);
  return { a, b, sum: a + b };
}

export function bar(n) {
  if (n > 10) return bar(10) + bar(n - 10);
  const c = BEAD_COLORS[n];
  return `<span class="bead-bar">${`<i class="bead" style="--c:${c}"></i>`.repeat(n)}</span>`;
}

function countRow(sum) {
  let h = '<div class="count-row">';
  for (let i = 1; i <= sum; i++) {
    const c = i <= 10 && sum > 10 ? BEAD_COLORS[10] : BEAD_COLORS[sum > 10 ? sum - 10 : sum];
    h += `<button class="count-bead" data-n="${i}" aria-label="${i}"><i class="bead" style="--c:${c}"></i><span>${i}</span></button>`;
    if (i === 10 && sum > 10) h += '<span class="count-gap"></span>';
  }
  return h + '</div>';
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let task;
  let answer = null;
  let firstTry = true;
  let counting = false;

  function next() {
    task = makeTask(app.store.data.levels.beads, s.maxNumber);
    answer = null;
    firstTry = true;
    counting = false;
    draw();
    app.instruct(`Kolik je ${task.a} plus ${task.b}? Spočítej korálky a ťukni na číslo.`);
  }

  function draw() {
    const tilesHtml = Array.from({ length: s.maxNumber + 1 }, (_, n) => `<button class="num ${answer === n ? 'on' : ''}" data-num="${n}">${n}</button>`).join('');
    root.innerHTML = `
      ${header('Kolik korálků je dohromady?', dots(PER_SET, index))}
      <main class="beads-layout">
        <section class="panel mat">
          <div class="equation"><span>${task.a}</span><span class="op">+</span><span>${task.b}</span><span class="op">=</span><span class="answer-box" id="ans">${answer ?? ''}</span></div>
          <div class="mat-bars">${bar(task.a)}<span class="op">+</span>${bar(task.b)}</div>
          ${counting ? `<div class="hint">Spočítej korálky. Ťukni na každý.</div>${countRow(task.sum)}` : '<div class="helper">' + THEMES[s.theme].helper + '</div>'}
        </section>
        <aside class="side">
          <section class="panel">
            <strong>Odpověď</strong>
            <div class="num-grid">${tilesHtml}</div>
          </section>
          <button class="btn" id="count">${ICON.help}${counting ? 'Schovat počítání' : 'Spočítej korálky'}</button>
          <button class="btn btn-main" id="ok" ${answer === null ? 'disabled' : ''}>${ICON.check}Hotovo</button>
        </aside>
      </main>`;

    root.querySelectorAll('[data-num]').forEach((b) =>
      b.addEventListener('click', () => {
        answer = Number(b.dataset.num);
        app.say(String(answer));
        draw();
      }),
    );
    root.querySelectorAll('[data-n]').forEach((b) =>
      b.addEventListener('click', () => {
        b.classList.add('counted');
        app.say(b.dataset.n);
      }),
    );
    root.querySelector('#count').addEventListener('click', () => {
      counting = !counting;
      draw();
    });
    root.querySelector('#ok').addEventListener('click', check);
  }

  async function check() {
    if (answer === task.sum) {
      app.store.record('seenNumbers', String(task.sum), firstTry);
      app.store.result('beads', firstTry, 2);
      await celebrate(app, `${task.a} + ${task.b} = ${task.sum}. Výborně!`, 1800, `${task.a} plus ${task.b} je ${task.sum}. Výborně!`);
      if (!alive()) return;
      if (app.taskCompleted('beads')) return;
      index += 1;
      if (index >= PER_SET) {
        index = 0;
        await celebrate(app, 'Celá sada je hotová!', 1500);
        if (!alive()) return;
      }
      next();
    } else {
      firstTry = false;
      counting = true;
      answer = null;
      draw();
      wiggle(root.querySelector('#ans'));
      app.say('Skoro. Spočítej korálky po jednom a zkus to znovu.');
    }
  }

  next();
}
