import { allWords, letterName, VOWELS, ALPHABET } from '../content.js';
import { header, dots, shuffle, pick, celebrate, wiggle } from '../ui.js';

const PER_SET = 8;

export function render(root, app) {
  const s = app.settings;
  let index = 0;
  let word;
  let options;
  let firstTry = true;

  function next() {
    const words = allWords(s.customWords).filter((w) => !w.custom || w.e !== '❓');
    const themed = words.filter((w) => w.t === s.theme);
    word = Math.random() < 0.6 && themed.length ? pick(themed) : pick(words);
    const first = word.w[0];
    const others = shuffle(ALPHABET.filter((c) => c !== first && /[A-Z]/.test(c))).slice(0, 2);
    options = shuffle([first, ...others]);
    firstTry = true;
    draw();
    app.instruct(`Na co začíná slovo ${word.w.toLowerCase()}?`);
  }

  function draw() {
    root.innerHTML = `
      ${header('Na co to začíná?', dots(PER_SET, index))}
      <main class="center-col">
        <button class="picture picture-big" id="pic" aria-label="Řekni slovo">${word.e}</button>
        <div class="choices">
          ${options.map((c) => `<button class="choice letter ${VOWELS.has(c) ? 'v' : 'c'}" data-c="${c}">${c}</button>`).join('')}
        </div>
      </main>`;
    root.querySelector('#pic').addEventListener('click', () => app.say(word.w.toLowerCase()));
    root.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.c, b)));
  }

  async function choose(c, btn) {
    if (c === word.w[0]) {
      app.store.record('letters', c, firstTry);
      await celebrate(app, `Ano! ${word.w} začíná na ${c}.`, 1800, `Ano! ${word.w.toLowerCase()} začíná na ${letterName(c)}.`);
      if (app.taskCompleted('first')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      wiggle(btn);
      app.say(`To je ${letterName(c)}. Poslouchej pozorně: ${word.w.toLowerCase()}.`);
    }
  }

  next();
}
