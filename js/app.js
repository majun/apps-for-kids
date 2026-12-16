import { Store, IS_DEV } from './store.js';
import { speak, stopSpeaking } from './speech.js';
import * as home from './screens/home.js';
import * as beads from './screens/beads.js';
import * as compare from './screens/compare.js';
import * as missing from './screens/missing.js';
import * as write from './screens/write.js';
import * as words from './screens/words.js';
import * as read from './screens/read.js';
import * as first from './screens/first.js';
import * as count from './screens/count.js';
import * as dictNumbers from './screens/dictNumbers.js';
import * as subtract from './screens/subtract.js';
import * as decompose from './screens/decompose.js';
import * as numberline from './screens/numberline.js';
import * as syllables from './screens/syllables.js';
import * as sounds from './screens/sounds.js';
import * as dictLetters from './screens/dictLetters.js';
import * as memory from './screens/memory.js';
import * as done from './screens/done.js';
import * as parent from './screens/parent.js';

const SCREENS = {
  home, beads, compare, missing, write, words, read, first, done, parent,
  count, dictNumbers, subtract, decompose, numberline, syllables, sounds, dictLetters, memory,
};
const ACTIVITY_SCREENS = new Set([
  'beads', 'compare', 'missing', 'write', 'words', 'read', 'first',
  'count', 'dictNumbers', 'subtract', 'decompose', 'numberline', 'syllables', 'sounds', 'dictLetters', 'memory',
]);

class App {
  constructor(root) {
    this.root = root;
    this.store = new Store();
    this.cleanup = null;
    this.instruction = '';
    this.lastInteraction = Date.now();
    this.parentUnlocked = false;

    addEventListener('hashchange', () => this.route());
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => (this.lastInteraction = Date.now()), true);
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-say]')) this.say(this.instruction);
    });
    document.addEventListener('visibilitychange', () => document.hidden && this.store.save());
    setInterval(() => this.tick(), 1000);
    this.route();
  }

  get settings() {
    return this.store.settings;
  }

  /** Vrátí tvar podle toho, zda je dítě kluk, nebo holka (nastavení rodiče). */
  g(male, female) {
    return this.settings.gender === 'f' ? female : male;
  }

  /** Přečte text; vrací Promise, která se splní po dočtení. */
  say(text) {
    return speak(text);
  }

  /** Nastaví zadání aktuální úlohy a přečte ho. */
  instruct(text, { silent = false } = {}) {
    this.instruction = text;
    return silent ? Promise.resolve(true) : this.say(text);
  }

  /** Vrací funkci, která říká, zda je obrazovka vykreslená teď pořád ta aktuální (po await / časovači). */
  alive() {
    const t = this.token;
    return () => this.token === t;
  }

  go(hash) {
    if (location.hash === '#' + hash) this.route();
    else location.hash = hash;
  }

  isLocked() {
    const t = this.store.today();
    return this.settings.lockAfterGoal && t.finished;
  }

  route() {
    const [name = 'home', arg] = (location.hash.slice(1) || 'home').split('/');
    let screen = SCREENS[name] ? name : 'home';
    if (ACTIVITY_SCREENS.has(screen) && this.isLocked()) screen = 'home';
    if (screen !== 'parent') this.parentUnlocked = false;
    this.cleanup?.();
    this.cleanup = null;
    this.screen = screen;
    this.instruction = '';
    this.token = {};
    stopSpeaking();
    this.root.innerHTML = '';
    this.root.className = 'screen screen-' + screen;
    this.cleanup = SCREENS[screen].render(this.root, this, arg) || null;
  }

  tick() {
    if (document.hidden || !ACTIVITY_SCREENS.has(this.screen)) return;
    if (Date.now() - this.lastInteraction > 60_000) return; // nepočítáme, když u tabletu nikdo není
    this.store.addSecond();
    if (this.store.today().seconds % 15 === 0) this.store.save();
  }

  /** Volá se po každé dokončené úloze. Po splnění denního cíle ukáže „Dnes hotovo“. */
  taskCompleted(activity) {
    this.store.count(activity);
    const t = this.store.today();
    if (this.store.goalReached() && !t.doneShown) {
      t.doneShown = true;
      this.store.save();
      this.go('done');
      return true;
    }
    return false;
  }
}

window.app = new App(document.getElementById('app'));

// Testovací verze: štítek s názvem větve, ať je na tabletu jasné, co se zkouší.
if (IS_DEV) {
  const badge = document.createElement('div');
  badge.className = 'dev-badge';
  badge.textContent = 'TEST';
  document.body.appendChild(badge);
  fetch('./build.json', { cache: 'no-store' })
    .then((r) => r.json())
    .then((b) => (badge.textContent = `TEST: ${b.branch} (${b.sha})`))
    .catch(() => {});
}

// Tablet držíme na šířku (rozložení je pro něj navržené), telefon se může otáčet.
// Zámek funguje jen v nainstalované aplikaci na celé obrazovce; jinde se tiše ignoruje.
if (Math.min(screen.width, screen.height) >= 600) {
  screen.orientation?.lock?.('landscape').catch(() => {});
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
