# MSTR Triázs Döntéstámogató

> **Belső pilot.** A kód és az app nyilvánosan elérhető, klinikai döntéshozatalra
> nem használható, amíg az intézményi szakmai validálás le nem zajlik.
> Az oldalt a keresők nem indexelik (`noindex`).

Forráshivatkozott triázs-besorolás a Magyar Sürgősségi Triázs Rendszer (MSTR)
szabályai szerint. A program a beírt adatokból MSTR-kategóriát ad, és megmutatja,
melyik szabály döntött és melyik forrásoldalon található.

**Élő változat (böngészőben, telepítés nélkül):** https://soktriage.github.io/

Statikus app: nincs kiszolgálóoldali program, adatbázis vagy külső hívás. Minden
a böngészőben fut, a beírt adat nem hagyja el a gépet.

## Használat előtt

Az eszköz döntéstámogató. Nem helyettesíti a triázs ápoló szakmai megítélését és
a hivatalos MSTR-protokollt, a végső besorolás felelőssége az ellátó személyzeté.

## Forrás és szerzői jog

A tudásbázis a **Triázs tankönyv 2.0** (MSOTKE, 2016), az **MSTR oktatói jegyzet**
(2022), az MSOTKE-MSTR munkacsoport posztere és a **CTAS COT-2008** alapján készült,
oktatási és pilot céllal. Ha a magyar források eltérnek egymástól, a poszter dönt. A
CTAS hézagpótló, csak ott szerepel, ahol a magyar forrás nem rendelkezik.

A repó a forrás-PDF-eket nem tartalmazza. A szabályleírások többsége saját
megfogalmazás, néhány rövid rész szó szerinti idézet, oldalszámmal. Ez nem a
forrásművek hivatalos kiadása. Szélesebb körű vagy éles felhasználáshoz a
jogtulajdonosok (MSOTKE és a mű egyéb jogosultjai) engedélye szükséges.

Néhány szabály szintjét az app határozza meg, nem a forrás. Ezeket az eredménylap
jelzi, a listájuk az [ellenőrzési jegyzőkönyvben](app/tests/ELLENORZES.md) van.

## Fejlesztőknek

- `dist/mstr_triage.html`: egyfájlos, önálló változat. Ennek másolata a
  `docs/index.html`, ez az élő oldal.
- `app/`: a szerkeszthető forma, ebből készül az egyfájlos változat.
- `docs/vNNN/`: a kiadott változatok állandó címen, változatlanul.
- Ellenőrzés: [app/tests/ELLENORZES.md](app/tests/ELLENORZES.md), a szabályok teljes
  listája: [app/tests/szabalylista.csv](app/tests/szabalylista.csv)
- Telepítés és frissítés: [DEPLOY.md](DEPLOY.md)
