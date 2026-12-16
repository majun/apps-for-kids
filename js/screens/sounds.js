// Sluchová analýza: kde slyšíš hlásku (začátek / uprostřed / konec) a kolik hlásek má slovo.
import { WORDS, VOWELS, MAX_WORD, letterName } from '../content.js';
import { header, dots, pick, plural, celebrate, wiggle, learnedLetters } from '../ui.js';

const PER_SET = 8;
const POS = [
  { id: 'start', label: 'na začátku' },
  { id: 'middle', label: 'uprostřed' },
  { id: 'end', label: 'na konci' },
];
const VOICED = new Set([...'BDĎGHVZŽŘ']);
const VOICELESS = new Set([...'PTŤKSŠCČFX']);

/**
 * Slova, u kterých počet písmen = počet hlásek.
 * Vyřazeno: CH, OU, AU (dvě písmena, jedna hláska / dvojhláska), Ě (MĚ = mňe), X (= ks), Q, W
 * a DI/TI/NI (písmeno D zní jako Ď).
 */
export const SOUND_WORDS = WORDS.filter((w) => [...w.w].length <= MAX_WORD && !/CH|OU|AU|Ě|X|Q|W|[DTN][IÍ]/.test(w.w));

/** Lze hlásku ve slově na daném místě slyšet tak, jak se píše? (spodoba: LEV zní „lef“) */
function audible(word, i) {
  const ch = word[i];
  if (!VOICED.has(ch)) return true;
  const nextCh = word[i + 1];
  return nextCh !== undefined && !VOICELESS.has(nextCh);
}

/** Písmena vhodná pro otázku „kde slyšíš…“: v jednom exempláři, bez diakritiky, slyšitelná. */
export function targets(word) {
  return [...word].filter((ch, i, a) => /[A-XZ]/.test(ch) && a.indexOf(ch) === a.lastIndexOf(ch) && audible(word, i));
}

export function position(word, ch) {
  const i = word.indexOf(ch);
  return i === 0 ? 'start' : i === word.length - 1 ? 'end' : 'middle';
}

export function makeTask(kind, level, known) {
  if (kind === 'count') {
    const pool = SOUND_WORDS; // krátká i delší slova (do 5 hlásek)
    const w = pick(pool);
    return { kind, word: w, answer: [...w.w].length };
  }
  // rovnoměrně začátek / uprostřed / konec, přednostně probíraná písmena
  const want = pick(POS).id;
  const cands = [];
  for (const w of SOUND_WORDS) for (const ch of targets(w.w)) if (position(w.w, ch) === want) cands.push({ w, ch });
  const preferred = cands.filter((c) => known.includes(c.ch));
  const c = pick(preferred.length >= 3 ? preferred : cands);
  return { kind, word: c.w, ch: c.ch, answer: want };
}

const count = (n) => `${n === 2 ? 'dvě' : n} ${plural(n, ['hlásku', 'hlásky', 'hlásek'])}`;

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  const known = learnedLetters(s);
  let index = 0;
  let task;
  let firstTry;
  let reveal;

  const word = () => task.word.w.toLowerCase();
  // samohlásky hlas čte jako velká písmena (malé „a“ by mohl číst jinak), souhlásky jménem
  const sound = (ch) => (VOWELS.has(ch) ? ch : letterName(ch));

  function next() {
    task = makeTask(index % 2 === 0 ? 'where' : 'count', app.store.data.levels.sounds, known);
    firstTry = true;
    reveal = false;
    draw();
    app.instruct(
      task.kind === 'where'
        ? `Kde ve slově ${word()} slyšíš ${sound(task.ch)}? | Na začátku, uprostřed, nebo na konci?`
        : `Kolik hlásek slyšíš ve slově ${word()}?`,
    );
  }

  function draw() {
    const boxes = [...task.word.w].map((ch) => `<span class="snd-box ${VOWELS.has(ch) ? 'v' : 'c'}">${reveal ? ch : ''}</span>`).join('');
    root.innerHTML = `
      ${header(task.kind === 'where' ? 'Kde slyšíš hlásku?' : 'Kolik hlásek slyšíš?', dots(PER_SET, index))}
      <main class="center-col sounds-layout">
        <div class="snd-top">
          <button class="picture picture-big" id="pic" aria-label="Řekni slovo">${task.word.e}</button>
          ${task.kind === 'where' ? `<div class="snd-letter letter ${VOWELS.has(task.ch) ? 'v' : 'c'}">${task.ch}</div>` : ''}
        </div>
        ${reveal ? `<div class="snd-boxes">${boxes}</div>` : ''}
        ${
          task.kind === 'where'
            ? `<div class="choices">${POS.map((p, i) => `<button class="choice pos" data-p="${p.id}" aria-label="${p.label}">${[0, 1, 2].map((k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</button>`).join('')}</div>`
            : `<div class="choices count-choices">${[2, 3, 4, 5, 6, 7].map((n) => `<button class="choice" data-n="${n}">${n}</button>`).join('')}</div>`
        }
      </main>`;
    root.querySelector('#pic').addEventListener('click', () => app.say(word()));
    root.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => answer(b.dataset.p, b)));
    root.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => answer(Number(b.dataset.n), b)));
  }

  async function answer(v, btn) {
    if (v === task.answer) {
      app.store.result('sounds', firstTry, 2);
      reveal = true;
      draw();
      const text =
        task.kind === 'where'
          ? `${sound(task.ch)} slyšíš ${POS.find((p) => p.id === v).label}: ${word()}.`
          : `Ano. Slovo ${word()} má ${count(task.answer)}.`;
      await celebrate(app, task.kind === 'where' ? `${task.word.w}: ${task.ch} ${POS.find((p) => p.id === v).label}` : `${task.word.w}: ${task.answer}`, 1700, text);
      if (!alive()) return;
      if (app.taskCompleted('sounds')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      wiggle(btn);
      if (task.kind === 'where') {
        app.say(`Poslouchej pozorně: ${word()}. | Kde slyšíš ${sound(task.ch)}?`);
      } else {
        // kontrola chyby: ukážeme okénko pro každou hlásku
        reveal = true;
        draw();
        app.say(`Poslouchej pozorně: ${word()}. | Každá hláska má jedno okénko. Spočítej okénka.`);
      }
    }
  }

  next();
}
