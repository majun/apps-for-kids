// Psací políčka pro odpověď perem (nebo prstem) a ověření, co dítě napsalo.
// Zásada: aplikace nikdy neřekne „špatně“ jen proto, že rozpoznání nesedí.
// Když přečte něco jiného, zeptá se („Napsal jsi 7?“), a když si není jistá, poprosí o nové napsání.
import { recognize, learn, REJECT_SCORE, DIGITS, LETTERS } from './recognizer.js';
import { letterName } from './content.js';
import { ICON, esc } from './ui.js';
import { glyph } from './strokes.js';

/** Počet pokusů na jednu úlohu; po GUIDE_AFTER chybách se ukáže tečkovaná předloha k obtažení. */
export const MAX_TRIES = 4;
export const GUIDE_AFTER = 2;

/** Kolečka pokusů: oranžová = zbývá, šedá = spotřebované. */
export function triesHtml(used, max = MAX_TRIES) {
  const left = Math.max(0, max - used);
  return `<span class="tries" aria-label="Zbývá pokusů: ${left}">${Array.from({ length: max }, (_, i) => `<i class="${i < left ? 'left' : 'used'}"></i>`).join('')}</span>`;
}

export class Pad {
  /**
   * @param {HTMLElement} el kontejner
   * @param {{cells?: number, onInput?: () => void}} opts
   */
  constructor(el, { cells = 1, onInput = () => {} } = {}) {
    this.el = el;
    this.onInput = onInput;
    this.lastPen = -1e9;
    this.active = null; // { cell, pointerId, stroke }
    el.innerHTML = `<div class="pad">${'<div class="pad-cell"><canvas></canvas></div>'.repeat(cells)}</div>`;
    this.cells = [...el.querySelectorAll('.pad-cell')].map((box) => ({ box, canvas: box.querySelector('canvas'), strokes: [], w: 0, h: 0 }));
    this.cells.forEach((c, i) => {
      const cv = c.canvas;
      cv.addEventListener('pointerdown', (e) => this.down(e, i));
      cv.addEventListener('pointermove', (e) => this.move(e));
      cv.addEventListener('pointerup', (e) => this.up(e));
      cv.addEventListener('pointercancel', (e) => this.up(e));
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    for (const c of this.cells) {
      const r = c.box.getBoundingClientRect();
      if (!r.width) continue;
      c.w = r.width;
      c.h = r.height;
      c.canvas.width = Math.round(r.width * dpr);
      c.canvas.height = Math.round(r.height * dpr);
      c.canvas.style.width = r.width + 'px';
      c.canvas.style.height = r.height + 'px';
      c.canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw(c);
    }
  }

  draw(c) {
    const x = c.canvas.getContext('2d');
    x.clearRect(0, 0, c.w, c.h);
    // linky jako v písance: horní, střední (čárkovaná) a spodní
    const top = c.h * 0.16;
    const base = c.h * 0.84;
    x.lineCap = 'round';
    x.strokeStyle = '#cbd5e1';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(8, top);
    x.lineTo(c.w - 8, top);
    x.stroke();
    x.setLineDash([6, 8]);
    x.beginPath();
    x.moveTo(8, (top + base) / 2);
    x.lineTo(c.w - 8, (top + base) / 2);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#94a3b8';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(8, base);
    x.lineTo(c.w - 8, base);
    x.stroke();
    if (c.guide) this.drawGuide(x, c, top, base);
    x.strokeStyle = '#1e293b';
    x.lineJoin = 'round';
    for (const st of c.strokes) this.line(x, st, st.length > 1 ? 0 : -1);
  }

  /** Tečkovaná předloha znaku mezi horní linkou a účařím (jako v písance). */
  drawGuide(x, c, top, base) {
    const g = glyph(c.guide);
    if (!g) return;
    const sc = (base - top) / 100;
    const x0 = (c.w - g.w * sc) / 2;
    const path = (st) => {
      x.beginPath();
      st.forEach(([px, py], i) => (i ? x.lineTo : x.moveTo).call(x, x0 + px * sc, top + py * sc));
      x.stroke();
    };
    x.save();
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#e2e8f0';
    x.lineWidth = Math.max(14, c.h * 0.09);
    g.strokes.forEach(path);
    x.strokeStyle = '#64748b';
    x.lineWidth = 5;
    x.setLineDash([0.1, 11]);
    g.strokes.forEach(path);
    x.restore();
  }

  /**
   * Ukáže v okénkách tečkovanou předlohu k obtažení. Číslo se zarovná doprava
   * (jednotky v pravém okénku), stejně jako ho má dítě psát. Prázdný text předlohu smaže.
   */
  setGuide(text = '') {
    const chars = [...text];
    const offset = this.cells.length - chars.length;
    this.cells.forEach((c, i) => {
      c.guide = i >= offset ? chars[i - offset] : null;
      this.draw(c);
    });
  }

  line(x, st, from) {
    x.lineWidth = st.type === 'pen' ? 7 : 9;
    if (st.length === 1) {
      x.beginPath();
      x.arc(st[0][0], st[0][1], x.lineWidth / 2, 0, Math.PI * 2);
      x.fillStyle = '#1e293b';
      x.fill();
      return;
    }
    x.beginPath();
    for (let i = Math.max(0, from); i < st.length; i++) (i === Math.max(0, from) ? x.moveTo : x.lineTo).call(x, st[i][0], st[i][1]);
    x.stroke();
  }

  pos(e, cell) {
    const r = this.cells[cell].canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  down(e, cell) {
    if (e.pointerType === 'touch' && performance.now() - this.lastPen < 3000) return; // dlaň při psaní perem
    if (e.pointerType === 'pen') this.lastPen = performance.now();
    if (this.active) return;
    e.preventDefault();
    const stroke = [this.pos(e, cell)];
    stroke.type = e.pointerType;
    this.cells[cell].strokes.push(stroke);
    this.active = { cell, pointerId: e.pointerId, stroke };
    this.cells[cell].canvas.setPointerCapture(e.pointerId);
    this.draw(this.cells[cell]);
  }

  move(e) {
    const a = this.active;
    if (!a || e.pointerId !== a.pointerId) return;
    if (e.pointerType === 'pen') this.lastPen = performance.now();
    const c = this.cells[a.cell];
    const x = c.canvas.getContext('2d');
    x.strokeStyle = '#1e293b';
    x.lineCap = 'round';
    for (const ev of e.getCoalescedEvents?.()?.length ? e.getCoalescedEvents() : [e]) {
      a.stroke.push(this.pos(ev, a.cell));
      this.line(x, a.stroke, a.stroke.length - 2);
    }
  }

  up(e) {
    const a = this.active;
    if (!a || e.pointerId !== a.pointerId) return;
    this.active = null;
    this.onInput();
  }

  /** Indexy políček, do kterých dítě něco napsalo. */
  filled() {
    return this.cells.map((c, i) => (c.strokes.length ? i : -1)).filter((i) => i >= 0);
  }

  /**
   * Jednociferné číslo patří do pravého okénka (jednotky). Když dítě napíše
   * jen do levého, přesuneme to doprava – okénka jsou stejně velká.
   */
  alignRight() {
    if (this.cells.length !== 2) return;
    const [l, r] = this.cells;
    if (!l.strokes.length || r.strokes.length) return;
    r.strokes = l.strokes;
    l.strokes = [];
    this.draw(l);
    this.draw(r);
  }

  strokes(i) {
    return this.cells[i].strokes;
  }

  clear() {
    this.active = null;
    for (const c of this.cells) {
      c.strokes = [];
      this.draw(c);
    }
    this.onInput();
  }

  destroy() {
    this.ro.disconnect();
  }
}

/** Ptá se dítěte velkou kartou se dvěma tlačítky. Vrací Promise<boolean>. */
export function ask(app, { show, speech, yes = 'Ano', no = 'Napíšu znovu' }) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'modal';
    el.innerHTML = `
      <div class="modal-card">
        <div class="modal-show">${esc(show)}</div>
        <div class="modal-q">${esc(speech)}</div>
        <div class="modal-buttons">
          <button class="btn btn-main modal-yes">${ICON.check}${esc(yes)}</button>
          <button class="btn modal-no">${ICON.undo}${esc(no)}</button>
        </div>
      </div>`;
    app.root.appendChild(el); // při odchodu z obrazovky zmizí s ní
    const done = (v) => {
      el.remove();
      resolve(v);
    };
    el.querySelector('.modal-yes').addEventListener('click', () => done(true));
    el.querySelector('.modal-no').addEventListener('click', () => done(false));
    el.querySelector('.modal-show').addEventListener('click', () => app.say(speech));
    app.say(speech);
  });
}

/** Výběr ze dlaždic (záchrana, když rozpoznávání opakovaně nesedí). Vrací Promise<string>. */
export function choose(app, { speech, options }) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'modal';
    el.innerHTML = `
      <div class="modal-card">
        <div class="modal-q">${esc(speech)}</div>
        <div class="modal-tiles">${options.map((o) => `<button class="num" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      </div>`;
    app.root.appendChild(el);
    el.querySelectorAll('[data-v]').forEach((b) =>
      b.addEventListener('click', () => {
        el.remove();
        resolve(b.dataset.v);
      }),
    );
    app.say(speech);
  });
}

/**
 * Přečte, co dítě napsalo, a porovná to s očekávanou odpovědí.
 * @param {object} o
 * @param {'number'|'letter'} o.kind
 * @param {string} o.expected  např. '14' nebo 'M'
 * @param {object} o.state     objekt, který si obrazovka drží pro jednu úlohu ({} na začátku úlohy)
 * @param {string[]} [o.options] dlaždice pro záchranný výběr
 * @returns {Promise<{status: 'correct'|'wrong'|'retry', value?: string}>}
 *   'retry' = nechat dítě napsat znovu (políčka jsou už smazaná, nápověda už zazněla)
 */
export async function check(app, pad, { kind, expected, state, options }) {
  const alive = app.alive();
  const labels = kind === 'number' ? DIGITS : LETTERS;
  const he = app.g('Napsal', 'Napsala');
  if (kind === 'number') pad.alignRight();
  const filled = pad.filled();
  if (!filled.length) {
    app.say(kind === 'number' ? 'Nejdřív napiš číslo do okénka.' : 'Nejdřív napiš písmeno do okénka.');
    return { status: 'retry', empty: true };
  }
  const written = filled.map((i) => pad.strokes(i));
  const results = written.map((st) => recognize(st, labels));
  const spoken = (v) => (kind === 'number' ? v : letterName(v));

  if (results.some((r) => !r.length || r[0].score > REJECT_SCORE)) {
    state.unclear = (state.unclear ?? 0) + 1;
    pad.clear();
    if (state.unclear >= 3) return rescue();
    app.say(
      kind === 'number' && (filled.length > 1 || expected.length > 1)
        ? 'Tomu nerozumím. Napiš to prosím znovu, pěkně velké. Každou číslici do jednoho okénka.'
        : 'Tomu nerozumím. Napiš to prosím znovu, pěkně velké.',
    );
    return { status: 'retry' };
  }

  let read = results.map((r) => r[0].label).join('');
  if (kind === 'number') read = String(Number(read));
  if (read === expected) return { status: 'correct', value: read };

  const yes = await ask(app, { show: read, speech: `${he} jsi ${spoken(read)}?`, no: 'Ne, napíšu znovu' });
  if (!alive()) return { status: 'retry' };
  if (yes) {
    pad.clear();
    return { status: 'wrong', value: read };
  }
  state.misread = (state.misread ?? 0) + 1;
  if (state.misread >= 2) return rescue();
  pad.clear();
  app.say(kind === 'number' ? 'Dobře. Napiš číslo ještě jednou, pěkně velké.' : 'Dobře. Napiš písmeno ještě jednou, pěkně velké.');
  return { status: 'retry' };

  // Po opakovaném nedorozumění dítě ťukne, co napsalo. Jeho rukopis se pak tablet naučí (jen do zavření).
  async function rescue() {
    const v = await choose(app, {
      speech: kind === 'number' ? `Nevadí. Ťukni na číslo, které jsi ${he.toLowerCase()}.` : `Nevadí. Ťukni na písmeno, které jsi ${he.toLowerCase()}.`,
      options,
    });
    if (!alive()) return { status: 'retry' };
    const chars = kind === 'number' ? [...v] : [v];
    if (chars.length === written.length) chars.forEach((ch, i) => learn(ch, written[i]));
    state.unclear = 0;
    state.misread = 0;
    pad.clear();
    return { status: v === expected ? 'correct' : 'wrong', value: v };
  }
}
