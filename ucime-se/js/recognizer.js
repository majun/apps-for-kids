// Rozpoznávání psaných číslic a písmen bez internetu.
// Metoda $P (point-cloud): porovná mrak bodů napsaného znaku s předlohami,
// nezáleží na pořadí ani směru tahů (děti je často píšou po svém).
import { glyph } from './strokes.js';

const N = 32;

function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i].s === pts[i - 1].s) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

function resample(points, n) {
  const I = pathLength(points) / (n - 1);
  if (!(I > 0)) return null;
  const pts = points.map((p) => ({ ...p }));
  const out = [{ ...pts[0] }];
  let D = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].s !== pts[i - 1].s) continue;
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (D + d >= I && d > 0) {
      const t = (I - D) / d;
      const q = { x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y), s: pts[i].s };
      out.push(q);
      pts.splice(i, 0, q);
      D = 0;
    } else D += d;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

function normalize(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  let cx = 0, cy = 0;
  const scaled = points.map((p) => ({ x: (p.x - minX) / size, y: (p.y - minY) / size, s: p.s }));
  for (const p of scaled) { cx += p.x; cy += p.y; }
  cx /= scaled.length; cy /= scaled.length;
  return scaled.map((p) => ({ x: p.x - cx, y: p.y - cy, s: p.s }));
}

/**
 * Vyhlazení: chvění ruky a senzoru pera dělá z čáry „pilku“, která by prodloužila
 * zakřivená místa a zkreslila tvar. Body blíž než 4 % velikosti znaku vynecháme
 * a zbytek zprůměrujeme se sousedy.
 */
function smooth(strokes) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const st of strokes) for (const [x, y] of st) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const gap = Math.max(maxX - minX, maxY - minY) * 0.04;
  return strokes
    .map((raw) => {
      // nejdřív rovnoměrně zahustit (předlohy mají jen rohové body), ať vyhlazení neuřízne rohy
      const st = [raw[0]];
      for (let i = 1; i < raw.length; i++) {
        const [ax, ay] = raw[i - 1];
        const [bx, by] = raw[i];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (gap / 2 || 1)));
        for (let k = 1; k <= n; k++) st.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
      }
      const kept = [st[0]];
      for (let i = 1; i < st.length; i++) {
        const [px, py] = kept[kept.length - 1];
        if (Math.hypot(st[i][0] - px, st[i][1] - py) >= gap || i === st.length - 1) kept.push(st[i]);
      }
      if (kept.length < 3) return kept;
      return kept.map((p, i) => {
        if (i === 0 || i === kept.length - 1) return p;
        const a = kept[i - 1], b = kept[i + 1];
        return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
      });
    })
    .filter((st) => st.length > 0);
}

/** Tahy [[ [x,y], ... ], ...] → normalizovaný mrak N bodů, nebo null (prázdné / tečka). */
export function toCloud(strokes) {
  const pts = [];
  smooth(strokes).forEach((st, s) => st.forEach(([x, y]) => pts.push({ x, y, s })));
  if (pts.length < 2) return null;
  const r = resample(pts, N);
  return r ? normalize(r) : null;
}

function cloudDistance(a, b, start) {
  const matched = new Array(N).fill(false);
  let sum = 0;
  let i = start;
  do {
    let min = Infinity, index = -1;
    for (let j = 0; j < N; j++) {
      if (matched[j]) continue;
      const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
      if (d < min) { min = d; index = j; }
    }
    matched[index] = true;
    sum += (1 - ((i - start + N) % N) / N) * min;
    i = (i + 1) % N;
  } while (i !== start);
  return sum;
}

function greedyMatch(a, b) {
  const step = Math.floor(Math.pow(N, 0.5));
  let min = Infinity;
  for (let i = 0; i < N; i += step) min = Math.min(min, cloudDistance(a, b, i), cloudDistance(b, a, i));
  return min;
}

// ---------- Předlohy ----------

const shear = (strokes, k) => strokes.map((st) => st.map(([x, y]) => [x + k * (50 - y), y]));
const stretchX = (strokes, k) => strokes.map((st) => st.map(([x, y]) => [50 + (x - 50) * k, y]));

// Běžné dětské varianty navíc k předlohám psaní.
const EXTRA = {
  1: [[[[50, 0], [50, 100]]], [[[30, 25], [50, 0], [50, 100]], [[30, 100], [70, 100]]]],
  7: [[[[20, 0], [80, 0], [40, 100]], [[38, 52], [74, 52]]]], // přeškrtnutá sedmička
  4: [[[[30, 0], [18, 62], [85, 62]], [[62, 25], [62, 100]]]], // otevřená čtyřka
  9: [[[[78, 28], [75, 100]], [[78, 28], [60, 2], [30, 6], [22, 30], [40, 55], [78, 40]]]],
};

const templates = new Map(); // label -> [cloud]

function addTemplate(label, strokes) {
  const variants = [strokes, shear(strokes, 0.18), shear(strokes, -0.18), stretchX(strokes, 0.75), stretchX(strokes, 1.25)];
  for (const v of variants) {
    const c = toCloud(v);
    if (c) {
      if (!templates.has(label)) templates.set(label, []);
      templates.get(label).push(c);
    }
  }
}

for (const ch of [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ']) {
  addTemplate(ch, glyph(ch).strokes);
  for (const extra of EXTRA[ch] ?? []) addTemplate(ch, extra);
}

export const DIGITS = [...'0123456789'];
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

/** Přidá předlohu z dítětova vlastního rukopisu (zlepšuje rozpoznávání). */
export function learn(label, strokes) {
  const c = toCloud(strokes);
  if (c) {
    if (!templates.has(label)) templates.set(label, []);
    templates.get(label).push(c);
  }
}

/**
 * Seřazené kandidáty [{label, score}], score = vzdálenost (menší = podobnější).
 * Prázdný výsledek, pokud nic napsáno není.
 */
export function recognize(strokes, labels = DIGITS) {
  const cloud = toCloud(strokes);
  if (!cloud) return [];
  const res = labels.map((label) => ({
    label,
    score: Math.min(...(templates.get(label) ?? []).map((t) => greedyMatch(cloud, t))),
  }));
  return res.sort((a, b) => a.score - b.score);
}

/** Nad touto vzdáleností to nejspíš není žádný znak (čmáranice). */
export const REJECT_SCORE = 1.0;

/**
 * Ověří, zda je napsaný očekávaný znak.
 * @returns {{status: 'ok'|'other'|'unclear'|'empty', best?: string}}
 * 'ok' jen když je očekávaný znak nejpodobnější. Jinak se má aplikace zeptat,
 * nikdy dítěti neříct „špatně“ jen na základě rozpoznání.
 */
export function verify(strokes, expected, labels = DIGITS) {
  const r = recognize(strokes, labels);
  if (!r.length) return { status: 'empty' };
  if (r[0].score > REJECT_SCORE) return { status: 'unclear', best: r[0].label };
  if (r[0].label === expected) return { status: 'ok', best: expected };
  return { status: 'other', best: r[0].label };
}
