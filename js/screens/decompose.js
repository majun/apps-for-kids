// Rozklad čísel v domečku: 7 je 3 a kolik?
import { BEAD_COLORS } from '../content.js';
import { header, dots, rand, celebrate, wiggle, ICON } from '../ui.js';

const PER_SET = 8;

export function makeTask() {
  const n = rand(2, 10);
  const a = rand(1, n - 1);
  return { n, a, b: n - a, left: Math.random() < 0.5 };
}

export function render(root, app) {
  const alive = app.alive();
  let index = 0;
  let task;
  let answer;
  let firstTry;
  let showBeads;

  function next() {
    task = makeTask();
    answer = null;
    firstTry = true;
    showBeads = false;
    draw();
    app.instruct(`V domečku bydlí číslo ${task.n}. | ${phrase()}`);
  }

  // „Kolik a 4 … je 7?“ nebo „3 a kolik … je 7?“
  // Části oddělené „|“ hlas čte zvlášť s pauzou, takže jednotlivá čísla nezaniknou.
  const phrase = () => (task.left ? `Kolik a ${task.b}, | je ${task.n}?` : `${task.a} a kolik, | je ${task.n}?`);
  const given = () => (task.left ? task.b : task.a);
  const missing = () => (task.left ? task.a : task.b);

  function draw() {
    const win = (v, hole) =>
      hole ? `<span class="window hole ${answer !== null ? 'filled' : ''}" id="ans">${answer ?? '?'}</span>` : `<span class="window">${v}</span>`;
    const beads = (count, color) => `<span class="bead-bar">${`<i class="bead" style="--c:${color}"></i>`.repeat(count)}</span>`;
    root.innerHTML = `
      ${header('Domeček čísel', dots(PER_SET, index))}
      <main class="beads-layout">
        <section class="panel mat">
          <div class="house">
            <div class="roof"><span>${task.n}</span></div>
            <div class="floor">${win(task.a, task.left)}${win(task.b, !task.left)}</div>
          </div>
          ${
            showBeads
              ? `<div class="mat-bars">${beads(task.a, BEAD_COLORS[1])}${beads(task.b, BEAD_COLORS[5])}</div>`
              : `<button class="btn btn-small" id="help">${ICON.help}Ukaž korálky</button>`
          }
        </section>
        <aside class="side">
          <section class="panel">
            <strong>Odpověď</strong>
            <div class="num-grid">${Array.from({ length: task.n + 1 }, (_, n) => `<button class="num ${answer === n ? 'on' : ''}" data-num="${n}">${n}</button>`).join('')}</div>
          </section>
          <button class="btn btn-main" id="ok" ${answer === null ? 'disabled' : ''}>${ICON.check}Hotovo</button>
        </aside>
      </main>`;
    root.querySelector('#help')?.addEventListener('click', () => {
      showBeads = true;
      draw();
      app.say(`Červené a modré korálky jsou dohromady, | ${task.n}. | Spočítej je.`);
    });
    root.querySelectorAll('[data-num]').forEach((b) =>
      b.addEventListener('click', () => {
        answer = Number(b.dataset.num);
        app.say(String(answer));
        draw();
      }),
    );
    root.querySelector('#ok').addEventListener('click', submit);
  }

  async function submit() {
    if (answer === missing()) {
      app.store.result('decompose', firstTry, 1);
      await celebrate(app, `${task.a} a ${task.b} je ${task.n}.`, 1700, `${task.a} a ${task.b}, | je ${task.n}.`);
      if (!alive()) return;
      if (app.taskCompleted('decompose')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      const wrong = answer;
      answer = null;
      showBeads = true;
      draw();
      wiggle(root.querySelector('#ans'));
      app.say(`${task.left ? `${wrong} a ${given()}` : `${given()} a ${wrong}`}, | je ${given() + wrong}. | V domečku ale bydlí číslo ${task.n}. | Spočítej korálky a zkus to znovu.`);
    }
  }

  next();
}
