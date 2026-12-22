# Ellenőrzési jegyzőkönyv, MSTR Triázs Döntéstámogató v149

Dátum: 2026. december 22. A vizsgált változat a v149. Szabályai azonosak a v147-tel, csak a validálási mód kezelése és a szövegek változtak. A v146-hoz képest a döntési motor nem változott. A szabálykönyvben a lent felsorolt pontok változtak, ezeket a tankönyv és a jegyzet érintett oldalaival újra összevetettük, a többi szabály összevetése december 16-án készült. A gépi próbák mind újra lefutottak.

Ez technikai és forrásegyezési ellenőrzés. Azt mutatja meg, hogy az app azt csinálja, amit a forrásai és a követelményei előírnak. Azt nem mutatja meg, hogy valódi betegeknél mennyire pontos, azt a validálás fogja.

A vizsgálatot Claude (AI) végezte, a hibakeresés egy részét egy külön, a korábbi eredményeket nem ismerő AI-ügynök. Orvos vagy ápoló még nem nézte át ezt a változatot.

## Azonosítás

| Fájl | SHA-256 |
|---|---|
| docs/index.html (az élő oldal) | `1ff4de7eee740cf22fa17f25c1b006dd6fd1b5cebc3e194064709830c3eccee2` |
| app/js/engine.js (döntési motor, ebben a kiadásban nem változott) | `1937c8d8d23258515621a162d46f9045bd33956627745697bb95b58ce7068fd6` |
| app/js/kb.js (szabálykönyv, 420 szabály) | `7d1c4b505fdf81860885e8db5e0fa24b941b2154d4963bef5aa5773f2d49e9bb` |

Az élő oldal akkor azonos ezzel a változattal, ha a letöltött fájl lenyomata megegyezik az elsővel.

## Hogyan ismételhető meg

A motor és a szabályok, a projekt gyökeréből (macOS beépített `jsc` programja):

```
jsc app/tests/teljes_ellenorzes_jsc.js
jsc app/tests/o2_alapertek_jsc.js
jsc app/tests/stroke_idoablak_jsc.js
```

A felület: az app mappát helyi kiszolgálóról megnyitva, a böngésző konzoljában a `felulet_ellenorzes.js` elején leírt módon: `funkciok()`, `run(1250, 7)`, `run(1250, 99)`, `panaszok(8, 11)`, `elrendezes()`.

A véletlen esetek rögzített kezdőértékből készülnek, ezért minden futás ugyanazokat az eseteket adja.

## A döntés: mit kell tudnia és teljesül-e

| Funkció | Cél | Követelmény | Próba | Eredmény |
|---|---|---|---|---|
| Szabálykönyv | minden szint visszakereshető legyen | egyedi azonosító, érvényes mező, szint és forrás minden szabálynál | 2511 szerkezeti vizsgálat | hibátlan |
| Szabályok életbe lépése | ne legyen holt szabály | a feltétel teljesülésekor mind a 420 érvényesül | 824 vizsgálat | hibátlan |
| Szint kiválasztása | a legsúlyosabb jel döntsön | a szint azonos egy külön megírt újraszámolóéval | 20 000 véletlen beteg | hibátlan |
| Biztonsági irány | több adat ne enyhítsen | új válasz sosem ad enyhébb szintet | 13 344 vizsgálat, 5000 beteg | hibátlan |
| Fájdalom | hely, jelleg és erősség szerinti szint | tankönyv 38. o., jegyzet 101. o. | 44 | hibátlan |
| Tudatállapot | GCS 3-15 | tankönyv 25. o., CTAS | 26 | hibátlan |
| Oxigénszint | 1-100%, krónikus értéknél szint nélkül | tankönyv 31. és 64. o. | 300 | hibátlan |
| Nehézlégzés, keringés | fokozatok szerinti szint | tankönyv 32-33. és 64. o. | 10 | hibátlan |
| Vérnyomás | magas érték tünettel és tünet nélkül, minden életkorban | tankönyv 46. o., CTAS 39. és 239. dia | 21 | hibátlan |
| Láz | életkor és küllem szerint | tankönyv 35. és 70. o. | 15 | hibátlan |
| Terhesség 20. hét után | 16-17 évesen is | tankönyv 80. o., CTAS 124. és 324. dia | 24 | hibátlan |
| Vérhányás, cellulitis | módosítók szerint | CTAS 76. és 78. dia, jegyzet 100. és 145. o. | 8 | hibátlan |
| Stroke | 4,5 órán belül 2, azon túl 3 | jegyzet 154. o. | 4 | hibátlan |
| Források esetpéldái | a várt szint jöjjön ki | 75 eset | 75 | 74 egyezik, az eset_47 nem |

## A felület: mit kell tudnia és teljesül-e

| Funkció | Cél | Követelmény | Eredmény |
|---|---|---|---|
| Végigjárás | ne legyen zsákutca | 2500 véletlen és 1304 panaszonkénti végigjárás, mind a 163 panasszal, a kijelzett szint mindig a motoré | hibátlan |
| Kérdések | súlyosbító kérdés ne maradjon ki | ami szintet emelhetne, az megjelenik | hibátlan |
| Első megtekintés | kritikus jel azonnal döntsön | minden jel látszik, gyermekre vonatkozó jel felnőttnél újrakérdez | hibátlan |
| Életkor | jó szabálysáv | 0-24 hónap vagy 2-120 év, tört és lehetetlen érték nem megy tovább | hibátlan |
| Panaszkereső | minden panasz megtalálható | minden név és minden rokon értelmű szó elvezet a panaszhoz | hibátlan |
| Mért értékek | elütés ne adjon szintet | lehetetlen érték és felcserélt vérnyomás megállít | hibátlan |
| Panasz vagy érték javítása | régi válasz ne maradjon a döntésben | a már nem érvényes válasz az adatból és a naplóból is törlődik | hibátlan |
| MedSol-lelet | gépelés helyett beillesztés | 15 formátum, két lelet nem keveredik, név, TAJ és KBA nem tárolódik | hibátlan, de csak mintaszövegeken |
| Vissza, Enter, Esc | kiszámítható kezelés | az Enter csak beviteli helyzetben lép tovább, az Esc bezár | hibátlan |
| Félretett beteg | két beteg ne keveredjen | korral jelölve, visszatölthető és javítható | hibátlan |
| Előzmények | kész beteg ne vesszen el | újratöltés, Tudástár és betegváltás után is bekerül | hibátlan |
| Félbehagyott felvétel | ne folytatódjon észrevétlenül | két óránál régebbinél az app rákérdez | hibátlan |
| Mi fáj? | több fájdalomnál visszakereshető legyen, melyikre vonatkozik a pontszám | nem kötelező szabad szöveg, a naplóban és az összegzésben megjelenik, a szintet nem változtatja | hibátlan |
| Összegzés vágólapra | visszakereshető dokumentáció | szint, döntő szabály, forrás és verziószám benne van | hibátlan |
| Elrendezés | telefonon és monitoron is olvasható | 320, 375, 768 és 1280 képpont szélesen nincs kilógó szöveg, a kontraszt eléri a WCAG AA értéket | hibátlan |
| Adatvédelem | adat ne hagyja el a készüléket | futás közben nincs külső lekérés, a fájl hálózat nélkül is működik | hibátlan |

## Egyezés a forrásokkal

A szabályok teljes listája feltétellel, szinttel és oldalszámmal a [szabalylista.csv](szabalylista.csv) fájlban van, Excelben megnyitható.

- A 150 alapszintből 140 gépi összevetéssel egyezik a CTAS táblájával. Nyolcnál hiányzott a diaszám, ezeket megkerestem és egyeznek. Kettő tudatos eltérés: a gyermek járászavara és az arc trauma.
- A csak CTAS-ra hivatkozó 17 további szabály diánként ellenőrizve, egy kivétellel egyezik. A kivétel a delirium tremens.
- 43 magyar forrású szabály szövegét soronként vetettem össze a forrással. Egy valódi hibát találtam (cellulitis közepes fájdalommal), javítva.
- A többi magyar forrású szabálynál csak gépi kulcsszó-egyezést néztem a hivatkozott oldallal. Ezeket ebben a körben nem olvastam végig soronként.
- Öt szabálynál van oldalszám nélküli hivatkozás is, a listában jelölve.

## Amit a v146-ban változtattunk

- Új, nem kötelező „Mi fáj?” mező a fájdalom lépésben (legfeljebb 120 karakter). Csak dokumentáció, szabály nem használja.
- 320 képpont széles kijelzőn a panaszkategóriák 3 képponttal kilógtak, javítva.
- A felületi próba az első végigjárást üres tárolónál tévesen elakadásnak jelezte, a próba javítva.

## Amit a v145-ben javítottunk

Szintet érintő javítások:
- cellulitis közepes, heveny, perifériás fájdalommal: 4 helyett 3 (jegyzet 100. o.)
- friss, piros vérhányás a Hányás, hányinger panasznál is 2 (CTAS 76. és 276. dia)
- a magas vérnyomás és a 20. hét utáni terhesség szabályai 18 év alatt is élnek (CTAS 239. és 324. dia)
- javított oxigénszint vagy megváltoztatott panasz után a régi válasz már nem befolyásolja a szintet
- lehetetlen mért értékkel nem lehet továbbmenni
- egymás után beillesztett két lelet értékei nem keverednek

A felületen:
- az Enter a Vissza gombon nem lép előre
- a kész beteg nem tűnik el az Előzményekből
- a félretett betegek megkülönböztethetők
- az azonosítót tartalmazó leletsorok egészben kimaradnak
- a 3-as szint sárgáján sötét szám van, a többi szín kontrasztja is nőtt, nyomtatásban is
- a lábléc a CTAS-t is megnevezi forrásként

## Amit a v149-ben változtattunk

A MedSolba másolt szöveg folyó szöveg lett. Csak a beírt értékeket, a kiválasztott válaszokat, a szintet és annak indokát tartalmazza. A hiányzó mérések, a szabálynevek, a forrásoldalak és az app verziója nem kerülnek bele, ezek az eredménylapon, illetve a validálási exportban láthatók. A validálási módnál a felirat kimondja, hogy az esetek csak az adott böngészőben vannak meg, ezért naponta exportálni kell. A besorolás nem változott. Állandó cím: /v149/.

## Amit a v148-ban változtattunk

A validálási mód az első lépésnél látható sávból be- és kikapcsolható, rövid magyarázattal. A besorolás nem változott. Állandó cím: /v148/.

## Amit a v147-ben változtattunk

Szabályok, a forrásokhoz igazítva:

1. 71-80 Hgmm szisztolés érték: MSTR 3 helyett 2. A tankönyv 33. oldala az indokolatlanul alacsony vérnyomást instabilitásnak (MSTR 2) tekinti, MSTR 3-at csak normál tartományon belül ad.
2. 220 feletti szisztolés vagy 130 feletti diasztolés érték felnőttnél bármely panasznál legalább MSTR 3 (tankönyv 79. o., bokasérüléses példa). Eddig csak a Hipertenzió panasznál működött.
3. 32 fok alatti mért testhő legalább MSTR 2, ha külön maghőmérséklet nincs megadva (tankönyv 79. o.). A maghőmérséklet kérdése a fulladásközeli állapotnál is megjelenik.
4. 75 év felett a pontosan 38,0 fok is láz (tankönyv 35. o.).
5. 81-100 Hgmm-nél és 220/130 felett figyelmeztetés jelzi, mit kell még megítélni. A szintet ezek nem változtatják.
6. A delirium tremens külön válasz lett, továbbra is MSTR 1, saját szabályként megjelölve.

Felület: validálási mód (esetsorszám, mentés, CSV-export), a hiányzó mérések és a válasz nélküli kérdések jelzése az eredménynél és az összegzésben, pontosított felirat az első lépésnél.

Állandó cím: a v147 a /v147/ címen később is változatlanul elérhető.

## A korábbi hét nyitott kérdés

| Kérdés | Döntés a források alapján |
|---|---|
| Pontosan 38,0 fok felnőttnél | láz (tankönyv 35. o.). A SIRS-kritérium 38 felett marad, mert a forrás ott így adja meg |
| Delirium tremens | egyik forrás sem ad rá szintet. Bizonytalanság esetén felfelé: 1 marad, jelölve |
| Saját szabályok a mért értékekre | maradnak, az eredmény jelzi őket. A 71-80 Hgmm szintje módosult |
| eset_47 | 3 marad. A példa szövege 4-et vár, de a 6 évesek táblázata szerint a 24-es légzésszám és a 110-es pulzus a normál sáv felett van (tankönyv 96. o.) |
| Cyanosissal járó köhögés, 5-25 százalékos égés | 1, illetve 3 marad (jegyzet 275. o., CTAS 5-25% BSA) |
| Pontosan 3 hónap és 3 év | a sávok a forrásban átfednek, a szigorúbb marad |
| Cellulitis erős fájdalommal | 3 marad, külön szintet a forrás nem ad |

Ezeket klinikai szakembernek jóvá kell hagynia a validálás előtt.

## Ismert korlátok

- A validálási esetek csak az adott böngészőben tárolódnak. A böngészési adatok törlése ezeket is törli, ezért naponta érdemes exportálni.
- Az esetsorszámnál az app csak a TAJ-szám formájú számot utasítja el, nevet nem ismer fel.
- A „Mi fáj?” mezőbe elvileg név is beírható. A mező alatti szöveg kéri, hogy ne írjanak be nevet és TAJ-számot, de az app ezt nem szűri. A szöveg csak az adott készüléken tárolódik.
- Ha ugyanazon a készüléken két lapon fut az app, a folyamatban lévő betegnél az utolsó mentés felülírja a másikat. Egyszerre egy lapot érdemes használni.
- Valódi MedSol-exporttal nem próbáltuk.
- Képernyőolvasóval nem próbáltuk, csak a feliratok meglétét ellenőriztük.
- A böngészős próba Chrome-ban futott. Safariban, Firefoxban és valódi telefonon nem.
- A kikapcsolt modulokat (`?teljes=1`) csak indulásra néztük, ezek nem részei a validálásnak.
