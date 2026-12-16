// Čtení nahlas přes hlasovou syntézu tabletu (Android: Google převod textu na řeč, čeština).
// Text se dělí na věty (a na místa označená „|“), mezi nimi je pauza.
// speak() vrací Promise, která se splní, až je dočteno (true) nebo přerušeno (false).

export const PAUSE_MS = 550;

let voice = null;
let token = 0;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

// Firefox na počítači pouští každou větu jako samostatný zvuk a na začátku/konci každého
// „lupne“; změněná výška hlasu tam navíc zní zkresleně. Proto tam čteme celý text najednou
// (pauzy dělá interpunkce) a s přirozenou výškou hlasu. Tablet (Chrome) to nepotřebuje.
export const ONE_PIECE = typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent);

/** Kvalita českého hlasu: přirozené hlasy (Google, Microsoft, Apple) před robotickým eSpeak. */
function voiceRank(v) {
  const name = v.name.toLowerCase();
  if (/espeak|robot/.test(name)) return 0;
  if (/google|microsoft|zuzana|iveta|jakub|natural|online/.test(name)) return 3;
  return v.localService ? 2 : 1;
}

function pickVoice() {
  if (!synth) return;
  const voices = synth.getVoices();
  if (ONE_PIECE) {
    const cs = voices.filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('cs'));
    voice = cs.sort((a, b) => voiceRank(b) - voiceRank(a))[0] ?? null;
    return;
  }
  voice =
    voices.find((v) => v.lang?.toLowerCase().replace('_', '-') === 'cs-cz' && v.localService) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('cs')) ||
    null;
}

const NUM_WORDS = [
  'nula', 'jedna', 'dva', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset',
  'jedenáct', 'dvanáct', 'třináct', 'čtrnáct', 'patnáct', 'šestnáct', 'sedmnáct', 'osmnáct', 'devatenáct', 'dvacet',
];

/**
 * Číslo s tečkou („bydlí číslo 3.“) čte hlas jako řadovou číslovku („třetí“).
 * Před tečkou proto napíšeme číslo slovem: „bydlí číslo tři.“
 */
export function fixOrdinals(text) {
  return text.replace(/(^|[^\d])(\d{1,2})\.(?=\s|$)/g, (m, pre, n) => (Number(n) <= 20 ? `${pre}${NUM_WORDS[Number(n)]}.` : m));
}

/** Spojí části do jednoho textu; místo značky „|“ dá tečku, aby hlas udělal pauzu. */
export function joinParts(parts) {
  return parts.map((p) => (/[.!?:,;]$/.test(p) ? p : p + '.')).join(' ');
}

if (synth) {
  pickVoice();
  synth.addEventListener?.('voiceschanged', pickVoice);
}

/** Rozdělí text na části: za . ! ? : a na značce |. Čárky nechává (krátká pauza dělá hlas sám). */
export function splitSentences(text) {
  return String(text)
    .split(/\s*\|\s*|(?<=[.!?:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function speak(text, { rate = 0.85, pitch = 1.05 } = {}) {
  const my = ++token;
  if (!synth || !text) return Promise.resolve(true);
  synth.cancel();
  const split = splitSentences(text);
  const parts = (ONE_PIECE ? [joinParts(split)] : split).map(fixOrdinals);
  if (ONE_PIECE) pitch = 1;
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (my !== token) return resolve(false);
      if (i >= parts.length) return resolve(true);
      const part = parts[i++];
      const u = new SpeechSynthesisUtterance(part);
      u.lang = 'cs-CZ';
      if (voice) u.voice = voice;
      u.rate = rate;
      u.pitch = pitch;
      let finished = false;
      // Pojistka: některé prohlížeče občas nepošlou onend.
      const guard = setTimeout(() => done(), 2500 + part.length * 140);
      function done() {
        if (finished) return;
        finished = true;
        clearTimeout(guard);
        setTimeout(next, i < parts.length ? PAUSE_MS : 0);
      }
      u.onend = done;
      u.onerror = done;
      synth.speak(u);
    };
    // Chrome na Androidu občas zahodí řeč spuštěnou hned po cancel().
    setTimeout(next, 80);
  });
}

/** Zastaví čtení. */
export function stopSpeaking() {
  token++;
  synth?.cancel();
}

export function hasCzechVoice() {
  pickVoice();
  return !!voice;
}

export function speechSupported() {
  return !!synth;
}
