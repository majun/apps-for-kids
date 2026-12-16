// Ukládání nastavení a pokroku do localStorage (data zůstávají jen v tabletu).
import { DEFAULT_LETTER_ORDER } from './content.js';

// Testovací verze (adresa …/dev/) má vlastní data, aby nepřepsala pokrok ve stabilní verzi.
export const IS_DEV = /\/dev\//.test(globalThis.location?.pathname ?? '');
const KEY = IS_DEV ? 'ucime-se-dev-v1' : 'ucime-se-v1';

export const ACTIVITIES = [
  'beads', 'subtract', 'compare', 'missing', 'count', 'dictNumbers', 'decompose', 'numberline', 'writeNumbers',
  'writeLetters', 'dictLetters', 'syllables', 'sounds', 'words', 'read', 'first', 'memory',
];

export function defaults() {
  return {
    settings: {
      name: '',
      gender: 'm',
      goalMin: 30,
      lockAfterGoal: true,
      maxNumber: 20,
      theme: 'auta',
      letterOrder: DEFAULT_LETTER_ORDER,
      customWords: '',
      enabled: Object.fromEntries(ACTIVITIES.map((a) => [a, true])),
    },
    // letters/numbers = psaní; seenLetters/seenNumbers = poznávání (výběr, počítání)
    progress: { letters: {}, numbers: {}, words: {}, seenLetters: {}, seenNumbers: {} },
    levels: { beads: 1, compare: 1, words: 1, read: 1, count: 1, dictNumbers: 1, subtract: 1, decompose: 1, numberline: 1, sounds: 1, memory: 1 },
    streaks: {},
    days: {},
    gallery: [],
  };
}

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function merge(base, saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return saved ?? base;
  const out = { ...base };
  for (const k of Object.keys(saved)) {
    out[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) ? merge(base[k], saved[k]) : saved[k];
  }
  return out;
}

export class Store {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    let saved = null;
    try {
      saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    } catch {
      saved = null;
    }
    this.data = merge(defaults(), saved);
  }

  save() {
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // plné úložiště: zahodíme nejstarší obrázky z galerie
      this.data.gallery = this.data.gallery.slice(-10);
      try {
        this.storage?.setItem(KEY, JSON.stringify(this.data));
      } catch {
        /* nic dalšího nezmůžeme */
      }
    }
  }

  get settings() {
    return this.data.settings;
  }

  today() {
    const k = dayKey();
    if (!this.data.days[k]) this.data.days[k] = { seconds: 0, counts: {}, doneShown: false, finished: false };
    return this.data.days[k];
  }

  addSecond() {
    this.today().seconds += 1;
  }

  count(activity) {
    const t = this.today();
    t.counts[activity] = (t.counts[activity] ?? 0) + 1;
    this.save();
  }

  /** Zaznamená pokus u písmene / čísla / slova. */
  record(kind, key, ok) {
    const bucket = this.data.progress[kind];
    const item = (bucket[key] ??= { ok: 0, miss: 0 });
    if (ok) item.ok += 1;
    else item.miss += 1;
    this.save();
  }

  /** 0 = zatím ne, 1 = procvičuje, 2 = umí */
  mastery(kind, key) {
    const item = this.data.progress[kind][key];
    if (!item || item.ok === 0) return 0;
    return item.ok >= 5 && item.ok >= item.miss * 2 ? 2 : 1;
  }

  /** Adaptivní úroveň: po `upAfter` správných v řadě o úroveň výš, po 3 chybách v řadě níž. */
  /** Úloha zvládnutá napoprvé (hvězdička na domovské obrazovce). */
  goodToday(activity) {
    const t = this.today();
    t.good = t.good ?? {};
    t.good[activity] = (t.good[activity] ?? 0) + 1;
    this.save();
  }

  result(activity, ok, maxLevel, upAfter = 5) {
    if (ok) this.goodToday(activity);
    const s = (this.data.streaks[activity] ??= { ok: 0, miss: 0 });
    const lv = this.data.levels;
    if (ok) {
      s.ok += 1;
      s.miss = 0;
      if (s.ok >= upAfter && lv[activity] < maxLevel) {
        lv[activity] += 1;
        s.ok = 0;
      }
    } else {
      s.miss += 1;
      s.ok = 0;
      if (s.miss >= 3 && lv[activity] > 1) {
        lv[activity] -= 1;
        s.miss = 0;
      }
    }
    this.save();
  }

  addDrawing(char, img) {
    this.data.gallery.push({ char, img, day: dayKey() });
    this.data.gallery = this.data.gallery.slice(-40);
    this.save();
  }

  goalReached() {
    return this.today().seconds >= this.settings.goalMin * 60;
  }

  /** Dny tohoto týdne (Po–Ne) s počtem sekund. */
  week(now = new Date()) {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const k = dayKey(d);
      return { key: k, isToday: k === dayKey(now), seconds: this.data.days[k]?.seconds ?? 0 };
    });
  }
}
