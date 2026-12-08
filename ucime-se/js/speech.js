// Čtení nahlas přes hlasovou syntézu tabletu (Android: Google převod textu na řeč, čeština).

let voice = null;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

function pickVoice() {
  if (!synth) return;
  const voices = synth.getVoices();
  voice =
    voices.find((v) => v.lang?.toLowerCase() === 'cs-cz' && v.localService) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('cs')) ||
    null;
}

if (synth) {
  pickVoice();
  synth.addEventListener?.('voiceschanged', pickVoice);
}

export function speak(text, { rate = 0.9, pitch = 1.05 } = {}) {
  if (!synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'cs-CZ';
  if (voice) u.voice = voice;
  u.rate = rate;
  u.pitch = pitch;
  synth.speak(u);
}

export function hasCzechVoice() {
  pickVoice();
  return !!voice;
}

export function speechSupported() {
  return !!synth;
}
