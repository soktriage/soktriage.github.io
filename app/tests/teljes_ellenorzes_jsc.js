// TELJES ELLENŐRZÉS. Futtatás a projekt gyökeréből:  jsc app/tests/teljes_ellenorzes_jsc.js
// Rögzített kezdőértékű véletlengenerátort használ, ezért minden futás ugyanazt az eredményt adja.
var g = this;
load('./app/js/kb.js'); load('./app/js/engine.js'); load('./app/js/leletparser.js');
var KB = g.MSTR_KB, M = g.TriazsMotor, LP = g.LeletParser;
var osszHiba = 0;
function blokk(nev, fn) {
  var ok = 0, hibak = [];
  fn(function (felt, uzenet) { if (felt) ok++; else hibak.push(uzenet); });
  osszHiba += hibak.length;
  print((hibak.length ? 'HIBA  ' : 'OK    ') + nev + ': ' + ok + ' rendben' + (hibak.length ? ', ' + hibak.length + ' hibás' : ''));
  hibak.slice(0, 15).forEach(function (h) { print('        ' + h); });
}
function szint(b) { return M.triazsKiertekel(b, KB).szint; }
function plusz(a, b) { var o = {}; for (var k in a) o[k] = a[k]; for (var j in b) o[j] = b[j]; return o; }
function egyezik(all, cimke, b, vart) { var k = szint(b); all(k === vart, cimke + ': várt ' + vart + ', kapott ' + k); }
var F = { eletkorEv: 45 }, GY = { eletkorEv: 6 };

blokk('1. Szabálykönyv szerkezete', function (all) {
  var mezo = {}, panasz = {}, idk = {};
  KB.inputFields.forEach(function (f) { mezo[f.id] = f; });
  KB.complaints.forEach(function (p) { panasz[p.id] = 1; });
  var alap = ['rr', 'hr', 'sys', 'dia', 'spo2', 'temp', 'gcs', 'gcsE', 'gcsV', 'gcsM', 'eletkorEv', 'eletkorHonap', 'gyermek', 'o2Kronikus', 'objektivVitalPontszam', 'fajdalomPont'];
  KB.rules.forEach(function (r) {
    all(!idk[r.id], 'kétszer szereplő szabály: ' + r.id); idk[r.id] = 1;
    all(r.source && r.source.length > 0, 'forrás nélküli szabály: ' + r.id);
    all(r.level == null || [1, 2, 3, 4, 5].indexOf(r.level) >= 0, 'érvénytelen szint: ' + r.id);
    (r.csakPanaszok || []).forEach(function (p) { all(panasz[p], r.id + ': ismeretlen panasz ' + p); });
    (r.condition || []).forEach(function (c) {
      var f = mezo[c.mezo];
      all(f || alap.indexOf(c.mezo) >= 0, r.id + ': ismeretlen mező ' + c.mezo);
      if (f && f.options && typeof c.egyenlo === 'string') all(f.options.some(function (o) { return o.value === c.egyenlo; }), r.id + ': ismeretlen válasz ' + c.egyenlo);
      // a kérdés minden olyan panasznál megjelenik, ahol a szabály él
      if (f && f.csakPanaszok && f.csakPanaszok.length) (r.csakPanaszok || []).forEach(function (p) { all(f.csakPanaszok.indexOf(p) >= 0, r.id + ': a kérdés nem jelenik meg ennél: ' + p); });
    });
  });
});

blokk('2. Minden szabály életbe lép, ha a feltételei teljesülnek', function (all) {
  KB.rules.forEach(function (r) {
    if (r.level == null) return;
    var b = {};
    var gyermek = r.applies_to === 'gyermek' || (r.condition || []).some(function (c) { return c.mezo === 'gyermek' && c.egyenlo === true; });
    b.eletkorHonap = r.korMinHonap != null ? r.korMinHonap : (gyermek ? 60 : null);
    if (b.eletkorHonap == null) b.eletkorEv = 45;
    if (r.csakPanaszok && r.csakPanaszok.length) b.vezetoPanaszId = r.csakPanaszok[0];
    (r.condition || []).forEach(function (c) {
      var v = c.egyenlo !== undefined ? c.egyenlo : c.benne ? c.benne[0] : c.min != null ? c.min : c.nagyobb != null ? c.nagyobb + 1 : c.max != null ? c.max : c.kisebb != null ? c.kisebb - 1 : null;
      if (v == null && (c.vanErtek || c.nemEgyenlo !== undefined)) {     // bármely megengedett válasz megfelel
        var mz = KB.inputFields.filter(function (f) { return f.id === c.mezo; })[0];
        var tilt = (r.condition || []).filter(function (x) { return x.mezo === c.mezo; }).map(function (x) { return x.nemEgyenlo; });
        v = mz.options.map(function (o) { return o.value; }).filter(function (o) { return tilt.indexOf(o) < 0; })[0];
      }
      if (c.mezo === 'o2Kronikus') { if (c.egyenlo) b.o2Akut = 'kronikus'; return; }
      if (c.mezo === 'gyermek') return;
      if (c.mezo === 'objektivVitalPontszam') { b.rr = 32; b.hr = 135; b.sys = 65; return; }
      if (c.mezo === 'eletkorEv') { b.eletkorEv = v; b.eletkorHonap = null; return; }
      if (c.mezo === 'eletkorHonap') { b.eletkorHonap = v; b.eletkorEv = null; return; }
      b[c.mezo] = v;
    });
    var er = M.triazsKiertekel(b, KB);
    all(er.trace.some(function (t) { return t.szabalyId === r.id && t.statusz === 'tuzelt'; }), 'nem lép életbe: ' + r.id + ' ' + JSON.stringify(b));
    all(er.szint != null && er.szint <= r.level, r.id + ': enyhébb szint jött ki (' + er.szint + ')');
  });
});

blokk('3. Fájdalom (tankönyv 38. o., jegyzet 101. o.)', function (all) {
  var T = { centralis: { akut: [4, 3, 2], kronikus: [5, 4, 3] }, periferias: { akut: [5, 4, 3], kronikus: [5, 5, 4] } };
  for (var h in T) for (var j in T[h]) for (var p = 0; p <= 10; p++)
    egyezik(all, h + ' ' + j + ' ' + p, plusz(F, { fajdalomLokalizacio: h, fajdalomJelleg: j, fajdalomPont: p }), T[h][j][p < 4 ? 0 : p < 8 ? 1 : 2]);
});
blokk('4. Tudatállapot, GCS 3-15 (tankönyv 25. o., CTAS)', function (all) {
  for (var s = 3; s <= 15; s++) [F, GY].forEach(function (k) { egyezik(all, 'GCS ' + s + ' ' + JSON.stringify(k), plusz(k, { gcs: s }), s <= 9 ? 1 : s <= 13 ? 2 : null); });
});
blokk('5. Oxigénszint 1-100% (tankönyv 31. és 64. o.)', function (all) {
  for (var s = 1; s <= 100; s++) [F, GY].forEach(function (k) {
    var v = s < 90 ? 1 : s <= 92 ? 2 : s <= 94 ? 3 : null;
    egyezik(all, 'SpO2 ' + s, plusz(k, { spo2: s }), v);
  });
  for (s = 1; s <= 100; s++) egyezik(all, 'krónikus SpO2 ' + s, plusz(F, { spo2: s, o2Akut: 'kronikus' }), null);
});
blokk('6. Nehézlégzés és keringés foka (tankönyv 32-33. és 64. o.)', function (all) {
  [F, GY].forEach(function (k) {
    egyezik(all, 'súlyos', plusz(k, { nehezlegzesFok: 'sulyos' }), 1); egyezik(all, 'közepes', plusz(k, { nehezlegzesFok: 'kozepes' }), 2); egyezik(all, 'enyhe', plusz(k, { nehezlegzesFok: 'enyhe' }), 3);
    egyezik(all, 'sokk', plusz(k, { keringesiAllapot: 'sokk' }), 1); egyezik(all, 'instabil', plusz(k, { keringesiAllapot: 'instabil' }), 2);
  });
});
blokk('7. Magas vérnyomás, minden életkorban (tankönyv 46. o., CTAS 39. és 239. dia)', function (all) {
  [F, GY, { eletkorEv: 17 }].forEach(function (k) {
    [[221, 100, 'van', 2], [180, 131, 'van', 2], [221, 100, 'nincs', 3], [180, 131, 'nincs', 3], [220, 100, 'van', 3], [200, 110, 'van', 3], [200, 110, 'nincs', 4]].forEach(function (t) {
      egyezik(all, 'RR ' + t[0] + '/' + t[1] + ' tünet ' + t[2] + ' ' + JSON.stringify(k), plusz(k, { vezetoPanaszId: 'hipertenzio', sys: t[0], dia: t[1], hipertoniaTunet: t[2] }), t[3]);
    });
  });
});
blokk('8. Láz (tankönyv 35. és 70. o.)', function (all) {
  [['szeptikus', 2], ['immunszupprimalt', 2], ['sulyos_beteg', 3], ['jo_altalanos', 4]].forEach(function (t) { egyezik(all, 'felnőtt ' + t[0], plusz(F, { temp: 38.5, lazKullem: t[0] }), t[1]); });
  egyezik(all, '3 SIRS', plusz(F, { temp: 38.5, hr: 95, rr: 22 }), 2);
  // v147: a tankönyv 33., 46. és 79. oldala szerint pontosított szintek
  var LS = { vezetoPanaszId: 'alsovegtagi-serules' };
  [[70, 2], [71, 2], [80, 2], [81, 5]].forEach(function (x) { egyezik(all, 'szisztolés ' + x[0], plusz(F, plusz(LS, { sys: x[0], dia: 40 })), x[1]); });
  [[230, 120, 3], [180, 131, 3], [220, 130, 5]].forEach(function (x) { egyezik(all, 'bokasérülés ' + x[0] + '/' + x[1], plusz(F, plusz(LS, { sys: x[0], dia: x[1] })), x[2]); });
  egyezik(all, 'kihűlés 31,9', plusz(F, { vezetoPanaszId: 'hypothermia', temp: 31.9 }), 2);
  egyezik(all, 'kihűlés 32', plusz(F, { vezetoPanaszId: 'hypothermia', temp: 32 }), 3);
  egyezik(all, 'testhő 28, maghő 33', plusz(F, { vezetoPanaszId: 'hypothermia', temp: 28, maghomerseklet: 33 }), 3);
  egyezik(all, 'fulladásközeli, maghő 31', plusz(F, { vezetoPanaszId: 'fulladaskozeli-allapot', maghomerseklet: 31 }), 2);
  egyezik(all, 'delirium tremens', plusz(F, { vezetoPanaszId: 'megvonasi-tunetek', megvonasSulyossag: 'delirium_tremens' }), 1);
  egyezik(all, '75 év felett pontosan 38,0', { eletkorEv: 76, temp: 38 }, 2);
  egyezik(all, 'pontosan 38,0 fok', plusz(F, { temp: 38, lazKullem: 'szeptikus' }), 2);
  egyezik(all, '75 év felett', { eletkorEv: 76, temp: 38.5 }, 2);
  [[0, 38.1, 2], [0, 35.9, 2], [2, 38.1, 2], [3, 38.1, 2], [4, 38.5, null]].forEach(function (t) { egyezik(all, t[0] + ' hónap ' + t[1], { eletkorHonap: t[0], temp: t[1] }, t[2]); });
  [['beteg', 12, 2], ['nembeteg', 12, 3], ['beteg', 48, 3], ['nembeteg', 48, 4]].forEach(function (t) { egyezik(all, t[1] + ' hónap ' + t[0], { eletkorHonap: t[1], temp: 38.6, gyermekKullem: t[0] }, t[2]); });
});
blokk('9. Terhesség 20. hét után, 16-17 évesen is (tankönyv 80. o., CTAS 124. és 324. dia)', function (all) {
  var T = { koldokzsinor_elolesese: 1, huvelyi_verzes_3trimeszter: 1, vajudas_2perc_alatt: 2, magzat_mozgas_szivveres_hiany: 2, fejfajas_odema_hasi_hipertenzio: 2, lezajlott_szules: 2, vajudas_2perc_felett: 3, magzatviz_szivargas: 3 };
  [15, 17, 30].forEach(function (e) { for (var m in T) egyezik(all, e + ' év ' + m, { eletkorEv: e, vezetoPanaszId: 'terhesseg-20-het-2', terhessegModosito: m }, T[m]); });
});
blokk('10. Vérhányás és cellulitis (CTAS 76. és 78. dia, jegyzet 100. és 145. o.)', function (all) {
  ['verhanyas', 'hanyas-hanyinger'].forEach(function (p) { egyezik(all, p + ' friss vér', plusz(F, { vezetoPanaszId: p, verhanyasJelleg: 'friss_piros' }), 2); egyezik(all, p + ' kávéalj', plusz(F, { vezetoPanaszId: p, verhanyasJelleg: 'kavealjszeru' }), 3); });
  var C = plusz(F, { vezetoPanaszId: 'lokalizalt-duzzanat-borpir', fajdalomLokalizacio: 'periferias', fajdalomJelleg: 'akut' });
  [['lokalizalt_cellulitis', 2, 4], ['lokalizalt_cellulitis', 5, 3], ['lokalizalt_borpir', 2, 5], ['lokalizalt_borpir', 5, 4]].forEach(function (t) { egyezik(all, t[0] + ' fájdalom ' + t[1], plusz(C, { borpirModosito: t[0], fajdalomPont: t[1] }), t[2]); });
});

// ---- Független újraszámoló: a motortól külön írt kiértékelés, véletlen betegeken összevetve ----
var mag = 20261216;
function rnd() { mag = (mag * 1103515245 + 12345) % 2147483648; return mag / 2147483648; }
function valaszt(a) { return a[Math.floor(rnd() * a.length)]; }
function fuggetlen(b) {
  var ho = b.eletkorHonap != null ? b.eletkorHonap : b.eletkorEv != null ? b.eletkorEv * 12 : null;
  var gy = ho == null ? null : ho < 18 * 12, gcs = b.gcs;
  var pont = 0;
  KB.mewsSavok.parameterek.forEach(function (p) {
    var v = b[p.mezo]; if (v == null) return;
    var s = p.savok.filter(function (x) { return !(x.min != null && v < x.min) && !(x.max != null && v > x.max) && !(x.kisebb != null && v >= x.kisebb) && !(x.nagyobb != null && v <= x.nagyobb); })[0];
    if (s) pont += s.pont;
  });
  var ert = plusz(b, { eletkorHonap: ho, gyermek: gy, gcs: gcs, o2Kronikus: b.o2Akut === 'kronikus', objektivVitalPontszam: pont });
  var leg = 9;
  KB.rules.forEach(function (r) {
    if (r.level == null || r.level >= leg) return;
    if (r.applies_to === 'gyermek' && gy === false || r.applies_to === 'felnott' && gy === true) return;
    if ((r.korMinHonap != null || r.korMaxHonap != null) && (ho == null || ho < (r.korMinHonap || 0) || ho > (r.korMaxHonap == null ? 1e9 : r.korMaxHonap))) return;
    var cp = r.csakPanaszok || []; if (cp.length && cp.indexOf(b.vezetoPanaszId) < 0) return;
    var c = r.condition || []; if (!c.length && !cp.length) return;
    if (c.every(function (f) {
      var v = ert[f.mezo];
      if (f.vanErtek != null) return f.vanErtek === (v != null);
      return v != null && (f.min == null || v >= f.min) && (f.max == null || v <= f.max) && (f.kisebb == null || v < f.kisebb) && (f.nagyobb == null || v > f.nagyobb) &&
        (f.egyenlo === undefined || v === f.egyenlo) && (!f.benne || f.benne.indexOf(v) >= 0) && (f.nemEgyenlo === undefined || v !== f.nemEgyenlo);
    })) leg = r.level;
  });
  if (gy) KB.vitalBands.forEach(function (t) {
    var v = b[t.param]; if (v == null || (t.mervadoMaxHonap != null && ho >= t.mervadoMaxHonap)) return;
    var s = t.rows.filter(function (x) { return ho >= x.korMinHonap && ho <= x.korMaxHonap; })[0]; if (!s) return;
    var l = v < s.b1 || v > s.b6 ? 1 : v < s.b2 || v > s.b5 ? 2 : v < s.b3 || v > s.b4 ? 3 : 9;
    leg = Math.min(leg, l);
  });
  if (leg === 9) { var p = KB.complaints.filter(function (x) { return x.id === b.vezetoPanaszId; })[0]; return p && p.defaultLevel != null ? p.defaultLevel : null; }
  return leg;
}
function veletlenBeteg() {
  var b = {}, beteges = rnd() < 0.4;
  if (rnd() < 0.3) b.eletkorHonap = Math.floor(rnd() * 25); else b.eletkorEv = 2 + Math.floor(rnd() * 95);
  b.vezetoPanaszId = valaszt(KB.complaints).id;
  function m(k, a, z, A, Z, t) { if (rnd() < 0.5) { var v = beteges ? A + rnd() * (Z - A) : a + rnd() * (z - a); b[k] = t ? Math.round(v * 10) / 10 : Math.round(v); } }
  m('rr', 14, 20, 5, 70); m('hr', 60, 100, 30, 220); m('spo2', 95, 100, 75, 100); m('sys', 110, 140, 50, 240); m('dia', 60, 90, 30, 140); m('temp', 36, 37.5, 32, 41, true);
  if (rnd() < 0.4) b.gcs = beteges ? 3 + Math.floor(rnd() * 13) : 15;
  KB.inputFields.forEach(function (f) {
    if (f.csakPanaszok && f.csakPanaszok.length ? f.csakPanaszok.indexOf(b.vezetoPanaszId) < 0 || rnd() < 0.4 : rnd() < 0.93) return;
    if (f.options && f.options.length) b[f.id] = valaszt(f.options).value;
    else if (f.type === 'checkbox') b[f.id] = rnd() < 0.5;
  });
  if (rnd() < 0.3) { b.fajdalomPont = Math.floor(rnd() * 11); b.fajdalomLokalizacio = valaszt(['centralis', 'periferias']); b.fajdalomJelleg = valaszt(['akut', 'kronikus']); }
  return b;
}
blokk('11. Független újraszámoló, 20 000 véletlen beteg', function (all) {
  var db = {};
  for (var i = 0; i < 20000; i++) { var b = veletlenBeteg(), a = szint(b), c = fuggetlen(b); db[a] = (db[a] || 0) + 1; all(a === c, 'motor ' + a + ', újraszámoló ' + c + ' ' + JSON.stringify(b)); all(JSON.stringify(M.triazsKiertekel(b, KB)) === JSON.stringify(M.triazsKiertekel(b, KB)), 'nem megismételhető'); }
  print('        szintek megoszlása: ' + JSON.stringify(db));
});
blokk('12. Több információ sosem enyhít (5 000 beteg, minden lehetséges válasz)', function (all) {
  for (var i = 0; i < 5000; i++) {
    var b = veletlenBeteg(), a = szint(b), f = valaszt(KB.inputFields);
    if (f.id === 'o2Akut' || b[f.id] != null || !f.options) continue;   // az o2Akut a forrás szerint enyhíthet
    f.options.forEach(function (o) { var v = {}; v[f.id] = o.value; var u = szint(plusz(b, v)); all(a == null || u <= a || b.vezetoPanaszId == null, f.id + '=' + o.value + ': ' + a + ' helyett ' + u); });
  }
});

blokk('13. MedSol-lelet olvasása', function (all) {
  function p(t) { return LP.leletFeldolgoz(t); }
  var minta = 'KBA.....: 00000000000\nBeteg neve........: Minta Beteg   Esetszám: 1\nSzületési dátum...: 1944.01.01      TAJ.....: 000-000-000\nVizsgálat dátuma: 2026.01.01 00:00\nEredmény:\nHR (szívfrekvencia)      71    / perc\nHõmérséklet              35,0  Celsius\nSYS   193   Hgmm\nDIA   66    Hgmm\nMAP   109   Hgmm\nRESP  18    / perc\nSPO2  96    %\nGCS Verbális válasz      5\nGCS Motoros válasz       6\nGCS Szemnyitási válasz   4';
  var e = p(minta), x = e.parameterek;
  all(JSON.stringify([x.hr, x.temp, x.sys, x.dia, x.map, x.rr, x.spo2, x.gcsV, x.gcsM, x.gcsE]) === '[71,35,193,66,109,18,96,5,6,4]', 'mintalelet ' + JSON.stringify(x));
  all(e.azonositok.eletkorEv === 82, 'életkor ' + e.azonositok.eletkorEv);
  all(p(minta.replace('Motoros válasz', 'Motoros valasz').replace('Szemnyitási válasz', 'Szemnyitasi valasz')).hianyzok.length === 0, 'ékezet nélkül');
  all(p('RESP\n\n96').parameterek.rr == null, 'hiányzó érték helyett a következő sorból vett számot');
  all(p('SPO2\n2026.12.16 10:12').parameterek.spo2 == null, 'dátumot olvasott oxigénszintnek');
  all(p('SPO2 2026.12.16').parameterek.spo2 == null, 'dátumot olvasott oxigénszintnek egy sorban');
  all(p('SPO2 0\nRESP 0').talalatok.length === 0, 'nullát mérésnek vett');
  x = p('SYS/DIA 120/80').parameterek; all(x.sys === 120 && x.dia === 80, 'SYS/DIA alak ' + JSON.stringify(x));
  x = p('HR: 71\nSpO₂: 95 %\nH?mérséklet: 38.2').parameterek; all(x.hr === 71 && x.spo2 === 95 && x.temp === 38.2, 'kettőspontos alak ' + JSON.stringify(x));
  all(p('SPO2 88\nSPO2 97').tobbszoros.join() === 'spo2', 'ismételt mérés jelzése');
  ['1950. 03. 12.', '1950-03-12', '1950.03.12'].forEach(function (d) { all(p('Születési dátum: ' + d + '\nVizsgálat dátuma: 2026.12.16 10:00').azonositok.eletkorEv === 76, 'dátum ' + d); });
  all(p('Születési dátum: 2026.03.12\nVizsgálat dátuma: 2026.12.16 10:00').azonositok.eletkorHonap === 9, 'csecsemő hónapja');
  all(p('').talalatok.length === 0 && p('semmi érdekes').talalatok.length === 0, 'üres szöveg');
});

blokk('14. Kiadás egysége', function (all) {
  var ix = read('./app/index.html'), wz = read('./app/js/wizard.js'), v = wz.match(/APP_VERZIO = '(\d+)'/)[1];
  all((ix.match(/\?v=(\d+)/g) || []).every(function (x) { return x === '?v=' + v; }), 'az index.html és a wizard.js verziója eltér');
  all(read('./dist/mstr_triage.html') === read('./docs/index.html'), 'a dist és a docs változat eltér');
  all(read('./docs/index.html').indexOf("APP_VERZIO = '" + v + "'") > 0, 'a docs nem a mostani verzió');
  all(!/https?:\/\/(?!soktriage|www\.w3\.org)[^\s"'<)]+\.(js|css|woff2?)/.test(read('./docs/index.html')), 'külső fájlt töltene be');
});

var elteres = KB.cases.filter(function (c) { return c.expected_level != null && c.inputs && szint(c.inputs) !== c.expected_level; }).map(function (c) { return c.id; });
print((elteres.join() === 'eset_47' ? 'OK    ' : 'HIBA  ') + '15. Forrás esetpéldái: ' + KB.cases.length + ' eset, eltér: ' + (elteres.join(', ') || 'egy sem') + ' (az eset_47 nyitott szakmai kérdés)');
if (elteres.join() !== 'eset_47') osszHiba++;
blokk('16. MedSol-szöveg: minden választ kiír vagy tudatosan kihagy', function (all) {
  var wz = read('./app/js/wizard.js'), i = wz.indexOf('var MEDSOL_SZOVEG = '), T = eval('(' + wz.slice(i + 20, wz.indexOf('};', i) + 1) + ')');
  KB.inputFields.forEach(function (f) {
    if (f.type === 'number') return;
    (f.options ? f.options.map(function (o) { return o.value; }) : [true, false]).forEach(function (v) {
      all(T[f.id] && T[f.id][String(v)] !== undefined, f.id + '=' + v + ' szövege hiányzik');
      if (T[f.id] && T[f.id][String(v)]) all(!/MSTR|\(|→|—/.test(T[f.id][String(v)]), f.id + '=' + v + ' gépies');
    });
  });
});
print('\nÖSSZESEN ' + (osszHiba ? osszHiba + ' HIBA' : 'MINDEN RENDBEN'));
if (osszHiba) quit(1);
