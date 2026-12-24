# Telepítés és frissítés, MSTR Triázs Döntéstámogató

Az app teljesen statikus: HTML, CSS és JavaScript, kiszolgálóoldali program,
adatbázis és külső hívás nélkül. Hálózat nélkül is működik.

| Forma | Hol | Mikor |
|---|---|---|
| Egyfájlos, kb. 1,5 MB | `dist/mstr_triage.html` | megosztás, feltöltés, helyi megnyitás |
| Mappás | `app/` (index.html, js/, css/) | szerkesztés |

## Megnyitás és kiszolgálás

1. **Dupla kattintás** a `dist/mstr_triage.html` fájlra, kiszolgáló nem kell.
2. **Bármely webkiszolgáló**: a fájl a kiszolgáló könyvtárába másolva megnyitható.
   Kipróbáláshoz: `cd dist && python3 -m http.server 8080`, majd
   `http://localhost:8080/mstr_triage.html`.
3. **GitHub Pages**: az élő oldal a `docs/index.html` fájlt szolgálja ki, ez mindig a
   `dist/mstr_triage.html` másolata. A `docs/.nojekyll` fájlnak meg kell maradnia,
   nélküle a GitHub toldalékot tesz az oldal címéhez.

Éles használatnál HTTPS szükséges.

## A készüléken maradó adat

Semmi nem hagyja el a készüléket, de a böngésző helyi tárolója megőrzi:

| Kulcs | Tartalom |
|---|---|
| `mstr_aktiv_v1`, `mstr_parkolt_v1` | folyamatban lévő és félretett felvétel |
| `mstr_history_v1`, `mstr_varolista_v1` | lezárt betegek, várólista |
| `mstr_staff_v1`, `mstr_staff_aktiv_v1` | a triázst végző neve, ha megadták |
| `mstr_validalas_v1`, `mstr_validalas_esetek_v1` | validálási mód és a mentett esetek |

A betegadat 12 óra után, a következő megnyitáskor törlődik, a validálási esetek
nem: azokat exportálás után kézzel kell törölni. Közös gépen műszakzáráskor a
böngésző adatait is törölni kell, a készüléket jelszóval kell védeni.

## Frissítés, ha a tudásbázis változik

A kiadott `docs/vNNN/` mappák nem módosíthatók, minden kiadás új mappát kap.

1. A `munka/kb/` forrásfájlok szerkesztése, minden szabály forráshivatkozással.
2. `python3 munka/assemble_kb.py`, ez állítja elő az `app/js/kb.js` fájlt.
3. A változat száma egyezzen: `APP_VERZIO` (`app/js/wizard.js`) és `?v=` (`app/index.html`).
4. `python3 munka/build_singlefile.py`, majd
   `cp dist/mstr_triage.html docs/index.html` és ugyanez az új `docs/vNNN/index.html` helyre.
5. `python3 munka/szabalylista.py`, a szabálylista frissítése.
6. Próbák a projekt gyökeréből, a macOS beépített `jsc` programjával:
   `teljes_ellenorzes_jsc.js`, `run_tests_jsc.js` (elvárt: 74/75, az egyetlen eltérés az
   eset_47), `o2_alapertek_jsc.js`, `stroke_idoablak_jsc.js`,
   `figyelmeztetes_dia_jsc.js`. A felület próbája a `felulet_ellenorzes.js` elején van leírva.
7. `git add app dist docs`, commit, push. Az oldal egy-két percen belül frissül.
8. Az élő oldal lenyomatának összevetése a `docs/index.html` lenyomatával.

A repóba nem kerül forrás-PDF, kinyert forrásszöveg, `.mhtml` mentés és a `munka/`
mappa. Ezek szerzői jogi anyagok, illetve betegadatot tartalmazhatnak.
