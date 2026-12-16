import { THEMES, BEAD_COLORS } from '../content.js';
import { header, dots, rand, pick, celebrate, wiggle, ICON } from '../ui.js';

const PER_SET = 8;
const SIGN_WORD = { '>': 'je větší než', '<': 'je menší než', '=': 'se rovná' };

export function makeTask(level, max) {
  const limit = level <= 2 ? 10 : max;
  const a = rand(level === 1 ? 1 : 0, limit);
  const b = Math.random() < 0.2 ? a : rand(level === 1 ? 1 : 0, limit);
  if (level < 4) return { level, left: a, right: b, l: a, r: b };
  // úroveň 4: příklad proti číslu, např. 3 + 4 ○ 6
  const x = rand(1, Math.min(9, max - 1));
  const y = rand(1, Math.min(9, max - x));
  const c = Math.random() < 0.25 ? x + y : rand(Math.max(0, x + y - 3), Math.min(max, x + y + 3));
  return { level, left: `${x} + ${y}`, right: c, l: x + y, r: c, parts: [x, y] };
}

export const correctSign = (l, r) => (l > r ? '>' : l < r ? '<' : '=');

function group(n, emoji, showPairs, otherN) {
  let h = '<div class="group">';
  for (let i = 0; i < n; i++) {
    const lonely = showPairs && i >= otherN;
    h += `<span class="thing ${lonely ? 'lonely' : ''} ${showPairs && !lonely ? 'paired' : ''}">${emoji}</span>`;
  }
  return h + '</div>';
}

function beadBar(n) {
  let h = '<span class="bead-bar compare-bar">';
  for (let i = 1; i <= n; i++) h += `<i class="bead" style="--c:${BEAD_COLORS[n > 10 && i <= 10 ? 10 : n > 10 ? n - 10 : n] ?? '#ccc'}"></i>`;
  return h + '</span>';
}

export function render(root, app) {
  const s = app.settings;
  const alive = app.alive();
  let index = 0;
  let task;
  let emoji;
  let placed = null;
  let showCheck = false;
  let firstTry = true;

  function next() {
    task = makeTask(app.store.data.levels.compare, s.maxNumber);
    emoji = pick(THEMES[s.theme].items);
    placed = null;
    showCheck = false;
    firstTry = true;
    draw();
    app.instruct(task.level <= 2 ? 'Kde je víc, nebo je to stejně? | Vlož správnou značku doprostřed.' : 'Porovnej. Co je víc, nebo je to stejně? | Vlož správnou značku doprostřed.');
  }

  function side(val, n, other, parts) {
    const pictures = task.level <= 2 ? group(n, emoji, showCheck, other) : '';
    const number = task.level >= 2 ? `<span class="cmp-num">${val}</span>` : '';
    // u příkladu (úroveň 4) dvě tyčky zvlášť, ať kontrola neprozradí výsledek sčítání
    const bars = task.level >= 3 && showCheck ? `<div class="cmp-bars">${(parts || [n]).map(beadBar).join('')}</div>` : '';
    return `<section class="panel cmp-side">${pictures}${bars}${number}</section>`;
  }

  function draw() {
    root.innerHTML = `
      ${header('Porovnej: víc, méně, nebo stejně?', dots(PER_SET, index))}
      <main class="cmp-layout">
        <div class="cmp-board">
          ${side(task.left, task.l, task.r, task.parts)}
          <div class="cmp-slot" id="slot">${placed ?? ''}</div>
          ${side(task.right, task.r, task.l)}
        </div>
        <aside class="side">
          <section class="panel">
            <strong>Značky</strong>
            <div class="signs">
              ${['>', '<', '='].map((x) => `<button class="sign" data-sign="${x}" aria-label="${SIGN_WORD[x]}">${x === '>' ? '&gt;' : x === '<' ? '&lt;' : '='}</button>`).join('')}
            </div>
            <p class="small">Značka je hladový krokodýl: pusu otvírá tam, kde je víc.</p>
          </section>
          <button class="btn" id="check">${ICON.help}${task.level <= 2 ? 'Udělej dvojice' : 'Ukaž korálky'}</button>
        </aside>
      </main>`;

    root.querySelectorAll('[data-sign]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.sign)));
    root.querySelector('#check').addEventListener('click', () => {
      showCheck = !showCheck;
      draw();
      if (showCheck) app.say(task.level <= 2 ? 'Kde zbude obrázek bez kamaráda, tam je víc.' : 'Delší tyčka je větší číslo.');
    });
  }

  async function choose(sign) {
    placed = sign;
    const good = correctSign(task.l, task.r);
    if (sign === good) {
      draw();
      app.store.result('compare', firstTry, 4);
      await celebrate(app, `${task.left} ${SIGN_WORD[sign]} ${task.right}.`, 1800);
      if (!alive()) return;
      if (app.taskCompleted('compare')) return;
      index = (index + 1) % PER_SET;
      next();
    } else {
      firstTry = false;
      placed = null;
      showCheck = true;
      draw();
      wiggle(root.querySelector('#slot'));
      app.say(task.level <= 2 ? 'Ještě ne. Podívej se na dvojice. | Značka je hladový krokodýl: pusu otvírá tam, kde je víc. | Zkus to znovu.' : 'Ještě ne. Porovnej tyčky. | Značka je hladový krokodýl: pusu otvírá tam, kde je víc. | Zkus to znovu.');
    }
  }

  next();
}
