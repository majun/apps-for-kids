// Číselná osa: postavička skáče o několik čísel dopředu nebo dozadu.
import { header, dots, rand, plural, celebrate, wiggle } from '../ui.js';

const PER_SET = 8;
const HERO = {
  auta: { name: 'auto', stopped: 'zastavilo', emoji: '🚗' },
  dino: { name: 'dinosaurus', stopped: 'zastavil', emoji: '🦕' },
  vesmir: { name: 'raketa', stopped: 'zastavila', emoji: '🚀' },
};
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const HOPS = ['skok', 'skoky', 'skoků'];
// „1 skok“ by hlas přečetl „jedna skok“, proto číslovku 1 píšeme slovem.
const hops = (n) => `${n === 1 ? 'jeden' : n} ${plural(n, HOPS)}`;

export function makeTask(level, max) {
  const top = level === 1 ? 10 : Math.max(10, max);
  const fwd = Math.random() < (level === 1 ? 0.65 : 0.5);
  const k = rand(1, level === 1 ? 4 : 8);
  const start = fwd ? rand(0, top - k) : rand(k, top);
  return { top, start, k, fwd, end: fwd ? start + k : start - k };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const hero = HERO[s.theme] ?? HERO.auta;
  let index = 0;
  let task;
  let pos;
  let firstTry;
  let busy = false;

  function next() {
    task = makeTask(app.store.data.levels.numberline, s.maxNumber);
    pos = task.start;
    firstTry = true;
    draw();
    app.instruct(
      `${cap(hero.name)} stojí na čísle ${task.start}. | Udělej ${hops(task.k)} ${task.fwd ? 'dopředu' : 'dozadu'}. | Na kterém čísle ${hero.name} zastaví? Ťukni na něj.`,
    );
  }

  function draw() {
    const n = task.top + 1;
    const ticks = Array.from(
      { length: n },
      (_, i) => `<button class="tick ${i === task.start ? 'start' : ''}" data-n="${i}" style="left:${(i / task.top) * 100}%"><span>${i}</span></button>`,
    ).join('');
    root.innerHTML = `
      ${header('Číselná osa', dots(PER_SET, index))}
      <main class="center-col line-layout">
        <div class="line-task">${task.start} ${task.fwd ? '+' : '−'} ${task.k} = <span class="answer-box" id="ans">?</span></div>
        <div class="line-dir">${task.fwd ? '➡️' : '⬅️'} ${task.k}×</div>
        <section class="panel line-panel">
          <div class="axis ${task.top > 10 ? 'long' : ''}">
            <div class="axis-line"></div>
            ${ticks}
            <div class="hero" id="hero" style="left:${(pos / task.top) * 100}%">${hero.emoji}</div>
          </div>
        </section>
      </main>`;
    root.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.n), b)));
  }

  function place(p) {
    pos = p;
    const el = root.querySelector('#hero');
    if (el) el.style.left = `${(p / task.top) * 100}%`;
  }

  /** Postavička přeskáče skok po skoku a hlas počítá. */
  async function hop() {
    place(task.start);
    await sleep(500);
    for (let i = 1; i <= task.k; i++) {
      if (!alive()) return;
      place(task.start + (task.fwd ? i : -i));
      await Promise.all([app.say(String(i)), sleep(700)]);
    }
  }

  async function pick(n, btn) {
    if (busy) return;
    busy = true;
    if (n === task.end) {
      root.querySelector('#ans').textContent = n;
      await hop();
      if (!alive()) return;
      app.store.result('numberline', firstTry, 2);
      app.store.record('seenNumbers', String(n), firstTry);
      const op = task.fwd ? 'plus' : 'minus';
      await celebrate(app, `${task.start} ${task.fwd ? '+' : '−'} ${task.k} = ${n}. Výborně!`, 1600, `${task.start} ${op} ${task.k} je ${n}. Výborně!`);
      busy = false;
      if (!alive()) return;
      if (app.taskCompleted('numberline')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      wiggle(btn);
      await app.say('Skoro. Skáčeme spolu a počítáme.');
      if (!alive()) return;
      await hop();
      if (!alive()) return;
      busy = false;
      app.say(`${cap(hero.name)} ${hero.stopped} na čísle ${task.end}. Ťukni na něj.`);
    }
  }

  next();
}
