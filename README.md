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

Aplikace běží na **GitHub Pages** ve dvou verzích:

| Verze | Adresa | Odkud |
|---|---|---|
| Stabilní (pro dítě) | https://majun.github.io/apps-for-kids/ | větev `main`, nasazuje se sama po každé změně |
| Testovací | https://majun.github.io/apps-for-kids/dev/ | libovolná větev, nasazuje se ručně |

Obě verze se publikují do větve `gh-pages` (stabilní do kořene, testovací do složky `dev/`). Testovací verze má vlastní data (pokrok, nastavení), takže stabilní verzi nic nepřepíše, a dole uprostřed má červený štítek **TEST** s názvem větve.

Nastavení (jednou):
1. Repozitář musí být veřejný: *Settings › General › Danger Zone › Change visibility › Public*.
2. *Settings › General › Default branch*: přepněte na **main**.
3. *Actions › Nasadit stabilní verzi › Run workflow* (založí větev `gh-pages`).
4. *Settings › Pages › Build and deployment › Source*: zvolte **Deploy from a branch**, větev **gh-pages**, složka **/ (root)**.

**Testovací verze:** *Actions › Nasadit testovací verzi › Run workflow*. Větev vyberte v rozbalovacím seznamu *Use workflow from*, nebo napište její název do pole *Větev k otestování*. Za minutu až dvě je na adrese `…/dev/`. Když je verze v pořádku, sloučí se do `main` a stabilní verze se aktualizuje sama.

Na tabletu otevřete adresu v Chrome a v menu zvolte **Instalovat aplikaci**. Testovací verzi lze nainstalovat vedle stabilní, jmenuje se „Test: Učíme se“.

**Aktualizace jsou automatické:** po každé změně ve složce `ucime-se/` ve větvi `main` se stabilní verze sama znovu nasadí (asi do minuty). Tablet si při spuštění s internetem vždy načte nejnovější verzi. Bez internetu použije poslední uloženou.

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
- Nasazení: `.github/workflows/pages.yml` (stabilní verze z `main`) a `.github/workflows/dev.yml` (testovací verze z vybrané větve do `dev/`).

Data (pokrok, nastavení, galerie) zůstávají jen v tabletu (localStorage).
