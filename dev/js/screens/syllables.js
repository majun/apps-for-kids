// Slabiky: (a) poslechni a najdi napsanou slabiku, (b) slož slabiku z písmen.
import { VOWELS, letterName } from '../content.js';
import { header, dots, shuffle, pick, celebrate, wiggle, learnedLetters, ICON } from '../ui.js';

const PER_SET = 8;
const SYL_VOWELS = ['A', 'E', 'I', 'O', 'U'];
// Souhlásky, u nichž slabika zní jednoznačně (bez Y/W/Q/X, bez C/H a G, aby to bylo zpočátku jednoduché).
const OK_CONS = new Set([...'MLSPTJNVDKRZB']);

/** Probírané souhlásky (z pořadí ze školy), nejméně čtyři. */
export function consonants(settings) {
  const learned = learnedLetters(settings, 16).filter((c) => OK_CONS.has(c));
  const extra = [...'MLSPTN'].filter((c) => !learned.includes(c));
  return [...learned, ...extra].slice(0, Math.max(4, learned.length));
}

// DI/TI/NI se čte „ďi/ťi/ňi“ – to se probírá až později, proto tyto slabiky vynecháváme.
const SOFT = new Set(['D', 'T', 'N']);
const allowed = (c, v) => !(SOFT.has(c) && v === 'I');

export function makeTask(cons, kind) {
  let c;
  let v;
  do {
    c = pick(cons);
    v = pick(SYL_VOWELS);
  } while (!allowed(c, v));
  const syl = c + v;
  // rušivé možnosti: stejná souhláska s jinou samohláskou a jiná souhláska se stejnou samohláskou
  const c2 = pick(cons.filter((x) => x !== c && allowed(x, v)));
  const v2 = pick(SYL_VOWELS.filter((x) => x !== v && allowed(c, x)));
  const v3 = pick(SYL_VOWELS.filter((x) => x !== v && x !== v2 && x !== 'I'));
  const c3 = pick(cons.filter((x) => x !== c && x !== c2)) ?? c2;
  const options = shuffle([syl, c + v2, c2 + v, Math.random() < 0.5 ? c3 + v3 : c2 + v3].filter((o) => allowed(o[0], o[1]))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  if (!options.includes(syl)) options[0] = syl;
  return { syl, c, v, kind, options: shuffle(options), consOptions: shuffle([c, ...shuffle(cons.filter((x) => x !== c)).slice(0, 3)]) };
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const cons = consonants(s);
  let index = 0;
  let task;
  let firstTry;
  let built;

  // Slabiku hlas čte malými písmeny („ma“), velká by mohl hláskovat.
  const say = () => app.say(task.syl.toLowerCase());

  function next() {
    task = makeTask(cons, index % 2 === 0 ? 'find' : 'build');
    firstTry = true;
    built = { c: null, v: null };
    draw();
    app.instruct(task.kind === 'find' ? `Poslouchej: ${task.syl.toLowerCase()}. | Ťukni na slabiku, kterou slyšíš.` : `Slož slabiku ${task.syl.toLowerCase()}.`);
  }

  function draw() {
    const letterBtn = (ch, attr) =>
      `<button class="letter ${VOWELS.has(ch) ? 'v' : 'c'} ${built.c === ch || built.v === ch ? 'on' : ''}" ${attr}="${ch}">${ch}</button>`;
    root.innerHTML = `
      ${header(task.kind === 'find' ? 'Najdi slabiku' : 'Slož slabiku', dots(PER_SET, index))}
      <main class="center-col">
        <button class="btn-listen" id="listen" aria-label="Poslechnout znovu">${ICON.speaker}<span>Poslechni si slabiku</span></button>
        ${
          task.kind === 'find'
            ? `<div class="choices">${task.options.map((o) => `<button class="choice syl" data-o="${o}">${syl(o)}</button>`).join('')}</div>`
            : `<div class="syl-build">
                 <span class="slot ${built.c ? 'filled' : ''}">${built.c ?? ''}</span><span class="slot ${built.v ? 'filled' : ''}">${built.v ?? ''}</span>
               </div>
               <div class="syl-rows">
                 <div class="letters syl-row">${task.consOptions.map((c) => letterBtn(c, 'data-c')).join('')}</div>
                 <div class="letters syl-row">${SYL_VOWELS.map((v) => letterBtn(v, 'data-v')).join('')}</div>
               </div>`
        }
      </main>`;
    root.querySelector('#listen').addEventListener('click', say);
    root.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.o, b)));
    root.querySelectorAll('[data-c]').forEach((b) =>
      b.addEventListener('click', () => {
        built.c = b.dataset.c;
        draw();
        if (built.v) checkBuilt();
        else app.say(letterName(built.c));
      }),
    );
    root.querySelectorAll('[data-v]').forEach((b) =>
      b.addEventListener('click', () => {
        built.v = b.dataset.v;
        draw();
        if (built.c) checkBuilt();
        else app.say(letterName(built.v));
      }),
    );
  }

  const syl = (o) => [...o].map((ch) => `<b class="${VOWELS.has(ch) ? 'v' : 'c'}">${ch}</b>`).join('');

  async function success() {
    await celebrate(app, `${task.syl}. Výborně!`, 1500, `${task.syl.toLowerCase()}. Výborně!`);
    if (!alive()) return;
    if (app.taskCompleted('syllables')) return;
    index = (index + 1) % PER_SET;
    next();
  }

  function choose(o, btn) {
    if (o === task.syl) return success();
    firstTry = false;
    wiggle(btn);
    app.say(`To je ${o.toLowerCase()}. | Poslouchej: ${task.syl.toLowerCase()}.`);
  }

  function checkBuilt() {
    const got = built.c + built.v;
    if (got === task.syl) return success();
    firstTry = false;
    wiggle(root.querySelector('.syl-build'));
    app.say(`To je ${got.toLowerCase()}. | Poslouchej: ${task.syl.toLowerCase()}.`);
    built = { c: null, v: null };
    setTimeout(() => alive() && draw(), 400);
  }

  next();
}
