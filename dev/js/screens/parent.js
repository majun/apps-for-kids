import { THEMES, DEFAULT_LETTER_ORDER } from '../content.js';
import { header, rand, esc, plural } from '../ui.js';
import { hasCzechVoice, speechSupported } from '../speech.js';
import { ACTIVITIES, dayKey } from '../store.js';
import { worksheetHtml } from './worksheet.js';

const ACT_LABEL = {
  beads: 'Korálky', compare: 'Porovnávání', missing: 'Číselná řada', writeNumbers: 'Psaní číslic',
  writeLetters: 'Psaní písmen', words: 'Skládání slov', read: 'Čtení', first: 'První písmeno',
  count: 'Spočítej a napiš', dictNumbers: 'Diktát čísel', subtract: 'Odčítání', decompose: 'Rozklad čísel (domeček)',
  numberline: 'Číselná osa', syllables: 'Slabiky', sounds: 'Sluchová analýza', dictLetters: 'Diktát písmen',
  memory: 'Pexeso obrázek–slovo',
};

export function render(root, app) {
  if (!app.parentUnlocked) return gate(root, app);
  let tab = 'overview';
  const draw = () => {
    root.innerHTML = `
      ${header('Pro rodiče', '<a class="btn btn-small" href="#home">Zpět k dítěti</a>')}
      <nav class="tabs">
        ${[['overview', 'Přehled'], ['settings', 'Nastavení'], ['sheet', 'Pracovní list']]
          .map(([id, l]) => `<button class="tab ${tab === id ? 'on' : ''}" data-tab="${id}">${l}</button>`)
          .join('')}
      </nav>
      <main class="parent-body" id="body"></main>`;
    root.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.dataset.tab;
        draw();
      }),
    );
    const body = root.querySelector('#body');
    ({ overview, settings, sheet })[tab](body, app, draw);
  };
  draw();
}

function gate(root, app) {
  const a = rand(6, 9);
  const b = rand(6, 9);
  root.innerHTML = `
    ${header('Pro rodiče')}
    <main class="center-col">
      <form class="panel gate" id="gate">
        <label for="g">Kolik je ${a} × ${b}?</label>
        <input id="g" inputmode="numeric" autocomplete="off" pattern="[0-9]*">
        <button class="btn btn-main" type="submit">Vstoupit</button>
        <a class="btn" href="#home">Zpět</a>
      </form>
    </main>`;
  app.instruction = 'Tohle je pro rodiče.';
  root.querySelector('#gate').addEventListener('submit', (e) => {
    e.preventDefault();
    if (Number(root.querySelector('#g').value) === a * b) {
      app.parentUnlocked = true;
      app.route();
    } else {
      app.go('home');
    }
  });
}

function overview(body, app) {
  const st = app.store;
  const s = st.settings;
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const nums = Array.from({ length: s.maxNumber + 1 }, (_, i) => String(i));
  const cell = (kind, k) => `<span class="m-cell m${st.mastery(kind, k)}">${k}</span>`;
  const week = st.week();
  const weekMin = Math.round(week.reduce((a, d) => a + d.seconds, 0) / 60);
  const daysActive = week.filter((d) => d.seconds > 60).length;
  const trouble = Object.entries({ ...st.data.progress.letters, ...st.data.progress.numbers })
    .filter(([, v]) => v.miss >= 2 && v.miss > v.ok)
    .map(([k]) => k);
  const gallery = st.data.gallery.slice(-16).reverse();

  body.innerHTML = `
    <div class="parent-grid">
      <section class="panel">
        <h2>Psaní písmen</h2>
        <div class="legend"><span class="m-cell m2"></span>umí <span class="m-cell m1"></span>procvičuje <span class="m-cell m0"></span>zatím ne</div>
        <div class="m-grid">${letters.map((k) => cell('letters', k)).join('')}</div>
        <h2>Psaní čísel</h2>
        <div class="m-grid">${nums.map((k) => cell('numbers', k)).join('')}</div>
      </section>
      <section class="panel">
        <h2>Tento týden</h2>
        <p><strong>${daysActive}</strong> ${plural(daysActive, ['den', 'dny', 'dní'])}, celkem <strong>${weekMin} min</strong>. Dnes ${Math.round(st.today().seconds / 60)} min.</p>
        <p>Úrovně: korálky ${st.data.levels.beads}/2, porovnávání ${st.data.levels.compare}/4, slova ${st.data.levels.words}/3, čtení ${st.data.levels.read}/3</p>
        <p>${trouble.length ? 'Častější chyby: <strong>' + trouble.map(esc).join(', ') + '</strong>' : 'Zatím žádné opakované chyby.'}</p>
        <h2>Galerie psaní</h2>
        <div class="gallery">${gallery.map((g) => `<figure><img src="${g.img}" alt="${esc(g.char)}"><figcaption>${esc(g.char)} · ${g.day.slice(5)}</figcaption></figure>`).join('') || '<span class="small">Zatím prázdná.</span>'}</div>
      </section>
    </div>`;
}

function settings(body, app, redraw) {
  const s = app.settings;
  const voiceOk = hasCzechVoice();
  body.innerHTML = `
    <form class="parent-grid" id="f">
      <section class="panel form">
        <h2>Základ</h2>
        <label>Jméno dítěte <input name="name" value="${esc(s.name)}" maxlength="20"></label>
        <label>Oslovovat jako
          <select name="gender"><option value="m" ${s.gender !== 'f' ? 'selected' : ''}>kluka (napsal jsem, sám)</option><option value="f" ${s.gender === 'f' ? 'selected' : ''}>holku (napsala jsem, sama)</option></select>
        </label>
        <label>Denní cíl
          <select name="goalMin">${[10, 15, 20, 30, 45].map((m) => `<option value="${m}" ${s.goalMin === m ? 'selected' : ''}>${m} minut</option>`).join('')}</select>
        </label>
        <label class="check"><input type="checkbox" name="lockAfterGoal" ${s.lockAfterGoal ? 'checked' : ''}> Po splnění cíle zamknout do zítra</label>
        <label>Čísla do
          <select name="maxNumber">${[10, 20].map((m) => `<option value="${m}" ${s.maxNumber === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
        </label>
        <label>Motiv
          <select name="theme">${Object.entries(THEMES).map(([id, t]) => `<option value="${id}" ${s.theme === id ? 'selected' : ''}>${t.name}</option>`).join('')}</select>
        </label>
        <label>Pořadí písmen (jak je učí škola)
          <input name="letterOrder" value="${esc(s.letterOrder)}" autocapitalize="characters">
        </label>
        <h2>Hlas</h2>
        <p class="${voiceOk ? '' : 'warn'}">${
          !speechSupported()
            ? 'Tento prohlížeč neumí číst nahlas.'
            : voiceOk
              ? 'Český hlas je k dispozici.'
              : 'Český hlas nebyl nalezen. V Androidu: Nastavení › Systém › Jazyky › Převod textu na řeč › Google › Instalovat hlasová data › Čeština.'
        }</p>
        <button type="button" class="btn btn-small" id="test">Vyzkoušet hlas</button>
      </section>
      <section class="panel form">
        <h2>Zapnuté činnosti</h2>
        ${ACTIVITIES.map((a) => `<label class="check"><input type="checkbox" name="en_${a}" ${s.enabled[a] ? 'checked' : ''}> ${ACT_LABEL[a]}</label>`).join('')}
        <h2>Vlastní slova</h2>
        <label>Jedno slovo na řádek, za něj obrázek (emoji), např. <em>VLAK 🚂</em>
          <textarea name="customWords" rows="4">${esc(s.customWords)}</textarea>
        </label>
        <div class="row">
          <button class="btn btn-main" type="submit">Uložit</button>
          <button class="btn" type="button" id="unlock">Odemknout dnešek</button>
          <button class="btn btn-danger" type="button" id="reset">Smazat pokrok</button>
        </div>
        <p class="small" id="msg"></p>
      </section>
    </form>`;

  const f = body.querySelector('#f');
  body.querySelector('#test').addEventListener('click', () => app.say('Ahoj! Já jsem tvůj hlas. Kolik je tři a čtyři?'));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(f);
    s.name = String(d.get('name') || '').trim();
    s.gender = d.get('gender') === 'f' ? 'f' : 'm';
    s.goalMin = Number(d.get('goalMin'));
    s.lockAfterGoal = d.get('lockAfterGoal') === 'on';
    s.maxNumber = Number(d.get('maxNumber'));
    s.theme = String(d.get('theme'));
    const order = [...new Set([...String(d.get('letterOrder')).toUpperCase()].filter((c) => /[A-Z]/.test(c)))].join('');
    s.letterOrder = order || DEFAULT_LETTER_ORDER;
    s.customWords = String(d.get('customWords') || '');
    for (const a of ACTIVITIES) s.enabled[a] = d.get('en_' + a) === 'on';
    app.store.save();
    body.querySelector('#msg').textContent = 'Uloženo.';
  });
  body.querySelector('#unlock').addEventListener('click', () => {
    const t = app.store.today();
    t.finished = false;
    t.doneShown = false;
    t.seconds = 0;
    app.store.save();
    body.querySelector('#msg').textContent = 'Dnešek je odemčený a čas vynulovaný.';
  });
  body.querySelector('#reset').addEventListener('click', () => {
    if (!confirm('Opravdu smazat veškerý pokrok, galerii a historii? Nastavení zůstane.')) return;
    const d = app.store.data;
    d.progress = { letters: {}, numbers: {}, words: {}, seenLetters: {}, seenNumbers: {} };
    d.levels = { beads: 1, compare: 1, words: 1, read: 1 };
    d.streaks = {};
    d.days = {};
    d.gallery = [];
    app.store.save();
    redraw();
  });
}

function sheet(body, app) {
  const st = app.store;
  const s = st.settings;
  const today = st.data.days[dayKey()];
  const practising = [...s.letterOrder].filter((c) => st.mastery('letters', c) === 1).slice(0, 3);
  const defaultLetters = (practising.length ? practising : [...s.letterOrder].slice(0, 3)).join('');
  body.innerHTML = `
    <form class="parent-grid" id="ws">
      <section class="panel form">
        <h2>Co na list</h2>
        <label>Písmena k obtahování <input name="letters" value="${esc(defaultLetters)}" autocapitalize="characters"></label>
        <label>Číslice k obtahování <input name="digits" value="2 5 7" inputmode="numeric"></label>
        <label class="check"><input type="checkbox" name="words" checked> Doplň písmeno do slova (s obrázkem)</label>
        <label class="check"><input type="checkbox" name="sums" checked> Sčítání</label>
        <label class="check"><input type="checkbox" name="compare" checked> Porovnávání &lt; &gt; =</label>
        <p class="small">${today ? 'Písmena jsou předvyplněná podle toho, co teď procvičuje.' : ''} Na tabletu se otevře tisk. Vyberte tiskárnu, nebo „Uložit jako PDF“.</p>
        <button class="btn btn-main" type="submit">Tisk / PDF</button>
      </section>
      <section class="panel">
        <h2>Náhled</h2>
        <div class="sheet-preview" id="preview"></div>
      </section>
    </form>`;

  const f = body.querySelector('#ws');
  const opts = () => {
    const d = new FormData(f);
    return {
      name: s.name,
      letters: [...String(d.get('letters')).toUpperCase()].filter((c) => /[A-Z]/.test(c)).slice(0, 6),
      digits: String(d.get('digits')).split(/[^0-9]+/).filter(Boolean).slice(0, 6),
      words: d.get('words') === 'on',
      sums: d.get('sums') === 'on',
      compare: d.get('compare') === 'on',
      maxNumber: s.maxNumber,
      // příklady podle úrovně, na které dítě v aplikaci je
      sumMax: st.data.levels.beads === 1 ? Math.min(10, s.maxNumber) : s.maxNumber,
      compareMax: st.data.levels.compare <= 2 ? Math.min(10, s.maxNumber) : s.maxNumber,
      theme: s.theme,
      customWords: s.customWords,
    };
  };
  const preview = () => (body.querySelector('#preview').innerHTML = worksheetHtml(opts()));
  f.addEventListener('input', preview);
  f.addEventListener('change', preview);
  preview();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const out = document.getElementById('print');
    out.innerHTML = body.querySelector('#preview').innerHTML;
    window.print();
  });
}
