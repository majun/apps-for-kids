import { header, ICON, plural } from '../ui.js';

// Popisky a české tvary pro 1 / 2–4 / 5 a více.
const LABELS = {
  beads: ['Sčítal jsem korálky', ['úloha', 'úlohy', 'úloh']],
  compare: ['Porovnával jsem', ['úloha', 'úlohy', 'úloh']],
  missing: ['Hledal jsem čísla', ['úloha', 'úlohy', 'úloh']],
  writeNumbers: ['Psal jsem číslice', ['číslice', 'číslice', 'číslic']],
  writeLetters: ['Psal jsem písmena', ['písmeno', 'písmena', 'písmen']],
  words: ['Skládal jsem slova', ['slovo', 'slova', 'slov']],
  read: ['Četl jsem kartičky', ['sada', 'sady', 'sad']],
  first: ['Hledal jsem první písmeno', ['úloha', 'úlohy', 'úloh']],
  count: ['Počítal jsem obrázky', ['úloha', 'úlohy', 'úloh']],
  dictNumbers: ['Psal jsem diktát čísel', ['číslo', 'čísla', 'čísel']],
  subtract: ['Odčítal jsem', ['úloha', 'úlohy', 'úloh']],
  decompose: ['Rozkládal jsem čísla', ['domeček', 'domečky', 'domečků']],
  numberline: ['Skákal jsem po číselné ose', ['úloha', 'úlohy', 'úloh']],
  syllables: ['Skládal jsem slabiky', ['slabika', 'slabiky', 'slabik']],
  sounds: ['Poslouchal jsem hlásky', ['slovo', 'slova', 'slov']],
  dictLetters: ['Psal jsem diktát písmen', ['písmeno', 'písmena', 'písmen']],
  memory: ['Hrál jsem pexeso', ['hra', 'hry', 'her']],
};

const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function render(root, app) {
  const t = app.store.today();
  const s = app.settings;
  const mins = Math.round(t.seconds / 60);
  const rows = Object.entries(t.counts).filter(([k]) => LABELS[k]);
  const label = (k) => app.g(LABELS[k][0], LABELS[k][0].replace(/l jsem/, 'la jsem'));
  const reached = app.store.goalReached();
  // Po splnění cíle se zamyká hned tady, i když dítě odejde tlačítkem Domů místo „Konec“.
  if (reached && s.lockAfterGoal) {
    t.finished = true;
    app.store.save();
  }
  const week = app.store.week();

  root.innerHTML = `
    ${header(reached ? 'Dnes máš hotovo. Výborná práce!' : app.g('Co jsem dnes dělal', 'Co jsem dnes dělala'))}
    <main class="done-layout">
      <section class="panel done-main">
        <div class="done-badge">${ICON.check}</div>
        <strong class="done-mins">${mins} ${plural(mins, ['minuta', 'minuty', 'minut'])}</strong>
        <div class="done-list">
          ${rows.map(([k, n]) => `<div><span>${label(k)}</span><strong>${n} ${plural(n, LABELS[k][1])}</strong></div>`).join('') || '<div><span>Dnes zatím nic</span></div>'}
        </div>
      </section>
      <div class="done-side">
        <section class="panel">
          <strong>Můj týden</strong>
          <div class="week">
            ${week
              .map((d, i) => {
                const ok = d.seconds >= s.goalMin * 60;
                return `<div class="day"><span class="day-dot ${ok ? 'ok' : ''} ${d.isToday ? 'today' : ''}">${ok ? ICON.check : ''}</span>${DAYS[i]}</div>`;
              })
              .join('')}
          </div>
        </section>
        <section class="panel done-actions">
          <strong>Co teď?</strong>
          <button class="btn btn-main" id="finish">${ICON.home}Konec, jdu si hrát</button>
          ${s.lockAfterGoal ? '' : '<a class="btn" href="#home">' + ICON.play + 'Ještě chvilku</a>'}
        </section>
      </div>
    </main>`;

  const said = rows.map(([k]) => label(k).replace('jsem ', 'jsi ').toLowerCase()).join(', ');
  const summary = said ? said.charAt(0).toUpperCase() + said.slice(1) + '.' : '';
  app.instruct(reached ? `Dnes máš hotovo. ${summary} Výborná práce!` : summary || 'Dnes zatím nic. Vyber si něco na hlavní obrazovce.');

  root.querySelector('#finish').addEventListener('click', () => {
    if (app.store.goalReached()) t.finished = true;
    app.store.save();
    app.say('Na shledanou zítra!');
    app.go('home');
  });
}
