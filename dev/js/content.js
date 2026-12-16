// Obsah: motivy, slova, jména písmen, barvy montessori korálků.
// Slova jsou jen spisovná česká podstatná jména v 1. pádě (žádné zkratky ani hovorové tvary).

export const THEMES = {
  auta: { name: 'Auta', items: ['🚗', '🚌', '🚕', '🚓', '🚜', '🚒', '🚑', '🏎️'], helper: '🚗' },
  dino: { name: 'Dinosauři', items: ['🦖', '🦕', '🥚', '🦴', '🌋', '🐊'], helper: '🦕' },
  vesmir: { name: 'Vesmír', items: ['🚀', '🪐', '🌙', '⭐', '🛸', '👽'], helper: '🚀' },
};

export const WORDS = [
  { w: 'AUTO', e: '🚗', t: 'auta' },
  { w: 'AUTOBUS', e: '🚌', t: 'auta' },
  { w: 'VLAK', e: '🚂', t: 'auta' },
  { w: 'KOLO', e: '🚲', t: 'auta' },
  { w: 'TAXI', e: '🚕', t: 'auta' },
  { w: 'LOĎ', e: '🚢', t: 'auta' },
  { w: 'TRAKTOR', e: '🚜', t: 'auta' },
  { w: 'JEŘÁB', e: '🏗️', t: 'auta' },
  { w: 'JEŠTĚR', e: '🦎', t: 'dino' },
  { w: 'VEJCE', e: '🥚', t: 'dino' },
  { w: 'KOST', e: '🦴', t: 'dino' },
  { w: 'STROM', e: '🌳', t: 'dino' },
  { w: 'SOPKA', e: '🌋', t: 'dino' },
  { w: 'DRAK', e: '🐉', t: 'dino' },
  { w: 'LIST', e: '🍃', t: 'dino' },
  { w: 'RAKETA', e: '🚀', t: 'vesmir' },
  { w: 'MĚSÍC', e: '🌙', t: 'vesmir' },
  { w: 'HVĚZDA', e: '⭐', t: 'vesmir' },
  { w: 'SLUNCE', e: '☀️', t: 'vesmir' },
  { w: 'ZEMĚ', e: '🌍', t: 'vesmir' },
  { w: 'KOMETA', e: '☄️', t: 'vesmir' },
  { w: 'OKO', e: '👁️' },
  { w: 'LEV', e: '🦁' },
  { w: 'PES', e: '🐶' },
  { w: 'DŮM', e: '🏠' },
  { w: 'MÍČ', e: '⚽' },
  { w: 'NOS', e: '👃' },
  { w: 'SÝR', e: '🧀' },
  { w: 'RYBA', e: '🐟' },
  { w: 'LAMA', e: '🦙' },
  { w: 'MRAK', e: '☁️' },
  { w: 'DORT', e: '🎂' },
  { w: 'KOČKA', e: '🐱' },
  { w: 'MEDVĚD', e: '🐻' },
  { w: 'JABLKO', e: '🍎' },
  { w: 'MOTÝL', e: '🦋' },
  { w: 'ZEBRA', e: '🦓' },
  { w: 'PANDA', e: '🐼' },
  { w: 'KOALA', e: '🐨' },
  { w: 'KRÁVA', e: '🐄' },
  { w: 'BANÁN', e: '🍌' },
  { w: 'MRKEV', e: '🥕' },
  { w: 'ROBOT', e: '🤖' },
  { w: 'BALÓN', e: '🎈' },
  { w: 'KABÁT', e: '🧥' },
  { w: 'TYGR', e: '🐯' },
  { w: 'SLON', e: '🐘' },
  { w: 'SOVA', e: '🦉' },
];

/** Nejdelší slovo pro skládání, čtení a hlásky. */
export const MAX_WORD = 5;

/** Úroveň slova podle délky: 1 = do 3 písmen, 2 = 4 písmena, 3 = delší. */
export function wordLevel(w) {
  const n = [...w].length;
  return n <= 3 ? 1 : n === 4 ? 2 : 3;
}

/** Slova včetně vlastních od rodiče (řádek: "SLOVO emoji"). */
export function allWords(customText = '') {
  const custom = customText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [w, ...rest] = l.split(/\s+/);
      return { w: w.toUpperCase(), e: rest.join(' ') || '❓', custom: true };
    });
  return [...WORDS, ...custom];
}

export const ALPHABET = [...'AÁBCČDĎEÉĚFGHIÍJKLMNŇOÓPQRŘSŠTŤUÚŮVWXYÝZŽ'];
export const VOWELS = new Set([...'AÁEÉĚIÍOÓUÚŮYÝ']);

// Jména písmen tak, jak je má vyslovit hlas tabletu.
// Samohlásky a písmena s diakritikou se předávají jako velké písmeno: samotné „á“ by
// hlasová syntéza přečetla jako „dlouhé á“, kdežto „A“ přečte správně jako písmeno.
const NAMES = {
  B: 'bé', C: 'cé', Č: 'čé', D: 'dé', Ď: 'ďé', F: 'ef', G: 'gé', H: 'há', J: 'jé', K: 'ká', L: 'el',
  M: 'em', N: 'en', Ň: 'eň', P: 'pé', Q: 'kvé', R: 'er', Ř: 'eř', S: 'es', Š: 'eš', T: 'té', Ť: 'ťé',
  V: 'vé', W: 'dvojité vé', X: 'iks', Y: 'ypsilon', Ý: 'dlouhé ypsilon', Z: 'zet', Ž: 'žet',
};

export function letterName(ch) {
  return NAMES[ch] ?? ch.toUpperCase();
}

/** Montessori barvy tyček 1–10. */
export const BEAD_COLORS = {
  1: '#e53935', 2: '#43a047', 3: '#ec407a', 4: '#fdd835', 5: '#4fc3f7',
  6: '#8e24aa', 7: '#f5f5f5', 8: '#8d6e63', 9: '#1e3a8a', 10: '#d4a017',
};

export const DEFAULT_LETTER_ORDER = 'AMLEIOUSPTJYNVDKRZCBHFGXQW';

export const PRAISE = ['Výborně!', 'Super!', 'Paráda!', 'To je ono!', 'Skvělá práce!', 'Bezva!'];
