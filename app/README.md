# MSTR Triázs Döntéstámogató, az app felépítése

Megnyitás: `index.html`, vagy az egyfájlos `../dist/mstr_triage.html`. Internet nem
kell, minden a böngészőben fut.

## A folyamat

1. **Első megtekintés**: kritikus megjelenésnél azonnali MSTR 1. Kisgyermekre vonatkozó
   jelnél legalább MSTR 2.
2. **Életkor**: felnőttnél korcsoport (18-75 év, 75 év felett), gyermeknél pontos kor,
   mert a mérések és a láz határai az életkortól függnek.
3. **Vezető panasz**: 163 CEDIS-panasz, kereshető köznyelvi szavakkal is.
4. **Mért értékek**: kézzel vagy MedSol-lelet beillesztésével. Nem kötelező, a
   hiányzó mérést az eredmény jelzi. A GCS összpontszámként is megadható.
5. **Légzés, keringés, tudat, testhő**: a beírt adatok miatt feleslegessé vált kérdés
   nem jelenik meg.
6. **Fájdalom**: erősség (0-10), hely, jelleg. „Nem értékelhető vagy nincs adat” is
   választható.
7. **A panaszhoz tartozó kérdések**, gyermeknél a gyermekkori jelek.
8. **Eredmény**: MSTR-kategória, célidők, a döntő szabály forrásoldallal, a hiányzó
   adatok, valamint a MedSolba másolható szöveg.

A végső kategória az összes érvényes szabály közül a legsürgősebb. Több adat ezért
sosem ad enyhébb kategóriát.

## Validálási mód

Az első lépésnél kapcsolható be. Az eseteket sorszámmal, név és TAJ-szám nélkül menti,
és CSV-fájlba exportálja: kategória, első eredmény, javítások száma, bevitt értékek,
hiányzó mérések, megválaszolatlan kérdések, döntő szabály, az app változata.

## Fájlok

| Fájl | Szerep |
|---|---|
| `index.html`, `css/` | váz és megjelenés |
| `js/kb.js` | tudásbázis, **generált fájl**, kézzel nem szerkeszthető |
| `js/engine.js` | szabálymotor, külső állapot nélkül, minden lépése visszakövethető |
| `js/wizard.js` | a felület és a lépések |
| `js/leletparser.js` | MedSol-lelet feldolgozása |
| `js/flowchart.js` | a döntési út megjelenítése |
| `tests/` | próbák, ellenőrzési jegyzőkönyv, szabálylista |

A `?teljes=1` címmel induló kiegészítő modulok (azonosítás, izoláció, betegút, telefonos
riasztás, torlódás) alapból ki vannak kapcsolva, a validálásnak nem részei.

## Tudásbázis

Források: Triázs tankönyv 2.0 (MSOTKE, 2016) és MSTR oktatói jegyzet (2022). A CTAS
COT-2008 hézagpótló, csak ahol a magyar forrás nem rendelkezik. Az összeállítás menete a
[DEPLOY.md](../DEPLOY.md) fájlban van.

Az ellenőrzés részletei: [tests/ELLENORZES.md](tests/ELLENORZES.md). A 75 forráspéldából 74
egyezik, az egyetlen eltérés az eset_47.

Klinikai használat előtt intézményi szakmai validálás szükséges.
