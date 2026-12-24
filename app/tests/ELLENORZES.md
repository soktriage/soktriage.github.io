# Ellenőrzési jegyzőkönyv, MSTR Triázs Döntéstámogató v152

Dátum: 2026. december 24. A kutatás előtti változat. A v151-hez képest a számmezők olvasása javult, a szabályok nem változtak.

Ez technikai és forrásegyezési ellenőrzés. Azt mutatja meg, hogy az app azt csinálja, amit a forrásai és a követelményei előírnak. Azt nem, hogy valódi betegeknél mennyire pontos, azt a validálás fogja.

Az ellenőrzést Claude (AI) végezte, több, egymás eredményét nem ismerő AI-ellenőrrel. A szabályok változásait orvosnak és MSTR-oktatónak még jóvá kell hagynia.

## Azonosítás

| Fájl | SHA-256 |
|---|---|
| docs/index.html (az élő oldal) | `fd26b8dd44727cd7606df5544535cfd32f5db1710aa56d04d13077e2e3b32e89` |
| app/js/engine.js (döntési motor) | `dd4b995133c0b03e6bc8f9201802e55aeb46bd432ca4d15705031f60a3aeb49d` |
| app/js/kb.js (szabálykönyv, 488 szabály) | `51ffb694930d93f41e90456aa1e3aba5416c6f21826d0e2ee4cac439b9ced34e` |

Az élő oldal akkor azonos ezzel a változattal, ha a letöltött fájl lenyomata megegyezik az elsővel.

## Hogyan ismételhető meg

A motor és a szabályok, a projekt gyökeréből, a macOS beépített `jsc` programjával:

```
jsc app/tests/teljes_ellenorzes_jsc.js
jsc app/tests/run_tests_jsc.js
jsc app/tests/o2_alapertek_jsc.js
jsc app/tests/stroke_idoablak_jsc.js
jsc app/tests/figyelmeztetes_dia_jsc.js
```

A felület: az app mappát helyi kiszolgálóról megnyitva, a böngésző konzoljában, a `felulet_ellenorzes.js` elején leírt módon: `funkciok()`, `run(1250, 7)`, `run(1250, 99)`, `panaszok(8, 11)`, `elrendezes()`.

A véletlen esetek rögzített kezdőértékből készülnek, ezért minden futás ugyanazokat az eseteket adja.

## A döntés: mit kell tudnia és teljesül-e

| Funkció | Követelmény | Próba | Eredmény |
|---|---|---|---|
| Szabálykönyv | egyedi azonosító, érvényes mező, szint és forrás minden szabálynál | 3068 vizsgálat | hibátlan |
| Szabályok életbe lépése | a feltétel teljesülésekor mind a 488 érvényesül | 960 | hibátlan |
| Szint kiválasztása | a legsúlyosabb jel dönt, a szint azonos egy külön megírt újraszámolóéval | 20 000 véletlen beteg | hibátlan |
| Biztonsági irány | új válasz sosem ad enyhébb szintet | 14 408 vizsgálat, 5000 beteg | hibátlan |
| Fájdalom | tankönyv 38. o., jegyzet 101. o. | 44 | hibátlan |
| Tudatállapot, GCS 3-15 | tankönyv 25. o., CTAS | 26 | hibátlan |
| Oxigénszint 1-100% | tankönyv 31. és 64. o. | 300 | hibátlan |
| Nehézlégzés, keringés | tankönyv 32-33. és 64. o. | 10 | hibátlan |
| Magas vérnyomás, minden életkorban | tankönyv 46. o., CTAS 39. és 239. dia | 21 | hibátlan |
| Láz | tankönyv 35. és 70. o. | 29 | hibátlan |
| Terhesség a 20. hét után | tankönyv 80. o., CTAS 124. és 324. dia | 24 | hibátlan |
| Vérhányás, cellulitis | CTAS 76. és 78. dia, jegyzet 100. és 145. o. | 8 | hibátlan |
| Alapszintek és 36 °C alatti testhő | a lent felsorolt forráshelyek | 29 | hibátlan |
| A v150 új kérdései | minden válasz a forrás szerinti szintet adja | 100 | hibátlan |
| Kötelező kérdések | válasz vagy „A lapról nem derül ki” nélkül nincs eredmény | 389 | hibátlan |
| Stroke | 4,5 órán belül 2, azon túl 3 (jegyzet 154. o.) | 4 | hibátlan |
| Magas vérnyomás figyelmeztetése csak diasztolés értékkel | tankönyv 46. o. | 13 | hibátlan |
| Források esetpéldái | a várt szint jöjjön ki | 75 | 74 egyezik, az eset_47 nem |

## A felület: mit kell tudnia és teljesül-e

| Funkció | Követelmény | Eredmény |
|---|---|---|
| Végigjárás | 2500 véletlen és 1304 panaszonkénti végigjárás mind a 163 panasszal zsákutca nélkül, a kijelzett szint mindig a motoré | hibátlan |
| Kérdések | ami szintet emelhetne, az megjelenik, a nemleges válasz sem hiányzik | hibátlan |
| Válaszgombok | a sorrendjük kattintásra nem változik, 163 panasz felnőttnél és gyermeknél, 2584 kattintás | hibátlan |
| Első megtekintés | minden jel látszik, gyermekre vonatkozó jel felnőttnél újrakérdez | hibátlan |
| Életkor | 0-24 hónap vagy 2-120 év, tört és lehetetlen érték nem megy tovább | hibátlan |
| Panaszkereső | minden név és rokon értelmű szó elvezet a panaszhoz, az Enter a kijelölt panaszt választja | hibátlan |
| Mért értékek | lehetetlen érték, felcserélt vérnyomás és minden olyan beírás, amely nem egyetlen szám (például „88-90”, „2-3” vagy „88%”), megállít, a beírt szöveg félretételkor és lapfrissítéskor is megmarad, görgetés és dupla kattintás nem ír át adatot (a v150-en 5202 dupla kattintással is próbálva) | hibátlan |
| Hiányzó adat | a fájdalom „nem értékelhető”, a GCS összpontszámként is megadható, az eredmény jelzi, mi hiányzik | hibátlan |
| Panasz vagy érték javítása | a már nem érvényes válasz az adatból és a naplóból is törlődik | hibátlan |
| MedSol-lelet | 15 formátum, két lelet nem keveredik, a név, a TAJ, a KBA és a születési dátum nem tárolódik | hibátlan, de csak mintaszövegeken |
| MedSolba másolt szöveg | a beírt értékek, a válaszok, a szint és az indoka, folyó szövegként | 605 válaszra hibátlan |
| Félretett beteg, előzmények | két beteg nem keveredik, kész beteg nem vész el | hibátlan |
| Félbehagyott felvétel | két óránál régebbinél az app rákérdez, válasz nélkül sem vész el | hibátlan |
| Validálási mód | sorszám és jelölők, eredmény nélküli eset is lezárható, az első eredmény és a javítások száma megmarad, törölt eset nem kerül vissza | hibátlan |
| Export | 1000 egymás után bevitt eset hiánytalan, 40 oszlop, táblázatkezelőben (LibreOffice) és elemzőprogramban (Python) is megnyílik | hibátlan |
| Elrendezés | 320, 375, 768, 1024, 1280 és 1920 képpont szélesen nincs kilógó szöveg, a kontraszt eléri a WCAG AA értéket | hibátlan |
| Böngészők | Chrome, a Safari motorja (asztali és telefonméret), Firefox. A számmezők valódi gépeléssel, a Safari motorján magyar és angol beállítással is, beállításonként 35 próba | hibátlan |
| Adatvédelem | futás közben nincs külső lekérés, a fájl hálózat nélkül is működik | hibátlan |

## Egyezés a forrásokkal

A szabályok teljes listája feltétellel, szinttel és oldalszámmal a [szabalylista.csv](szabalylista.csv) fájlban van.

- A v149 mind a 420 szabályát négy ellenőr vetette össze egyenként a hivatkozott oldallal, táblázatoknál az oldal képével is. A jelzett eltéréseket két másik próbálta megcáfolni. A megmaradt eltérésekből lett a v150.
- A v150 új és módosult szabályait újabb három ellenőr nézte át a forrásban. A három forrásellenőr 44 eltérést jelzett, ezek közül kettő volt súlyos, a járászavar stroke-időablaka és a nem sérüléses amputáció. Egy másik ellenőr 19 kitalált triázslapot vitt be, mind a 396 adat egyezett, 20 kezelési nehézséget jelzett. A programkód ellenőre kb. 9300 véletlen végigkattintásból és 12 000 véletlen betegből 25 hibát talált, közülük hét súlyos volt. Az élő használatot utánzó ellenőr 103 kitalált beteget vitt végig, 102 a várt szintet kapta, 18 jelzése volt, köztük három súlyos. Mindegyik jelzést átnéztük, a hibákat kijavítottuk és a javítás után a próbákat megismételtük.
- 60 000 véletlen betegnél, a két változatban közös kérdésekkel, a v150 egyszer sem adott a v149-nél enyhébb szintet, egy kérdés kivételével. A szociális helyzetből adódó panasznál a bántalmazás kérdését egy másik, ugyanazt a szintet adó kérdés váltotta.

## Az app saját szabályai

Tizenhárom szabálynál a szintet az app határozza meg, mert a forrás nem ad szintet, vagy enyhébbet ad. Ha csak ilyen szabály döntött, az eredmény és az export jelzi.

| Szabály | Szint |
|---|---|
| Légzésszám 30-tól, 9 alatt | 3 |
| Légzésszám 21-29 | 4 |
| Pulzus 131-től, 40 alatt | 3 |
| Pulzus 111-130 | 4 |
| Szisztolés vérnyomás 70-ig, 71-80 | 2 |
| Testhő 35 °C alatt | 3 |
| A légzésszám, a pulzus és a testhő együttes pontszáma legalább 4 (tankönyv 86. o., MEWS) | 2 |
| Delirium tremens | 1 |
| Zajló anafilaxia | 1 |
| Hirtelen kettőslátás (a CTAS 132. dia 3-at ad) | 2 |

## Amit a v152-ben változtattunk

1. A számmezőket minden böngészőben az app maga olvassa. A Safari a v151-ben elnyelte a kötőjelet és a szóközt, így a „2-3” vércukorból jelzés nélkül 23 lett, angol beállítással a tizedesvesszőt is, így az „5,6”-ból 56. Ami nem egyetlen szám, az most minden böngészőben piros, nem enged tovább, és a lap megírja, mit kell beírni. A szám körüli szóköz és a másolással bekerülő láthatatlan jel nem hiba.
2. A pirossal jelölt beírás félretételkor és lapfrissítéskor is megmarad, eddig nyom nélkül eltűnt, és a felvétel folytatható volt nélküle. Betűt, hétnél több számjegyet vagy hosszú szöveget tartalmazó beírásból csak a hiba ténye tárolódik.
3. A lehetetlen mért érték (például 368 °C) piros marad, de nem kerül a mért adatok és a MedSolba másolható szöveg közé.
4. A kritikus sáv egyik gombja sem enged tovább a lapon lévő piros mező mellett, és megnevezi a mezőt. Eddig az „Új keletű?” gombbal a hibás vérnyomás vagy pulzus kimaradhatott a döntésből.
5. Validálási módban egyik lapon sem maradhat hibás mező, MSTR 1-nél sem. A kész eset hibás mezővel nem írható felül, az app megnevezi a mezőt, az eredeti eredmény marad.
6. Életkor: a korcsoport választása törli a hibás hónapot, a pontos kor beírása a korcsoport kijelölését. A 0 érték pirosra vált, ha a többi adat miatt már nem fogadható el.
7. Ha csak a diasztolés vérnyomás ismert, az eredménylap és az export a szisztolés vérnyomást jelzi hiányzónak.

Napi módban MSTR 1-nél az eredmény egy másik lapon hibásan hagyott vércukor, életkor vagy az első megtekintésnél választott életveszélyes jel esetén hibás mért érték mellett is megnyílik, mert a szintet nem változtatja, és az ellátás nem várhat. A hibás érték ilyenkor kimarad, a felcserélt vérnyomás és a 0 viszont úgy szerepel a másolt szövegben, ahogy beírták.

A döntési motor és a szabálykönyv fájlja azonos a v151-ével.

## Amit a v151-ben változtattunk

1. A számként nem olvasható beírás, például a „88-90” vagy Firefoxban a „88%”, piros marad és megállít (Safariban csak a v152-től). A v150 az ilyen értéket jelzés nélkül kihagyta, emiatt enyhébb szint jöhetett ki.
2. Ha csak a diasztolés vérnyomás ismert, a magas vérnyomás figyelmeztetése akkor is megjelenik (tankönyv 46. o.).
3. A validálási exportban a nehézlégzés foka mellett nem szerepel olyan oxigénszint vagy csúcsáramlás, amelyet nem mértek.
4. Az eredménylap „Mért értékek” sorában a vércukor, a maghőmérséklet és a csúcsáramlás is látszik.

100 000 véletlen betegnél a v150 és a v151 minden esetben ugyanazt a szintet adta. A figyelmeztetések csak a 2. pont szerint változtak, 6095 betegnél.

## Amit a v150-ben változtattunk

Szabályok:

1. Alapszint, a hazai tananyag szerint: légszomj 4 helyett 3 (jegyzet 172. o.), nem szív eredetű mellkasi fájdalom 5 helyett 3 (jegyzet 53. és 285. o.), gázmérgezés 4 helyett 3 (jegyzet 302. o.), égés 5 helyett 4 (jegyzet 287. o.), húgyúti fertőzéses panaszok 5 helyett 4 (tankönyv 27. o.), szociális helyzetből adódó panasz 5 helyett 4 (jegyzet 306. o.), székrekedés fájdalommal 4 (tankönyv 27. o.).
2. Új keletű zavartság: 3 helyett 2 (jegyzet 50. és 56. o.).
3. 36 °C alatti testhő: szeptikus küllemmel vagy immunszupprimált betegnél 2, súlyos beteg benyomásánál 3, szapora pulzussal és légzéssel 2 (tankönyv 35-36. és 70. o.).
4. Felnőttnél a pontosan 38,0 °C is legalább 4, bármely panasznál (tankönyv 35. o.).
5. Meglévő szabályok más panasznál is élnek: vércukor ájulásnál, gyengeségnél, görcsnél és remegésnél, bőrelfeketedés végtagfájdalomnál és duzzanatnál, stroke-időablak járászavarnál és érzészavarnál, gerincrögzítés fejsérülésnél, anafilaxia csípésnél, neurológiai kiesés deréktáji fájdalomnál.
6. Új kérdések a forrás szintet adó jeleire, például mérgezés szándéka, áthatoló sérülés helye, torokfájás nyáladzással, orrvérzés, végtag ér- vagy idegtünete, szemsérülés, láz petechiával.
7. Gyermeknél az apnoés periódus és légúti idegen test 3, hat panasz alapszintje 4, 36 °C alatti testhő immunszupprimált betegnél 2.
8. 220 Hgmm feletti szisztolés vagy 130 feletti diasztolés vérnyomás bármely panasznál legalább 3, fejfájás, hányinger, nehézlégzés vagy mellkasi fájdalom mellett 2, ugyanezeknél 200-220 vagy 110-130 Hgmm között 3 (tankönyv 46. és 79. o., jegyzet 99-100. o.).
9. A láz kérdései csak mért, kóros testhőnél jelennek meg, 16 éves kortól a felnőtt kérdés szól.
10. A kérdések és válaszok szövege a forrás jeleit is megadja, például az immunszupprimált állapotok listáját.

Felület és validálási mód:

1. Eredménylapon törölt validálási eset nem kerül vissza a listára, a kész eset sorszáma csak kérdés után írható át, a módosított kész eset javítása nem vész el.
2. Görgetés, dupla kattintás és a keresőben nyomott Enter nem ír át és nem ugrik át adatot, a válaszgombok kattintás után sem cserélnek helyet.
3. 8 és 24 hónapos lázas gyermeknél a gyermekkérdés jelenik meg.
4. Eredmény nélküli eset is lezárható, a fájdalom „nem értékelhető”, a GCS összpontszámként is megadható.
5. A papírlapból ki nem derülő adat jelölhető, a nem megadható.
6. A beillesztett lelet szövege nem marad a böngészőben, a beírt TAJ- és telefonszámot az app kiszűri.
7. Minden kérdésre lehet nemmel felelni, ezért a „nincs megválaszolva” lista csak a valóban kihagyott kérdést mutatja.
8. Ha a böngésző tárolója betelik vagy két lapon fut az app, figyelmeztet.

Állandó cím: /v152/. A korábbi változatok a /v147/, /v148/, /v149/, /v150/ és /v151/ címen változatlanul elérhetők, a bennük talált hibákkal együtt. Vizsgálathoz csak a legújabb változat használható.

## Eldöntött szakmai kérdések

| Kérdés | Döntés a források alapján |
|---|---|
| Pontosan 38,0 fok felnőttnél | láz (tankönyv 35. o.). A SIRS-kritérium 38 felett marad, mert a forrás ott így adja meg |
| Stroke 4,5 órán túl | 3 (jegyzet 154. o., tankönyv 47. o.) |
| Delirium tremens | egyik forrás sem ad rá szintet, bizonytalanság esetén a súlyosabb irány az irányadó, ezért 1, saját szabályként jelölve |
| Fulladásközeli állapot | 3, a vitális értékek ennél súlyosabbat adhatnak |
| eset_47 | 3. A példa szövege 4-et vár, de a 6 évesek táblázata szerint a 24-es légzésszám és a 110-es pulzus a normál sáv felett van (tankönyv 96. o.) |
| Cyanosissal járó köhögés, 5-25 százalékos égés | 1, illetve 3 (jegyzet 275. o., CTAS 5-25% BSA) |
| Pontosan 3 hónap és 3 év | a sávok a forrásban átfednek, a szigorúbb érvényes |
| Cellulitis erős fájdalommal | 3, külön szintet a forrás nem ad |

Ezeket a validálás előtt klinikai szakembernek is jóvá kell hagynia.

## Ismert korlátok

- A validálási esetek csak az adott böngészőben tárolódnak, a böngészési adatok törlése ezeket is törli. Naponta exportálni kell.
- A „Mi fáj?” és a megjegyzés mezőbe név is beírható. A felirat kéri, hogy ne írjanak be nevet, de az app csak a TAJ- és a telefonszámot szűri ki.
- Ha ugyanazon a készüléken két böngészőlapon fut az app, a folyamatban lévő betegnél az utolsó mentés felülírja a másikat. Az app erre figyelmeztet, egyszerre egy lapot kell használni.
- Valódi MedSol-exporttal, valódi telefonon és képernyőolvasóval nem próbáltuk.
- A kikapcsolt modulokat (`?teljes=1`) csak indulásra néztük, ezek nem részei a validálásnak.
