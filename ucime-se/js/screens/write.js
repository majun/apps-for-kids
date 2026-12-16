import { layout, StrokeTracker, resample } from '../strokes.js';
import { letterName } from '../content.js';
import { header, ICON, celebrate, wiggle, esc } from '../ui.js';
import { dayKey } from '../store.js';

const ACCENT = '#f59e0b';

export function render(root, app, mode = 'letters') {
  const s = app.settings;
  const alive = app.alive();
  const STEPS = ['Dívám se', 'Obtahuji', 'Podle teček', app.g('Sám na řádek', 'Sama na řádek')];
  const isNumbers = mode === 'numbers';
  const kind = isNumbers ? 'numbers' : 'letters';
  const chars = isNumbers
    ? Array.from({ length: s.maxNumber + 1 }, (_, i) => String(i))
    : [...new Set([...(s.letterOrder || '').toUpperCase()].filter((c) => /[A-Z]/.test(c)))];

  // Doporučený znak: náhodně ze všech ještě nezvládnutých (jiný než ten právě hotový).
  const suggest = (current) => {
    const open = chars.filter((c) => app.store.mastery(kind, c) < 2);
    const pool = (open.length ? open : chars).filter((c) => c !== current);
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : chars[0];
  };
  // V panelu „Vyber si“ jsou písmena podle abecedy (číslice od nejmenší).
  const gridChars = isNumbers ? chars : [...chars].sort((a, b) => a.localeCompare(b, 'cs'));
  const spokenChar = (t) => (isNumbers ? t : letterName(t));
  const spoken = (t) => (isNumbers ? `číslo ${t}` : `písmeno ${letterName(t)}`);

  let target = suggest(null);
  let L;
  let step = 1;
  let strokeIdx = 0;
  let completed = [];
  let current = null;
  let tracker = null;
  let activePointer = null;
  let lastPen = -1e9;
  let tool = null;
  let misses = 0;
  let lastHint = 0;
  let anim = 0;
  let playId = 0;
  let tf = { s: 1, ox: 0, oy: 0, w: 0, h: 0 };
  let guide;
  let ink;
  let gctx;
  let ictx;
  let ro;

  function shell() {
    root.innerHTML = `
      ${header(`Napiš ${esc(target)}`, `<span id="stepLabel"></span>`)}
      <main class="write-layout">
        <aside class="panel steps" id="steps"></aside>
        <section class="panel board" id="board">
          <canvas id="guide"></canvas><canvas id="ink"></canvas>
          <div class="board-tool" id="tool"></div>
          <button class="btn-icon board-clear" id="clear" aria-label="Začít krok znovu">${ICON.undo}</button>
        </section>
        <aside class="side">
          <section class="panel">
            <strong>Vyber si</strong>
            <div class="char-grid ${isNumbers ? 'nums' : ''}">
              ${gridChars.map((c) => `<button class="char m${app.store.mastery(kind, c)} ${c === target ? 'on' : ''}" data-char="${c}">${c}</button>`).join('')}
            </div>
          </section>
          <section class="panel">
            <strong>Moje ${esc(target)} dnes</strong>
            <div class="thumbs" id="thumbs"></div>
          </section>
          <button class="btn" id="show">${ICON.play}Ukaž mi to</button>
        </aside>
      </main>`;

    guide = root.querySelector('#guide');
    ink = root.querySelector('#ink');
    gctx = guide.getContext('2d');
    ictx = ink.getContext('2d');

    root.querySelectorAll('[data-char]').forEach((b) =>
      b.addEventListener('click', () => {
        target = b.dataset.char;
        start();
      }),
    );
    root.querySelector('#clear').addEventListener('click', () => {
      if (step === 1) return;
      strokeIdx = 0;
      completed = [];
      redraw();
    });
    root.querySelector('#show').addEventListener('click', () => {
      step = 1;
      strokeIdx = 0;
      completed = [];
      updateUI();
      play();
    });

    ink.addEventListener('pointerdown', down);
    ink.addEventListener('pointermove', move);
    ink.addEventListener('pointerup', up);
    ink.addEventListener('pointercancel', up);
    ink.addEventListener('contextmenu', (e) => e.preventDefault());

    ro?.disconnect();
    ro = new ResizeObserver(() => {
      resize();
      redraw();
    });
    ro.observe(root.querySelector('#board'));
  }

  function start() {
    cancelAnimationFrame(anim);
    L = layout(target);
    step = 1;
    strokeIdx = 0;
    completed = [];
    current = null;
    misses = 0;
    shell();
    resize();
    updateUI();
    play();
  }

  function resize() {
    const board = root.querySelector('#board');
    if (!board) return;
    const r = board.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    for (const c of [guide, ink]) {
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.style.width = r.width + 'px';
      c.style.height = r.height + 'px';
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const sc = Math.min((r.width - 80) / L.width, (r.height - 110) / L.height, 6);
    tf = { s: sc, ox: (r.width - L.width * sc) / 2, oy: (r.height - L.height * sc) / 2 + 10, w: r.width, h: r.height };
  }

  const X = (u) => tf.ox + u * tf.s;
  const Y = (u) => tf.oy + u * tf.s;

  function toUnits(e) {
    const r = ink.getBoundingClientRect();
    return [(e.clientX - r.left - tf.ox) / tf.s, (e.clientY - r.top - tf.oy) / tf.s];
  }

  function path(ctx, pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
  }

  function tolFor(pointerType) {
    // krok 4 (bez předlohy) je výrazně tolerantnější: tvar a směr, ne přesná poloha
    return (pointerType === 'pen' ? 9 : 13) + (step === 4 ? 10 : 0);
  }

  function drawGuide() {
    const c = gctx;
    c.clearRect(0, 0, tf.w, tf.h);
    // řádek písanky
    c.lineCap = 'round';
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 2;
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(20, Y(0));
    c.lineTo(tf.w - 20, Y(0));
    c.stroke();
    c.setLineDash([8, 10]);
    c.beginPath();
    c.moveTo(20, Y(50));
    c.lineTo(tf.w - 20, Y(50));
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(20, Y(100));
    c.lineTo(tf.w - 20, Y(100));
    c.stroke();
    if (step === 1) return;

    c.lineJoin = 'round';
    if (step === 2) {
      c.strokeStyle = '#e2e8f0';
      c.lineWidth = tolFor('touch') * 1.6 * tf.s;
      L.strokes.forEach((st) => {
        path(c, st);
        c.stroke();
      });
    }
    if (step === 2 || step === 3) {
      c.lineWidth = Math.max(3, tf.s * 1.2);
      c.setLineDash([2, Math.max(10, tf.s * 4)]);
      L.strokes.forEach((st, i) => {
        if (i < strokeIdx) return;
        c.strokeStyle = i === strokeIdx ? '#475569' : '#cbd5e1';
        path(c, st);
        c.stroke();
      });
      c.setLineDash([]);
      if (strokeIdx < L.strokes.length) arrow(c, L.strokes[strokeIdx]);
    }
    if (strokeIdx < L.strokes.length) {
      const [sx, sy] = L.strokes[strokeIdx][0];
      const r = Math.max(14, tf.s * 6);
      c.fillStyle = '#22c55e';
      c.beginPath();
      c.arc(X(sx), Y(sy), r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff';
      c.font = `800 ${Math.round(r * 1.1)}px Nunito, Roboto, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(strokeIdx + 1), X(sx), Y(sy) + 1);
    }
  }

  function arrow(c, stroke) {
    const pts = resample(stroke, 2);
    const i = Math.min(pts.length - 2, Math.round(pts.length * 0.4));
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const a = Math.atan2(y2 - y1, x2 - x1);
    const size = Math.max(12, tf.s * 5);
    c.fillStyle = '#475569';
    c.beginPath();
    c.moveTo(X(x2) + Math.cos(a) * size, Y(y2) + Math.sin(a) * size);
    c.lineTo(X(x2) + Math.cos(a + 2.5) * size, Y(y2) + Math.sin(a + 2.5) * size);
    c.lineTo(X(x2) + Math.cos(a - 2.5) * size, Y(y2) + Math.sin(a - 2.5) * size);
    c.closePath();
    c.fill();
  }

  function inkWidth(p, type) {
    return type === 'pen' ? Math.max(3, tf.s * 3.2 * (0.6 + (p || 0.5))) : Math.max(5, tf.s * 4.5);
  }

  function drawInk() {
    ictx.clearRect(0, 0, tf.w, tf.h);
    ictx.lineCap = 'round';
    ictx.lineJoin = 'round';
    ictx.strokeStyle = '#1e293b';
    for (const st of [...completed, current].filter(Boolean)) {
      for (let i = 1; i < st.pts.length; i++) {
        ictx.lineWidth = inkWidth(st.pts[i][2], st.type);
        ictx.beginPath();
        ictx.moveTo(X(st.pts[i - 1][0]), Y(st.pts[i - 1][1]));
        ictx.lineTo(X(st.pts[i][0]), Y(st.pts[i][1]));
        ictx.stroke();
      }
    }
  }

  function redraw() {
    if (!L || !gctx) return;
    drawGuide();
    if (step !== 1) drawInk();
  }

  function updateUI() {
    const stepsEl = root.querySelector('#steps');
    if (!stepsEl) return;
    stepsEl.innerHTML =
      '<strong>Čtyři kroky</strong>' +
      STEPS.map((t, i) => `<div class="step ${i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}"><span>${i + 1}</span>${t}</div>`).join('') +
      `<p class="small">Jako smirkové písmeno: nejdřív tvar ukázat, pak obtáhnout, nakonec napsat ${app.g('sám', 'sama')}.</p>`;
    root.querySelector('#stepLabel').textContent = `Krok ${step} ze 4`;
    root.querySelector('#tool').innerHTML = `${tool ? `Píšu: <strong>${tool === 'pen' ? 'perem' : 'prstem'}</strong>` : ''}`;
    const today = dayKey();
    root.querySelector('#thumbs').innerHTML =
      app.store.data.gallery
        .filter((g) => g.day === today && g.char === target)
        .slice(-3)
        .map((g) => `<img src="${g.img}" alt="${esc(g.char)}">`)
        .join('') || '<span class="small">Zatím nic. První bude tady.</span>';
    drawGuide();
  }

  // Krok 1: animace, jak se znak píše.
  function play() {
    cancelAnimationFrame(anim);
    const myPlay = ++playId;
    const intro = app.instruct(`Dívej se, jak se píše ${spoken(target)}.`);
    const strokes = L.strokes.map((st) => resample(st, 1));
    let si = 0;
    let pi = 0;
    let t0 = performance.now();
    const speed = 0.12; // jednotek za ms
    drawGuide();
    ictx.clearRect(0, 0, tf.w, tf.h);
    const frame = (now) => {
      if (!alive()) return;
      ictx.clearRect(0, 0, tf.w, tf.h);
      ictx.lineCap = 'round';
      ictx.lineJoin = 'round';
      ictx.lineWidth = Math.max(5, tf.s * 4.5);
      ictx.strokeStyle = '#1e293b';
      pi = Math.max(0, Math.min(strokes[si].length - 1, Math.floor((now - t0) * speed)));
      for (let k = 0; k <= si; k++) {
        const pts = k < si ? strokes[k] : strokes[k].slice(0, pi + 1);
        if (pts.length > 1) {
          path(ictx, pts);
          ictx.stroke();
        }
      }
      const [hx, hy] = strokes[si][pi];
      ictx.fillStyle = ACCENT;
      ictx.beginPath();
      ictx.arc(X(hx), Y(hy), Math.max(10, tf.s * 4), 0, Math.PI * 2);
      ictx.fill();
      if (pi >= strokes[si].length - 1) {
        if (si < strokes.length - 1) {
          si += 1;
          pi = 0;
          t0 = now + 350;
        } else {
          // Krok 2 začne, až hlas dořekne úvod a animace chvíli postojí.
          Promise.all([intro, new Promise((r) => setTimeout(r, 900))]).then(() => {
            if (!alive() || step !== 1 || myPlay !== playId) return;
            step = 2;
            strokeIdx = 0;
            completed = [];
            updateUI();
            drawInk();
            app.instruct(`Teď ty. Obtahuj ${spoken(target)}. | Začni u zelené tečky.`);
          });
          return;
        }
      }
      anim = requestAnimationFrame(frame);
    };
    anim = requestAnimationFrame(frame);
  }

  function hint(text) {
    const now = performance.now();
    if (now - lastHint < 2500) return;
    lastHint = now;
    app.say(text);
  }

  function down(e) {
    if (step === 1 || strokeIdx >= L.strokes.length) return;
    if (e.pointerType === 'touch' && performance.now() - lastPen < 3000) return; // dlaň při psaní perem
    if (e.pointerType === 'pen') lastPen = performance.now();
    if (activePointer !== null) return;
    e.preventDefault();
    if (tool !== e.pointerType && (e.pointerType === 'pen' || e.pointerType === 'touch')) {
      tool = e.pointerType;
      root.querySelector('#tool').innerHTML = `${tool ? `Píšu: <strong>${tool === 'pen' ? 'perem' : 'prstem'}</strong>` : ''}`;
    }
    const [ux, uy] = toUnits(e);
    tracker = new StrokeTracker(L.strokes[strokeIdx], { tol: tolFor(e.pointerType) });
    if (!tracker.start(ux, uy)) {
      hint('Začni u zelené tečky.');
      return;
    }
    activePointer = e.pointerId;
    ink.setPointerCapture(e.pointerId);
    current = { type: e.pointerType, pts: [[ux, uy, e.pressure]] };
  }

  function move(e) {
    if (e.pointerId !== activePointer) return;
    if (e.pointerType === 'pen') lastPen = performance.now();
    const evs = e.getCoalescedEvents?.() || [e];
    for (const ev of evs.length ? evs : [e]) {
      const [ux, uy] = toUnits(ev);
      const prev = current.pts[current.pts.length - 1];
      current.pts.push([ux, uy, ev.pressure]);
      ictx.lineCap = 'round';
      ictx.strokeStyle = '#1e293b';
      ictx.lineWidth = inkWidth(ev.pressure, current.type);
      ictx.beginPath();
      ictx.moveTo(X(prev[0]), Y(prev[1]));
      ictx.lineTo(X(ux), Y(uy));
      ictx.stroke();
      if (tracker.move(ux, uy) === 'off') {
        fail('off');
        return;
      }
    }
  }

  function up(e) {
    if (e.pointerId !== activePointer) return;
    activePointer = null;
    if (tracker.end()) strokeDone();
    else fail('short');
  }

  function fail(why) {
    if (activePointer !== null) {
      try {
        ink.releasePointerCapture(activePointer);
      } catch {
        /* už uvolněno */
      }
    }
    activePointer = null;
    current = null;
    misses += 1;
    drawInk();
    wiggle(root.querySelector('#board'));
    if (why === 'short') hint('Dotáhni čáru až do konce.');
    else if (step === 2) hint('Drž se v šedé cestě. Zkus to znovu.');
    else if (step === 3) hint('Veď čáru po tečkách. Zkus to znovu.');
    else hint('Skoro. Zkus to znovu od zelené tečky.');
  }

  async function strokeDone() {
    completed.push(current);
    current = null;
    strokeIdx += 1;
    drawGuide();
    drawInk();
    if (strokeIdx < L.strokes.length) return;

    if (step < 4) {
      await celebrate(app, step === 2 ? 'Dobře!' : 'Super!', 1000);
      if (!alive()) return;
      step += 1;
      strokeIdx = 0;
      completed = [];
      updateUI();
      drawInk();
      app.instruct(step === 3 ? 'Teď podle teček. | Začni u zelené tečky.' : `A teď ${app.g('sám', 'sama')}. Napiš ${spoken(target)} na řádek.`);
      return;
    }

    app.store.addDrawing(target, thumbnail());
    app.store.record(kind, target, misses <= 2);
    // hvězdička: napsáno bez větších chyb (stejné měřítko jako „umí“ u písmen a číslic)
    if (misses <= 2) app.store.goodToday(isNumbers ? 'writeNumbers' : 'writeLetters');
    const what = isNumbers ? 'Číslo' : 'Písmeno';
    await celebrate(app, `Výborně! ${what} ${target} je hotové.`, 1600, `Výborně! ${what} ${spokenChar(target)} je hotové.`);
    if (!alive()) return;
    if (app.taskCompleted(isNumbers ? 'writeNumbers' : 'writeLetters')) return;
    target = suggest(target);
    start();
  }

  function thumbnail() {
    const sc = 1;
    const c = document.createElement('canvas');
    c.width = L.width + 40;
    c.height = 140;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#1e293b';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.lineWidth = 6;
    for (const st of completed) {
      x.beginPath();
      st.pts.forEach(([px, py], i) => (i ? x.lineTo(20 + px * sc, 20 + py * sc) : x.moveTo(20 + px * sc, 20 + py * sc)));
      x.stroke();
    }
    return c.toDataURL('image/png');
  }

  start();
  return () => {
    cancelAnimationFrame(anim);
    ro?.disconnect();
  };
}
