// Pracovní list A4 k tisku.
import { esc, rand, shuffle } from '../ui.js';
import { allWords, wordLevel } from '../content.js';

export function worksheetHtml(o) {
  const parts = [];
  parts.push(`<div class="ws-head"><span>Jméno: ${o.name ? esc(o.name) : '______________'}</span><span>Datum: __________</span></div>`);

  if (o.letters.length) {
    parts.push('<h3>Obtáhni a napiš</h3>');
    for (const c of o.letters) {
      parts.push(`<div class="ws-line"><span class="ws-solid">${c}</span>${`<span class="ws-trace">${c}</span>`.repeat(4)}<span class="ws-empty"></span><span class="ws-empty"></span></div>`);
    }
  }
  if (o.digits.length) {
    parts.push('<h3>Obtáhni čísla</h3>');
    parts.push(`<div class="ws-line">${o.digits.map((d) => `<span class="ws-solid">${d}</span><span class="ws-trace">${d}</span><span class="ws-trace">${d}</span>`).join('')}</div>`);
  }
  if (o.words) {
    const pool = allWords(o.customWords).filter((w) => wordLevel(w.w) <= 2 && w.e !== '❓');
    const themed = shuffle(pool.filter((w) => w.t === o.theme));
    const words = [...themed, ...shuffle(pool.filter((w) => w.t !== o.theme))].slice(0, 4);
    parts.push('<h3>Doplň chybějící písmeno</h3><div class="ws-words">');
    for (const w of words) {
      const letters = [...w.w];
      const hole = rand(0, letters.length - 1);
      parts.push(`<div class="ws-word"><span class="ws-pic">${w.e}</span><span class="ws-letters">${letters.map((c, i) => (i === hole ? '<u>&nbsp;&nbsp;&nbsp;</u>' : c)).join(' ')}</span></div>`);
    }
    parts.push('</div>');
  }
  if (o.sums) {
    parts.push('<h3>Sečti</h3><div class="ws-grid">');
    for (let i = 0; i < 6; i++) {
      const lim = o.sumMax ?? o.maxNumber;
      const a = rand(1, Math.min(10, lim - 1));
      const b = rand(1, Math.min(10, lim - a));
      parts.push(`<span>${a} + ${b} = ____</span>`);
    }
    parts.push('</div>');
  }
  if (o.compare) {
    parts.push('<h3>Doplň &lt; &gt; =</h3><div class="ws-grid">');
    for (let i = 0; i < 6; i++) {
      const lim = o.compareMax ?? o.maxNumber;
      const a = rand(0, lim);
      const b = Math.random() < 0.2 ? a : rand(0, lim);
      parts.push(`<span>${a} <span class="ws-circle"></span> ${b}</span>`);
    }
    parts.push('</div>');
  }
  return `<div class="worksheet">${parts.join('')}</div>`;
}
