import { header, dots, rand, shuffle, celebrate, wiggle } from '../ui.js';

const PER_SET = 8;

export function makeTask(max) {
  const start = rand(0, max - 4);
  const row = [start, start + 1, start + 2, start + 3, start + 4];
  const hole = rand(1, 3);
  const answer = row[hole];
  const opts = new Set([answer]);
  while (opts.size < 3) {
    const o = answer + rand(-3, 3);
    if (o >= 0 && o <= max) opts.add(o);
  }
  return { row, hole, answer, options: shuffle([...opts]) };
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let task;
  let firstTry = true;

  function next() {
    task = makeTask(s.maxNumber);
    firstTry = true;
    draw();
    app.instruct('Které číslo chybí v řadě?');
  }

  function draw() {
    root.innerHTML = `
      ${header('Kde chybí číslo?', dots(PER_SET, index))}
      <main class="center-col">
        <div class="num-row">
          ${task.row.map((n, i) => (i === task.hole ? '<span class="num-cell hole" id="hole">?</span>' : `<button class="num-cell" data-read="${n}">${n}</button>`)).join('')}
        </div>
        <div class="choices">
          ${task.options.map((n) => `<button class="choice" data-n="${n}">${n}</button>`).join('')}
        </div>
      </main>`;
    root.querySelectorAll('[data-read]').forEach((b) => b.addEventListener('click', () => app.say(b.dataset.read)));
    root.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => choose(Number(b.dataset.n), b)));
  }

  async function choose(n, btn) {
    if (n === task.answer) {
      root.querySelector('#hole').textContent = n;
      root.querySelector('#hole').classList.add('filled');
      app.store.record('seenNumbers', String(n), firstTry);
      await celebrate(app, `${task.row.join(', ')}. Výborně!`, 2200);
      if (!alive()) return;
      if (app.taskCompleted('missing')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      wiggle(btn);
      app.say('Zkus si řadu přečíst nahlas: ' + task.row.slice(0, task.hole).join(', ') + ', a dál?');
    }
  }

  next();
}
