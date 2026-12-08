import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyph, layout, resample, StrokeTracker } from '../ucime-se/js/strokes.js';
import { Store } from '../ucime-se/js/store.js';
import { makeTask as beadsTask } from '../ucime-se/js/screens/beads.js';
import { makeTask as compareTask, correctSign } from '../ucime-se/js/screens/compare.js';
import { makeTask as missingTask } from '../ucime-se/js/screens/missing.js';
import { letterBox } from '../ucime-se/js/screens/words.js';
import { WORDS, wordLevel } from '../ucime-se/js/content.js';

const ALL = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];

function trace(tracker, pts, jitter = 0) {
  const [sx, sy] = pts[0];
  if (!tracker.start(sx + jitter, sy)) return 'nostart';
  for (const [x, y] of resample(pts, 1.5)) if (tracker.move(x + jitter, y - jitter) === 'off') return 'off';
  return tracker.end() ? 'done' : 'short';
}

test('every letter and digit has strokes inside the writing box', () => {
  for (const c of ALL) {
    const g = glyph(c);
    assert.ok(g, c);
    for (const st of g.strokes) for (const [x, y] of st) {
      assert.ok(x >= -1 && x <= g.w + 1 && y >= -1 && y <= 101, `${c} point ${x},${y}`);
    }
  }
});

test('tracing each stroke exactly (and slightly off) completes it', () => {
  for (const c of ALL) {
    for (const st of glyph(c).strokes) {
      assert.equal(trace(new StrokeTracker(st, { tol: 9 }), st), 'done', `${c} exact`);
      assert.equal(trace(new StrokeTracker(st, { tol: 9 }), st, 5), 'done', `${c} jitter`);
    }
  }
});

test('starting at the wrong end or drawing backwards is not accepted', () => {
  const [st] = glyph('L').strokes;
  const t = new StrokeTracker(st, { tol: 9 });
  assert.equal(trace(t, [...st].reverse()), 'nostart');
  const o = glyph('O').strokes[0];
  // kruh začíná nahoře; obtažení opačným směrem nikam nepostoupí
  const r = trace(new StrokeTracker(o, { tol: 9 }), [...o].reverse());
  assert.notEqual(r, 'done');
});

test('leaving the path is detected', () => {
  const [st] = glyph('I').strokes; // svislá čára x=50
  const t = new StrokeTracker(st, { tol: 9 });
  assert.ok(t.start(50, 0));
  assert.equal(t.move(50, 20), 'ok');
  assert.equal(t.move(80, 30), 'off');
});

test('stopping halfway is not complete', () => {
  const [st] = glyph('I').strokes;
  const t = new StrokeTracker(st, { tol: 9 });
  t.start(50, 0);
  for (let y = 0; y <= 50; y += 2) t.move(50, y);
  assert.equal(t.end(), false);
});

test('layout places two-digit numbers side by side', () => {
  const L = layout('12');
  assert.equal(L.width, 70 + 12 + 70);
  assert.equal(L.strokes.length, 2);
  assert.ok(L.strokes[1][0][0] > 70);
});

test('bead tasks respect level limits', () => {
  for (let i = 0; i < 500; i++) {
    const a = beadsTask(1, 20);
    assert.ok(a.sum <= 10 && a.a >= 1 && a.b >= 1);
    const b = beadsTask(2, 20);
    assert.ok(b.sum <= 20 && b.a <= 10 && b.b <= 10);
    const c = beadsTask(2, 10);
    assert.ok(c.sum <= 10);
  }
});

test('compare tasks and signs', () => {
  assert.equal(correctSign(5, 3), '>');
  assert.equal(correctSign(2, 9), '<');
  assert.equal(correctSign(4, 4), '=');
  for (let i = 0; i < 300; i++) {
    for (const lv of [1, 2, 3, 4]) {
      const t = compareTask(lv, 20);
      assert.ok(t.l >= 0 && t.r >= 0 && t.l <= 20 && t.r <= 20, JSON.stringify(t));
      if (lv <= 2) assert.ok(t.l <= 10 && t.r <= 10);
    }
  }
});

test('missing-number task has the answer among 3 distinct options', () => {
  for (let i = 0; i < 300; i++) {
    const t = missingTask(20);
    assert.equal(t.options.length, 3);
    assert.ok(t.options.includes(t.answer));
    assert.equal(t.row[t.hole], t.answer);
    assert.ok(Math.max(...t.row, ...t.options) <= 20 && Math.min(...t.options) >= 0);
  }
});

test('letter box always contains all letters of the word', () => {
  for (const w of WORDS) {
    const box = letterBox(w.w);
    for (const c of w.w) assert.ok(box.includes(c), `${w.w} missing ${c}`);
  }
  assert.ok(WORDS.filter((w) => wordLevel(w.w) === 1).length >= 3);
  assert.ok(WORDS.filter((w) => wordLevel(w.w) === 2).length >= 3);
  assert.ok(WORDS.filter((w) => wordLevel(w.w) === 3).length >= 3);
});

function memStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

test('store: mastery, adaptive level and persistence', () => {
  const mem = memStorage();
  const s = new Store(mem);
  assert.equal(s.mastery('letters', 'A'), 0);
  s.record('letters', 'A', true);
  assert.equal(s.mastery('letters', 'A'), 1);
  for (let i = 0; i < 4; i++) s.record('letters', 'A', true);
  assert.equal(s.mastery('letters', 'A'), 2);

  for (let i = 0; i < 5; i++) s.result('compare', true, 4);
  assert.equal(s.data.levels.compare, 2);
  for (let i = 0; i < 3; i++) s.result('compare', false, 4);
  assert.equal(s.data.levels.compare, 1);

  s.settings.goalMin = 1;
  for (let i = 0; i < 60; i++) s.addSecond();
  assert.ok(s.goalReached());
  s.save();

  const again = new Store(mem);
  assert.equal(again.mastery('letters', 'A'), 2);
  assert.equal(again.settings.goalMin, 1);
  assert.equal(again.settings.enabled.beads, true); // výchozí hodnoty se doplní
});

import { splitSentences } from '../ucime-se/js/speech.js';
import { letterName, ALPHABET } from '../ucime-se/js/content.js';

test('speech is split into sentences with pauses (also after a colon and at |)', () => {
  assert.deepEqual(splitSentences('To je el. Poslouchej pozorně: lev.'), ['To je el.', 'Poslouchej pozorně:', 'lev.']);
  assert.deepEqual(splitSentences('Teď ty. | Začni u zelené tečky.'), ['Teď ty.', 'Začni u zelené tečky.']);
  assert.deepEqual(splitSentences('4, 5, 6.'), ['4, 5, 6.']);
});

test('no letter name is a lone lowercase vowel (TTS would read "á" as "dlouhé á")', () => {
  for (const c of ALPHABET) {
    const n = letterName(c);
    assert.ok(n.length > 0);
    assert.ok(!/^[aáeéěiíoóuúůyý]$/.test(n), `${c} -> ${n}`);
  }
  assert.equal(letterName('A'), 'A');
  assert.equal(letterName('B'), 'bé');
});

test('fast but continuous tracing still works with the small forward window', () => {
  for (const c of ALL) {
    for (const st of glyph(c).strokes) {
      // body po ~6 jednotkách (rychlý tah)
      const t = new StrokeTracker(st, { tol: 13 });
      assert.equal(trace(t, resample(st, 6).filter((_, i, a) => i % 3 === 0 || i === a.length - 1)), 'done', c);
    }
  }
});

test('all app modules load (catches syntax errors)', async () => {
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync(new URL('../ucime-se/js/screens/', import.meta.url))) {
    await import(`../ucime-se/js/screens/${f}`);
  }
  await import('../ucime-se/js/ui.js');
});
