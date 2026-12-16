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

// ---------- Nové panely ----------
import { recognize, verify, REJECT_SCORE, DIGITS, LETTERS } from '../ucime-se/js/recognizer.js';
import { makeTask as countTask } from '../ucime-se/js/screens/count.js';
import { makeTask as subTask } from '../ucime-se/js/screens/subtract.js';
import { makeTask as decTask } from '../ucime-se/js/screens/decompose.js';
import { makeTask as lineTask } from '../ucime-se/js/screens/numberline.js';
import { makeTask as sylTask, consonants } from '../ucime-se/js/screens/syllables.js';
import { SOUND_WORDS, targets, position, makeTask as soundTask } from '../ucime-se/js/screens/sounds.js';
import { makeDeck } from '../ucime-se/js/screens/memory.js';
import { defaults } from '../ucime-se/js/store.js';

test('recognizer: every clean glyph is recognized as itself', () => {
  for (const ch of DIGITS) assert.equal(recognize(glyph(ch).strokes, DIGITS)[0].label, ch, ch);
  for (const ch of LETTERS) assert.equal(recognize(glyph(ch).strokes, LETTERS)[0].label, ch, ch);
});

test('recognizer: shaky, slanted and reversed writing is still mostly recognized', () => {
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let ok = 0;
  let total = 0;
  for (const ch of DIGITS)
    for (let k = 0; k < 15; k++) {
      const sh = (rnd() - 0.5) * 0.4;
      const st = glyph(ch).strokes.map((s) => {
        const dense = [];
        for (let i = 1; i < s.length; i++) for (let j = 0; j < 5; j++) dense.push([s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * j) / 5, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * j) / 5]);
        dense.push(s[s.length - 1]);
        return dense.map(([x, y]) => [x + sh * (50 - y) + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4]);
      });
      if (rnd() < 0.3) st.forEach((s) => s.reverse());
      total++;
      if (verify(st, ch).status === 'ok') ok++;
    }
  assert.ok(ok / total > 0.93, `${ok}/${total}`);
});

test('recognizer: scribbles are "unclear", empty is "empty"', () => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 20; k++) {
    const st = [];
    let x = 50, y = 50;
    for (let i = 0; i < 40; i++) st.push([(x += (rnd() - 0.5) * 50), (y += (rnd() - 0.5) * 50)]);
    assert.ok(recognize([st])[0].score > REJECT_SCORE);
  }
  assert.equal(verify([], '3').status, 'empty');
});

test('number generators stay in range', () => {
  for (let i = 0; i < 500; i++) {
    for (const lv of [1, 2]) {
      const c = countTask(lv, 20).n;
      assert.ok(c >= 1 && c <= (lv === 1 ? 10 : 20));
      const s = subTask(lv, 20);
      assert.ok(s.b >= 1 && s.diff >= 1 && s.a <= (lv === 1 ? 10 : 20));
      const l = lineTask(lv, 20);
      assert.ok(l.end >= 0 && l.end <= l.top && l.k >= 1);
    }
    const d = decTask();
    assert.ok(d.n >= 2 && d.n <= 10 && d.a >= 1 && d.b >= 1 && d.a + d.b === d.n);
  }
});

test('syllables: correct one is always offered, options are unique', () => {
  const cons = consonants(defaults().settings);
  assert.ok(cons.length >= 4);
  for (let i = 0; i < 300; i++) {
    const t = sylTask(cons, 'find');
    assert.equal(t.options.length, 3);
    assert.ok(t.options.includes(t.syl));
    assert.equal(new Set(t.options).size, 3);
    assert.ok(t.consOptions.includes(t.c));
    for (const o of t.options) assert.doesNotMatch(o, /^[DTN]I$/); // „ďi/ťi/ňi“ až později
  }
});

test('sound analysis uses only words where letters = sounds, and audible targets', () => {
  for (const w of SOUND_WORDS) assert.doesNotMatch(w.w, /CH|OU|AU|Ě|X|[DTN][IÍ]/);
  assert.ok(!SOUND_WORDS.some((w) => w.w === 'AUTO' || w.w === 'MĚSÍC'));
  assert.ok(!targets('LEV').includes('V')); // zní „lef“
  assert.ok(!targets('JEŘÁB').includes('B')); // zní „jeřáp“
  assert.ok(!targets('KOČKA').includes('K')); // dvakrát
  assert.ok(!targets('RYBA').includes('Y')); // hlas by řekl „ypsilon“, slyšíme [i]
  assert.equal(position('PES', 'P'), 'start');
  assert.equal(position('PES', 'E'), 'middle');
  assert.equal(position('PES', 'S'), 'end');
  for (let i = 0; i < 200; i++) {
    const t = soundTask('where', 1, [...'AMLEIOUSPTJY']);
    assert.equal([...t.word.w].filter((c) => c === t.ch).length, 1);
    assert.equal(position(t.word.w, t.ch), t.answer);
    const c = soundTask('count', 1, []);
    assert.ok(c.answer <= 5 && c.answer >= 2);
  }
});

test('memory deck: pairs with different pictures and first letters', () => {
  for (let i = 0; i < 100; i++) {
    const d = makeDeck(6, 'auta');
    assert.equal(d.length, 12);
    const words = d.filter((c) => c.kind === 'word').map((c) => c.w.w);
    assert.equal(new Set(words.map((w) => w[0])).size, 6);
    assert.ok(words.every((w) => [...w].length <= 4));
  }
});

test('words for building, reading and sounds have at most 5 letters, and some have 5', async () => {
  const { wordPool } = await import('../ucime-se/js/screens/words.js');
  const pool = wordPool({ customWords: '', theme: 'auta' });
  assert.ok(pool.every((w) => [...w.w].length <= 5));
  assert.ok(pool.filter((w) => [...w.w].length === 5).length >= 10);
  assert.ok(SOUND_WORDS.every((w) => [...w.w].length <= 5));
  assert.ok(SOUND_WORDS.some((w) => [...w.w].length === 5));
});

test('joinParts makes one utterance with a pause mark where | was', async () => {
  const { joinParts, splitSentences } = await import('../ucime-se/js/speech.js');
  assert.equal(joinParts(splitSentences('V domečku bydlí číslo 9. | Kolik a 8, | je 9?')), 'V domečku bydlí číslo 9. Kolik a 8, je 9?');
  assert.equal(joinParts(splitSentences('lev | L | E | V')), 'lev. L. E. V.');
});

test('a number before a full stop is spoken as a cardinal, not an ordinal', async () => {
  const { fixOrdinals, joinParts, splitSentences } = await import('../ucime-se/js/speech.js');
  assert.equal(fixOrdinals('V domečku bydlí číslo 3.'), 'V domečku bydlí číslo tři.');
  assert.equal(fixOrdinals('Kolik a 1, je 3?'), 'Kolik a 1, je 3?');
  assert.equal(fixOrdinals('Ano, 20. Výborně! 1.'), 'Ano, dvacet. Výborně! jedna.');
  assert.equal(fixOrdinals('To je 5 | 12.'), 'To je 5 | dvanáct.');
  assert.equal(fixOrdinals(joinParts(splitSentences('To je 7 | Poslouchej'))), 'To je sedm. Poslouchej.');
  assert.equal(fixOrdinals('Verze 1.5 a 100.'), 'Verze 1.5 a 100.');
});

test('first-try successes are counted per day for stars on the home screen', () => {
  const mem = new Map();
  const st = new Store({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
  st.goodToday('dictLetters');
  st.result('beads', true, 2);
  st.result('beads', false, 2);
  st.goodToday('writeLetters');
  assert.deepEqual(st.today().good, { dictLetters: 1, beads: 1, writeLetters: 1 });
});
