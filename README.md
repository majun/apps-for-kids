# Učíme se

Aplikace pro prvňáčka na procvičování čísel 0–20, písmen a slov. Navržená podle montessori principů: dítě si samo vybírá činnost, chybu si samo najde (kontrolní karta, spočítání korálků, dvojice) a nejsou tu body ani časovač. Zadání čte nahlas český hlas, takže dítě nemusí umět číst.

Cílové zařízení: tablet Lenovo Tab M10 Plus (3rd Gen) se stylusem, na šířku. Funguje ale v jakémkoli moderním prohlížeči.

## Co aplikace umí

| Oblast | Činnost |
|---|---|
| Čísla | Sčítání a odčítání s montessori korálky, porovnávání `< > =` (4 úrovně), kde chybí číslo v řadě, domeček čísel (rozklad do 10), číselná osa, psaní číslic 0–20, *Spočítej a napiš* a diktát čísel (číslo se píše perem a tablet ho přečte) |
| Písmena | Psaní velkých tiskacích písmen A–Z stylusem (prst jako záloha), diktát písmen (s rozpoznáním), slabiky, sluchová analýza (kde slyšíš hlásku, kolik hlásek), pohyblivá abeceda (skládání slov), čtení s třídílnými kartičkami, jakým písmenem slovo začíná, pexeso obrázek–slovo |
| Rozpoznávání | Psané číslice a písmena rozpoznává tablet sám, bez internetu. Když přečte něco jiného, zeptá se („Napsal jsi 7?“); nikdy neoznačí odpověď za špatnou jen podle rozpoznání |
| Konec dne | Po splnění denního cíle (výchozí 30 minut) obrazovka „Dnes hotovo“ a volitelné zamknutí do zítřka |
| Rodič | Vstup: podržet zámek 3 sekundy a vyřešit příklad. Přehled, co dítě umí, galerie jeho písmen, nastavení a pracovní listy k tisku (A4 / PDF) |

Psaní má 4 kroky jako smirková písmena: ukázka, obtahování v šedé cestě, podle teček, samostatně na řádek. Aplikace hlídá začátek tahu u zelené tečky, směr i pořadí tahů. Když se píše perem, dotyky dlaně se ignorují.

Motivy: auta, dinosauři, vesmír (mění obrázky, ne učivo). Úroveň obtížnosti se přizpůsobuje sama.

## Jak dostat aplikaci do tabletu

Aplikace běží na **GitHub Pages**: https://majun.github.io/apps-for-kids/

Nastavení (jednou):
1. Repozitář přepněte na veřejný: *Settings › General › Danger Zone › Change visibility › Public*.
2. *Settings › Pages › Build and deployment › Source*: zvolte **GitHub Actions**.
3. *Actions › Nasadit na GitHub Pages › Run workflow* (nebo stačí jakákoli další změna ve složce `ucime-se/`).

Na tabletu pak otevřete adresu v Chrome a v menu zvolte **Instalovat aplikaci**.

**Aktualizace jsou automatické:** po každé změně ve složce `ucime-se/` se web sám znovu nasadí (asi do minuty). Tablet si při spuštění s internetem vždy načte nejnovější verzi. Bez internetu použije poslední uloženou.

**Český hlas:** pokud aplikace mlčí nebo mluví anglicky, nainstalujte v Androidu český hlas: *Nastavení › Systém › Jazyky › Převod textu na řeč › Google › Instalovat hlasová data › Čeština*. V aplikaci ho otestujete v rodičovské části (Nastavení › Vyzkoušet hlas).

**Stylus:** aktivní pero (např. Lenovo Precision Pen 2) se pozná jako pero a má přesnější kontrolu tahu. Pasivní gumový stylus se chová jako prst, i to funguje, jen s větší tolerancí.

## Vývoj

Bez build kroku, čisté HTML, CSS a JavaScript (ES moduly).

```bash
npm start      # http://localhost:8080
npm test       # testy logiky (kontrola tahů, generátory úloh, ukládání)
```

- `ucime-se/js/strokes.js`: tvary písmen a číslic jako tahy a kontrola obtahování
- `ucime-se/js/screens/`: jednotlivé obrazovky
- `ucime-se/js/content.js`: slova, motivy, barvy korálků
- Nasazení: `.github/workflows/pages.yml` publikuje složku `ucime-se/` na GitHub Pages.

Data (pokrok, nastavení, galerie) zůstávají jen v tabletu (localStorage).
