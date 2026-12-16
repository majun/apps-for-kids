// Tvary písmen a číslic jako tahy (seznam bodů) v jednotkách:
// výška znaku = 100 (0 = horní linka, 100 = účaří), písmena široká 100, číslice 70.

const D2R = Math.PI / 180;

export function arc(cx, cy, rx, ry, a0, a1, step = 6) {
  const pts = [];
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

const cat = (...parts) => parts.flat();

const LETTERS = {
  A: [[[50, 0], [15, 100]], [[50, 0], [85, 100]], [[28, 65], [72, 65]]],
  B: [[[20, 0], [20, 100]], cat([[20, 0], [52, 0]], arc(52, 25, 25, 25, -90, 90), [[20, 50], [56, 50]], arc(56, 75, 26, 25, -90, 90), [[20, 100]])],
  C: [arc(55, 50, 38, 50, -40, -320)],
  D: [[[20, 0], [20, 100]], cat([[20, 0], [42, 0]], arc(42, 50, 40, 50, -90, 90), [[20, 100]])],
  E: [[[22, 0], [22, 100]], [[22, 0], [78, 0]], [[22, 50], [70, 50]], [[22, 100], [78, 100]]],
  F: [[[25, 0], [25, 100]], [[25, 0], [80, 0]], [[25, 50], [70, 50]]],
  G: [arc(55, 50, 38, 50, -40, -355), [[62, 55], [93, 55]]],
  H: [[[20, 0], [20, 100]], [[80, 0], [80, 100]], [[20, 50], [80, 50]]],
  I: [[[50, 0], [50, 100]]],
  J: [cat([[68, 0], [68, 70]], arc(44, 70, 24, 30, 0, 180))],
  K: [[[22, 0], [22, 100]], [[78, 0], [22, 58]], [[40, 42], [80, 100]]],
  L: [[[25, 0], [25, 100], [78, 100]]],
  M: [[[15, 0], [15, 100]], [[15, 0], [50, 62], [85, 0], [85, 100]]],
  N: [[[20, 0], [20, 100]], [[20, 0], [80, 100], [80, 0]]],
  O: [arc(50, 50, 40, 50, -90, -450)],
  P: [[[22, 0], [22, 100]], cat([[22, 0], [52, 0]], arc(52, 27, 27, 27, -90, 90), [[22, 54]])],
  Q: [arc(50, 50, 40, 50, -90, -450), [[58, 70], [88, 100]]],
  R: [[[22, 0], [22, 100]], cat([[22, 0], [52, 0]], arc(52, 27, 27, 27, -90, 90), [[22, 54]]), [[46, 54], [82, 100]]],
  S: [cat(arc(50, 26, 29, 26, -25, -270), arc(50, 76, 31, 24, -90, 155))],
  T: [[[15, 0], [85, 0]], [[50, 0], [50, 100]]],
  U: [cat([[20, 0], [20, 64]], arc(50, 64, 30, 36, 180, 0), [[80, 0]])],
  V: [[[15, 0], [50, 100], [85, 0]]],
  W: [[[5, 0], [27, 100], [50, 30], [73, 100], [95, 0]]],
  X: [[[20, 0], [80, 100]], [[80, 0], [20, 100]]],
  Y: [[[18, 0], [50, 50], [50, 100]], [[82, 0], [50, 50]]],
  Z: [[[20, 0], [80, 0], [20, 100], [80, 100]]],
};

const DIGITS = {
  0: [arc(50, 50, 30, 50, -90, 270)], // nahoře a doprava
  1: [[[33, 22], [56, 0], [56, 100]]],
  2: [cat(arc(50, 28, 28, 28, -170, 25), [[22, 100], [80, 100]])],
  3: [cat(arc(48, 25, 27, 25, -160, 90), arc(48, 75, 30, 25, -90, 160))],
  4: [[[52, 0], [17, 70], [85, 70]], [[64, 0], [64, 100]]],
  5: [cat([[76, 0], [32, 0], [28, 45]], arc(50, 70, 30, 30, -140, 150))], // jedním tahem: zprava doleva, dolů, bříško
  6: [cat(arc(72, 72, 50, 70, -95, -180), arc(50, 72, 28, 28, 180, -180))],
  7: [[[20, 0], [80, 0], [40, 100]], [[41, 50], [75, 50]]], // s čárkou uprostřed zleva doprava
  8: [cat(arc(50, 25, 24, 25, -20, -270), arc(50, 75, 28, 25, -90, 270), arc(50, 25, 24, 25, 90, -20))],
  9: [cat(arc(50, 28, 28, 28, -20, -380), [[74, 100]])],
};

export function glyph(ch) {
  if (LETTERS[ch]) return { w: 100, strokes: LETTERS[ch] };
  if (DIGITS[ch]) return { w: 70, strokes: DIGITS[ch].map((s) => s.map(([x, y]) => [x - 15, y])) };
  return null;
}

export function hasGlyph(text) {
  return [...text].every((c) => glyph(c));
}

/** Rozloží text (např. "A" nebo "12") do tahů vedle sebe. */
export function layout(text, gap = 12) {
  let x = 0;
  const strokes = [];
  [...text].forEach((ch, i) => {
    const g = glyph(ch);
    if (i > 0) x += gap;
    g.strokes.forEach((s) => strokes.push(s.map(([px, py]) => [px + x, py])));
    x += g.w;
  });
  return { strokes, width: x, height: 100 };
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Rozdělí lomenou čáru na body po zhruba `spacing` jednotkách. */
export function resample(points, spacing = 2) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = dist(a, b);
    const n = Math.max(1, Math.round(len / spacing));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/**
 * Hlídá jeden tah: začátek u počáteční tečky, správný směr, držení v cestě.
 * Souřadnice jsou v jednotkách znaku.
 */
export class StrokeTracker {
  constructor(points, { tol = 10, startTol } = {}) {
    this.pts = resample(points, 2);
    this.tol = tol;
    this.startTol = startTol ?? tol * 1.5;
    this.p = 0;
    this.active = false;
  }

  start(x, y) {
    this.p = 0;
    this.last = null;
    this.active = dist([x, y], this.pts[0]) <= this.startTol;
    return this.active;
  }

  /** @returns {'ok'|'off'|'idle'} */
  move(x, y) {
    if (!this.active) return 'idle';
    const lo = Math.max(0, this.p - 25); // zpět jen pro kontrolu „v cestě“, p se nikdy nevrací
    // jen malý krok dopředu: tah se nesmí „přeskočit“ na pozdější část, která se kříží nebo překrývá (9, 8, B…)
    const hi = Math.min(this.pts.length - 1, this.p + 10);
    // Z bodů v toleranci bereme ten nejdál vpředu: kde se tah vrací po své čáře
    // (prostředek B, nožička 9), rozhoduje pokračování tahu, ne čára za námi.
    let fwd = -1;
    for (let j = lo; j <= hi; j++) {
      if (dist([x, y], this.pts[j]) <= this.tol) fwd = j;
    }
    if (fwd === -1) {
      this.active = false;
      return 'off';
    }
    if (fwd > this.p) this.p = fwd;
    this.last = [x, y];
    return 'ok';
  }

  /** @returns {boolean} zda byl tah dotažen až do konce */
  end() {
    const last = this.pts.length - 1;
    const nearEnd = this.last && this.p >= last * 0.75 && dist(this.last, this.pts[last]) <= this.tol;
    const done = this.active && (this.p >= last - Math.max(2, Math.round(last * 0.08)) || nearEnd);
    this.active = false;
    return done;
  }

  get progress() {
    return this.p / (this.pts.length - 1);
  }
}
