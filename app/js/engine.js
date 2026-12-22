/*
 * MSTR triázs döntéstámogató — szabálymotor (v2, adatvezérelt)
 * ============================================================
 * Alapelvek:
 *  - TISZTA függvény: (beteg, tudásbázis) → eredmény. Nincs rejtett állapot.
 *  - MINDEN szabálykiértékelés bekerül a nyomvonalba (trace), akkor is, ha nem
 *    teljesült / nem volt adat / nem alkalmazható — a döntés teljesen auditálható.
 *  - A motor SOHA nem tartalmaz orvosi küszöbértéket: minden szám a tudásbázisból
 *    (kb.js) jön, forrásoldal-hivatkozással.
 *  - A szabályok sík listában vannak (kb.rules), mindegyik `group` címkével; a
 *    kiértékelés a kb.stepOrder sorrendjében, csoportonként történik (ez adja a
 *    folyamatábra lépéseit is).
 *  - A gyermek életkor-specifikus HR/RR besorolás a kb.vitalBands táblákból
 *    kikereséssel történik (a számok a KB-ban maradnak) — csoportonként 1 lépés.
 *  - Végső szint = a tüzelt szabályok legmagasabb sürgőssége (legkisebb szám).
 *
 * Trace-státuszok: 'tuzelt' | 'nem_teljesult' | 'nincs_adat' | 'nem_alkalmazhato'
 */

(function (global) {
  'use strict';

  function gcsOsszeg(beteg) {
    if (beteg.gcsE != null && beteg.gcsV != null && beteg.gcsM != null) {
      return beteg.gcsE + beteg.gcsV + beteg.gcsM;
    }
    if (beteg.gcs != null) return beteg.gcs; // közvetlenül megadott összeg (pl. teszteset)
    return null;
  }

  function eletkorHonapban(beteg) {
    if (beteg.eletkorHonap != null) return beteg.eletkorHonap;
    if (beteg.eletkorEv != null) return beteg.eletkorEv * 12;
    return null;
  }

  function gyermekE(beteg, kb) {
    var hatarEv = (kb.meta && kb.meta.gyermekHatarEv != null) ? kb.meta.gyermekHatarEv : 18;
    if (beteg.gyermek === true) return true;   // teszteset explicit flag
    var kh = eletkorHonapban(beteg);           // EGYSÉGES korprecedencia (hónap-elsőbbség)
    if (kh == null) return null;
    return (kh / 12) < hatarEv;
  }

  // Egy feltétel-tömb kiértékelése (ÉS-kapcsolat). Visszatérés: {ok:true|false|null, hasznalt}
  function feltetelKiertekel(feltetelek, beteg, szarmaztatott) {
    var hasznalt = {}, vanHianyzo = false, hianyzoMezok = [];
    for (var i = 0; i < feltetelek.length; i++) {
      var f = feltetelek[i];
      var ertek = Object.prototype.hasOwnProperty.call(szarmaztatott, f.mezo) ? szarmaztatott[f.mezo] : beteg[f.mezo];
      hasznalt[f.mezo] = ertek == null ? null : ertek;
      // 'vanErtek': pusztán azt kéri, hogy a mező ki legyen töltve (nem küszöbérték).
      // Üres mező itt HAMIS — nem "hiányzó adat" —, különben az ilyen szabály sosem dőlne el.
      if (f.vanErtek != null) {
        if (f.vanErtek === (ertek != null)) continue;
        return { ok: false, hasznalt: hasznalt };
      }
      if (ertek == null) { vanHianyzo = true; hianyzoMezok.push(f.mezo); continue; }
      if (f.min != null && !(ertek >= f.min)) return { ok: false, hasznalt: hasznalt };
      if (f.max != null && !(ertek <= f.max)) return { ok: false, hasznalt: hasznalt };
      // Szigorú (nyílt) határok — hogy a tudásbázis a forrás „<35 °C" / „>38 °C" alakú
      // küszöbeit PONTOSAN kimondhassa, közelítés (34.9 / 38.01) nélkül. A közelítés
      // hézagot hagyott a sávok között (pl. 34.95 °C-ra egyetlen szabály sem tüzelt).
      if (f.kisebb != null && !(ertek < f.kisebb)) return { ok: false, hasznalt: hasznalt };
      if (f.nagyobb != null && !(ertek > f.nagyobb)) return { ok: false, hasznalt: hasznalt };
      if (f.egyenlo !== undefined && ertek !== f.egyenlo) return { ok: false, hasznalt: hasznalt };
      if (f.benne && f.benne.indexOf(ertek) === -1) return { ok: false, hasznalt: hasznalt };
      if (f.nemEgyenlo !== undefined && ertek === f.nemEgyenlo) return { ok: false, hasznalt: hasznalt };
    }
    if (vanHianyzo) return { ok: null, hasznalt: hasznalt, hianyzoMezok: hianyzoMezok };
    return { ok: true, hasznalt: hasznalt };
  }

  // Objektív felnőtt vitál-riasztási pontszám — a sávok és a pontok KIZÁRÓLAG a
  // tudásbázisból jönnek (kb.mewsSavok, forrás: tankönyv o.86 MEWS pontozótáblázat).
  // A motor itt csak ÖSSZEGEZ; egyetlen orvosi küszöbérték sincs beleégetve.
  // A tábla saját megjegyzése írja le, mi és miért marad ki (AVPU, magas SBP-sávok).
  function vitalSav(ertek, savok) {
    for (var i = 0; i < savok.length; i++) {
      var s = savok[i];
      if (s.min != null && ertek < s.min) continue;
      if (s.max != null && ertek > s.max) continue;
      if (s.kisebb != null && !(ertek < s.kisebb)) continue;
      if (s.nagyobb != null && !(ertek > s.nagyobb)) continue;
      return s.pont;
    }
    return 0;
  }
  function objektivVitalPontszam(beteg, kb) {
    var tabla = (kb && kb.mewsSavok && kb.mewsSavok.parameterek) || [];
    var pont = 0;
    for (var i = 0; i < tabla.length; i++) {
      var p = tabla[i];
      var ertek = beteg[p.mezo];
      if (ertek != null) pont += vitalSav(ertek, p.savok || []);
    }
    return pont;
  }

  // Gyermek HR/RR sáv → szint a kb.vitalBands "kiertekeles" logikája szerint:
  //  <b1→1, b1..b2-1→2, b2..b3-1→3, b3..b4→normál(null), b4+1..b5→3, b5+1..b6→2, >b6→1
  function hasznalt0(row, val) { return { eletkor: row.eletkor, ertek: val, savhatarok: [row.b1, row.b2, row.b3, row.b4, row.b5, row.b6] }; }
  function savErtek(band, val) { return (band.param === 'hr' ? 'Pulzus ' : 'Légzésszám ') + val + '/perc'; }
  function savSzint(ertek, row) {
    if (ertek < row.b1) return 1;
    if (ertek < row.b2) return 2;
    if (ertek < row.b3) return 3;
    if (ertek <= row.b4) return null;   // normál (4-5, más módosító dönt)
    if (ertek <= row.b5) return 3;
    if (ertek <= row.b6) return 2;
    return 1;
  }

  function triazsKiertekel(beteg, kb) {
    var trace = [], figyelmeztetesek = [], jeloltek = [];
    var szarmaztatott = {
      gcs: gcsOsszeg(beteg),
      eletkorHonap: eletkorHonapban(beteg),
      gyermek: gyermekE(beteg, kb),
      // Tisztán logikai származtatás (NEM küszöbérték): igaz CSAK akkor, ha a nővér
      // kifejezetten a „krónikus / COPD / ismeretlen alapérték" választ adta. Kitöltetlenül
      // HAMIS — így a szaturációs padlók kitöltetlen mezőnél is tüzelnek (biztonságos alapeset),
      // és csak kimondott krónikus válasznál engednek (tankönyv 31. o.: az ABSZOLÚT szaturáció
      // a nehézlégzés fokának megítélésére csak akut esetben használható).
      o2Kronikus: beteg.o2Akut === 'kronikus',
      objektivVitalPontszam: objektivVitalPontszam(beteg, kb),
    };

    function rogzit(lepes, szabaly, statusz, hasznalt, javasoltSzint, megjegyzes, hianyzoMezok) {
      trace.push({
        lepes: lepes, szabalyId: szabaly.id, nev: szabaly.name,
        feltetelSzoveg: szabaly.condition_text || '',
        statusz: statusz, hasznaltAdatok: hasznalt || {},
        javasoltSzint: javasoltSzint != null ? javasoltSzint : null,
        forras: szabaly.source || [], megjegyzes: megjegyzes || '',
        hianyzoMezok: hianyzoMezok || [],
      });
      if (statusz === 'tuzelt' && javasoltSzint != null) {
        jeloltek.push({ szabalyId: szabaly.id, nev: szabaly.name, szint: javasoltSzint, forras: szabaly.source || [], lepes: lepes });
      }
      if (statusz === 'nincs_adat') {
        figyelmeztetesek.push({ tipus: 'hianyzo_adat', szabalyId: szabaly.id, szoveg: 'Hiányzó adat miatt nem értékelhető: ' + szabaly.name, hianyzoMezok: hianyzoMezok || [] });
      }
    }

    // hatókör-ellenőrzés (applies_to, életkorsáv, panasz-hatókör). Ha nem alkalmazható,
    // rögzít és true-t ad vissza (a hívó továbblép); egyébként false.
    function nemAlkalmazhato(lepes, sz) {
      if (sz.applies_to && sz.applies_to !== 'mind' && szarmaztatott.gyermek != null) {
        if (sz.applies_to === 'gyermek' && !szarmaztatott.gyermek) { rogzit(lepes, sz, 'nem_alkalmazhato', {}, null, 'Csak gyermekre vonatkozik'); return true; }
        if (sz.applies_to === 'felnott' && szarmaztatott.gyermek) { rogzit(lepes, sz, 'nem_alkalmazhato', {}, null, 'Csak felnőttre vonatkozik'); return true; }
      }
      if (sz.korMinHonap != null || sz.korMaxHonap != null) {
        var kh = szarmaztatott.eletkorHonap;
        if (kh == null) { rogzit(lepes, sz, 'nincs_adat', { eletkorHonap: null }, null, 'Életkor nélkül nem értékelhető'); return true; }
        if (sz.korMinHonap != null && kh < sz.korMinHonap) { rogzit(lepes, sz, 'nem_alkalmazhato', { eletkorHonap: kh }, null, 'Életkoron kívül'); return true; }
        if (sz.korMaxHonap != null && kh > sz.korMaxHonap) { rogzit(lepes, sz, 'nem_alkalmazhato', { eletkorHonap: kh }, null, 'Életkoron kívül'); return true; }
      }
      if (sz.csakPanaszok && sz.csakPanaszok.length) {
        if (!beteg.vezetoPanaszId || sz.csakPanaszok.indexOf(beteg.vezetoPanaszId) === -1) {
          rogzit(lepes, sz, 'nem_alkalmazhato', { vezetoPanaszId: beteg.vezetoPanaszId || null }, null, 'Nem ehhez a vezető panaszhoz tartozik');
          return true;
        }
      }
      return false;
    }

    var rulesByGroup = {};
    (kb.rules || []).forEach(function (r) {
      (rulesByGroup[r.group] = rulesByGroup[r.group] || []).push(r);
    });
    var bandsByGroup = {};
    (kb.vitalBands || []).forEach(function (b) {
      (bandsByGroup[b.group] = bandsByGroup[b.group] || []).push(b);
    });

    (kb.stepOrder || []).forEach(function (step) {
      var lepes = step.label;
      // 1) csoport szabályai
      (rulesByGroup[step.group] || []).forEach(function (sz) {
        if (nemAlkalmazhato(lepes, sz)) return;
        if (!sz.condition || !sz.condition.length) {
          // Tisztán panasz-alapú szabály: ha a hatókör a vezető panasz (csakPanaszok)
          // és a szabály szintet ad, a panasz kiválasztása maga a feltétel — tüzel.
          if (sz.csakPanaszok && sz.csakPanaszok.length && sz.level != null) {
            rogzit(lepes, sz, 'tuzelt', { vezetoPanaszId: beteg.vezetoPanaszId }, sz.level, 'A vezető panasz alapján (a forrás e panaszhoz kötött szintje)');
            return;
          }
          rogzit(lepes, sz, 'nem_teljesult', {}, null, 'Nincs gépi feltétel — kézi megítélést igényel' + (sz.level != null ? ' (a forrás szerint MSTR ' + sz.level + ')' : ''));
          return;
        }
        var ki = feltetelKiertekel(sz.condition, beteg, szarmaztatott);
        if (ki.ok === true) rogzit(lepes, sz, 'tuzelt', ki.hasznalt, sz.level);
        else if (ki.ok === false) rogzit(lepes, sz, 'nem_teljesult', ki.hasznalt, null);
        else rogzit(lepes, sz, 'nincs_adat', ki.hasznalt, null, '', ki.hianyzoMezok);
      });
      // 2) csoport vitál-sávtáblái (gyermek HR/RR)
      (bandsByGroup[step.group] || []).forEach(function (band) {
        var szabaly = { id: 'band_' + band.param, name: band.name, condition_text: band.kiertekeles || '', source: band.source || [] };
        if (band.applies_to === 'gyermek' && szarmaztatott.gyermek === false) {
          rogzit(lepes, szabaly, 'nem_alkalmazhato', {}, null, 'Csak gyermekre vonatkozik'); return;
        }
        var kh = szarmaztatott.eletkorHonap, val = beteg[band.param];
        if (kh == null || val == null) {
          rogzit(lepes, szabaly, 'nincs_adat', { eletkorHonap: kh, ertek: val == null ? null : val }, null, 'Az életkor és ' + (band.param === 'hr' ? 'a pulzus' : 'a légzésszám') + ' kell hozzá.'); return;
        }
        var row = null;
        for (var i = 0; i < band.rows.length; i++) {
          if (kh >= band.rows[i].korMinHonap && kh <= band.rows[i].korMaxHonap) { row = band.rows[i]; break; }
        }
        if (!row) { rogzit(lepes, szabaly, 'nem_alkalmazhato', { eletkorHonap: kh }, null, 'Nincs korcsoport a táblában'); return; }
        var lvl = savSzint(val, row);
        // A tábla MÉRVADÓSÁGI korhatára a tudásbázisból jön (mervadoMaxHonap), nem innen:
        // a forrás szerint a gyermekgyógyászati irányelvek 16 éves korig alkalmazhatók, a
        // táblázat 18 éves sora csak a hivatkozott vizsgálat adathatára. E fölött a tábla
        // eredménye NEM ad szintet, de nem is vész el: figyelmeztetésként megjelenik, hogy
        // az ápoló a forrás „bizonytalanság esetén felfelé" elve szerint dönthessen.
        if (band.mervadoMaxHonap != null && kh >= band.mervadoMaxHonap) {
          if (lvl != null) {
            figyelmeztetesek.push({ tipus: 'sav_tanacsado', szabalyId: szabaly.id,
              szoveg: savErtek(band, val) + ': a gyermektáblázat ' + row.eletkor + ' sora szerint ez MSTR ' + lvl + ' lenne. ' +
                'Ennél a betegnél a felnőtt értékek az irányadók. Ha klinikailag indokolt, soroljon súlyosabb szintre.',
              forras: band.source || [] });
          }
          rogzit(lepes, szabaly, 'nem_alkalmazhato', hasznalt0(row, val), null,
            band.mervadoMegjegyzes || 'A gyermek irányelvek 16 éves korig alkalmazhatók');
          return;
        }
        var hasznalt = hasznalt0(row, val);
        if (lvl == null) rogzit(lepes, szabaly, 'tuzelt', hasznalt, null, 'Normál tartomány (' + row.b3 + '-' + row.b4 + '), önmagában nem ad szintet.');
        else rogzit(lepes, szabaly, 'tuzelt', hasznalt, lvl, savErtek(band, val) + ', a gyermektáblázat ' + row.eletkor + ' sora szerint MSTR ' + lvl + '.');
      });
    });

    // ---- végeredmény ----
    var szint = null, dontoSzabalyok = [];
    var ertekelheto = jeloltek.filter(function (j) { return j.szint != null; });
    if (ertekelheto.length) {
      szint = Math.min.apply(null, ertekelheto.map(function (j) { return j.szint; }));
      dontoSzabalyok = ertekelheto.filter(function (j) { return j.szint === szint; });
    } else {
      var panasz = (kb.complaints || []).filter(function (p) { return p.id === beteg.vezetoPanaszId; })[0];
      if (panasz && panasz.defaultLevel != null) {
        szint = panasz.defaultLevel;
        dontoSzabalyok = [{ szabalyId: 'panasz_alapszint', nev: 'Vezető panasz alapszintje: ' + panasz.name, szint: szint, forras: panasz.source || [] }];
        trace.push({ lepes: '1. Kritikus megjelenés / azonnali besorolás', szabalyId: 'panasz_alapszint', nev: 'Vezető panasz alapszintje', feltetelSzoveg: 'Más szabály nem teljesült, a panasz alapszintje érvényes.', statusz: 'tuzelt', hasznaltAdatok: { vezetoPanaszId: beteg.vezetoPanaszId }, javasoltSzint: szint, forras: panasz.source || [], megjegyzes: '' });
      }
    }

    // 4-5. szint őrfeltétel (folyamat_45_vitalis_normal)
    if (szint != null && szint >= 4 && kb.processRules) {
      var guard = (kb.processRules).filter(function (r) { return r.id === 'folyamat_45_vitalis_normal'; })[0];
      var hianyzikVital = trace.some(function (t) { return t.statusz === 'nincs_adat' && /^2/.test(t.lepes); });
      if (guard && hianyzikVital) {
        figyelmeztetesek.push({ tipus: 'orfeltetel', szabalyId: guard.id, szoveg: (guard.condition_text || 'A 4-5. szinthez a vitális paramétereknek normálisnak kell lenniük') + ' — hiányzó vitális adatok mellett ez nem igazolt.', forras: guard.source || [] });
      }
    }

    // KB-vezérelt figyelmeztetések — a feltétel, a szöveg és a forrás mind a
    // tudásbázisból (KB.figyelmeztetoSzabalyok) jön; a motor csak kiértékel.
    // Ezek NEM adnak MSTR-szintet: olyan forrás-intelmeket jelenítenek meg, amelyeket
    // számszerű küszöbbé alakítani a forrás alapján nem lehetne (pl. a gyermekkori
    // vérnyomás késői, megbízhatatlan volta).
    (kb.figyelmeztetoSzabalyok || []).forEach(function (fsz) {
      var k = feltetelKiertekel(fsz.condition || [], beteg, szarmaztatott);
      if (k.ok === true) {
        figyelmeztetesek.push({ tipus: fsz.tipus || 'forras_intelem', szabalyId: fsz.id,
          szoveg: fsz.szoveg, forras: fsz.source || [] });
      }
    });

    // Mely szaturációs padlók függnek az akut/krónikus választól? Azok a szabályok, amelyek
    // „o2Kronikus = hamis” feltétellel élnek, és e betegnél AKUT (kitöltetlen) alapesetben
    // tüzelnének. Ha van ilyen, az „akut vagy krónikus?” kérdés a besorolást még ENYHÍTHETI
    // (tankönyv 31. o.) — a felület ezért nem hagyhatja ki, MSTR 1-nél sem. A lista az
    // akut alapesettel számol, így a már megadott „krónikus” válasz is visszaállítható marad.
    var szAkut = {};
    for (var kx in szarmaztatott) szAkut[kx] = szarmaztatott[kx];
    szAkut.o2Kronikus = false;
    var o2AlapertekFuggo = (kb.rules || []).filter(function (r) {
      if (r.level == null) return false;
      var fugg = (r.condition || []).some(function (c) { return c.mezo === 'o2Kronikus' && c.egyenlo === false; });
      return fugg && feltetelKiertekel(r.condition, beteg, szAkut).ok === true;
    }).map(function (r) { return r.id; });

    return {
      szint: szint, dontoSzabalyok: dontoSzabalyok, jeloltek: jeloltek,
      trace: trace, figyelmeztetesek: figyelmeztetesek, szarmaztatott: szarmaztatott,
      o2AlapertekFuggo: o2AlapertekFuggo,
    };
  }

  var api = { triazsKiertekel: triazsKiertekel, gcsOsszeg: gcsOsszeg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.TriazsMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
