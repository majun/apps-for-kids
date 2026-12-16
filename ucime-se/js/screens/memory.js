// Pexeso: obrázek ↔ napsané slovo. Obrázek hlas pojmenuje, slovo musí dítě přečíst samo.
import { WORDS, wordLevel, VOWELS } from '../content.js';
import { header, shuffle, celebrate, wiggle } from '../ui.js';

/** Krátká slova s různým obrázkem i různým počátečním písmenem (aby se nedala „uhodnout“ jen podle tvaru). */
export function makeDeck(pairs, preferTheme) {
  const easy = shuffle(WORDS.filter((w) => wordLevel(w.w) <= 2));
  easy.sort((a, b) => (b.t === preferTheme) - (a.t === preferTheme));
  const chosen = [];
  for (const w of easy) {
    if (chosen.length >= pairs) break;
    if (chosen.some((c) => c.e === w.e || c.w[0] === w.w[0])) continue;
    chosen.push(w);
  }
  return shuffle(chosen.flatMap((w, i) => [{ pair: i, kind: 'pic', w }, { pair: i, kind: 'word', w }]));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Počká `ms`, nebo až dítě ťukne kamkoli (pak pokračuje hned). */
function waitOrTap(ms) {
  return new Promise((resolve) => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(t);
      clearTimeout(arm);
      removeEventListener('pointerdown', done, true);
      resolve();
    };
    const t = setTimeout(done, ms);
    // až po krátké chvíli, aby druhé ťuknutí na kartu karty hned neschovalo
    const arm = setTimeout(() => addEventListener('pointerdown', done, true), 400);
  });
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let deck;
  let open;
  let matched;
  let busy;
  let tries;
  let waiting = false;

  function start() {
    const pairs = (app.store.data.levels.memory ?? 1) === 1 ? 4 : 6;
    deck = makeDeck(pairs, s.theme);
    open = [];
    matched = new Set();
    busy = false;
    tries = 0;
    draw();
    app.instruct('Pexeso. | Najdi k obrázku jeho slovo. | Otoč dvě kartičky.');
  }

  const face = (c) =>
    c.kind === 'pic'
      ? `<span class="mem-pic">${c.w.e}</span>`
      : `<span class="mem-word">${[...c.w.w].map((ch) => `<b class="${VOWELS.has(ch) ? 'v' : 'c'}">${ch}</b>`).join('')}</span>`;

  function draw() {
    root.innerHTML = `
      ${header('Pexeso: obrázek a slovo', `${waiting ? '<span class="mem-tap">Ťukni kamkoli a hraj dál</span>' : ''}<span class="mem-score">${matched.size} / ${deck.length / 2}</span>`)}
      <main class="mem-grid ${deck.length > 8 ? 'big' : ''}">
        ${deck
          .map((c, i) => {
            const up = open.includes(i) || matched.has(c.pair);
            return `<button class="mem-card ${up ? 'up' : ''} ${matched.has(c.pair) ? 'done' : ''}" data-i="${i}">${up ? face(c) : '<span class="mem-back">?</span>'}</button>`;
          })
          .join('')}
      </main>`;
    root.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => flip(Number(b.dataset.i))));
  }

  async function flip(i) {
    const c = deck[i];
    if (busy || open.includes(i) || matched.has(c.pair)) return;
    open.push(i);
    draw();
    if (c.kind === 'pic') app.say(c.w.w.toLowerCase());
    if (open.length < 2) return;

    busy = true;
    tries += 1;
    const [a, b] = open.map((k) => deck[k]);
    if (a.pair === b.pair) {
      matched.add(a.pair);
      open = [];
      draw();
      await app.say(`Ano! ${a.w.w.toLowerCase()}.`);
      if (!alive()) return;
      busy = false;
      if (matched.size === deck.length / 2) {
        const pairs = deck.length / 2;
        app.store.result('memory', tries <= pairs + 3, 2, 3);
        await celebrate(app, 'Všechny dvojice máš!', 1600, `Výborně! ${app.g('Našel', 'Našla')} jsi všechny dvojice.`);
        if (!alive()) return;
        if (app.taskCompleted('memory')) return;
        start();
      }
    } else {
      // Karty necháme chvíli otočené (asi 3 s), ťuknutím kamkoli se schovají hned.
      waiting = true;
      draw();
      await waitOrTap(3200);
      waiting = false;
      if (!alive()) return;
      root.querySelectorAll('.mem-card').forEach((el) => open.includes(Number(el.dataset.i)) && wiggle(el));
      await sleep(250);
      if (!alive()) return;
      open = [];
      busy = false;
      draw();
    }
  }

  start();
}
