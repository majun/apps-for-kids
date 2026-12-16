import { allWords, ALPHABET, VOWELS, MAX_WORD, letterName } from '../content.js';
import { header, dots, shuffle, celebrate, wiggle, learnedLetters, ICON } from '../ui.js';

const PER_SET = 6;

/** Krátká i delší slova (nejvýš 5 písmen) promíchaná, slova z oblíbeného motivu napřed. */
export function wordPool(settings) {
  const pool = allWords(settings.customWords).filter((w) => [...w.w].length <= MAX_WORD);
  const themed = shuffle(pool.filter((w) => w.t === settings.theme || w.custom));
  const rest = shuffle(pool.filter((w) => !(w.t === settings.theme || w.custom)));
  return [...themed, ...rest];
}

/** „K | O | Č | K | A“ – každá hláska zvlášť s pauzou (samohlásky jako písmeno, souhlásky jménem). */
const spell = (w) => [...w].map((ch) => (VOWELS.has(ch) ? ch : letterName(ch))).join(' | ');

export function letterBox(word, extra = 8, known = ALPHABET) {
  const letters = new Set([...word]);
  // rozptylová písmena jen z těch, která dítě už probírá
  const others = shuffle(known.filter((c) => !letters.has(c) && /[A-Z]/.test(c)));
  for (const c of others) {
    if (letters.size >= new Set([...word]).size + extra) break;
    letters.add(c);
  }
  return ALPHABET.filter((c) => letters.has(c));
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let queue = [];
  let word;
  let slots;
  let box;
  let firstTry = true;
  let checking = false;

  function next() {
    if (!queue.length) queue = wordPool(s);
    word = queue.shift();
    slots = Array([...word.w].length).fill(null);
    box = letterBox(word.w, 8, learnedLetters(s));
    firstTry = true;
    draw();
    app.instruct(`Co je na obrázku? ${word.w.toLowerCase()}. Slož to slovo z písmen.`);
  }

  function draw() {
    const letters = [...word.w];
    root.innerHTML = `
      ${header('Slož slovo podle obrázku', dots(PER_SET, index))}
      <main class="words-layout">
        <section class="panel word-card">
          <button class="picture" id="pic" aria-label="Řekni slovo">${word.e}</button>
          <div class="slots" id="slots">
            ${letters.map((_, i) => `<button class="slot ${slots[i] ? 'full ' + (VOWELS.has(slots[i]) ? 'v' : 'c') : ''} ${slots.indexOf(null) === i ? 'next' : ''}" data-slot="${i}">${slots[i] ?? ''}</button>`).join('')}
          </div>
        </section>
        <section class="panel letter-box">
          <strong>Krabice s písmeny</strong>
          <div class="letters">
            ${box.map((c) => `<button class="letter ${VOWELS.has(c) ? 'v' : 'c'}" data-letter="${c}">${c}</button>`).join('')}
          </div>
        </section>
        <aside class="side">
          <button class="btn btn-main" id="readit">${ICON.speaker}Přečti mi to</button>
          <p class="small">Samohlásky jsou modré, souhlásky červené. Ťukni na písmeno ve slově a vrátí se zpět.</p>
        </aside>
      </main>`;

    // Po prvním pokusu obrázek řekne i jednotlivé hlásky.
    root.querySelector('#pic').addEventListener('click', () =>
      app.say(firstTry ? word.w.toLowerCase() : `${word.w.toLowerCase()}. | ${spell(word.w)}`),
    );
    root.querySelectorAll('[data-letter]').forEach((b) =>
      b.addEventListener('click', async () => {
        const c = b.dataset.letter;
        const i = slots.indexOf(null);
        if (i === -1 || checking) return;
        slots[i] = c;
        draw();
        const said = app.say(letterName(c));
        if (!slots.includes(null)) {
          checking = true;
          await said; // nechat dořeknout poslední písmeno
          checking = false;
          if (alive() && !slots.includes(null)) check();
        }
      }),
    );
    root.querySelectorAll('[data-slot]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.slot);
        if (slots[i]) {
          slots[i] = null;
          draw();
        }
      }),
    );
    root.querySelector('#readit').addEventListener('click', () => {
      const made = slots.map((c) => c ?? '').join('');
      app.say(made ? made.toLowerCase() : 'Zatím tu nic není.');
    });
  }

  async function check() {
    const made = slots.join('');
    if (made === word.w) {
      app.store.record('words', word.w, firstTry);
      app.store.result('words', firstTry, 3, 4);
      await celebrate(app, `${word.w}! Výborně!`, 1600, `${word.w.toLowerCase()}! Výborně!`);
      if (!alive()) return;
      if (app.taskCompleted('words')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      wiggle(root.querySelector('#slots'));
      setTimeout(() => alive() && app.say(`Tady je napsáno: ${made.toLowerCase()}. Poslouchej: ${word.w.toLowerCase()}. | Ťukni na písmeno, které chceš vrátit, a zkus to znovu. | Když ťukneš na obrázek, uslyšíš hlásky.`), 300);
    }
  }

  next();
}
