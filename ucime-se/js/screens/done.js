import { header, ICON } from '../ui.js';

const LABELS = {
  beads: ['Sčítal jsem korálky', 'úloh'],
  compare: ['Porovnával jsem', 'úloh'],
  missing: ['Hledal jsem čísla', 'úloh'],
  writeNumbers: ['Psal jsem číslice', '×'],
  writeLetters: ['Psal jsem písmena', '×'],
  words: ['Skládal jsem slova', 'slov'],
  read: ['Četl jsem kartičky', 'sad'],
  first: ['Hledal jsem první písmeno', 'úloh'],
};
const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function render(root, app) {
  const t = app.store.today();
  const s = app.settings;
  const mins = Math.round(t.seconds / 60);
  const rows = Object.entries(t.counts).filter(([k]) => LABELS[k]);
  const week = app.store.week();

  root.innerHTML = `
    ${header('Dnes máš hotovo. Výborná práce!')}
    <main class="done-layout">
      <section class="panel done-main">
        <div class="done-badge">${ICON.check}</div>
        <strong class="done-mins">${mins} minut</strong>
        <div class="done-list">
          ${rows.map(([k, n]) => `<div><span>${LABELS[k][0]}</span><strong>${n} ${LABELS[k][1]}</strong></div>`).join('') || '<div><span>Dnes zatím nic</span></div>'}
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
          <button class="btn btn-main" id="finish">Konec, jdu si hrát</button>
          ${s.lockAfterGoal ? '' : '<a class="btn" href="#home">Ještě chvilku</a>'}
        </section>
      </div>
    </main>`;

  const said = rows.map(([k]) => LABELS[k][0].replace('jsem ', 'jsi ').toLowerCase()).join(', ');
  app.instruct(`Dnes máš hotovo. ${said ? said.charAt(0).toUpperCase() + said.slice(1) + '.' : ''} Výborná práce!`);

  root.querySelector('#finish').addEventListener('click', () => {
    if (app.store.goalReached()) t.finished = true;
    app.store.save();
    app.say('Ahoj zítra!');
    app.go('home');
  });
}
