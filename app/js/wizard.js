/*
 * MSTR triázs — kártya-wizard vezérlő.
 * A felület esztétikája/mechanizmusa az mstr_triage_v3 munkából inspirált
 * (panasz-vezérelt flow, nagy tap-targetek, döntési napló), DE a döntést a mi
 * adatvezérelt motorunk (engine.js) hozza a forráshivatkozott tudásbázisból
 * (kb.js). A wizard csak összegyűjti a bemenetet és megjeleníti — a szint és a
 * döntési út a motorból jön, így a transzparencia és a forráshűség megmarad.
 */
(function () {
  'use strict';
  var KB = window.MSTR_KB || {};
  var $ = function (id) { return document.getElementById(id); };
  var el = function (t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

  // ---- Ikonkészlet (letisztult, egységes vonalas SVG — nincs emoji) ----------
  var ICONS = {
    history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-13.7-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 13.7 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    person: '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/>',
    idcard: '<rect x="3" y="5" width="18" height="14" rx="2.2"/><circle cx="8.5" cy="11" r="2"/><path d="M6 15.5a3 3 0 0 1 5 0"/><path d="M14 10h4M14 13.5h4"/>',
    complaint: '<rect x="8.5" y="3" width="7" height="4" rx="1.2"/><path d="M9 5H6.2A1.7 1.7 0 0 0 4.5 6.7v12.6A1.7 1.7 0 0 0 6.2 21h11.6a1.7 1.7 0 0 0 1.7-1.7V6.7A1.7 1.7 0 0 0 17.8 5H15"/>',
    printer: '<path d="M6.5 9V3.5h11V9"/><rect x="4" y="9" width="16" height="7.5" rx="1.6"/><path d="M7 16.5h10V21H7z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a5.5 5.5 0 0 0-3.6 9.6c.6.6.9 1.2 1 2.4h5.2c.1-1.2.4-1.8 1-2.4A5.5 5.5 0 0 0 12 3Z"/>',
    bolt: '<path d="M13 3 5.5 13H11l-1 8 8.5-11H13z"/>',
    shield: '<path d="M12 3.5 5.5 6v5.2c0 4.3 2.8 7.2 6.5 8.6 3.7-1.4 6.5-4.3 6.5-8.6V6z"/>',
    book: '<path d="M12 6.5C12 5 10.5 4 8.5 4S4 5 4 6.5v11C4 16 5.5 15.2 8.5 15.2S12 16 12 17.5"/><path d="M12 6.5C12 5 13.5 4 15.5 4S20 5 20 6.5v11C20 16 18.5 15.2 15.5 15.2S12 16 12 17.5"/>',
    pause: '<rect x="7" y="5" width="3.4" height="14" rx="1.1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1.1"/>',
    warn: '<path d="M10.3 4.2 3.2 16.9A2 2 0 0 0 5 20h14a2 2 0 0 0 1.8-3.1L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4.2M12 17h.01"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M6 6a9 9 0 0 0 0 12M18 6a9 9 0 0 1 0 12"/>',
    utvonal: '<path d="M6 21V7a3 3 0 0 1 3-3h6l3 3-3 3H9"/><circle cx="6" cy="21" r="0.6"/><path d="M6 14v7"/>'
  };
  function ikonSvg(name) {
    var inner = ICONS[name] || '';
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  // ikonos gomb/elem: vezető SVG-ikon + szöveg (a szöveg statikus, nem user-input)
  function elIko(tag, cls, name, txt) {
    var e = el(tag, cls); e.innerHTML = ikonSvg(name) + '<span>' + txt + '</span>'; return e;
  }
  // Beillesztett (nem megbízható) szöveg HTML-be ágyazás előtt — a lelet-import
  // a MedSolution-ból másolt nyers szöveget vesz át, amiben lehet < > & karakter.
  function htmlBiztos(sz) {
    var d = document.createElement('div'); d.textContent = String(sz == null ? '' : sz); return d.innerHTML;
  }
  // A KB idő-szövegei hol tartalmazzák a címkét ("orvosi értékelés 30 percen belül"),
  // hol nem ("azonnal") — így nem lesz belőle "Orvosi értékelés: orvosi értékelés …".
  function cimkezettIdo(cimke, ertek) {
    var v = String(ertek || '').trim();
    if (!v) return cimke + ': —';
    if (v.toLowerCase().indexOf(cimke.toLowerCase()) === 0) return v.charAt(0).toUpperCase() + v.slice(1);
    return cimke + ': ' + v;
  }
  function ikonBtnEl(cls, name) { var b = el('button', cls); b.type = 'button'; b.innerHTML = ikonSvg(name); if (name === 'close') b.setAttribute('aria-label', 'Bezárás'); return b; }

  // ---- MODULOK (triázson túli kiegészítések) ---------------------------------
  // A validálási változatban csak a triázshoz szükséges felület látszik. A többi modul
  // kódja és adata megmarad, itt kapcsolható vissza egyenként (false → true), vagy
  // kipróbáláshoz mindegyik egyszerre a cím végére írt ?teljes=1 kapcsolóval.
  var MODUL = {
    azonositas: false,  // ápoló neve, betegazonosító, vonalkód
    betegut: false,     // betegút, elhelyezés, felvételi alapelvek
    tetra: false,       // TETRA / telefonos riasztás adatlapja
    torlodas: false,    // torlódási nézet, re-triage várólista
    tek: false,         // területi ellátás kereső
    infekcio: false,    // izolációs igény
    ertekleltar: false  // értékleltár-figyelmeztetés zavart betegnél
  };
  if (/[?&]teljes=1(&|$)/.test(window.location.search)) Object.keys(MODUL).forEach(function (k) {
    var resz = { torlodas: 'torlodas', tek: 'tek', betegut: 'betegut', infekcio: 'infekciokontroll' }[k];
    MODUL[k] = !resz || !!KB[resz];   // csak az a modul, amelynek a tudásbázisban van anyaga
  });
  var KEZDO = MODUL.azonositas ? 'azonositas' : 'kritikus';
  // Kikapcsolt modul képernyőjére mutató (pl. korábban mentett) lépés → kezdőlépés.
  function elerhetoLepes(id) {
    if (!id || (id === 'varolista' && !MODUL.torlodas) || MODUL[id] === false) return KEZDO;
    return id;
  }

  // ---- állapot --------------------------------------------------------------
  var S = { step: KEZDO, history: [], beteg: {}, azon: {}, catKey: null, pathLog: [], utolso: null, autoMezo: {}, keziMezo: {}, eset: {} };

  // Derivációk: kemény numerikus paraméterből előre kitöltött módosító (forráshű).
  // A legsúlyosabb nyer, ha több paraméter is ugyanarra a mezőre mutat. Kézzel
  // beállított mezőt (keziMezo) SOHA nem ír felül. Ha a numerikus adat eltűnik,
  // az általa auto-kitöltött mező visszaáll (üres).
  function ertekMap(map, ertek) {
    for (var i = 0; i < map.length; i++) {
      var m = map[i];
      if (m.min != null && ertek < m.min) continue;
      if (m.max != null && ertek > m.max) continue;
      return m.value;
    }
    return null;
  }
  function alkalmazDerivaciok() {
    // 1) célértékek — a kapu-feltétel (gate) DERIVÁCIÓNKÉNT érvényesül, MIELŐTT a
    //    célértékbe kerülne (különben egy kapu nélküli deriváció átvehetné más
    //    deriváció értékét). Ütközéskor a súlyosabb nyer.
    var celErtek = {}; // to -> {value, note, source, from, mode}
    (KB.derivations || []).forEach(function (d) {
      var ertek = S.beteg[d.from];
      if (ertek == null) return;
      if (d.gate && S.beteg[d.gate.field] !== d.gate.equals) return; // kapu nem teljesült
      var val = ertekMap(d.map, ertek);
      if (val == null) return;
      var jelenlegi = celErtek[d.to];
      if (jelenlegi) {
        var sorrend = (KB.derivValueOrder && KB.derivValueOrder[d.to]) || [];
        if (sorrend.indexOf(val) > sorrend.indexOf(jelenlegi.value)) return; // meglévő súlyosabb marad
      }
      celErtek[d.to] = { value: val, note: d.note, source: d.source, from: d.from, mode: d.mode || 'auto' };
    });
    // 2) alkalmazás célonként
    S.javaslat = {}; // to -> {value, note, source} (suggest-mód: NEM tölti ki, csak javasol)
    Object.keys(celErtek).forEach(function (to) {
      var cel = celErtek[to];
      if (cel.mode === 'suggest') {
        if (S.beteg[to] == null && !S.keziMezo[to]) S.javaslat[to] = cel;
      } else { // 'auto'
        if (S.keziMezo[to]) { delete S.autoMezo[to]; }
        else { S.beteg[to] = cel.value; S.autoMezo[to] = cel; }
      }
    });
    // 3) auto-mezők visszavonása, ha a kiváltó adat/kapu megszűnt
    (KB.derivations || []).forEach(function (d) {
      if ((d.mode || 'auto') !== 'auto') return;
      if (!celErtek[d.to] && S.autoMezo[d.to] && !S.keziMezo[d.to]) { delete S.beteg[d.to]; delete S.autoMezo[d.to]; }
    });
  }

  // SZÁMÍTOTT MEZŐK: a bemenetek (klinikai select + numerikus sávok) közül a
  // legsúlyosabbat rendeli a cél-mezőhöz (pl. nehezlegzesFok). A nővér a
  // bemeneteket állítja, a numerikust NEM kell újra megadni. S.szamitott őrzi a
  // provenienciát a kijelzéshez.
  function alkalmazSzamitottak() {
    S.szamitott = {};
    (KB.computedFields || []).forEach(function (cf) {
      var order = cf.order || [];
      var jeloltek = [];
      (cf.inputs || []).forEach(function (inp) {
        var ertek = S.beteg[inp.from];
        if (ertek == null) return;
        if (inp.gate && S.beteg[inp.gate.field] !== inp.gate.equals) return;
        var sev = inp.map ? ertekMap(inp.map, ertek) : ertek; // térkép nélkül a select-érték maga a fokozat
        if (sev == null) return;
        jeloltek.push({ sev: sev, from: inp.from, label: inp.label, ertek: ertek });
      });
      if (jeloltek.length) {
        var best = jeloltek[0];
        jeloltek.forEach(function (j) { if (order.indexOf(j.sev) < order.indexOf(best.sev)) best = j; });
        S.beteg[cf.field] = best.sev;
        S.szamitott[cf.field] = { value: best.sev, jeloltek: jeloltek, best: best, note: cf.note, source: cf.source };
      } else {
        delete S.beteg[cf.field];
      }
    });
  }

  function ertekel() {
    // A szaturáció javítása (95% felett) után az eséshez tartozó, már nem látható válaszok ne maradjanak érvényben.
    if (S.beteg.spo2 == null || S.beteg.spo2 >= 95) ['o2Akut', 'relativO2Eses'].forEach(function (k) { if (S.beteg[k] != null) valaszTorol(k); });
    alkalmazDerivaciok();
    alkalmazSzamitottak();
    S.utolso = TriazsMotor.triazsKiertekel(S.beteg, KB);
    return S.utolso;
  }

  // ---- lépéssorrend (dinamikus) ----------------------------------------------
  var LEPESEK = [
    { id: 'azonositas', cim: 'Azonosítás' },
    { id: 'kritikus', cim: 'Első megtekintés' },
    { id: 'kor', cim: 'Beteg kora' },
    { id: 'panaszKat', cim: 'Vezető panasz' },
    { id: 'vital', cim: 'Vitálparaméterek' },
    { id: 'megfigyeles', cim: 'Légzés · keringés · láz · módosítók' },
    { id: 'fajdalom', cim: 'Fájdalom' },
    { id: 'modosito', cim: 'Panaszhoz tartozó kérdések' },
    { id: 'gyermek', cim: 'Gyermek' },
    { id: 'eredmeny', cim: 'Eredmény' },
  ].filter(function (l) { return MODUL[l.id] !== false; });
  function lepesIndex(id) { for (var i = 0; i < LEPESEK.length; i++) if (LEPESEK[i].id === id) return i; return 0; }

  function kihagyando(id) {
    if (id === 'megfigyeles') return relevansMezok(mezokCsoportban('megfigyeles')).length === 0;
    if (id === 'fajdalom') return !valBe() && !mezoRelevansId('fajdalomPont');
    if (id === 'modosito') return relevansMezok(lathatoModositok()).length === 0;
    if (id === 'gyermek') {
      if (!(S.utolso && S.utolso.szarmaztatott && S.utolso.szarmaztatott.gyermek === true)) return true;
      return relevansMezok(gyermekMezok()).length === 0;
    }
    return false;
  }

  // ---- DINAMIKUS KÉRDÉS-KIHAGYÁS (biztonságos) --------------------------------
  // A triázs a LEGSÚLYOSABB elem szerint sorol (végső szint = a tüzelt szabályok
  // minimuma). Ha már van egy "padló" (pl. min. MSTR 2), akkor egy olyan kérdést,
  // amelynek MINDEN lehetséges kimenete >= a padló (tehát csak enyhébb szintet
  // adhatna), felesleges feltenni — a besorolást nem változtathatja. Amelyik
  // viszont súlyosbíthat (kisebb szám felé), azt továbbra is kérdezzük.
  // SOHA nem hagyunk ki olyan kérdést, ami a szintet csökkenthetné (súlyosbíthatná).
  // Ha egy mező egy SZÁMÍTOTT mező bemenete (pl. legzesiJelek → nehezlegzesFok),
  // örökölje a CÉLMEZŐ szabályai szerinti legjobb szintet — így az indirekt (számított
  // mezőn át ható) kérdés sem maradhat ki tévedésből a dinamikus kihagyáskor.
  function computedCel(fieldId) {
    var cel = null;
    (KB.computedFields || []).forEach(function (cf) {
      (cf.inputs || []).forEach(function (inp) { if (inp.from === fieldId) cel = cf.field; });
    });
    return cel;
  }
  // A mezőre hivatkozó, szintet adó szabályok közül azok, amelyek a beteg panaszára vonatkoznak.
  var _mezoSzabalyai = null;
  function mezoSzabalyai(fieldId) {
    if (!_mezoSzabalyai) {
      _mezoSzabalyai = {};
      (KB.rules || []).forEach(function (r) {
        if (r.level == null) return;
        (r.condition || []).forEach(function (c) {
          var l = _mezoSzabalyai[c.mezo] = _mezoSzabalyai[c.mezo] || [];
          if (l.indexOf(r) < 0) l.push(r);
        });
      });
    }
    return (_mezoSzabalyai[fieldId] || []).filter(function (r) { return !(r.csakPanaszok && r.csakPanaszok.length) || r.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) >= 0; });
  }
  // Egy válasz szintje a színcsíkhoz és a sorrendhez. Az a szabály számít, amelyik a már ismert adatokkal együtt
  // teljesülne. Ha ilyen nincs, a még teljesülhetők közül a legsúlyosabb (lehetoseg = true esetén mindig ez utóbbi).
  // Az első lépésnél sem korra, sem más adatra nem szűr, hogy visszalépéskor a lista ne változzon meg.
  function opcioSuly(fieldId, value, lehetoseg) {
    var elso = fieldId === 'kritikusMegjelenes', gy = elso ? null : ((S.utolso && S.utolso.szarmaztatott) || {}).gyermek;
    var biztos = null, lehet = null;
    [fieldId, computedCel(fieldId)].some(function (k) {
      if (!k) return false;
      mezoSzabalyai(k).forEach(function (r) {
        if ((r.applies_to === 'gyermek' && gy === false) || (r.applies_to === 'felnott' && gy === true)) return;
        if (!r.condition.some(function (c) { return c.mezo === k && c.egyenlo === value; })) return;
        var a = elso ? true : tobbiFeltetel(r, k);
        if (a === false) return;
        if (lehet == null || r.level < lehet) lehet = r.level;
        if (a && (biztos == null || r.level < biztos)) biztos = r.level;
      });
      return lehet != null;
    });
    return lehetoseg || biztos == null ? lehet : biztos;
  }
  // A válaszok sorrendje kérdésenként állandó: a panasztól és attól függ, hogy gyermek-e a beteg, a többi választól nem,
  // különben egy koppintás után helyet cserélnének a gombok, és a megszokott helyen az ellenkező válasz lenne.
  function opcioSorrend(fieldId, value) {
    var elso = fieldId === 'kritikusMegjelenes', gy = ((S.utolso && S.utolso.szarmaztatott) || {}).gyermek, p = S.beteg.vezetoPanaszId, best = null;
    [fieldId, computedCel(fieldId)].some(function (k) {
      if (!k) return false;
      mezoSzabalyai(k).forEach(function (r) {
        if (!elso && ((r.applies_to === 'gyermek' && gy === false) || (r.applies_to === 'felnott' && gy === true))) return;
        if (!elso && p && r.csakPanaszok && r.csakPanaszok.length && r.csakPanaszok.indexOf(p) < 0) return;
        if (r.condition.some(function (c) { return c.mezo === k && c.egyenlo === value; }) && (best == null || r.level < best)) best = r.level;
      });
      return best != null;
    });
    return best == null ? 99 : best;
  }
  // A szabály MÁSIK feltételei a már ismert adatokból: true, ha mind teljesül, false, ha valamelyik biztosan hamis
  // (ilyenkor a szabály ennél a betegnél nem teljesülhet, a kérdést fölösleges feltenni), null, ha még nem tudható.
  function tobbiFeltetel(r, fieldId) {
    var d = (S.utolso && S.utolso.szarmaztatott) || {};
    var kh = d.eletkorHonap, nyitott = false;
    if (kh != null) {
      if (r.korMinHonap != null && kh < r.korMinHonap) return false;
      if (r.korMaxHonap != null && kh > r.korMaxHonap) return false;
    } else if (r.korMinHonap != null || r.korMaxHonap != null) nyitott = true;
    var cafolt = (r.condition || []).some(function (c) {
      if (c.mezo === fieldId) return false;
      var v = Object.prototype.hasOwnProperty.call(d, c.mezo) ? d[c.mezo] : S.beteg[c.mezo];
      if (v == null && c.mezo === 'eletkorEv' && kh != null) v = Math.floor(kh / 12);
      if (v == null) { nyitott = true; return false; }   // nem ismert → nem cáfolt
      if (c.min != null && !(v >= c.min)) return true;
      if (c.max != null && !(v <= c.max)) return true;
      if (c.kisebb != null && !(v < c.kisebb)) return true;
      if (c.nagyobb != null && !(v > c.nagyobb)) return true;
      if (c.egyenlo !== undefined && v !== c.egyenlo) return true;
      if (c.benne && c.benne.indexOf(v) === -1) return true;
      if (c.nemEgyenlo !== undefined && v === c.nemEgyenlo) return true;
      return false;
    });
    return cafolt ? false : nyitott ? null : true;
  }
  function marCafolt(r, fieldId) { return tobbiFeltetel(r, fieldId) === false; }
  function mezoLegjobbSzint(fieldId, _melyseg) {
    var cel = computedCel(fieldId);
    if (cel && cel !== fieldId && (_melyseg || 0) < 3) return mezoLegjobbSzint(cel, (_melyseg || 0) + 1);
    var best = null;
    (KB.rules || []).forEach(function (r) {
      if (r.level == null) return;
      var hasznalja = (r.condition || []).some(function (c) { return c.mezo === fieldId; });
      if (!hasznalja) return;
      // hatókör-szűrés: alkalmazható-e erre a betegre / panaszra
      if (r.applies_to === 'gyermek' && !(S.utolso && S.utolso.szarmaztatott.gyermek === true)) return;
      if (r.applies_to === 'felnott' && (S.utolso && S.utolso.szarmaztatott.gyermek === true)) return;
      if (r.csakPanaszok && r.csakPanaszok.length) {
        if (!S.beteg.vezetoPanaszId || r.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) === -1) return;
      }
      if (marCafolt(r, fieldId)) return;   // egyéb feltétele a már ismert adatból hamis
      if (best == null || r.level < best) best = r.level;
    });
    return best; // null = nincs szintet adó szabály ehhez a mezőhöz
  }
  // A láz kérdései csak mért, kóros testhőnél számítanak a szintbe, különben a válasz hatástalan lenne. 16 éves kortól a felnőtt kérdés szól.
  var LAZ_KERDES = { lazKullem: 1, gyermekKullem: 1, immunszupprimalt: 1 };
  function lazKerdesIllik(id) {
    var t = S.beteg.temp, kh = ((S.utolso && S.utolso.szarmaztatott) || {}).eletkorHonap, felnott = kh == null || kh >= 192;
    if (t == null) return false;
    if (id === 'gyermekKullem') return !felnott && kh >= 3 && t > 38.5;
    if (id === 'lazKullem') return felnott && (t >= 38 || t < 36);
    return (!felnott || S.beteg[id] != null) && (t > 38 || (felnott && t === 38) || t < 36);
  }
  function mezoRelevansId(fieldId) {
    if (LAZ_KERDES[fieldId] && !lazKerdesIllik(fieldId)) return false;
    // Előre kitöltött (derivált), még meg nem erősített mezőt MINDIG mutatunk,
    // hogy a felhasználó ellenőrizhesse — akkor is, ha a padló miatt egyébként
    // kihagynánk (pl. az O₂ alapján súlyosnak jelölt nehézlégzés adta a padlót).
    if (S.keziMezo[fieldId]) return true;                                     // amit a nővér már megadott, MINDIG átállítható (reverzibilis)
    if (S.autoMezo[fieldId] && !S.keziMezo[fieldId]) return true;
    if ((S.javaslat || {})[fieldId] && S.beteg[fieldId] == null) return true; // van rá numerikus alapú javaslat → mutassuk
    // Az akut/krónikus szaturáció-kérdés ENYHÍTHET is (krónikus/COPD alapértéknél a szaturációs
    // padló nem érvényes, tankönyv 31. o.) — ezért amíg valamely szaturációs padló ettől függ,
    // a kérdés (és a saját alapértékhez mért esés) releváns, a lépés nem maradhat ki.
    if ((fieldId === 'o2Akut' || fieldId === 'relativO2Eses') && o2AlapertekDonthet()) return true;
    var padlo = S.utolso ? S.utolso.szint : null;
    if (padlo == null) return true;                 // nincs még szint → mindent kérdezünk
    var best = mezoLegjobbSzint(fieldId);
    if (best == null) return false;                 // nem tud szintet adni → nem befolyásol
    return best < padlo;                            // csak ha súlyosbíthat (kisebb szám)
  }
  function o2AlapertekDonthet() {
    return !!(S.utolso && S.utolso.o2AlapertekFuggo && S.utolso.o2AlapertekFuggo.length);
  }
  // Igaz, ha a mostani MSTR 1-et KIZÁRÓLAG olyan szaturációs padló adja, amelyet egy
  // „krónikus / COPD” válasz feloldana, és a kérdés még nincs megválaszolva.
  function mstr1CsakSzaturaciobol() {
    var er = S.utolso;
    if (!er || er.szint !== 1 || S.beteg.o2Akut || !o2AlapertekDonthet()) return false;
    return (er.dontoSzabalyok || []).every(function (d) { return er.o2AlapertekFuggo.indexOf(d.szabalyId) !== -1; });
  }
  function mezoRelevans(f) { return mezoRelevansId(f.id); }
  function relevansMezok(lista) { return lista.filter(mezoRelevans); }

  // Hány releváns-hatókörű kérdést hagytunk ki a padló miatt (átláthatósághoz).
  function kihagyottKerdesek() {
    var padlo = S.utolso ? S.utolso.szint : null;
    if (padlo == null) return 0;
    var jeloltek = mezokCsoportban('megfigyeles').concat(lathatoModositok());
    jeloltek.push({ id: 'fajdalomPont' });
    if (S.utolso.szarmaztatott.gyermek === true) jeloltek = jeloltek.concat(gyermekMezok());
    var db = 0;
    jeloltek.forEach(function (f) {
      if (S.beteg[f.id] != null) return;                  // megválaszolt kérdés nem kihagyott
      var best = mezoLegjobbSzint(f.id);
      if (best != null && best >= padlo) db++;
    });
    return db;
  }
  function kovetkezo(id, irany) {
    var i = lepesIndex(id);
    do { i += irany; } while (i > 0 && i < LEPESEK.length - 1 && kihagyando(LEPESEK[i].id));
    return LEPESEK[Math.max(0, Math.min(LEPESEK.length - 1, i))].id;
  }

  // ---- mezőválogatás a KB-ból -------------------------------------------------
  // "Hasznos" mező: valamely szabály feltétele hivatkozik rá, VAGY egy számított
  // mező bemenete/kapuja. A sehol nem használt (holt) mezőket nem kérdezzük.
  var _hasznosCache = null;
  function hasznosMezok() {
    if (_hasznosCache) return _hasznosCache;
    var s = {};
    (KB.rules || []).forEach(function (r) { (r.condition || []).forEach(function (c) { s[c.mezo] = true; }); });
    (KB.computedFields || []).forEach(function (cf) {
      s[cf.field] = true;
      (cf.inputs || []).forEach(function (inp) { s[inp.from] = true; if (inp.gate) s[inp.gate.field] = true; });
    });
    (KB.derivations || []).forEach(function (d) {   // deriváció kapuja/célja is "hasznos"
      if (d.gate) s[d.gate.field] = true;
      if (d.to) s[d.to] = true;
    });
    _hasznosCache = s; return s;
  }
  function mezoHasznos(f) { return !!hasznosMezok()[f.id]; }

  function mezokCsoportban(group) {
    return (KB.inputFields || []).filter(function (f) {
      if (f.id === 'kritikusMegjelenes') return false;
      if (f.computed) return false;                 // számított mező — nem kérdés
      if (f.pediatricOnly) return false;
      if (f.csakPanaszok) return false;
      if (f.id === 'fajdalomLokalizacio' || f.id === 'fajdalomJelleg' || f.id === 'fajdalomPont') return false;
      if (!mezoHasznos(f)) return false;            // holt mező — nem kérdezzük
      return f.group === group;
    });
  }
  function lathatoModositok() {
    return (KB.inputFields || []).filter(function (f) {
      if (f.pediatricOnly) return false;
      if (!f.csakPanaszok) return false;
      return S.beteg.vezetoPanaszId && f.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) !== -1;
    });
  }
  function gyermekMezok() {
    return (KB.inputFields || []).filter(function (f) {
      if (!f.pediatricOnly) return false;
      // Panasz-hatókör: a lathatoModositok()-kal AZONOS szűrés. Enélkül a panaszhoz
      // kötött gyermek-kérdések minden gyermek-panasznál előjöttek (pl. a csecsemő-
      // köhögés kérdése bokasérülésnél is), és a válaszuk téves eszkalációt adott.
      if (f.csakPanaszok && f.csakPanaszok.length) {
        return !!S.beteg.vezetoPanaszId && f.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) !== -1;
      }
      return !korhozNemIllik(f);
    });
  }
  // Csecsemőkérdés nagyobb gyermeknél: nem jelenik meg, és a korábbi válasza sem számít tovább (elavultValaszokTorlese).
  function korhozNemIllik(f) {
    var kh = S.utolso && S.utolso.szarmaztatott ? S.utolso.szarmaztatott.eletkorHonap : null;
    return kh != null && ((f.korMaxHonap != null && kh > f.korMaxHonap) || (f.korMinHonap != null && kh < f.korMinHonap)) && !kotelezoKerdes(f);
  }
  // Az a kérdés, amely nélkül ennél a panasznál a szint félrevezető lenne.
  function kotelezoKerdes(f) { return !!(f.kotelezoPanaszok && f.kotelezoPanaszok.indexOf(S.beteg.vezetoPanaszId) >= 0); }

  // ---- navigáció --------------------------------------------------------------
  var lepesValtasIdeje = -1000, utolsoKatt = null;   // a dupla kattintás második fele ne válasszon semmit (billentyuk)
  function ora() { return window.performance && performance.now ? performance.now() : Date.now(); }   // a rendszeróra átállítása nem zavarja
  // A kattintás tényleges ideje, mert lassú gépen a feldolgozása késhet.
  function esemenyIdo(e) { return e.timeStamp > 0 && e.timeStamp < 1e12 ? e.timeStamp : ora(); }
  function lepesre(id) {
    S.step = id; render(); lepesValtasIdeje = ora(); window.scrollTo({ top: 0, behavior: 'smooth' });
    // Billentyűzettel és képernyőolvasóval is az új lépés elején legyünk.
    var cim = $('fo').querySelector('.card-title'), a = document.activeElement;
    if (cim && (!a || a === document.body)) { cim.tabIndex = -1; cim.focus({ preventScroll: true }); }
  }
  function megy(id) { if (id === 'eredmeny') { S.eset.vegTs = most(); elavultValaszokTorlese(); } S.history.push(S.step); lepesre(id); }
  function vissza() { if (S.history.length) lepesre(S.history.pop()); }
  function ujra() {
    S = { step: KEZDO, history: [], beteg: {}, azon: {}, catKey: null, pathLog: [], utolso: null, autoMezo: {}, keziMezo: {}, eset: {} };
    aktivTorol(); ertekel(); render(); lepesValtasIdeje = ora();
    if (valBe() && $('val-sorszam')) $('val-sorszam').focus({ preventScroll: true });
  }

  // ---- PERZISZTÁLÁS + BETEG-PARKOLÁS (localStorage) ---------------------------
  // Adatvesztés-védelem (lapfrissítés/összeomlás) + párhuzamos függő betegek.
  var STORE_AKTIV = 'mstr_aktiv_v1', STORE_PARK = 'mstr_parkolt_v1';
  // A Tudástár csak átmeneti nézet: mentéskor, félretételkor és lezáráskor az a lépés számít, ahonnan megnyitották.
  function valodiLepes() { return S.step === 'tudastar' ? (S.tudastarElozoStep || KEZDO) : S.step; }
  function sMentheto() {
    // A beillesztett lelet nyers szövege nevet és TAJ-számot is tartalmazhat, ezért nem mentjük.
    // A tetra és a betegut is IDE tartozik: a TETRA-lapot élő rádiós riasztás közben töltik,
    // a betegút-checklistet pedig a triázs után — mindkettő elveszett lapfrissítéskor, és
    // beteg-parkoláskor sem ment a beteggel. (A history csak összefoglalót tárol, azt nem érinti.)
    return { step: valodiLepes(), beteg: S.beteg, azon: S.azon, catKey: S.catKey, pathLog: S.pathLog, keziMezo: S.keziMezo, autoMezo: S.autoMezo, panaszKereso: S.panaszKereso, leletRaw: '', leletMsg: S.leletMsg, leletErtekek: S.leletErtekek, tetra: S.tetra, betegut: S.betegut, eset: S.eset, feltett: S.feltett, hibasSzam: S.hibasSzam };
  }
  // Megszűnt válaszértékek átírása tárolt felvétel visszatöltésekor. 2026-10-18 és 19 között élt a stroke-időablak
  // SE SOK házszabály három finomabb válasza; visszavonásuk után mindhárom a forrás szerinti „több mint 4,5 óra,
  // vagy a tünetek megszűntek” válasznak felel meg (jegyzet 154. o.).
  var ENUM_ATIRAS = { strokeTunetKezdet: { negy_es_fel_kilenc_ora: 'tul_negy_es_fel_oran_vagy_megszunt',
    kilenc_huszonnegy_ora: 'tul_negy_es_fel_oran_vagy_megszunt', tia_24_oran_belul: 'tul_negy_es_fel_oran_vagy_megszunt' } };
  function enumAtir(beteg) {
    Object.keys(ENUM_ATIRAS).forEach(function (m) {
      if (beteg && ENUM_ATIRAS[m][beteg[m]]) beteg[m] = ENUM_ATIRAS[m][beteg[m]];
    });
    return beteg;
  }
  function sVisszaallit(o) {
    enumAtir(o.beteg);
    S = { step: elerhetoLepes(o.step), history: [], beteg: o.beteg || {}, azon: o.azon || {}, catKey: o.catKey || null, pathLog: o.pathLog || [], utolso: null, autoMezo: o.autoMezo || {}, keziMezo: o.keziMezo || {}, panaszKereso: o.panaszKereso || '', leletRaw: '', leletMsg: o.leletMsg || '', leletErtekek: o.leletErtekek || {}, tetra: o.tetra || {}, betegut: o.betegut || {}, eset: o.eset || {}, hibasSzam: o.hibasSzam || {}, feltett: o.feltett || {} };
    ertekel(); elavultValaszokTorlese();
    // Visszatöltés után is lehessen visszalépni és javítani (életkor, panasz).
    for (var i = 0; i < lepesIndex(S.step); i++) if (!kihagyando(LEPESEK[i].id)) S.history.push(LEPESEK[i].id);
  }
  function perzisztal() { try { localStorage.setItem(STORE_AKTIV, JSON.stringify(idobelyeggel(sMentheto()))); } catch (e) {} }
  function aktivTorol() { try { localStorage.removeItem(STORE_AKTIV); } catch (e) {} }
  function vanErdemiKitoltes() {
    // A TETRA-lap is érdemi tartalom: élő rádiós riasztás közben töltik, és eddig az
    // "Új beteg" gomb megerősítés és parkolás nélkül eldobta (betegbiztonsági lektor).
    var vanTetra = S.tetra && Object.keys(S.tetra).some(function (k) {
      var v = S.tetra[k]; return v !== '' && v != null && v !== false;
    });
    return (S.beteg && Object.keys(S.beteg).length > 0) || (S.azon && S.azon.raw) || !!S.beteg.vezetoPanaszId || vanTetra;
  }
  function tombOlvas(kulcs) { var a = JSON.parse(localStorage.getItem(kulcs) || '[]'); return Array.isArray(a) ? a.filter(Boolean) : []; }
  function parkoltak() { try { return tombOlvas(STORE_PARK); } catch (e) { return []; } }
  var tarhelyTele = false;   // az utolsó eltevés nem sikerült
  var TELE_KERDES = 'Betelt a tárhely, ezért a képernyőn lévő beteg nem tehető el. Így is továbblép? Az adatai elvesznek.';
  function parkoltakMent(arr) { try { localStorage.setItem(STORE_PARK, JSON.stringify(arr)); tarhelyTele = false; } catch (e) { tarhelyTele = true; } return !tarhelyTele; }
  function ujId() { return 'p' + Date.now() + Math.floor(Math.random() * 1000); }
  // Gyors (pontos kor nélküli) felnőtt kor-kategóriák. Az 'ev' belső helyettesítő érték, SOHA nem jelenik meg.
  // 76 > 75, így a 75 év feletti lázas beteg MSTR 2 szabálya (esc_idos_lazas_immunszupprimalt) tüzel;
  // 45 minden felnőtt küszöb (≥16, <18, >75) szempontjából a 18–75 éves sávba esik.
  var KOR_KATOK = {
    'Felnőtt': { ev: 45, gomb: '18–75 év', al: 'pontos kor nélkül', felirat: 'Felnőtt (18–75 év)' },
    'Idős75': { ev: 76, gomb: '75 év felett', al: 'pontos kor nélkül', felirat: '75 év feletti' }
  };
  function korKatFelirat(k) { return KOR_KATOK[k] ? KOR_KATOK[k].felirat : k; }
  function betegCimke() {
    if (S.azon && (S.azon.nev || S.azon.id)) return S.azon.nev || S.azon.id;
    var p = (KB.complaints || []).filter(function (x) { return x.id === S.beteg.vezetoPanaszId; })[0];
    if (p) {
      var kor = S.beteg.korKat ? korKatFelirat(S.beteg.korKat) : S.beteg.eletkorEv != null ? S.beteg.eletkorEv + ' év' : S.beteg.eletkorHonap != null ? S.beteg.eletkorHonap + ' hónap' : '';
      return p.name + (kor ? ' · ' + kor : '');
    }
    if (S.beteg.korKat) return korKatFelirat(S.beteg.korKat) + ' beteg';   // pl. "75 év feletti beteg" — a szám csak belső helyettesítő érték
    if (S.beteg.eletkorEv != null) return S.beteg.eletkorEv + ' éves beteg';
    return 'Névtelen beteg';
  }
  function valCimke() { return valBe() && S.eset.sorszam ? S.eset.sorszam + '. lap · ' : ''; }
  function parkol() {
    if (!vanErdemiKitoltes()) return false;
    var arr = parkoltak();
    arr.push({ id: ujId(), mentveTs: Date.now(), cimke: valCimke() + betegCimke(), lepesCim: (LEPESEK[lepesIndex(valodiLepes())] || {}).cim || '', szint: (S.utolso && S.utolso.szint) || null, S: sMentheto() });
    return parkoltakMent(arr);
  }
  function parkoltBetolt(id) {
    var arr = parkoltak(), idx = -1;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) { idx = i; break; }
    if (idx < 0 || !valElhagyhato()) return;
    var cel = arr[idx]; arr.splice(idx, 1);
    // a képernyőn lévő, kész beteg az Előzményekbe kerül, a félkész a félbehagyottak közé
    if (!archival() && !valLezart() && vanErdemiKitoltes()) arr.push({ id: ujId(), mentveTs: Date.now(), cimke: valCimke() + betegCimke(), lepesCim: (LEPESEK[lepesIndex(valodiLepes())] || {}).cim || '', szint: (S.utolso && S.utolso.szint) || null, S: sMentheto() });
    if (!parkoltakMent(arr) && !confirm(TELE_KERDES)) return;
    sVisszaallit(cel.S); render();
  }
  function parkoltTorol(id) {
    var arr = parkoltak().filter(function (x) { return x.id !== id; });
    parkoltakMent(arr); render();
  }

  // ---- ADATMEGŐRZÉS: automatikus lejárat + átlátható törlés ---------------------
  // A készüléken tárolt betegadat (név, KBA, életkor, panasz, vitálértékek) eddig
  // KORLÁTLAN ideig megmaradt: lapfrissítés, böngészőzárás és a tablet újraindítása
  // után is. A mentés célja a munkavédelem (a félbehagyott felvétel ne vesszen el),
  // ezért kikapcsolni nem lehet — de a megőrzésnek van funkcionális határa: a műszak.
  // MEGOLDÁS: minden betegadatot tartalmazó rekord időbélyeget kap, és a megőrzési
  // időn túli rekordok betöltéskor automatikusan törlődnek. A törlés SOSEM csendes:
  // az ápoló értesítést kap róla, és bármikor meg tudja nézni és törölni az egészet.
  var MEGORZES_ORA = 12;                       // egy műszak + átadás
  // Néma visszatöltés csak eddig: ennél régebbi felvételnél a felület MEGKÉRDEZI, hogy
  // folytatja-e. Ok: egy órákkal korábbi beteg neve és vitálértékei egyébként úgy
  // jelennének meg, mintha épp most vették volna fel őket — ez rosszabb, mint az
  // adatvesztés. A 2 óra TISZTÁN ÜZEMELTETÉSI döntés: a forrás megőrzési időt sehol
  // nem ad meg, és ezt a számot SEMMILYEN forráshely nem támasztja alá. (Korábban itt
  // egy forrásra hivatkozó indoklás állt — az MSTR 5 120 perces újraértékelési időköze —,
  // de az állítás, hogy ez a rendszer leghosszabb klinikai időköze, tényszerűen hamis:
  // él 12 órás és 2 órás klinikai időablak is a másodlagos módosítók között.)
  var NEMA_VISSZATOLTES_ORA = 2;
  // A torlódási nézet „régóta bekapcsolva" emlékeztetőjének küszöbe. SZÁNDÉKOSAN külön
  // konstans a megőrzési időtől, még ha most azonos is az értékük: két különböző dologról
  // van szó, és nem szerencsés, hogy ugyanabban a percben kérdezzen rá az érvényességre,
  // amikor a leghosszabban váró beteg lekerül a listáról.
  var TORLODAS_EMLEKEZTETO_ORA = 12;
  var MEGORZES_MS = MEGORZES_ORA * 60 * 60 * 1000;
  var STORE_TISZTITVA = 'mstr_utolso_tisztitas_v1';
  var lejartJelentes = null;                   // {kulcsok: [...], db: n} — egyszer megjelenítendő

  function most() { return Date.now(); }
  // Az ujId() a Date.now()-ot ágyazza be ("p" + 13 számjegy), ezért a korábbi buildben
  // írt, mentveTs nélküli rekordok kora pontosan visszafejthető. Enélkül a frissítés
  // utáni ELSŐ megnyitás minden régi rekordot lejártnak hinne és eldobna.
  function tsAzonositobol(id) { var m = /^p(\d{13})/.exec(String(id || '')); return m ? +m[1] : null; }
  // Egy rekord kora: a saját időbélyege, bármelyik néven szerepel is. A várólista
  // 'erkezes' néven tárolja — ez a mező kimaradt, és emiatt a takarítás MINDEN
  // várólistás beteget azonnal törölt, köztük esetleg MSTR 1-2 szintűeket is.
  function rekordTs(x) {
    if (!x) return null;
    // A LEGFRISSEBB időbélyeg számít, nem az első megtalált. A várólistán az `erkezes`
    // az érkezés, az `utolso` viszont az utolsó újraértékelés ideje — ha az érkezésből
    // számolnánk, egy 13 órája bent lévő, de 5 perce re-triázsolt (tehát nagyon is élő)
    // beteg lejártnak minősülne és eltűnne a listáról.
    // A mezőnév-lánc SZÁNDÉKOS visszafelé-kompatibilitás a korábbi buildek rekordjaihoz —
    // ne legyen „kitisztítva". A tsAzonositobol() az ujId()-be ágyazott Date.now()-ot olvassa.
    var jeloltek = [x.utolso, x.mentveTs, x.ts, x.erkezes, x.felvettTs, tsAzonositobol(x.id)];
    var max = 0;
    for (var i = 0; i < jeloltek.length; i++) { var v = +jeloltek[i]; if (v > max) max = v; }
    return max || null;
  }
  function idobelyeggel(o) { o = o || {}; o.mentveTs = most(); return o; }
  function lejart(ts) { return ts == null || (most() - ts) > MEGORZES_MS; }

  // Betöltéskor egyszer lefut: minden betegadatot tartalmazó tárolót megtisztít.
  // A jelenleg NYITOTT felvételt is csak akkor dobja el, ha az időbélyege lejárt —
  // a kéz alatt lévő munka soha nem tűnhet el.
  function lejartAdatTisztitas() {
    var torolt = [], db = 0;
    function biztos(fn) { try { return fn(); } catch (e) { return null; } }
    // 0) a korábbi verziók a beillesztett lelet szövegét is mentették, abban név és TAJ-szám is lehet
    biztos(function () {
      var o = JSON.parse(localStorage.getItem(STORE_AKTIV) || 'null');
      if (o && o.leletRaw) { o.leletRaw = ''; localStorage.setItem(STORE_AKTIV, JSON.stringify(o)); }
    });
    biztos(function () {
      var a = JSON.parse(localStorage.getItem(STORE_PARK) || '[]'), volt = false;
      a.forEach(function (x) { if (x && x.S && x.S.leletRaw) { x.S.leletRaw = ''; volt = true; } });
      if (volt) localStorage.setItem(STORE_PARK, JSON.stringify(a));
    });
    // 1) folyamatban lévő felvétel
    biztos(function () {
      var raw = localStorage.getItem(STORE_AKTIV); if (!raw) return;
      var o = JSON.parse(raw);
      // Ha a rekordnak NINCS levezethető időbélyege (a frissítés ELŐTTI build mentette, és
      // az aktív felvételnek azonosítója sincs, amiből a kor visszafejthető lenne), akkor
      // MEGTARTJUK: egy folyamatban lévő felvételt nem szabad eldobni pusztán azért, mert
      // nem tudjuk, mikor kezdték. A következő mentés már időbélyeget ad neki.
      var oTs = rekordTs(o);
      // Számozott validálási lap nem évül el, az üres kezdőállapot törlése pedig nem adatvesztés.
      if (oTs != null && lejart(oTs) && !(o.eset && o.eset.sorszam)) {
        localStorage.removeItem(STORE_AKTIV);
        if (Object.keys(o.beteg || {}).length) { torolt.push('félbehagyott felvétel'); db++; }
      }
    });
    // 2) parkolt (félbehagyott) betegek
    biztos(function () {
      var a = JSON.parse(localStorage.getItem(STORE_PARK) || '[]');
      var maradt = a.filter(function (x) { return !lejart(rekordTs(x)) || !!(x.S && x.S.eset && x.S.eset.sorszam); });
      if (maradt.length !== a.length) { db += a.length - maradt.length; torolt.push('félbehagyott felvétel'); localStorage.setItem(STORE_PARK, JSON.stringify(maradt)); }
    });
    // 3) lezárt betegek előzménylistája
    biztos(function () {
      var a = JSON.parse(localStorage.getItem(STORE_HISTORY) || '[]');
      var maradt = a.filter(function (x) { return !lejart(rekordTs(x)); });
      if (maradt.length !== a.length) { db += a.length - maradt.length; torolt.push('lezárt beteg az előzményekben'); localStorage.setItem(STORE_HISTORY, JSON.stringify(maradt)); }
    });
    // 4) torlódási várólista — SZÁNDÉKOSAN NEM TÖRLÜNK.
    //    A megőrzési idő a többi tárolóra adatvédelmi szabály, itt viszont épp azokat a
    //    betegeket törölné, akiket 12 óránál régebben nem re-triázsoltak — tehát akiket a
    //    legnagyobb eséllyel elfelejtettek, MSTR 2-est is. A várólista aktív munkalista:
    //    innen a beteget az ápoló veszi le („Ágyra került”). A régi bejegyzést ezért
    //    MEGJELÖLJÜK és feltűnően kiírjuk, nem tüntetjük el. (Adverzáriális lektor, 2026-09-18.)
    biztos(function () {
      var a = JSON.parse(localStorage.getItem(STORE_VARO) || '[]');
      var valt = false;
      a.forEach(function (x) {
        var elavult = lejart(rekordTs(x));
        if (!!x.elavult !== elavult) { x.elavult = elavult; valt = true; }
      });
      if (valt) localStorage.setItem(STORE_VARO, JSON.stringify(a));
    });
    // 5) az aktív ápoló neve is műszakhoz kötött — a SAJÁT időbélyege alapján
    biztos(function () {
      var raw = localStorage.getItem(STORE_STAFF_AKTIV); if (!raw) return;
      if (raw.charAt(0) !== '{') {
        // A frissítés ELŐTTI build csak a nevet tárolta, időbélyeg nélkül. Ezt nem
        // töröljük (nem tudjuk, mikor rögzítették), hanem átírjuk az új formátumra
        // mostani időbélyeggel — innentől a saját órája szerint jár le.
        staffAktivMent(raw); return;
      }
      var ts = (JSON.parse(raw) || {}).ts;
      if (ts != null && lejart(ts)) { localStorage.removeItem(STORE_STAFF_AKTIV); torolt.push('aktív ápoló neve'); db++; }
    });
    biztos(function () { localStorage.setItem(STORE_TISZTITVA, String(most())); });
    if (db > 0) lejartJelentes = { db: db, mik: torolt.filter(function (x, i) { return torolt.indexOf(x) === i; }) };
  }

  // Leltár a felhasználónak: mi van most a készüléken tárolva.
  function adatLeltar() {
    function n(kulcs, fallback) { try { var v = JSON.parse(localStorage.getItem(kulcs) || fallback); return v; } catch (e) { return JSON.parse(fallback); } }
    var akt = null; try { akt = JSON.parse(localStorage.getItem(STORE_AKTIV) || 'null'); } catch (e) {}
    return [
      { cimke: 'Folyamatban lévő felvétel', db: akt ? 1 : 0, szemelyes: true, ts: akt && akt.mentveTs },
      { cimke: 'Félbehagyott felvételek', db: parkoltak().length, szemelyes: true },
      { cimke: 'Lezárt betegek az Előzményekben', db: n(STORE_HISTORY, '[]').length, szemelyes: true },
      { cimke: 'Validálási esetek (maguktól nem törlődnek)', db: valEsetek().length, szemelyes: true },
      MODUL.torlodas && { cimke: 'Torlódási várólista', db: n(STORE_VARO, '[]').length, szemelyes: true },
      MODUL.azonositas && { cimke: 'Korábbi ápolónevek (gyorsválasztó)', db: n(STORE_STAFF, '[]').length, szemelyes: false },
      // A torlódási állapot az ELRENDELŐ ORVOS nevét is tárolja — ez személyes adat,
      // ezért a leltárban is látszik. Automatikus lejárata szándékosan NINCS: az
      // eljárásrend a műszakvezető orvos döntéséig hatályban marad, és egy csendes
      // lejárat azt a látszatot keltené, hogy visszaálltunk normál üzemre.
      MODUL.torlodas && { cimke: 'Torlódási nézet (elrendelő orvos neve)', db: torlodas() ? 1 : 0, szemelyes: true }
    ].filter(Boolean);
  }

  // Mindent töröl, ami beteg- vagy személyazonosító adat. A pilot-tájékoztató
  // elfogadását és a torlódási nézet állapotát szándékosan MEGHAGYJA: ezek nem
  // személyes adatok, és a törlésük csak zavart okozna a műszak közepén.
  function osszesAdatTorles() {
    // A torlódási nézet (STORE_TORL) SZÁNDÉKOSAN nem szerepel: az eljárásrend hatályát
    // a műszakvezető orvos rendeli el és szünteti meg, nem egy adattörlő gomb. A benne
    // tárolt orvosnév a leltárban látszik, és a torlódási nézet kikapcsolásával törlődik.
    [STORE_AKTIV, STORE_PARK, STORE_HISTORY, STORE_VARO, STORE_STAFF, STORE_STAFF_AKTIV, STORE_VAL_ESET, STORE_VAL_SERULT].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    // Kikapcsolt torlódási modulnál a nézet a felületről nem szüntethető meg, ezért itt törlődik.
    if (!MODUL.torlodas) torlodasMent(null);
  }

  // ---- ELŐZMÉNYEK (befejezett triázsok) + ÁPOLÓ-lista ------------------------
  var STORE_HISTORY = 'mstr_history_v1', STORE_STAFF = 'mstr_staff_v1';
  function elozmenyek() { try { return tombOlvas(STORE_HISTORY); } catch (e) { return []; } }
  function elozmenyekMent(a) { try { localStorage.setItem(STORE_HISTORY, JSON.stringify(a.slice(0, 300))); tarhelyTele = false; } catch (e) { tarhelyTele = true; } }
  function panaszNeve() { var p = (KB.complaints || []).filter(function (x) { return x.id === S.beteg.vezetoPanaszId; })[0]; return p ? p.name : ''; }
  function archival(ts) {
    if (valodiLepes() !== 'eredmeny' || !(S.utolso && S.utolso.szint != null)) return false;
    if (valBe()) return true;   // a validálási eset a saját listájában van
    var a = elozmenyek();
    a.unshift({ ts: ts || Date.now(), cimke: betegCimke(), szint: S.utolso.szint, panasz: panaszNeve(), staff: (S.azon && S.azon.staff) || '', azonId: (S.azon && S.azon.id) || '' });
    elozmenyekMent(a); return true;
  }
  function staffLista() { try { return JSON.parse(localStorage.getItem(STORE_STAFF) || '[]'); } catch (e) { return []; } }
  function staffMent(nev) { nev = (nev || '').trim(); if (!nev) return; var a = staffLista().filter(function (x) { return x !== nev; }); a.unshift(nev); try { localStorage.setItem(STORE_STAFF, JSON.stringify(a.slice(0, 8))); } catch (e) {} staffAktivMent(nev); }
  // Aktív (aktuális műszakos) ápoló: az új beteg felvételekor előre kitöltve, megerősíthető/módosítható/törölhető.
  var STORE_STAFF_AKTIV = 'mstr_staff_aktiv_v1';
  function staffAktiv() {
    try {
      var raw = localStorage.getItem(STORE_STAFF_AKTIV); if (!raw) return '';
      if (raw.charAt(0) !== '{') return raw;                 // régi build: csak a név
      var o = JSON.parse(raw);
      if (lejart(o && o.ts)) { localStorage.removeItem(STORE_STAFF_AKTIV); return ''; }
      return o.nev || '';
    } catch (e) { return ''; }
  }
  // Az ápoló neve a SAJÁT rögzítési idejével együtt tárolódik, hogy a megőrzési idő
  // valóban rá vonatkozzon (korábban a takarítás idejéhez volt kötve, ezért forgalmas
  // tableten gyakorlatilag soha nem járt le, és új műszakban rossz nevet töltött elő).
  function staffAktivMent(nev) {
    try { if (nev) localStorage.setItem(STORE_STAFF_AKTIV, JSON.stringify({ nev: nev, ts: Date.now() })); } catch (e) {}
  }
  function staffAktivTorol() { try { localStorage.removeItem(STORE_STAFF_AKTIV); } catch (e) {} }

  // ---- Pilot/teszt figyelmeztető kapu (első betöltéskor, amíg el nem fogadja) ------
  // Csak a gombbal zárható (háttérre kattintás szándékosan nem dobja el).
  var STORE_DISCLAIMER = 'mstr_disclaimer_ack_v2';
  function disclaimerElfogadva() {
    // FAIL-CLOSED: ha a tároló nem elérhető (privát ablak, tiltott sütik), inkább
    // MINDIG mutassuk a pilot-tájékoztatót, mint hogy csendben kimaradjon. Korábban
    // itt 'true' állt, ami pont a figyelmeztetést kapcsolta ki ott, ahol nem tudjuk,
    // hogy a felhasználó látta-e már.
    try { return localStorage.getItem(STORE_DISCLAIMER) === '1'; } catch (e) { return false; }
  }
  function disclaimerKapu(utana) {   // utana: az elfogadás után (elfogadott állapotban rögtön) fut le
    if (disclaimerElfogadva()) { if (utana) utana(); return; }
    var tarto = $('reszlet-tarto');
    var hatter = el('div', 'reszlet-hatter');
    var panel = el('div', 'reszlet-panel');
    panel.appendChild(el('h3', null, 'Fontos tudnivaló a használat előtt'));
    var body = el('div'); body.style.cssText = 'font-size:13.5px;line-height:1.6;color:var(--text)';
    body.innerHTML =
      '<p style="margin-bottom:10px"><b>Pilot, teszt verzió.</b> A Semmelweis Egyetem Sürgősségi Orvostani ' +
      'Klinikáján belső kipróbálásra készülő klinikai döntéstámogató eszköz.</p>' +
      '<p style="margin-bottom:10px"><b>Nem helyettesíti</b> a triázs ápoló szakmai megítélését és a hivatalos ' +
      'MSTR-protokollt. A végső besorolás és annak szakmai felelőssége minden esetben az ellátó személyzeté.</p>' +
      '<p style="margin-bottom:10px">A tartalom a <i>Triázs tankönyv 2.0</i> (MSOTKE, 2016), az <i>MSTR oktatói ' +
      'jegyzet</i> (2022), az MSOTKE-MSTR munkacsoport posztere és a <i>CTAS COT-2008</i> alapján, oktatási és pilot céllal, saját megfogalmazásban és ' +
      'forráshivatkozással készült. Nem e művek hivatalos kiadása vagy másolata, és nem helyettesíti azokat.</p>' +
      '<p>Kizárólag saját felelősségre, tesztelési célra, meghívott munkatársak számára. Nem éles klinikai ' +
      'döntéshozatalra szánt, nem nyilvános termék.</p>' +
      '<p style="margin-top:10px">' + (valBe() ? 'Csak az eset sorszámát írja be. Nevet, TAJ-számot vagy más azonosítót ne.'
        : '<b>Kitalált esettel próbálja.</b> Valódi beteg nevét, TAJ-számát vagy más azonosítóját ne írja be.') + '</p>';
    panel.appendChild(body);
    var btn = el('button', 'btn btn-full', 'Megértettem'); btn.type = 'button';
    btn.style.marginTop = '16px';
    btn.onclick = function () {
      try { localStorage.setItem(STORE_DISCLAIMER, '1'); } catch (e) {}
      tarto.innerHTML = ''; $('app').inert = false;
      if (utana) utana();
    };
    panel.appendChild(btn);
    hatter.appendChild(panel);
    tarto.innerHTML = ''; tarto.appendChild(hatter);
    $('app').inert = true;   // a háttérben lévő lap billentyűzettel se legyen elérhető
  }

  // „Új beteg": ha befejezett → ELŐZMÉNYEKBE archiválja; ha folyamatban → PARKOLJA; majd üres állapot.
  // A képernyőn lévő eset már lezárt sora a validálási listában (ha van).
  function valRekord() { return valBe() && S.eset.id ? valEsetek().filter(function (x) { return x.id === S.eset.id; })[0] || null : null; }
  function valLezart() { return valBe() && (valodiLepes() === 'eredmeny' || !!valRekord()); }
  // Lezárt esetnél: ne vesszen el a javítás, és ne maradjon le a sorszám. Hamis, ha a kitöltő visszalép.
  function valElhagyhato() {
    if (valBe() && S.eset.hiba && !confirm('Ez az eset nem mentődött el, mert betelt a tárhely. Így is új beteget kezd? Az eset adatai elvesznek.')) return false;
    var rec = valRekord(); if (!rec) return true;
    var hibas = hibasMezok();
    if (hibas.length) {   // hibás érték nélkül enyhébb szint kerülne a listára
      if (!confirm('Hibás vagy félig kitöltött mező: ' + hibas.join(', ') + '. Így a módosítás nem menthető. Az OK gombbal a módosítás elvész és az eredeti eredmény marad, a Mégse gombbal javíthatja.')) return false;
    } else if (valValtozott(rec) &&
        confirm('Az eset adatai az eredmény óta megváltoztak. Mentse a módosított adatokat? A Mégse gombbal az eredeti marad meg.')) { elavultValaszokTorlese(); valFelvesz(S.utolso); }
    if (!S.eset.sorszam && !confirm('Az esetnek nincs sorszáma, így nem lehet párosítani. Lezárja így?')) {
      var i = $('val-sorszam'); if (i) i.focus(); return false;
    }
    return true;
  }
  function ujBeteg() {
    if (!valElhagyhato()) return;
    tarhelyTele = false;
    if (!archival() && !valLezart() && vanErdemiKitoltes()) parkol();
    if (tarhelyTele && !confirm(TELE_KERDES)) return;
    ujra();
  }
  function idoStr(ts) { try { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); } catch (e) { return ''; } }

  // Előzmények modal (read-only áttekintés a korábbi befejezett betegekről).
  function elozmenyekMutat() {
    var arr = elozmenyek();
    var tarto = $('reszlet-tarto');
    var hatter = el('div', 'reszlet-hatter');
    hatter.onclick = function (ev) { if (ev.target === hatter) tarto.innerHTML = ''; };
    var panel = el('div', 'reszlet-panel');
    var bz = ikonBtnEl('reszlet-bezar', 'close'); bz.onclick = function () { tarto.innerHTML = ''; }; panel.appendChild(bz);
    panel.appendChild(elIko('h3', null, 'history', 'Előzmények, korábbi betegek (' + arr.length + ')'));
    if (!arr.length) panel.appendChild(el('div', 'skip-hint', valBe() ? 'Validálási módban a befejezett eset a validálási listára kerül (Export gomb).' : 'Még nincs befejezett triázs ebben a böngészőben.'));
    arr.forEach(function (h) {
      var row = el('div', 'tort-sor');
      var bd = el('span', 'opt-badge', h.szint != null ? h.szint : '–'); bd.style.background = h.szint != null ? szinSzint(h.szint) : 'var(--muted)'; bd.style.color = h.szint === 3 ? 'var(--l3on)' : '';
      row.appendChild(bd);
      var b = el('div'); b.style.flex = '1';
      b.appendChild(el('div', 'tort-cimke', h.cimke + (h.azonId ? ' · ' + h.azonId : '')));
      b.appendChild(el('div', 'tort-meta', idoStr(h.ts) + (h.panasz ? ' · ' + h.panasz : '') + (h.staff ? ' · ' + h.staff : '')));
      row.appendChild(b);
      panel.appendChild(row);
    });
    if (arr.length) {
      var torol = el('button', 'btn btn-ghost', 'Előzmények törlése'); torol.type = 'button'; torol.style.marginTop = '12px';
      torol.onclick = function () { if (confirm('Az összes tárolt előzmény törlése?')) { elozmenyekMent([]); tarto.innerHTML = ''; } };
      panel.appendChild(torol);
    }

    // ---- Átláthatóság: mi van ebben a böngészőben tárolva, és meddig ----
    var ad = el('div', 'adat-doboz');
    ad.appendChild(elIko('h4', 'adat-cim', 'shield', 'Ezen a készüléken tárolt adatok'));
    ad.appendChild(el('div', 'adat-magyarazat',
      'A felület a félbehagyott munka védelmére a böngészőben tárol adatokat. Szerverre semmi nem megy. ' +
      'A betegadatot tartalmazó tételek ' + MEGORZES_ORA + ' óra után a következő megnyitáskor automatikusan törlődnek, kivéve a validálási eseteket.'));
    var vanSzemelyes = false;
    adatLeltar().forEach(function (t) {
      if (t.szemelyes && t.db > 0) vanSzemelyes = true;
      var sor = el('div', 'adat-sor');
      sor.appendChild(el('span', 'adat-sor-cimke', t.cimke + (t.szemelyes ? '' : ' (nem betegadat)')));
      sor.appendChild(el('span', 'adat-sor-db', String(t.db)));
      ad.appendChild(sor);
    });
    if (vanSzemelyes) {
      ad.appendChild(el('div', 'adat-figyelem',
        'Közös gépen műszak végén érdemes törölni.' + (valEsetek().length ? ' Előbb exportálja a validálási eseteket.' : '')));
    }
    var mindTorol = elIko('button', 'btn btn-ghost adat-torol', 'close', 'Minden betegadat törlése most');
    mindTorol.type = 'button';
    mindTorol.onclick = function () {
      if (!confirm('Törli a készüléken tárolt összes betegadatot?\n\nEz a folyamatban lévő és a félbehagyott felvételeket, valamint az előzményeket' + (MODUL.torlodas ? ' és a várólistát' : '') + ' is törli.' + (valEsetek().length ? '\n\nFIGYELEM: ' + valEsetek().length + ' validálási eset is törlődik. Előbb exportálja őket.' : '') + ' A művelet nem vonható vissza.')) return;
      osszesAdatTorles();
      tarto.innerHTML = '';
      ujra();
    };
    ad.appendChild(mindTorol);
    panel.appendChild(ad);

    var vb = el('button', 'btn btn-ghost', valBe() ? 'Validálási mód kikapcsolása' : 'Validálási mód bekapcsolása'); vb.type = 'button'; vb.id = 'val-kapcsolo'; vb.style.marginTop = '12px';
    vb.onclick = function () {
      if (valBe()) { if (!valKikapcsol()) return; } else { valKapcsol(true); if (!valBe()) { alert(VAL_NEM_MENTHETO); return; } }
      tarto.innerHTML = ''; render();
    };
    panel.appendChild(vb);

    hatter.appendChild(panel); tarto.innerHTML = ''; tarto.appendChild(hatter);
  }

  // Vonalkód/kézi azonosító feldolgozása (a scanner billentyűleütésként küld + Enter).
  function parseAzonosito(raw) {
    var str = (raw || '').trim();
    var seps = ['|', '^', ';', '\t', ','];
    for (var i = 0; i < seps.length; i++) {
      if (str.indexOf(seps[i]) >= 0) { var p = str.split(seps[i]).map(function (s) { return s.trim(); }); return { id: p[0] || '', nev: p[1] || '', szul: p[2] || '', raw: str }; }
    }
    if (/^\d{6,}$/.test(str)) return { id: str, nev: '', szul: '', raw: str }; // csak számjegy → azonosító (pl. KBA)
    return { id: '', nev: str, szul: '', raw: str };
  }
  function naplo(lepesCim, valasztas) {
    // ugyanahhoz a lépéshez/mezőhöz tartozó korábbi bejegyzést FELÜLÍRJUK (nem duplikálunk),
    // hogy az ismételt kattintás/átválasztás után a napló a VÉGSŐ választást mutassa.
    for (var i = S.pathLog.length - 1; i >= 0; i--) {
      if (S.pathLog[i].lepes === lepesCim) { S.pathLog[i].valasztas = valasztas; return; }
    }
    S.pathLog.push({ lepes: lepesCim, valasztas: valasztas });
  }

  // ---- fejléc / progress / breadcrumb ----------------------------------------
  function fejlecFrissit() {
    $('kb-verzio').textContent = 'Döntéstámogató · v' + APP_VERZIO;
    if (S.step === 'tetra') {
      $('lv-chip').hidden = true;
      $('prog-step').textContent = 'TETRA — telefon/rádió riasztás';
      $('prog-pct').textContent = '';
      $('prog-fill').style.width = '100%';
      $('crumbs').innerHTML = '';
      return;
    }
    if (S.step === 'betegut') {
      $('prog-step').textContent = 'Betegút (elhelyezés)';
      $('prog-pct').textContent = '';
      $('prog-fill').style.width = '100%';
      // a szint-chip + morzsa marad kontextusnak (nem térünk vissza korán)
    }
    if (S.step === 'tudastar') {
      $('lv-chip').hidden = true;
      $('prog-step').textContent = 'Tudástár';
      $('prog-pct').textContent = '';
      $('prog-fill').style.width = '100%';
      $('crumbs').innerHTML = '';
      return;
    }
    if (S.step === 'varolista') {
      $('lv-chip').hidden = true;
      $('prog-step').textContent = 'Torlódás — re-triage várólista';
      $('prog-pct').textContent = '';
      $('prog-fill').style.width = '100%';
      $('crumbs').innerHTML = '';
      return;
    }
    var er = S.utolso;
    var chip = $('lv-chip'), dot = $('lv-chip-dot');
    if (er && er.szint != null) {
      chip.hidden = false;
      dot.textContent = er.szint;
      dot.style.background = szinSzint(er.szint); dot.style.color = er.szint === 3 ? 'var(--l3on)' : '';
    } else { chip.hidden = true; }

    if (S.step !== 'betegut') {
      var idx = lepesIndex(S.step);
      var osszes = LEPESEK.filter(function (l) { return !kihagyando(l.id); }).length;
      var akt = LEPESEK.slice(0, idx + 1).filter(function (l) { return !kihagyando(l.id); }).length;
      var pct = Math.round((akt / osszes) * 100);
      $('prog-fill').style.width = pct + '%';
      $('prog-pct').textContent = pct + '%';
      $('prog-step').textContent = (LEPESEK[idx] ? LEPESEK[idx].cim : '');
    }

    var cr = $('crumbs'); cr.innerHTML = '';
    if (S.azon && (S.azon.id || S.azon.nev)) cr.appendChild(crumbIko('idcard', (S.azon.nev || S.azon.id)));
    if (S.beteg.korKat || S.beteg.eletkorEv != null || S.beteg.eletkorHonap != null) {
      var korTxt = S.beteg.korKat ? korKatFelirat(S.beteg.korKat) : (S.beteg.eletkorEv != null ? (S.beteg.eletkorEv + ' év') : (S.beteg.eletkorHonap + ' hó'));
      cr.appendChild(crumbIko('person', korTxt + (!S.beteg.korKat && er && er.szarmaztatott.gyermek ? ' · gyermek' : '')));
    }
    if (S.beteg.vezetoPanaszId) {
      var p = (KB.complaints || []).filter(function (x) { return x.id === S.beteg.vezetoPanaszId; })[0];
      if (p) cr.appendChild(crumbIko('complaint', p.name));
    }
  }
  function crumbIko(name, txt) { var c = el('span', 'crumb'); c.innerHTML = ikonSvg(name) + '<span>' + htmlBiztos(txt) + '</span>'; return c; }

  function szinSzint(l) { var x = (KB.levels || []).filter(function (o) { return o.level === l; })[0]; return x ? x.color : '#718096'; }
  function nevSzint(l) { var x = (KB.levels || []).filter(function (o) { return o.level === l; })[0]; return x ? x.name : ''; }

  // ---- kritikus rövidzár ------------------------------------------------------
  function kritikusBanner() {
    var b = $('crit-banner'); b.innerHTML = '';
    var er = S.utolso;
    // Csak MSTR 1-nél kínálunk teljes rövidzárat: ennél súlyosabb nincs, minden
    // további kérdés felesleges. MSTR 2-nél NEM, mert a légzés/keringés még 1-re
    // súlyosbíthat — ott a dinamikus kihagyás csak a 3+ kérdéseket veszi ki.
    var hibas = er && er.szint === 1 ? hibasVitalok() : [];
    if (hibas.length && padloMezoNelkul(hibas) !== 1) return;   // csak elgépelt értékből adódna az MSTR 1
    if (er && er.szint === 1 && S.step !== 'eredmeny') {
      var itt = !vitalokErvenyesek() || pirosLap(), hibasak = hibasMezok();
      var tilt = itt || valBe() && hibasak.length > 0;   // validálásban a másik lapon hagyott hibás mező is számít, mert az eset mentődik
      var ban = el('div', 'crit-banner');
      ban.style.background = szinSzint(er.szint); ban.style.color = er.szint === 3 ? 'var(--l3on)' : '';
      var csakSzat = mstr1CsakSzaturaciobol();
      var bsp = el('span'); bsp.innerHTML = ikonSvg('warn') + '<span>MSTR 1, reszuszcitáció. Azonnali életmentő ellátás kell. ' +
        (tilt ? 'Előbb javítsa vagy törölje: ' + htmlBiztos(hibasak.join(', ')) + '.'
                  : csakSzat ? 'A szint csak az alacsony szaturációból adódik. Ha ismert krónikus tüdőbeteg, ezt a légzési kérdéseknél jelölje.'
                  : valBe() ? 'A szint már nem változik. A lapon szereplő vitálparamétereket és a fájdalmat azért vigye be.' : 'További kitöltés nem szükséges.') + '</span>'; ban.appendChild(bsp);
      if (csakSzat && S.step !== 'megfigyeles') {
        var g2 = el('button', 'btn', 'Új keletű? →'); g2.type = 'button'; g2.disabled = itt;
        g2.onclick = function () { megy('megfigyeles'); };
        ban.appendChild(g2);
      }
      var g = el('button', 'btn', 'Ugrás az eredményhez →'); g.type = 'button';
      g.disabled = tilt;
      g.onclick = function () { megy('eredmeny'); };
      ban.appendChild(g);
      b.appendChild(ban);
    }
  }

  // ---- kártya-építő segédek ---------------------------------------------------
  // A lépés-felirat sorszáma a TÉNYLEGESEN megjelenő lépéseket követi (a kihagyottakat
  // nem számolja), a neve pedig azonos a folyamatsáv nevével. Korábban mindkettő be volt
  // égetve: a szám átugrott (5-ről 7-re), a kártyacím pedig eltért a sáv nevétől.
  function lepesFelirat(id) {
    var idx = lepesIndex(id), n = 0;
    for (var i = 0; i <= idx; i++) {
      if (LEPESEK[i].id === 'eredmeny') break;
      if (i === idx || !kihagyando(LEPESEK[i].id)) n++;
    }
    return n + '. lépés · ' + (LEPESEK[idx] || {}).cim;
  }
  function kartya(eye, title, sub) {
    var c = el('div', 'card');
    if (eye) c.appendChild(el('div', 'card-eye', eye));
    if (title) c.appendChild(el('div', 'card-title', title));
    if (sub) c.appendChild(el('div', 'card-sub', sub));
    return c;
  }
  var aktTovabbBtn = null, aktValidator = null, aktHintEl = null;
  function frissitNav() {
    if (!aktTovabbBtn) return;
    var ok = aktValidator ? aktValidator() : true;
    aktTovabbBtn.disabled = !ok;
    if (aktHintEl) { var h = aktHintEl._hint; aktHintEl.textContent = ok ? '' : ((typeof h === 'function' ? h() : h) || ''); }
  }
  function navSor(opts) {
    opts = opts || {};
    aktTovabbBtn = null; aktValidator = null; aktHintEl = null;
    var row = el('div', 'nav-row');
    var back = el('button', 'btn btn-ghost', '← Vissza'); back.type = 'button';
    back.disabled = S.history.length === 0; back.onclick = vissza;
    row.appendChild(back);
    row.appendChild(el('span', 'spacer'));
    var hintEl = el('span', 'skip-hint');
    hintEl._hint = opts.hint;
    row.appendChild(hintEl);
    aktHintEl = hintEl;
    if (opts.tovabb) {
      var t = el('button', 'btn', opts.tovabbCimke || 'Tovább →'); t.type = 'button';
      t.onclick = opts.tovabb;
      row.appendChild(t);
      aktTovabbBtn = t; aktValidator = opts.validate || null;
      frissitNav();
    }
    return row;
  }

  // szintszínes választókártyák egy select-mezőhöz; opcionális szintbecslés.
  // Ha a mező DERIVÁLT (numerikus paraméterből előre kitöltött), azt jelezzük.
  // A szint, ami az adott mező kitöltése NÉLKÜL adódna (a többi adat változatlan). Az állapotot
  // ideiglenesen lecseréli, újraértékel, majd mindent visszaállít — mellékhatás nélkül.
  function padloMezoNelkul(fieldId) {   // egy mező vagy több mező listája
    var idk = [].concat(fieldId);
    var mentett = { beteg: S.beteg, autoMezo: S.autoMezo, keziMezo: S.keziMezo, javaslat: S.javaslat, szamitott: S.szamitott, utolso: S.utolso };
    var szint = null;
    try {
      S.beteg = JSON.parse(JSON.stringify(S.beteg)); S.autoMezo = JSON.parse(JSON.stringify(S.autoMezo || {})); S.keziMezo = JSON.parse(JSON.stringify(S.keziMezo || {}));
      idk.forEach(function (m) {
        delete S.beteg[m]; delete S.autoMezo[m]; delete S.keziMezo[m];
        var cel = computedCel(m);               // számított mező bemenete: a célmezőt is újraszámoljuk
        if (cel && cel !== m) delete S.beteg[cel];
      });
      szint = ertekel().szint;
    } catch (e) {
      szint = mentett.utolso ? mentett.utolso.szint : null;
    } finally {
      S.beteg = mentett.beteg; S.autoMezo = mentett.autoMezo; S.keziMezo = mentett.keziMezo;
      S.javaslat = mentett.javaslat; S.szamitott = mentett.szamitott; S.utolso = mentett.utolso;
    }
    return szint;
  }
  function opcioKartyak(field, utanCb) {
    // szám / jelölőnégyzet típusú mező: megfelelő beviteli elem (nem opciókártya)
    if (field.type === 'number') {
      var wrap = el('div', 'param-grid');
      wrap.appendChild(paramMezoAlt(field.id, field.label + (field.unit ? ' (' + field.unit + ')' : ''), field.help || '', field.min, field.max, field.step || 1, utanCb));
      return wrap;
    }
    // Az a válasz, amely a már elért szintnél nem ad súlyosabbat, halványan és „a szintet nem változtatja” felirattal
    // jelenik meg. A viszonyítási szintet a kérdés SAJÁT válasza nélkül számoljuk, különben egy elkattintott válasz
    // után a többi lehetőség tűnne hatástalannak. A legenyhébb válasz (a „nem”) sosem kap ilyen feliratot.
    var elertSzint = (S.beteg[field.id] != null) ? padloMezoNelkul(field.id) : (S.utolso ? S.utolso.szint : null);
    function nemValtoztat(ertek, kivalasztott) {
      if (kivalasztott || elertSzint == null) return false;
      var lv = opcioSuly(field.id, ertek, true);
      return lv != null && lv >= elertSzint;
    }
    if (field.type === 'checkbox') {
      var box2 = el('div', 'opts opts-bool');
      // Sorrend + színkód: UGYANAZ a súlyosság-alapú logika, mint a select-típusú opcióknál —
      // korábban ez [Igen,Nem] sorrendben, színkód nélkül volt hardkódolva, holott a 6 checkbox
      // mező MINDEGYIKÉNÉL az "Igen" a súlyosabb (level 1-2), a "Nem" pedig nem emel — tehát a
      // hardkódolt sorrend éppen FORDÍTVA volt a "kevésbé súlyos elöl" elvhez képest.
      var parok = [['Igen', true], ['Nem', false]].slice().sort(function (x, y) {
        return opcioSorrend(field.id, y[1]) - opcioSorrend(field.id, x[1]);
      });
      parok.forEach(function (par) {
        var lv = opcioSuly(field.id, par[1]), kivalasztott = S.beteg[field.id] === par[1];
        var b2 = el('button', 'opt' + (lv ? ' opt-lv' + lv : '') + (kivalasztott ? ' sel' : '')); b2.type = 'button';
        var body2 = el('div', 'opt-body'); body2.appendChild(el('div', 'opt-text', par[0]));
        if (nemValtoztat(par[1], kivalasztott)) { b2.classList.add('opt-halvany'); body2.appendChild(el('div', 'opt-detail', 'a szintet nem változtatja')); }
        b2.appendChild(body2); b2.appendChild(el('span', 'opt-arrow', kivalasztott ? '✓' : '›'));
        b2.onclick = function () { S.beteg[field.id] = par[1]; S.keziMezo[field.id] = true; ertekel(); naplo(field.label, par[1] ? 'igen' : 'nem'); if (utanCb) utanCb(); else render(); };
        box2.appendChild(b2);
      });
      return box2;
    }
    var box = el('div', 'opts');
    var auto = S.autoMezo[field.id];
    var jav = (S.javaslat || {})[field.id];
    // suggest-mód: figyelmeztető sáv a mező fölött (pl. COPD/klinikai megítélés)
    if (jav && S.beteg[field.id] == null) {
      var javLabel = ((field.options || []).filter(function (o) { return o.value === jav.value; })[0] || {}).label || jav.value;
      var h = el('div', 'warn'); h.style.background = '#EBF5FB'; h.style.borderColor = 'var(--l5s)'; h.style.color = '#1A5276';
      h.innerHTML = ikonSvg('bulb') + ' SpO₂-alapú javaslat: <b>' + (javLabel.split(':')[0]) + '</b>';
      box.appendChild(h);
    }
    // Megjelenítési sorrend: NEGATÍV/legkevésbé sürgős („nincs") elöl, majd SÚLYOSSÁG szerint emelkedő.
    // (A motor a sorrendtől független — ez csak a lista logikáját teszi átláthatóbbá.)
    var rendezett = (field.options || []).filter(kinalhatoValasz).sort(function (x, y) {
      return opcioSorrend(field.id, y.value) - opcioSorrend(field.id, x.value);   // magasabb MSTR-szám (enyhébb / nincs) előrébb → 5,4,3,2,1
    });
    rendezett.forEach(function (op, i) {
      var lv = opcioSuly(field.id, op.value);
      var kivalasztott = S.beteg[field.id] === op.value;
      var javasolt = jav && jav.value === op.value && S.beteg[field.id] == null;
      var b = el('button', 'opt' + (lv ? ' opt-lv' + lv : '') + (kivalasztott ? ' sel' : '') + (javasolt ? ' javasolt' : ''));
      b.type = 'button';
      var body = el('div', 'opt-body');
      body.appendChild(el('div', 'opt-text', op.label + (javasolt ? '  · javasolt' : '')));
      if (i > 0 && nemValtoztat(op.value, kivalasztott || javasolt)) { b.classList.add('opt-halvany'); body.appendChild(el('div', 'opt-detail', 'a szintet nem változtatja')); }
      if (kivalasztott && auto) { var odt = el('div', 'opt-detail'); odt.innerHTML = ikonSvg('bolt') + '<span>' + auto.note + '</span>'; body.appendChild(odt); }
      b.appendChild(body);
      b.appendChild(el('span', 'opt-arrow', kivalasztott ? '✓' : '›'));
      b.onclick = function () {
        S.beteg[field.id] = op.value;
        S.keziMezo[field.id] = true;          // kézi választás felülírja a derivációt
        delete S.autoMezo[field.id];
        ertekel();
        naplo(field.label, op.label);
        if (utanCb) utanCb(); else render();
      };
      box.appendChild(b);
    });
    return box;
  }
  // egy adott mezőérték becsült szintje (a KB szabályaiból) — csak vizuális segítség
  function becsultSzint(mezo, ertek) {
    var best = null;
    (KB.rules || []).forEach(function (r) {
      if (r.level == null || !r.condition || r.condition.length !== 1) return;
      var c = r.condition[0];
      if (c.mezo === mezo && c.egyenlo === ertek) { if (best == null || r.level < best) best = r.level; }
    });
    return best;
  }

  // ---- egyes lépések ----------------------------------------------------------
  var utolsoLepes = null;
  function render() {
    var fo = $('fo');
    // Választás után a lap újrarajzolódik: a billentyűzetes fókusz maradjon ugyanazon a gombon.
    var af = document.activeElement, fokusz = null;
    if (utolsoLepes === S.step && af && af.tagName === 'BUTTON' && fo.contains(af)) fokusz = { i: [].indexOf.call(fo.querySelectorAll('button'), af), t: af.getAttribute('aria-label') || af.textContent.replace(/[›✓]/g, '') };
    utolsoLepes = S.step;
    fo.innerHTML = '';
    aktTovabbBtn = null; aktValidator = null; aktHintEl = null;   // az előző képernyő gombja ne maradjon élő
    lejaratSavRajzol();
    (RENDER[S.step] || RENDER.kritikus)(fo);
    fejlecFrissit();
    kritikusBanner();
    torlodasSavRajzol();
    parkoltSavRajzol();
    valSavRajzol();
    perzisztal();
    [].forEach.call(fo.querySelectorAll('.opt,.vnum,.gnum,.kor-chip,.gcs-gyors-btn'), function (b) { b.setAttribute('aria-pressed', b.classList.contains('sel') ? 'true' : 'false'); });
    if (fokusz) {
      var mind = [].slice.call(fo.querySelectorAll('button')), jo = null;
      mind.forEach(function (b, i) {   // azonos feliratú gombok (Igen, Nem) közül a helye szerint legközelebbi
        if ((b.getAttribute('aria-label') || b.textContent.replace(/[›✓]/g, '')) !== fokusz.t) return;
        if (!jo || Math.abs(i - fokusz.i) < jo.t) jo = { b: b, t: Math.abs(i - fokusz.i) };
      });
      if (jo) jo.b.focus({ preventScroll: true });
    }
  }

  // A megőrzési időn belüli, de már RÉGI félbehagyott felvétel: megkérdezzük, hogy
  // folytatja-e, vagy új beteget kezd. Így egy órákkal korábbi beteg adatai nem
  // jelenhetnek meg úgy, mintha épp most vették volna fel őket.
  function regiFelvetelFelre(o) {
    var rp = (KB.complaints || []).filter(function (x) { return x.id === (o.beteg || {}).vezetoPanaszId; })[0];
    var rk = (o.beteg || {}).korKat ? korKatFelirat(o.beteg.korKat) : (o.beteg || {}).eletkorEv != null ? o.beteg.eletkorEv + ' év' : (o.beteg || {}).eletkorHonap != null ? o.beteg.eletkorHonap + ' hónap' : '';
    var cimke = [(o.eset || {}).sorszam ? o.eset.sorszam + '. lap' : '', (o.azon && (o.azon.nev || o.azon.id)) || [rp && rp.name, rk].filter(Boolean).join(' · ')].filter(Boolean).join(' · ') || 'Félbehagyott felvétel';
    var arr = parkoltak(), id = ujId();
    arr.push({ id: id, mentveTs: rekordTs(o) || Date.now(), cimke: cimke, lepesCim: (LEPESEK[lepesIndex(o.step)] || {}).cim || '', szint: null, S: o });
    aktivTorol();
    return { id: parkoltakMent(arr) ? id : null, cimke: cimke };
  }
  function regiFelvetelKerdes(o, korMs, felre) {
    var perc = Math.round(korMs / 60000), cimke = felre.cimke;
    var oraTxt = perc < 60 ? perc + ' perce' : Math.floor(perc / 60) + ' óra ' + (perc % 60) + ' perce';
    function felretesz() {
      if (!felre.id && !regiFelvetelFelre(o).id) alert('Betelt a tárhely, ezért a félbehagyott felvétel nem tehető el.');
      ujra();
    }
    overlayMutat('Félbehagyott felvétel található', function (panel, bezar) {
      panel.appendChild(el('div', 'adat-magyarazat',
        'Ezen a készüléken egy be nem fejezett triázs-felvétel maradt, amelyet ' + oraTxt +
        ' mentett el a rendszer. Mivel régebbi, nem töltjük vissza automatikusan, így nem ' +
        'fordulhat elő, hogy egy korábbi beteg adatai az éppen érkezett betegének látszanak.'));
      var box = el('div', 'adat-doboz');
      box.appendChild(el('div', 'adat-sor-cimke', 'Beteg: ' + cimke));
      box.appendChild(el('div', 'adat-sor-cimke', 'Utoljára mentve: ' + oraTxt));
      panel.appendChild(box);
      var foly = elIko('button', 'btn btn-full', 'refresh', 'Folytatom ezt a felvételt');
      foly.type = 'button';
      foly.onclick = function () { bezar(); if (felre.id) parkoltakMent(parkoltak().filter(function (x) { return x.id !== felre.id; })); sVisszaallit(o); render(); };
      panel.appendChild(foly);
      var uj = elIko('button', 'btn btn-ghost btn-full', 'pause', 'Félreteszem és új beteget kezdek');
      uj.type = 'button';
      uj.style.marginTop = '8px';
      uj.onclick = function () { bezar(); felretesz(); };   // a félbehagyottak közé kerül, nem vész el
      panel.appendChild(uj);
    }, felretesz);
  }

  // Lejárati értesítés — az automatikus adattörlés SOSEM történhet csendben.
  // Egyszer jelenik meg, a felhasználó elbocsáthatja; a következő megnyitásig nem tér vissza.
  var masikLap = false, masikLapLatta = false;
  var MASIK_LAP = 'Az app egy másik böngészőlapon is nyitva van. Az egyiket zárja be, különben félkész lap veszhet el.';
  function lejaratSavRajzol() {
    var tarto = $('lejarat-sav'); if (!tarto) return;
    var masik = !lejartJelentes && masikLap && !masikLapLatta && !valBe();   // validálási módban a saját sávja jelzi
    if (!lejartJelentes && !masik) { tarto.hidden = true; tarto.innerHTML = ''; return; }
    tarto.hidden = false; tarto.innerHTML = '';
    var sz = el('span', '', masik ? MASIK_LAP : lejartJelentes.db + ' tárolt tétel törlődött a ' + MEGORZES_ORA +
      ' órás megőrzési idő lejárta miatt (' + lejartJelentes.mik.join(', ') + ').');
    var ikon = el('span'); ikon.innerHTML = ikonSvg('shield');
    tarto.appendChild(ikon); tarto.appendChild(sz);
    var bez = ikonBtnEl('lejarat-bezar', 'close');
    bez.onclick = function () { if (masik) masikLapLatta = true; else lejartJelentes = null; lejaratSavRajzol(); };
    tarto.appendChild(bez);
  }

  // Torlódási státuszsáv — EGY sor: mód + ki rendelte el + mióta + várakozók + lejárt re-triage.
  // Normál üzemben egyáltalán nem renderelődik (0 pixel), hogy a megszokott felület ne változzon.
  // Színe szándékosan NEM piros/narancs (MSTR 1–2 foglalt) és nem borostyán (parkolt sáv).
  function torlodasSavRajzol() {
    var sav = $('torlodas-sav'); if (!sav) return;
    sav.innerHTML = '';
    var t = MODUL.torlodas ? torlodas() : null;
    var lista = varolista();
    if (!t || !t.aktiv) {
      // Normál üzemben 0 pixel — KIVÉVE, ha maradtak betegek a re-triage listán. Korábban
      // a nézet kikapcsolása után a lista teljesen elérhetetlen lett, miközben a betegek
      // benne maradtak a tárolóban (lektori észrevétel).
      if (!lista.length) { sav.hidden = true; return; }
      sav.hidden = false;
      sav.classList.add('torl-maradek');
      var mcim = el('span', 'torl-cimke');
      mcim.innerHTML = ikonSvg('warn') + '<span>A TORLÓDÁSI NÉZET KI VAN KAPCSOLVA</span>';
      sav.appendChild(mcim);
      var mlejart = lista.filter(function (v) { var r = retriageAllapot(v); return r && r.lejart; }).length;
      var minfo = el('span', 'torl-info');
      minfo.textContent = lista.length + ' beteg maradt a re-triage listán' +
        (mlejart ? ', ebből ' + mlejart + '-nél lejárt az újraértékelés' : '') + '.';
      sav.appendChild(minfo);
      var mbtn = el('button', 'torl-btn'); mbtn.type = 'button';
      // A LEJÁRT-szám a kikapcsolt nézeten is látszik: a kikapcsolás nem veheti el
      // csendben az egyetlen mindig látható klinikai jelzést.
      if (mlejart) mbtn.classList.add('lejart');
      mbtn.textContent = 'Lista megnyitása' + (mlejart ? ' · ' + mlejart + ' lejárt re-triage' : '') + ' →';
      mbtn.onclick = function () { if (S.step !== 'varolista') { S.varolistaElozoStep = S.step; S.step = 'varolista'; render(); } };
      sav.appendChild(mbtn);
      return;
    }
    sav.classList.remove('torl-maradek');
    sav.hidden = false;
    var lejart = lista.filter(function (v) { var r = retriageAllapot(v); return r && r.lejart; }).length;
    var cimke = el('span', 'torl-cimke');
    cimke.innerHTML = ikonSvg('bolt') + '<span>TORLÓDÁSI ELJÁRÁSREND — NÉZET</span>';
    sav.appendChild(cimke);
    var info = el('span', 'torl-info');
    info.textContent = (t.elrendelo ? 'elrendelte: ' + t.elrendelo + ' · ' : '') + oraPerc(t.ido) + ' óta (' + idoSzoveg(percTol(t.ido)) + ')';
    sav.appendChild(info);
    // HOSSZAN BEKAPCSOLVA — emlékeztető, NEM automatikus kikapcsolás. Az eljárásrend
    // elrendelése ÉS megszüntetése a műszakvezető orvos hatásköre (4/2026. Ig. Utasítás),
    // ezért az app nem kapcsolhatja ki magától, és nem is állíthatja, hogy már nem hatályos.
    // Csak megkérdezi. A küszöb ugyanaz a MEGORZES_ORA (egy műszak + átadás), amit az
    // adatmegőrzésnél is használunk — üzemeltetési érték, a forrás időközt nem ad meg.
    if (percTol(t.ido) >= TORLODAS_EMLEKEZTETO_ORA * 60) {
      var emlek = el('span', 'torl-emlekezteto');
      // A mondat VÉGIG a nézetről szól: az eljárásrend hatályáról az app nem nyilatkozik.
      emlek.innerHTML = ikonSvg('warn') + '<span>Több mint ' + TORLODAS_EMLEKEZTETO_ORA +
        ' órája van bekapcsolva ez a nézet. Még tart a torlódási eljárásrend? A megszüntetését a ' +
        'műszakvezető orvos rendeli el; a forrás szerint ilyenkor ugyanúgy kell eljárni, mint az ' +
        'elrendelésekor: a flow manager dokumentálja és tájékoztatja az OMSZ mentésirányítását.</span>';
      sav.appendChild(emlek);
    }
    var varoBtn = el('button', 'torl-btn'); varoBtn.type = 'button';
    varoBtn.textContent = 'Várólista: ' + lista.length + ' beteg' + (lejart ? ' · ' + lejart + ' lejárt re-triage' : '') + ' →';
    if (lejart) varoBtn.classList.add('lejart');
    varoBtn.onclick = function () { if (S.step !== 'varolista') { S.varolistaElozoStep = S.step; S.step = 'varolista'; render(); } };
    sav.appendChild(varoBtn);
    var ki = el('button', 'torl-ki', 'Nézet kikapcsolása'); ki.type = 'button';
    ki.onclick = torlodasKapcsolo;
    sav.appendChild(ki);
  }

  // Parkolt (függő) betegek sora — egy koppintás a visszatöltéshez.
  function parkoltSavRajzol() {
    var sav = $('parkolt-sav'); if (!sav) return;
    var arr = parkoltak();
    sav.innerHTML = '';
    if (!arr.length) { sav.hidden = true; return; }
    sav.hidden = false;
    var pcimke = el('span', 'parkolt-cimke'); pcimke.innerHTML = ikonSvg('pause') + '<span>Félbehagyott felvétel (' + arr.length + '):</span>'; sav.appendChild(pcimke);
    arr.forEach(function (pk) {
      var chip = el('span', 'parkolt-chip');
      var b = el('button', null, pk.cimke + (pk.lepesCim ? ' · ' + pk.lepesCim : '')); b.type = 'button';
      b.title = 'Visszatöltés'; b.onclick = function () { parkoltBetolt(pk.id); };
      if (pk.szint) { var bd = el('span', 'opt-badge', pk.szint); bd.style.background = szinSzint(pk.szint); bd.style.color = pk.szint === 3 ? 'var(--l3on)' : ''; b.appendChild(bd); }
      chip.appendChild(b);
      var x = ikonBtnEl('parkolt-x', 'close'); x.title = 'Félbehagyott felvétel törlése';
      x.setAttribute('aria-label', 'Félbehagyott felvétel törlése');
      x.onclick = function () {
        // egy koppintás eddig megerősítés nélkül, visszavonhatatlanul törölt egy félbehagyott felvételt
        if (!confirm('Törli a félbehagyott felvételt: ' + pk.cimke + '?\n\nA művelet nem vonható vissza.')) return;
        parkoltTorol(pk.id);
      };
      chip.appendChild(x);
      sav.appendChild(chip);
    });
  }

  var RENDER = {};

  RENDER.azonositas = function (fo) {
    var c = kartya(lepesFelirat('azonositas'), 'Ápoló és beteg', 'Vonalkód-scanner vagy kézi bevitel. Kihagyható.');

    var g1 = el('div', 'pfield'); g1.style.marginBottom = '12px';
    // Aktív ápoló előre kitöltése (egy műszakban ne kelljen újra beírni): undefined → aktív ápoló;
    // ha a nővér kitörli, üres marad (nem tölti újra). Módosítható és törölhető.
    if (S.azon.staff == null) S.azon.staff = staffAktiv();
    var staffAkt = staffAktiv();
    g1.appendChild(elLabel('Triázs ápoló neve (opcionális)' + (S.azon.staff && S.azon.staff === staffAkt ? ' — megjegyezve' : '')));
    var staffSor = el('div'); staffSor.style.cssText = 'display:flex;gap:8px;align-items:center';
    var staff = el('input'); staff.type = 'text'; staff.id = 'staff-input'; staff.setAttribute('list', 'staff-lista');
    staff.style.cssText = 'flex:1;border:2px solid ' + (S.azon.staff ? 'var(--accent)' : 'var(--border)') + ';border-radius:9px;padding:11px 10px;font-size:15px';
    staff.value = S.azon.staff || ''; staff.placeholder = 'pl. Kovács Mária';
    staff.oninput = function () { S.azon.staff = this.value; perzisztal(); };
    staffSor.appendChild(staff);
    if (S.azon.staff) {
      var stX = ikonBtnEl('btn btn-ghost', 'close'); stX.title = 'Ápoló törlése (aktív ápoló elfelejtése)';
      stX.style.cssText = 'padding:9px 11px;flex:none';
      stX.onclick = function () { S.azon.staff = ''; staffAktivTorol(); render(); };
      staffSor.appendChild(stX);
    }
    g1.appendChild(staffSor);
    // korábbi ápolók: autocomplete + gyors-választó chipek
    var korabbiak = staffLista();
    if (korabbiak.length) {
      var dl = el('datalist'); dl.id = 'staff-lista';
      korabbiak.forEach(function (nv) { var o = document.createElement('option'); o.value = nv; dl.appendChild(o); });
      g1.appendChild(dl);
      var chipsor = el('div', 'staff-chipsor');
      chipsor.appendChild(el('span', 'staff-cimke', 'Korábbi:'));
      korabbiak.forEach(function (nv) {
        var ch = el('button', 'staff-chip', nv); ch.type = 'button';
        ch.onclick = function () { S.azon.staff = nv; staff.value = nv; };
        chipsor.appendChild(ch);
      });
      g1.appendChild(chipsor);
    }
    c.appendChild(g1);

    var g2 = el('div', 'pfield');
    g2.appendChild(elLabel('Beteg azonosító — KBA (kórházi betegazonosító) / vonalkód'));
    var bc = el('input'); bc.type = 'text'; bc.id = 'bc-input';
    bc.style.cssText = 'border:2px solid var(--accent);border-radius:9px;padding:12px 10px;font-size:16px;font-family:\'SF Mono\',Consolas,monospace;width:100%';
    bc.value = S.azon.raw || ''; bc.placeholder = 'Csippantás ide, vagy KBA szám…';
    // scanner Entert küld → feldolgozás ÉS továbblépés (gyors felvétel)
    bc.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); feldolgozBc(bc.value); if (S.azon.raw) { staffMent(S.azon.staff); naplo('Azonosítás', (S.azon.nev || '') + (S.azon.id ? ' · ' + S.azon.id : '')); megy('kritikus'); } } };
    bc.onchange = function () { feldolgozBc(bc.value); };
    g2.appendChild(bc);
    c.appendChild(g2);
    var infoAzon = el('div', 'lelet-msg'); infoAzon.id = 'azon-msg';
    if (S.azon.id || S.azon.nev) infoAzon.innerHTML = '<span class="ok">Beteg: ' + htmlBiztos([S.azon.nev, S.azon.id ? 'azonosító ' + S.azon.id : ''].filter(Boolean).join(' · ')) + '</span>';
    c.appendChild(infoAzon);

    function feldolgozBc(v) {
      var p = parseAzonosito(v);
      S.azon.id = p.id; S.azon.nev = p.nev; S.azon.szul = p.szul; S.azon.raw = p.raw;
      $('azon-msg').innerHTML = (p.id || p.nev) ? ('<span class="ok">Rögzítve: ' + htmlBiztos((p.nev || '') + (p.id ? ' · azonosító ' + p.id : '')) + '</span>') : '';
    }

    // Tudástár a KEZDŐKÉPERNYŐN is: a háttéranyag (TEK, döntési táblák, folyamat-
    // szabályok) eddig csak a folyamat VÉGÉN volt elérhető — pedig a kérdés jellemzően
    // a triázs KÖZBEN vagy előtte merül fel.
    var tudK = el('button', 'tudastar-belepo'); tudK.type = 'button';
    tudK.innerHTML = ikonSvg('book') +
      '<span><b>Tudástár</b><br><span class="tb-sub">MSTR-szintek · döntési és vitál-táblák · területi ellátás (TEK) · folyamatszabályok · fogalmak — kereshetően</span></span>' +
      '<span class="tb-arrow">›</span>';
    tudK.onclick = function () { S.tudastarElozoStep = 'azonositas'; S.step = 'tudastar'; render(); };
    c.appendChild(tudK);

    var azonKitoltve = !!(S.azon.raw || S.azon.staff);
    c.appendChild(navSor({ tovabb: function () { staffMent(S.azon.staff); if (azonKitoltve) naplo('Azonosítás', (S.azon.nev || '') + (S.azon.id ? ' · ' + S.azon.id : '') + (S.azon.staff ? ' · ápoló: ' + S.azon.staff : '')); megy('kritikus'); }, tovabbCimke: (azonKitoltve ? 'Tovább →' : 'Kihagyás →') }));
    fo.appendChild(c);
    setTimeout(function () { bc.focus(); }, 50);
  };
  function elLabel(txt) { var l = el('label', null, txt); l.style.cssText = 'font-size:12px;font-weight:650;color:var(--muted);display:block;margin-bottom:4px'; return l; }

  // ---- RACE-skála (stroke, LVO-szűrés) — AHA Mission: Lifeline Stroke kártya alapján ----
  // Forrás: Pérez de la Ossa N, Carrera D, Gorchs M, et al. "Design and validation of a
  // prehospital stroke scale to predict large arterial occlusion." Stroke 2014;45(1):87-91.
  // (AHA "RACE — A Stroke Assessment Tool for EMS" kártya, © 2019 American Heart Association.)
  var RACE_TETELEK = [
    { kulcs: 'raceArc', cim: 'Arcbénulás', instr: 'Kérje meg a beteget, mutassa meg a fogait.', opciok: [
      [0, 'Tünetmentes (szimmetrikus mozgás)'], [1, 'Enyhe (kissé aszimmetrikus)'], [2, 'Közepes–súlyos (teljesen aszimmetrikus)'] ] },
    { kulcs: 'raceKar', cim: 'Kar motoros funkciója', instr: 'A kart emelje 90°-ra (ülve) vagy 45°-ra (fekve).', opciok: [
      [0, 'Normál–enyhe (10 másodpercnél tovább tartja)'], [1, 'Közepes (10 másodpercnél rövidebb ideig tartja)'], [2, 'Súlyos (gravitáció ellenében sem emeli)'] ] },
    { kulcs: 'raceLab', cim: 'Láb motoros funkciója', instr: 'A lábat emelje 30°-ra (fekve).', opciok: [
      [0, 'Normál–enyhe (5 másodpercnél tovább tartja)'], [1, 'Közepes (5 másodpercnél rövidebb ideig tartja)'], [2, 'Súlyos (gravitáció ellenében sem emeli)'] ] },
    { kulcs: 'raceTekintet', cim: 'Fej- és tekintetdeviáció', instr: 'Figyelje a szemmozgást és a fej elfordulását.', opciok: [
      [0, 'Nincs (mindkét irányba lehetséges a szemmozgás, nincs fejfordulás)'], [1, 'Van (a szem és a fej egy irányba deviál)'] ] },
  ];
  var RACE_AFAZIA = { kulcs: 'raceAfazia', cim: 'Afázia (jobb oldali gyengeségnél)', instr: 'Kérjen két utasítást: „csukja be a szemét” — „szorítson öklöt”.', opciok: [
    [0, 'Normál (mindkét feladatot helyesen végzi)'], [1, 'Közepes (egy feladatot végez el helyesen)'], [2, 'Súlyos (egyiket sem végzi el)'] ] };
  var RACE_AGNOZIA = { kulcs: 'raceAgnozia', cim: 'Agnózia (bal oldali gyengeségnél)', instr: 'Kérdezze: „Kié ez a kar?” (a paretikus kart mutatva — aszomatognózia); „Meg tudja mozgatni a karját?” (anozognózia).', opciok: [
    [0, 'Normál (nincs aszomatognózia és nincs anozognózia)'], [1, 'Közepes (aszomatognózia VAGY anozognózia)'], [2, 'Súlyos (mindkettő fennáll)'] ] };

  function raceTetelDoboz(T, tetel, renderCb) {
    var w = el('div', 'race-blokk');
    w.appendChild(elLabel(tetel.cim));
    w.appendChild(el('div', 'race-instr', tetel.instr));
    var opts = el('div', 'race-opts');
    tetel.opciok.forEach(function (o) {
      var val = o[0], szoveg = o[1];
      var b = el('button', 'race-opt' + (T[tetel.kulcs] === val ? ' sel' : '')); b.type = 'button';
      b.innerHTML = '<span class="race-val">' + val + '</span><span>' + szoveg + '</span>';
      b.onclick = function () { T[tetel.kulcs] = val; renderCb(); };
      opts.appendChild(b);
    });
    w.appendChild(opts);
    return w;
  }
  function raceOsszeg(T) {
    var alap = ['raceArc', 'raceKar', 'raceLab', 'raceTekintet'];
    if (alap.some(function (k) { return T[k] == null; })) return null;
    var afaziaAgnozia = T.raceOldal === 'jobb' ? T.raceAfazia : (T.raceOldal === 'bal' ? T.raceAgnozia : null);
    if (afaziaAgnozia == null) return null;
    return T.raceArc + T.raceKar + T.raceLab + T.raceTekintet + afaziaAgnozia;
  }
  function raceReszletek(T, renderCb) {
    var wrap = el('div');
    wrap.appendChild(elLabel('RACE-skála (Rapid Arterial oCclusion Evaluation) — LVO-szűrés'));
    RACE_TETELEK.forEach(function (t) { wrap.appendChild(raceTetelDoboz(T, t, renderCb)); });
    // oldal-választó dönti el, hogy afázia vagy agnózia tesztet mutatunk
    var oldalW = el('div', 'race-blokk');
    oldalW.appendChild(elLabel('Melyik oldalon gyengébb a beteg?'));
    var oldalRow = el('div'); oldalRow.style.cssText = 'display:flex;gap:8px';
    [['jobb', 'Jobb oldali gyengeség → afázia-teszt'], ['bal', 'Bal oldali gyengeség → agnózia-teszt']].forEach(function (o) {
      var b = el('button', 'tetra-choice' + (T.raceOldal === o[0] ? ' sel' : ''), o[1]); b.type = 'button'; b.style.flex = '1';
      b.onclick = function () { T.raceOldal = o[0]; renderCb(); };
      oldalRow.appendChild(b);
    });
    oldalW.appendChild(oldalRow);
    wrap.appendChild(oldalW);
    if (T.raceOldal === 'jobb') wrap.appendChild(raceTetelDoboz(T, RACE_AFAZIA, renderCb));
    else if (T.raceOldal === 'bal') wrap.appendChild(raceTetelDoboz(T, RACE_AGNOZIA, renderCb));
    var osszeg = raceOsszeg(T);
    var tot = el('div', 'race-total' + (osszeg != null && osszeg >= 5 ? ' magas' : ''));
    tot.appendChild(el('div', 'race-total-num', osszeg == null ? '–' : (osszeg + ' / 9')));
    var desc = osszeg == null ? 'RACE összeg (töltse ki mindegyik tételt, és válasszon oldalt)'
      : osszeg >= 5 ? 'RACE ≥ 5 — magas nagyérelzáródás- (LVO-) kockázat a nyomtatvány szerint. A célintézményről a műszakvezető orvos dönt.'
      : osszeg > 0 ? 'Stroke-gyanú fennáll, alacsonyabb LVO-valószínűség'
      : 'RACE 0 — tünetmentes vizsgálat ezen a skálán';
    tot.appendChild(el('div', 'race-total-desc', desc));
    wrap.appendChild(tot);
    var forr = el('div', 'reszlet-forras'); forr.style.marginTop = '8px';
    forr.innerHTML = ikonSvg('book') + '<span>AHA Mission: Lifeline Stroke — RACE Scale; Pérez de la Ossa N, et al., Stroke 2014;45(1):87-91. ≥5 pont → magas LVO-valószínűség.</span>';
    wrap.appendChild(forr);
    return wrap;
  }

  // Gyermek korcsoport-visszajelzés: a determinisztikus sávok (láz-küszöb + vitál-sáv) láthatóvá tétele.
  function korcsoportInfo() {
    var kh = S.beteg.eletkorHonap != null ? S.beteg.eletkorHonap : (S.beteg.eletkorEv != null ? S.beteg.eletkorEv * 12 : null);
    if (kh == null) return null;
    var hatar = ((KB.meta && KB.meta.gyermekHatarEv) || 18) * 12;
    if (kh >= hatar) return null;   // felnőtt — nincs kor-függő determináns
    var laz = kh <= 3 ? '38,0 °C felett' : kh >= 192 ? '38,0 °C-tól' : '38,5 °C felett';   // tankönyv 70. és 35. o.
    var band = null, bands = KB.vitalBands || [];
    for (var i = 0; i < bands.length && !band; i++) {
      (bands[i].rows || []).forEach(function (r) { if (band == null && kh >= r.korMinHonap && kh <= r.korMaxHonap) band = r.eletkor; });
    }
    return { csecs: (kh < 24 ? 'csecsemő / kisded' : 'gyermek'), laz: laz, band: band };
  }
  function korcsoportFrissit() {
    var elm = document.getElementById('korcsoport-info'); if (!elm) return;
    var info = korcsoportInfo();
    if (!info) { elm.style.display = 'none'; elm.innerHTML = ''; return; }
    elm.style.display = '';
    elm.innerHTML = ikonSvg('person') + ' <b>Korcsoport:</b> ' + info.csecs +
      (info.band ? ' · pulzus- és légzésszámsáv: <b>' + info.band + '</b>' : '') + ' · lázhatár: <b>' + info.laz + '</b>';
  }

  RENDER.kritikus = function (fo) {
    var c = kartya(lepesFelirat('kritikus'), 'Első megtekintés', 'Kritikus megjelenés → MSTR 1, a kisgyermekre vonatkozó jel → MSTR 2.');
    var f = (KB.inputFields || []).filter(function (x) { return x.id === 'kritikusMegjelenes'; })[0];
    if (S.kritikusUzenet) { c.appendChild(el('div', 'warn', S.kritikusUzenet)); S.kritikusUzenet = null; }
    if (f) c.appendChild(opcioKartyak(f, function () {
      if (kritikusJelUtkozik()) { korUtan(); return; }     // a kor már ismert, a jel csak gyermekre vonatkozik
      // CSAK MSTR 1-nél ugrunk azonnal az eredményhez (ennél súlyosabb nincs, a
      // teljes felmérés felesleges). MSTR 2-nél TOVÁBB megyünk a felmérésre, mert a
      // légzés/keringés még 1-re súlyosbíthat (alultriázs elkerülése).
      if (opcioSuly('kritikusMegjelenes', S.beteg.kritikusMegjelenes) === 1 && !valBe()) megy('eredmeny');
      else megy('kor');
    }));
    c.appendChild(navSor({}));
    fo.appendChild(c);
  };

  RENDER.kor = function (fo) {
    var c = kartya(lepesFelirat('kor'), 'A beteg életkora', 'Felnőttnél elég a korcsoport (75 év alatt vagy felett), gyermeknél pontos kor kell.');
    // A felnőtt életkornak EGY triázs-küszöbe van: a forrás (jegyzet 86. o.) az immunszuppresszív
    // állapotok között nevesíti a 75 év feletti életkort (szabály: esc_idos_lazas_immunszupprimalt,
    // eletkorEv > 75 + láz → MSTR 2). Ezért a gyors választás KÉT gomb: 18–75 év és 75 év felett.
    // A többi felnőtt kor-feltétel (eletkorEv ≥ 16, < 18; eletkorHonap ≥ 36) mindkét gombra
    // azonosan dől el. HA ÚJ felnőtt kor-küszöb kerül a KB-ba, ezt a felosztást bővíteni kell!
    c.appendChild(el('div', 'card-eye', 'Felnőtt'));
    var kgrid = el('div', 'param-grid');
    Object.keys(KOR_KATOK).forEach(function (kulcs) {
      var kk = KOR_KATOK[kulcs];
      var b = el('button', 'kor-chip kor-chip-full' + (S.beteg.korKat === kulcs ? ' sel' : '')); b.type = 'button';
      b.innerHTML = '<span class="kor-chip-fo">' + kk.gomb + '</span><span class="kor-chip-al">' + kk.al + '</span>';
      // FIGYELEM: az eletkorEv itt NEM a beteg életkora, hanem belső helyettesítő érték (45 ill. 76),
      // hogy a korfüggő felnőtt szabályok le tudjanak futni. A korKat jelzi, hogy pontos életkor
      // NINCS megadva — minden megjelenítés a korKatFelirat()-ot használja, a számot soha.
      b.onclick = function () { szamBeir('eletkorEv', kk.ev); szamBeir('eletkorHonap', null); S.beteg.korKat = kulcs; ertekel(); elavultValaszokTorlese(); naplo('Életkor', kk.felirat); korUtan(); };
      kgrid.appendChild(b);
    });
    c.appendChild(kgrid);
    var sp = el('div'); sp.style.height = '16px'; c.appendChild(sp);
    c.appendChild(el('div', 'card-eye', 'Vagy pontos életkor'));
    var grid = el('div', 'param-grid');
    grid.appendChild(paramMezo('eletkorEv', 'Életkor (év)', 'év', 0, 120, 1));
    grid.appendChild(paramMezo('eletkorHonap', 'Csecsemőkor (hónap)', '2 év alatt', 0, 24, 1));
    c.appendChild(grid);
    // determinisztikus korcsoport-visszajelzés (gyermeknél): melyik vitál-sávba / láz-küszöbbe esik
    var kcs = el('div', 'info-box'); kcs.id = 'korcsoport-info'; kcs.style.marginTop = '12px';
    var kinf = korcsoportInfo();
    if (kinf) kcs.innerHTML = ikonSvg('person') + ' <b>Korcsoport:</b> ' + kinf.csecs + (kinf.band ? ' · pulzus- és légzésszámsáv: <b>' + kinf.band + '</b>' : '') + ' · lázhatár: <b>' + kinf.laz + '</b>';
    else kcs.style.display = 'none';
    c.appendChild(kcs);
    c.appendChild(navSor({
      tovabb: function () {
        elavultValaszokTorlese();
        naplo('Életkor', S.beteg.korKat ? korKatFelirat(S.beteg.korKat) : (S.beteg.eletkorEv != null ? S.beteg.eletkorEv + ' év' : S.beteg.eletkorHonap + ' hónap'));
        korUtan();
      },
      validate: function () {
        var e = S.beteg.eletkorEv, h = S.beteg.eletkorHonap;
        return e != null ? (e >= 2 && e <= 120 && e % 1 === 0) : (h != null && h >= 0 && h <= 24 && h % 1 === 0);
      },
      hint: 'Egész számot adjon meg. 2 év alatt hónapban kell, mert a pulzus és a légzésszám határa hónapról hónapra változik.'
    }));
    fo.appendChild(c);
  };

  // Letisztult, egységes vonalas piktogramok (nem emoji). 24×24, currentColor, stroke.
  var KAT_SVG = {
    'Szív- és érrendszeri': '<path d="M12 20C6.5 16 3.5 12.6 3.5 9A3.5 3.5 0 0 1 12 7a3.5 3.5 0 0 1 8.5 2c0 3.6-3 7-8.5 11Z"/><path d="M3.8 12h4l1.5-3 2 6 1.5-3h7"/>',
    'Légzőrendszeri': '<path d="M12 4v8"/><path d="M9 12c0-1-1.4-1.6-2.5-1C5 11.8 5 14 5 16.5S5.7 20 7.2 20 9 18.4 9 16.5Z"/><path d="M15 12c0-1 1.4-1.6 2.5-1C19 11.8 19 14 19 16.5S18.3 20 16.8 20 15 18.4 15 16.5Z"/>',
    'Neurológiai': '<path d="M9 4.5A2.5 2.5 0 0 0 6.5 7 2.5 2.5 0 0 0 5 11.5 2.5 2.5 0 0 0 6.5 16 2.6 2.6 0 0 0 9 19.5 2.5 2.5 0 0 0 12 18V5.5A2.2 2.2 0 0 0 9 4.5Z"/><path d="M15 4.5A2.5 2.5 0 0 1 17.5 7 2.5 2.5 0 0 1 19 11.5 2.5 2.5 0 0 1 17.5 16 2.6 2.6 0 0 1 15 19.5 2.5 2.5 0 0 1 12 18"/>',
    'Mentális egészség': '<path d="M4 21a8 8 0 1 1 16 0"/><circle cx="12" cy="9" r="5"/><path d="M10 9a2 2 0 0 1 4 0c0 1.3-2 1.6-2 3"/>',
    'Gastrointestinalis': '<path d="M9 4v5a4 4 0 0 0 4 4 3 3 0 0 1 0 6h-2.5"/><path d="M9 8H6"/>',
    'Genito-urinaris': '<path d="M12 3.2 6.7 9a7.5 7.5 0 1 0 10.6 0Z"/>',
    'Nőgyógyászat': '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',
    'Ophthalmológia': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
    'Fül': '<path d="M8 9a4 4 0 0 1 8 0c0 2.2-2 3-2 5a2.6 2.6 0 0 1-5 .4"/><path d="M10.5 9.2a1.6 1.6 0 0 1 3 .3"/>',
    'Orr': '<path d="M14.5 4.5c-.5 3.4-1.2 5.2-2.8 7.2-.8 1-.2 2.4 1.1 2.5"/><path d="M9.8 13.6c1.7 1.1 3.6 1 5.2-.2"/>',
    'Fül-orr-gége': '<path d="M15 4a7 7 0 0 0-7 7c0 2-1 3-1 4.5S8 18 9.5 18H11v2.5h4"/><path d="M12 11.5a1.6 1.6 0 0 1 2.8.5"/>',
    'Ortopédiai': '<path d="m8.5 15.5 7-7"/><path d="M8.6 15.4a1.9 1.9 0 1 1-2.7-.5 1.9 1.9 0 1 1 .5-2.7"/><path d="M15.4 8.6a1.9 1.9 0 1 1 2.7.5 1.9 1.9 0 1 1-.5 2.7"/>',
    'Bőrgyógyászati': '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M10 10.5v3M14 10.5v3M12 9.5v5"/>',
    'Trauma': '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
    'Gyógyszerrel történő visszaélések': '<rect x="3.5" y="8" width="17" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="m9 9 6 6"/>',
    'Exogén ártalmak': '<path d="M10.3 4 3 17a2 2 0 0 0 1.7 3h14.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4M12 17h.01"/>',
    'Általános és minor tünetek': '<rect x="8" y="3" width="8" height="4" rx="1.3"/><path d="M16 5h2.5A1.5 1.5 0 0 1 20 6.5v13A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-13A1.5 1.5 0 0 1 5.5 5H8"/><path d="M12 11v5M9.5 13.5h5"/>'
  };
  function catIkon(kat) {
    var inner = KAT_SVG[kat] || '<circle cx="12" cy="12" r="8"/>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  function kategoriak() {
    var map = {};
    (KB.complaints || []).forEach(function (p) { (map[p.category] = map[p.category] || []).push(p); });
    return map;
  }
  // egy panasz "beépített" (módosító nélküli) MSTR-szintje, ha a forrás ilyet ad
  // (pl. szívleállás → 1, szív eredetű mellkasi fájdalom → 2). Vizuális jelzés.
  function panaszSzint(complaintId) {
    var best = null;
    (KB.rules || []).forEach(function (r) {
      if (r.level == null || !r.csakPanaszok || r.csakPanaszok.indexOf(complaintId) === -1) return;
      if (r.condition && r.condition.length) return; // csak a tisztán panasz-alapú (feltétel nélküli) szabály
      if (best == null || r.level < best) best = r.level;
    });
    return best;
  }
  // ékezet-érzéketlen normalizálás + több-szavas, alias-tudatos, rangsorolt keresés.
  // Az aliasok (köznyelvi/szinonima kifejezések) csak a KERESÉST segítik — a nővér a
  // valódi CEDIS-panaszt választja ki; a triázs-logikát nem befolyásolják.
  function normSzo(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function elejen(h, t) { return (' ' + h.replace(/[^a-z0-9]+/g, ' ')).indexOf(' ' + t) >= 0; }   // a szó elején áll-e
  function panaszKereses(query) {
    var tokens = normSzo(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    var q = normSzo(query).trim(), res = [];
    (KB.complaints || []).forEach(function (p) {
      var nn = normSzo(p.name), kk = normSzo(p.category), al = (p.aliases || []).map(normSzo), aa = al.join(' ');
      var hay = nn + ' ' + kk + ' ' + aa;
      if (!tokens.every(function (t) { return hay.indexOf(t) >= 0; })) return;
      var score = 0;
      if (al.indexOf(q) >= 0) score += 150;     // pontosan egy rokon szó
      if (nn.indexOf(q) >= 0) score += elejen(nn, q) ? 100 : 20;   // teljes kifejezés a névben, szó elején többet ér
      if (nn.indexOf(tokens[0]) === 0) score += 25;   // névkezdet
      tokens.forEach(function (t) { if (nn.indexOf(t) >= 0) score += elejen(nn, t) ? 10 : 6; else if (aa.indexOf(t) >= 0) score += elejen(aa, t) ? 4 : 1; });
      res.push({ p: p, score: score });
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.map(function (r) { return r.p; });
  }
  // Panasz- vagy korváltás után a már nem ide tartozó válaszok törlése (a naplóból is),
  // hogy egy korábbi panaszhoz adott válasz ne számítson bele az új besorolásba.
  function valaszTorol(id) {
    var f = (KB.inputFields || []).filter(function (x) { return x.id === id; })[0];
    var volt = S.beteg[id] != null;   // két kérdésnek azonos lehet a felirata
    delete S.beteg[id]; delete S.autoMezo[id]; delete S.keziMezo[id]; if (S.hibasSzam) delete S.hibasSzam[id];
    if (f && volt) S.pathLog = S.pathLog.filter(function (x) { return x.lepes !== f.label; });
  }
  // Felnőttnél a csak gyermekre vonatkozó kritikus jel nem számít: ne tűnjön el szó nélkül, újra kell választani.
  function kritikusJelUtkozik() {
    var v = S.beteg.kritikusMegjelenes;
    if (v == null || !(S.utolso && S.utolso.szarmaztatott.gyermek === false)) return false;
    var sz = (KB.rules || []).filter(function (r) { return (r.condition || []).some(function (c) { return c.mezo === 'kritikusMegjelenes' && c.egyenlo === v; }); });
    return sz.length > 0 && sz.every(function (r) { return r.applies_to === 'gyermek'; });
  }
  function korUtan() {
    if (!kritikusJelUtkozik()) { megy('panaszKat'); return; }
    kritikusUjra();
  }
  function kritikusUjra() {
    valaszTorol('kritikusMegjelenes'); ertekel();
    S.kritikusUzenet = 'A választott jel csak gyermekre vonatkozik, a beteg viszont felnőtt. Kérem, válasszon újra.';
    if (S.step === 'kritikus') render(); else megy('kritikus');
  }
  // Van olyan válasz, amelyet csak bizonyos panaszoknál kínálunk (például „Stroke gyanúja nem merül fel”).
  function kinalhatoValasz(o) { return !o.csakPanaszok || o.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) >= 0; }
  function elavultValaszokTorlese() {
    var gy = S.utolso && S.utolso.szarmaztatott && S.utolso.szarmaztatott.gyermek;
    (KB.inputFields || []).forEach(function (f) {
      var masPanasz = f.csakPanaszok && f.csakPanaszok.length && f.csakPanaszok.indexOf(S.beteg.vezetoPanaszId) === -1;
      var nemGyermek = f.pediatricOnly && gy === false;
      var nemKinalt = (f.options || []).some(function (o) { return o.value === S.beteg[f.id] && !kinalhatoValasz(o); });
      var laztalan = LAZ_KERDES[f.id] && S.beteg[f.id] != null && !lazKerdesIllik(f.id);
      if (!masPanasz && !nemGyermek && !nemKinalt && !laztalan && !korhozNemIllik(f)) return;
      valaszTorol(f.id);
    });
    ertekel();
  }
  function panaszValaszt(p) {
    if (S.beteg.vezetoPanaszId && S.beteg.vezetoPanaszId !== p.id && S.autoMezo.fajdalomLokalizacio) {
      delete S.beteg.fajdalomLokalizacio; delete S.autoMezo.fajdalomLokalizacio;   // az előző panaszhoz előre kitöltött hely
    }
    S.beteg.vezetoPanaszId = p.id; ertekel(); elavultValaszokTorlese();
    naplo('Vezető panasz', p.name + ' (' + p.category + ')');
    megy('vital');
  }
  function panaszTetel(p, mutasdKat) {
    var it = el('button', 'c-item'); it.type = 'button';
    var nm = el('span', 'ci-name', p.name); it.appendChild(nm);
    // Szint-badge SZÁNDÉKOSAN nincs a panasz-gombon: a legtöbb panasznál a szintet a
    // módosítók döntik el (nem lenne konzisztens). A szint a döntési úton/eredményen látszik.
    if (mutasdKat) it.appendChild(el('span', 'ci-cat', p.category));
    it.onclick = function () { panaszValaszt(p); };
    return it;
  }
  RENDER.panaszKat = function (fo) {
    var c = kartya(lepesFelirat('panaszKat'), 'Mi a beteg fő panasza?', 'Keresés (köznyelvi szó is jó) vagy böngészés szervrendszer szerint.');
    var kereso = el('input', 'search-box'); kereso.type = 'text';
    kereso.placeholder = 'Keresés az összes panasz közt… (pl. mellkas, láz, fejfájás)';
    kereso.setAttribute('aria-label', 'Panasz keresése'); kereso.value = S.panaszKereso || '';
    c.appendChild(kereso);

    var tarto = el('div'); c.appendChild(tarto);
    var map = kategoriak();

    function rajzol() {
      tarto.innerHTML = '';
      var sz = (S.panaszKereso || '').trim();
      if (sz) {
        var lista = el('div', 'c-list');
        var talalatok = panaszKereses(sz);
        talalatok.forEach(function (p) { lista.appendChild(panaszTetel(p, true)); });
        if (!talalatok.length) lista.appendChild(el('div', 'skip-hint', 'Nincs találat. Próbáljon más szót, vagy válasszon kategóriát.'));
        tarto.appendChild(lista);
        if (!talalatok.length) kategoriaRacs();
      } else if (S.catKey) {
        var vissza = el('button', 'crumb', '← Összes kategória'); vissza.type = 'button';
        vissza.style.cssText += ';cursor:pointer;margin-bottom:10px';
        vissza.onclick = function () { S.catKey = null; rajzol(); };
        tarto.appendChild(vissza);
        tarto.appendChild(el('div', 'card-eye', S.catKey));
        var l2 = el('div', 'c-list');
        (map[S.catKey] || []).forEach(function (p) { l2.appendChild(panaszTetel(p, false)); });
        tarto.appendChild(l2);
      } else {
        // GYAKORI panaszok gyorsgombjai (busy-ED: egy koppintás a leggyakoribb ED-bemondásokra)
        var gyakoriIds = ['mellkasi-fajdalom-sziv-eredetu', 'hasi-fajdalom', 'legszomj', 'fejfajas', 'laz', 'szedules', 'hanyas-hanyinger', 'ajulas-ajulaskozeli-allapot', 'vegtaggyengeseg-cva-tunetek', 'alsovegtagi-serules'];
        var gyakori = gyakoriIds.map(function (id) { return (KB.complaints || []).filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
        if (gyakori.length) {
          var gyf = el('div', 'card-eye'); gyf.innerHTML = ikonSvg('bolt') + '<span>Gyakori panaszok</span>'; tarto.appendChild(gyf);
          var gy = el('div', 'gyakori-sor');
          gyakori.forEach(function (p) {
            var b = el('button', 'gyakori-chip'); b.type = 'button';
            b.appendChild(el('span', null, p.name));
            b.onclick = function () { panaszValaszt(p); };
            gy.appendChild(b);
          });
          tarto.appendChild(gy);
          tarto.appendChild(el('div', 'card-eye', 'Vagy böngésszen szervrendszer szerint'));
        }
        kategoriaRacs();
      }
    }
    function kategoriaRacs() {
        var grid = el('div', 'cat-grid');
        Object.keys(map).forEach(function (kat) {
          var b = el('button', 'cat-btn'); b.type = 'button';
          var ico = el('div', 'cat-ico'); ico.innerHTML = catIkon(kat); b.appendChild(ico);
          b.appendChild(el('div', 'cat-name', kat));
          // A CEDIS latinos kategórianevei forráshűek; magyar alcím segíti az új ápolót.
          var KAT_MAGYAR = { 'Gastrointestinalis': 'emésztőrendszeri', 'Genito-urinaris': 'vizelet- és nemi szervi',
            'Ophthalmológia': 'szemészeti', 'Exogén ártalmak': 'vegyi, elektromos, hő, víz', 'Ortopédiai': 'mozgásszervi',
            'Neurológiai': 'idegrendszeri', 'Légzőrendszeri': 'légúti, tüdő', 'Szív- és érrendszeri': 'kardiológiai',
            'Bőrgyógyászati': 'bőr', 'Mentális egészség': 'pszichiátriai', 'Nőgyógyászat': 'nőgyógyászati, terhesség',
            'Gyógyszerrel történő visszaélések': 'mérgezés, túladagolás, megvonás' };
          if (KAT_MAGYAR[kat]) b.appendChild(el('div', 'cat-hu', KAT_MAGYAR[kat]));
          b.appendChild(el('div', 'cat-cnt', map[kat].length + ' panasz'));
          b.onclick = function () { S.catKey = kat; S.panaszKereso = ''; kereso.value = ''; rajzol(); };
          grid.appendChild(b);
        });
        tarto.appendChild(grid);
    }
    kereso.oninput = function () { S.panaszKereso = this.value; rajzol(); };
    kereso.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); var first = tarto.querySelector('.c-item'); if (first) first.click(); } };
    rajzol();
    c.appendChild(navSor({}));
    fo.appendChild(c);
    setTimeout(function () { kereso.focus(); }, 40);
  };

  RENDER.vital = function (fo) {
    var c = kartya(lepesFelirat('vital'), 'Mért értékek', 'Azt írja be, amit megmértek.');
    // Széles képernyőn két oszlop: bal = lelet-beillesztés, jobb = ABCDE-vitálok (nincs görgetés).
    var wrap = el('div', 'vital-cols');
    var colL = el('div'); var colR = el('div');
    // lelet-beillesztés (bal)
    var ta = el('textarea', 'lelet'); ta.id = 'lelet-ta'; ta.setAttribute('aria-label', 'MedSol-lelet szövege'); ta.placeholder = 'MedSol-lelet szövege ide illeszthető, a program átveszi a mért értékeket. Kézzel is kitölthető.';
    if (S.leletRaw) ta.value = S.leletRaw;
    ta.oninput = function () { S.leletRaw = this.value; perzisztal(); };
    function leletbol() { S.leletRaw = ta.value; leletAtvesz(ta.value, $('lelet-msg')); if (kritikusJelUtkozik()) kritikusUjra(); else render(); }
    ta.addEventListener('paste', function () { setTimeout(leletbol, 0); });
    colL.appendChild(ta);
    var msg = el('div', 'lelet-msg'); msg.id = 'lelet-msg';
    if (S.leletMsg) msg.innerHTML = S.leletMsg;
    var gomb = el('button', 'btn btn-full', 'Paraméterek átvétele a leletből'); gomb.type = 'button';
    gomb.onclick = leletbol;
    colL.appendChild(gomb); colL.appendChild(msg);
    // A vitálparaméterek ABCDE logikai sorrendben (jobb): A–B légzés, C keringés, D tudat, E testhő.
    function vitalCsoport(cim, mezok, elso) {
      var f = el('div', 'klin-fejlec', cim); if (!elso) f.style.marginTop = '14px'; colR.appendChild(f);
      var g = el('div', 'param-grid');
      mezok.forEach(function (m) { g.appendChild(paramMezo(m[0], m[1], m[2], m[3], m[4], m[5])); });
      colR.appendChild(g);
    }
    vitalCsoport('A–B · Légzés', [
      ['rr', 'Légzésszám', '/perc', 1, 150, 1],
      ['spo2', 'SpO₂', '%', 1, 100, 1],
    ], true);
    vitalCsoport('C · Keringés', [
      ['hr', 'Pulzus', '/perc', 1, 350, 1],
      ['sys', 'Vérnyomás, szisztolés (felső)', 'Hgmm', 1, 350, 1],
      ['dia', 'Vérnyomás, diasztolés (alsó)', 'Hgmm', 1, 250, 1],
    ]);
    vitalCsoport('E · Testhőmérséklet', [
      ['temp', 'Testhő', '°C', 20, 45, 0.1],
    ]);
    colR.appendChild((function () { var f = el('div', 'klin-fejlec', 'D · Tudat (GCS)'); f.style.marginTop = '14px'; return f; })());
    colR.appendChild(gcsRacs());
    wrap.appendChild(colL); wrap.appendChild(colR);
    c.appendChild(wrap);
    c.appendChild(navSor({
      tovabb: function () { megy(kovetkezo('vital', 1)); },
      validate: vitalokErvenyesek,
      hint: function () { return Object.keys(VITAL_HATAR).some(nemSzam) ? SZAM_HINT : gcsFelig() ? 'A GCS félig van kitöltve. Adja meg mindhárom értéket, válassza a „Csak az összpontszám ismert” gombot, vagy a megadott értékre kattintva törölje.' : 'Az egyik érték biztosan téves. Ellenőrizze a pirossal jelölt mezőt. A felső vérnyomásnak nagyobbnak kell lennie az alsónál.'; }
    }));
    fo.appendChild(c);
  };

  // Elgépelt (fizikailag lehetetlen) értékkel ne lehessen továbblépni, mert abból is szint számolódna.
  var VITAL_HATAR = { rr: [1, 150], spo2: [1, 100], hr: [1, 350], sys: [1, 350], dia: [1, 250], temp: [20, 45] };
  function gcsFelig() { var n = ['gcsE', 'gcsV', 'gcsM'].filter(function (k) { return S.beteg[k] != null; }).length; return n > 0 && n < 3; }
  // Keringés- vagy légzésleállásnál (már MSTR 1) a lapon 0 is állhat. Más betegnél a 0 elgépelés, és tévesen enyhe szintet adna.
  function nullaJo(k) { return ['rr', 'hr', 'spo2', 'sys', 'dia'].indexOf(k) >= 0 && S.beteg[k] === 0 && padloMezoNelkul(k) === 1; }
  // Lehetetlen mért érték nem kerül a mért adatok közé. A 0-ról a többi adat dönt (nullaJo).
  function lehetetlen(k, v) { var h = VITAL_HATAR[k]; return !!h && v != null && (v !== 0 || k === 'temp') && (v < h[0] || v > h[1] || k !== 'temp' && v % 1 !== 0); }
  function vernyomasFordult() { var b = S.beteg; return b.sys != null && b.dia != null && b.dia >= b.sys && !(b.sys === 0 && b.dia === 0); }
  var vitalJelolok = {};
  // A számmezők szövegmezők, saját olvasóval, mert a type="number" böngészőnként mást csinál: a Safari magyar beállítással
  // elnyeli a kötőjelet és a szóközt („2-3” vércukorból 23 lesz), angollal a tizedesvesszőt („5,6” → 56), a Firefox pedig
  // üres mezőnek jelenti a nem számot. Ami nem egyetlen szám, az hibás, a beírt szöveg mentéskor is megmarad, hogy javítható legyen.
  function szamOlvas(szoveg) {   // üres mező: null, nem egyetlen szám: NaN
    var t = String(szoveg).replace(/[\u00AD\u200B-\u200F\u202A-\u202D\u2060-\u2069]/g, '').trim();   // a másolással bekerülő láthatatlan jel nem hiba
    return t === '' ? null : /^\d+([.,]\d+)?$/.test(t) ? parseFloat(t.replace(',', '.')) : NaN;
  }
  function hibasSzam(k) { return S.beteg[k] == null && S.hibasSzam ? S.hibasSzam[k] : undefined; }
  function szamBeir(k, ertek, szoveg) {   // a szoveg csak hibás beírásnál van megadva
    S.beteg[k] = szoveg == null ? ertek : null; S.hibasSzam = S.hibasSzam || {};
    if (szoveg == null) { delete S.hibasSzam[k]; return; }
    // Betűt, hétnél több számjegyet vagy hosszú szöveget tartalmazó beírásból csak a hiba ténye marad meg, mert név vagy TAJ-szám is lehet.
    var t = szoveg.trim();
    S.hibasSzam[k] = t.length > 20 || /[^\d\s.,<>~%°+\-–\/]/.test(t) || t.replace(/\D/g, '').length > 7 ? '?' : t;
  }
  function szamMezo(id, k, ertek) {
    if (S.beteg[k] != null) szamBeir(k, S.beteg[k]);   // a leletből átvett érték felülírja a korábbi hibás beírást
    var inp = el('input'); inp.type = 'text'; inp.id = id; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('inputmode', 'decimal');   // telefonon és táblagépen számbillentyűzet
    inp.value = hibasSzam(k) != null ? hibasSzam(k) : ertek == null ? '' : hu(ertek);
    // Sok szóközzel beillesztett szám a mező elhagyása után üresnek látszana.
    inp.onchange = function () { var v = szamOlvas(this.value); this.value = v == null ? '' : isNaN(v) ? this.value.trim() : hu(v); };
    return inp;
  }
  function pirosra(inp, rossz) { inp.style.borderColor = rossz ? 'var(--l1)' : ''; inp.style.background = rossz ? 'var(--l1b)' : ''; inp.setAttribute('aria-invalid', !!rossz); }
  function pirosLap() { return !!$('fo').querySelector('[aria-invalid="true"]'); }   // van-e hibás mező a képernyőn
  var MEZO_NEV = { hr: 'Pulzus', rr: 'Légzésszám', map: 'MAP', spo2: 'SpO₂', sys: 'Vérnyomás (szisztolés)', dia: 'Vérnyomás (diasztolés)', temp: 'Testhő', gcsE: 'GCS-szem', gcsV: 'GCS-verb.', gcsM: 'GCS-mot.', eletkorEv: 'Életkor (év)', eletkorHonap: 'Csecsemőkor (hónap)' };
  // Az egész felvétel hibás vagy félig kitöltött mezőinek neve.
  function hibasMezok() {
    var k = hibasVitalok().concat(Object.keys(S.hibasSzam || {}).filter(function (x) { return !VITAL_HATAR[x] && hibasSzam(x) != null; }));
    return k.filter(function (x, i) { return k.indexOf(x) === i; }).map(function (x) {
      return MEZO_NEV[x] || KB.inputFields.filter(function (f) { return f.id === x; })[0].label; }).concat(gcsFelig() ? ['GCS'] : []);
  }
  var SZAM_HINT = 'A pirossal jelölt mezőbe egyetlen számot írjon, például 89 vagy 5,6.';
  function nemSzam(k) { return hibasSzam(k) != null && isNaN(szamOlvas(hibasSzam(k))); }
  function hibasVitalok() {
    var b = S.beteg, h = Object.keys(VITAL_HATAR).filter(function (k) {
      return hibasSzam(k) != null || !(b[k] == null || nullaJo(k) || (b[k] >= VITAL_HATAR[k][0] && b[k] <= VITAL_HATAR[k][1] && (k === 'temp' || b[k] % 1 === 0)));
    });
    return vernyomasFordult() ? h.concat(['sys', 'dia']) : h;
  }
  function vitalokErvenyesek() { return !gcsFelig() && !hibasVitalok().length; }
  function paramMezo(kulcs, cimke, egyseg, min, max, step) {
    var w = el('div', 'pfield');
    var lab = el('label', null, cimke); lab.htmlFor = 'p-' + kulcs; w.appendChild(lab);
    var masikKor = { eletkorEv: 'eletkorHonap', eletkorHonap: 'eletkorEv' }[kulcs];
    // gyors kor-kategóriánál az eletkorEv csak helyettesítő érték — nem írjuk be pontos korként
    var inp = szamMezo('p-' + kulcs, kulcs, masikKor && S.beteg.korKat ? null : S.beteg[kulcs]);
    function plauzibilisJelzes() {
      var v = szamOlvas(inp.value), ki = isNaN(v) || v != null && !nullaJo(kulcs) && ((min != null && v < min) || (max != null && v > max) || (step === 1 && v % 1 !== 0));
      if ((kulcs === 'sys' || kulcs === 'dia') && vernyomasFordult()) ki = true;
      pirosra(inp, ki);
    }
    vitalJelolok[kulcs] = plauzibilisJelzes; plauzibilisJelzes();
    inp.oninput = function () {
      var sz = szamOlvas(this.value);
      // Lehetetlen érték nem kerül a mért adatok közé. A 0-ról a többi adat dönt (nullaJo).
      var rossz = isNaN(sz) || sz != null && (sz !== 0 || kulcs === 'temp') && ((min != null && sz < min) || (max != null && sz > max) || (step === 1 && sz % 1 !== 0));
      szamBeir(kulcs, sz, rossz ? this.value : null);
      // Kor-mezők KÖLCSÖNÖSEN KIZÁRÓAK: az egyik kitöltése törli a másikat és a gyors kor-kategóriát, hogy ne
      // legyen ellentmondó életkor (ami rossz korspecifikus vitál-sávot adhatna).
      if (masikKor && (sz !== null || S.beteg.korKat)) {
        S.beteg.korKat = null; szamBeir(masikKor, null);
        [].forEach.call(document.querySelectorAll('.kor-chip.sel'), function (x) { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); });
        if ($('p-' + masikKor)) { $('p-' + masikKor).value = ''; vitalJelolok[masikKor](); }
      }
      ertekel();
      Object.keys(vitalJelolok).forEach(function (k) { vitalJelolok[k](); });   // a vérnyomás párja és a 0 elfogadása a többi értéktől is függ
      fejlecFrissit(); kritikusBanner(); frissitNav(); perzisztal();
      if (kulcs === 'eletkorEv' || kulcs === 'eletkorHonap') korcsoportFrissit();
    };
    w.appendChild(inp);
    w.appendChild(el('div', 'u', egyseg));
    return w;
  }
  // dinamikus (KB-ből jövő) szám-mező, opcionális call, teljes újrarajzolással
  function paramMezoAlt(kulcs, cimke, help, min, max, step, utanCb) {
    var w = el('div', 'pfield');
    var lab = el('label', null, cimke); lab.htmlFor = 'din-' + kulcs; w.appendChild(lab);
    var inp = szamMezo('din-' + kulcs, kulcs, S.beteg[kulcs]);
    // Határon kívüli (elgépelt) értéknél a beírt szám a mezőben marad, és a Tovább nem enged, amíg ki nem javítják.
    pirosra(inp, hibasSzam(kulcs) != null);
    inp.oninput = function () {
      var sz = szamOlvas(this.value), rossz = isNaN(sz) || sz != null && ((min != null && sz < min) || (max != null && sz > max));
      szamBeir(kulcs, sz, rossz ? this.value : null); pirosra(this, rossz);
      S.keziMezo[kulcs] = true; ertekel(); fejlecFrissit(); kritikusBanner(); frissitNav(); perzisztal(); };
    w.appendChild(inp);
    if (help) w.appendChild(el('div', 'u', help));
    return w;
  }

  function gcsRacs() {
    var wrap = el('div');
    // Gyorsgomb a leggyakoribb esetre: éber beteg (GCS 15 = E4 V5 M6) egy koppintással.
    var gyorssor = el('div', 'gcs-gyors');
    var g15 = el('button', 'gcs-gyors-btn', '✓ Éber, GCS 15 (E4 V5 M6)'); g15.type = 'button';
    var mind15 = S.beteg.gcsE === 4 && S.beteg.gcsV === 5 && S.beteg.gcsM === 6;
    if (mind15) g15.classList.add('sel');
    g15.onclick = function () {
      S.beteg.gcs = null;
      if (S.beteg.gcsE === 4 && S.beteg.gcsV === 5 && S.beteg.gcsM === 6) { S.beteg.gcsE = null; S.beteg.gcsV = null; S.beteg.gcsM = null; }
      else { S.beteg.gcsE = 4; S.beteg.gcsV = 5; S.beteg.gcsM = 6; }
      ertekel(); render();
    };
    gyorssor.appendChild(g15);
    wrap.appendChild(gyorssor);
    var sorok = [{ k: 'gcsE', lbl: 'Szemnyitás (E)', max: 4 }, { k: 'gcsV', lbl: 'Verbális (V)', max: 5 }, { k: 'gcsM', lbl: 'Motoros (M)', max: 6 }];
    var secwrap = el('div', 'gcs-secwrap');
    sorok.forEach(function (s) {
      var sec = el('div', 'gcs-sec');
      sec.appendChild(el('div', 'gcs-lbl', 'GCS, ' + s.lbl));
      var nums = el('div', 'gcs-nums');
      for (var v = s.max; v >= 1; v--) (function (val) {
        var g = el('button', 'gnum' + (S.beteg[s.k] === val ? ' sel' : ''), String(val)); g.type = 'button'; g.setAttribute('aria-label', 'GCS ' + s.lbl + ': ' + val);
        g.onclick = function () { S.beteg[s.k] = S.beteg[s.k] === val ? null : val; S.beteg.gcs = null; ertekel(); render(); };
        nums.appendChild(g);
      })(v);
      sec.appendChild(nums);
      secwrap.appendChild(sec);
    });
    wrap.appendChild(secwrap);
    // Ha a bontás nem ismert (papírlap, átadás), az összpontszám önmagában is elég a szinthez.
    if (S.beteg.gcs != null || S.gcsOsszegNyitva) {
      var osec = el('div', 'gcs-sec'); osec.id = 'gcs-osszeg';
      osec.appendChild(el('div', 'gcs-lbl', 'GCS, csak az összpontszám ismert'));
      var onums = el('div', 'gcs-nums');
      for (var ov = 15; ov >= 3; ov--) (function (val) {
        var g = el('button', 'gnum' + (S.beteg.gcs === val ? ' sel' : ''), String(val)); g.type = 'button'; g.setAttribute('aria-label', 'GCS összpontszám: ' + val);
        g.onclick = function () { S.beteg.gcs = val; S.beteg.gcsE = null; S.beteg.gcsV = null; S.beteg.gcsM = null; ertekel(); render(); };
        onums.appendChild(g);
      })(ov);
      osec.appendChild(onums); wrap.appendChild(osec);
    } else {
      var ob = el('button', 'btn btn-ghost gcs-osszeg-btn', 'Csak az összpontszám ismert'); ob.type = 'button'; ob.id = 'gcs-osszeg-nyit';
      ob.onclick = function () { S.gcsOsszegNyitva = true; render(); };
      wrap.appendChild(ob);
    }
    var total = TriazsMotor.gcsOsszeg(S.beteg);
    var tot = el('div', 'gcs-total');
    tot.appendChild(el('div', 'gcs-total-num', total == null ? '–' : String(total)));
    tot.appendChild(el('div', 'gcs-total-desc', total == null ? 'GCS összeg' : 'GCS összeg / 15'));
    wrap.appendChild(tot);
    return wrap;
  }

  // Forrás-alapú KLINIKAI (ABCDE) besorolás a felületi csoportosításhoz.
  // Forrás: jegyzet 740-742 (A-B légzés/légút, C keringés, D eszmélet); a súlyos
  // nehézlégzés (A-B) sorában: intubált/asszisztált lélegeztetés + védtelen légút
  // (tankönyv 32, COT-2008 DIA 8/1999); ≥10% relatív O2-esés = Légzés (A-B) rule_06;
  // a "légútját védeni képtelen" a forrásban az eszméletlen (D) definícióhoz is kötődik
  // (CTAS LOC DIA 68), de a lelet légúti (A) — ezért A-B alá soroljuk, a D-kapcsolatot a súgó jelzi.
  var KLIN_CSOPORT = {
    legzesiJelek: 'AB', o2Akut: 'AB', relativO2Eses: 'AB', pefrSzazalek: 'AB',
    lelegeztetest_igenyel: 'AB', legutvedelem_keptelen: 'AB',
    keringesiAllapot: 'C', lazKullem: 'E',
    verzesSulyossag: 'MOD', serulesMagasRizikoju: 'MOD',
  };
  var KLIN_SORREND = [
    { k: 'AB', cim: 'A–B · Légzés és légút' },
    { k: 'C', cim: 'C · Keringés' },
    { k: 'E', cim: 'E · Láz / hőmérséklet' },
    { k: 'MOD', cim: 'Módosítók · vérzés, sérülési mechanizmus' },
    { k: 'egyeb', cim: 'Egyéb' },
  ];
  var AB_SORREND = { o2Akut: 0, legzesiJelek: 1, relativO2Eses: 2, pefrSzazalek: 3, lelegeztetest_igenyel: 4, legutvedelem_keptelen: 5 };

  // A kérdés magyarázata a tudásbázisból (sugo mező). A rövid mindig látszik, a hosszabb lenyitható.
  function sugoHozzaad(cel, f, mindigLatszik) {
    if (!f.sugo) return;
    if (mindigLatszik || f.sugo.length <= 130) { cel.appendChild(el('div', 'skip-hint', f.sugo)); return; }
    var d = el('details', 'skip-hint'); d.appendChild(el('summary', null, 'Mi számít ide?')); d.appendChild(el('div', null, f.sugo));
    cel.appendChild(d);
  }
  RENDER.megfigyeles = function (fo) {
    var c = kartya(lepesFelirat('megfigyeles'), 'Elsődleges meghatározók (A–B, C, láz) és módosítók', 'Csak az a kérdés jelenik meg, amely még változtathat a szinten.');
    var _kihagyoAlul = kihagyoGomb(c, 'Tovább, ezekre nem válaszolok', relevansMezok(mezokCsoportban('megfigyeles')), tovabb);
    var spo2Alacsony = S.beteg.spo2 != null && S.beteg.spo2 < 95;
    function lapKerdesei() {
      return mezokCsoportban('megfigyeles').filter(function (f) {
        if (f.id === 'legzesiJelek') return true;
        if (f.id === 'o2Akut' || f.id === 'relativO2Eses') return spo2Alacsony;
        return mezoRelevans(f);
      });
    }
    var lista = lapKerdesei();
    function tovabb() { kerdesekUtan(lista, lapKerdesei, function () { megy(kovetkezo('megfigyeles', 1)); }); }

    // már beírt numerikus adatok kontextusként (NEM kérdezzük újra)
    if (S.beteg.spo2 != null || S.beteg.rr != null) {
      var parts = [];
      if (S.beteg.spo2 != null) parts.push('SpO₂ ' + S.beteg.spo2 + '%');
      if (S.beteg.rr != null) parts.push('légzésszám ' + S.beteg.rr + '/perc');
      if (S.beteg.pefrSzazalek != null) parts.push('PEFR ' + S.beteg.pefrSzazalek + '%');
      c.appendChild(el('div', 'info-box', 'Rögzítve: ' + parts.join(' · ')));
    }

    function mezotRajzol(f, cel) {
      feltettJelol(f); ujKerdesJelzes(cel, f);
      cel.appendChild(el('div', 'card-eye', f.label));
      sugoHozzaad(cel, f);
      cel.appendChild(opcioKartyak(f, function () { render(); }));
      if (f.id === 'legzesiJelek') cel.appendChild(szamitottNehezlegzes());
      var sp = el('div', 'mezo-koz'); cel.appendChild(sp);
    }

    var vanMezo = false;
    var blokkTarto = el('div', 'abcde-wrap');
    KLIN_SORREND.forEach(function (grp) {
      var mezok = lista.filter(function (f) { return (KLIN_CSOPORT[f.id] || 'egyeb') === grp.k; });
      if (grp.k === 'AB') mezok.sort(function (a, b) { return (AB_SORREND[a.id] != null ? AB_SORREND[a.id] : 9) - (AB_SORREND[b.id] != null ? AB_SORREND[b.id] : 9); });
      if (!mezok.length) return;
      vanMezo = true;
      var blokk = el('div', 'klin-blokk');
      blokk.appendChild(el('div', 'klin-fejlec', grp.cim));
      // A-B blokk elején a krónikus/COPD figyelmeztetés (ha releváns)
      if (grp.k === 'AB' && spo2Alacsony && S.beteg.o2Akut && S.beteg.o2Akut !== 'akut') {
        var w = el('div', 'warn');
        w.innerHTML = ikonSvg('warn') + ' Krónikusan alacsony alapértéknél a nehézlégzés fokát a klinikai jelek, lehetőség szerint a PEFR alapján ítélje meg. Ha a szaturáció legalább 10%-kal a megszokott alatt van, az MSTR 1.';
        blokk.appendChild(w);
      }
      mezok.forEach(function (f) { mezotRajzol(f, blokk); });
      blokkTarto.appendChild(blokk);
    });
    c.appendChild(blokkTarto);
    if (!vanMezo) c.appendChild(el('div', 'skip-hint', 'Nincs további kérdés, továbbléphet.'));
    if (_kihagyoAlul) _kihagyoAlul();       // kihagyó gomb a döntő kérdések ALÁ

    c.appendChild(navSor({ tovabb: tovabb, hint: function () { return hibasHint(lista); }, validate: function () { return !hibasKerdes(lista); } }));
    fo.appendChild(c);
  };

  // A nehézlégzés-fokozat számított eredménye + honnan (proveniencia), forrással.
  function szamitottNehezlegzes() {
    var sz = (S.szamitott || {}).nehezlegzesFok;
    var box = el('div');
    if (!sz) return box;
    var FOK = { sulyos: 'Súlyos', kozepes: 'Közepes', enyhe: 'Enyhe', nincs: 'Nincs' };
    var lv = becsultSzint('nehezlegzesFok', sz.value);
    var d = el('div', 'reason'); d.style.marginTop = '8px';
    d.innerHTML = '<b>Nehézlégzés: ' + (FOK[sz.value] || sz.value) + '</b>' + (lv ? ' → MSTR ' + lv : '');
    box.appendChild(d);
    return box;
  }

  // Szervi/testüregi eredetű panaszok, ahol a fájdalom CTAS-definíció szerint mindig
  // centrális ("originates within a body cavity or organ") — a szabad Centrális/Perifériás
  // választás itt csak szórást okozna (két kolléga eltérő eredménye ugyanarra a panaszra,
  // 2026-07-21-i pilot-visszajelzés). Előre kitöltve (auto), de felülírható.
  var PANASZ_CENTRALIS_ALAPERTELMEZETT = ['hasi-fajdalom', 'mellkasi-fajdalom-nem-sziv-eredetu'];

  // Szabad szöveges megjegyzés: mi fáj, és több fájdalomnál melyikre vonatkozik a pontszám (felhasználói visszajelzés, 2026-12-21).
  // CSAK dokumentáció: a naplóba és az összegzésbe kerül, szabály nem használja, a szintet nem változtatja.
  var MI_FAJ = 'Mi fáj (megjegyzés)';
  // TAJ-szám (a kilencedik jegy ellenőrző szám) vagy magyar telefonszám: ne kerüljön a tárolóba és az exportba.
  function tajJo(s) { var d = s.replace(/\D/g, ''), o = 0; if (d.length !== 9) return false; for (var i = 0; i < 8; i++) o += +d[i] * (i % 2 ? 7 : 3); return o % 10 === +d[8]; }
  function azonositoTorol(t) {
    return String(t == null ? '' : t).replace(/(?:\+36|\b06)[ \-\/]?\d{1,2}[ \-\/]?\d{3}[ \-]?\d{3,4}\b/g, '')
      .replace(/\b\d{9}\b|\b\d{3}[ \-]\d{3}[ \-]\d{3}\b/g, function (m) { return /^\d{9}$/.test(m) || tajJo(m) ? '' : m; });
  }
  var AZON_UZENET = 'A TAJ-számnak vagy telefonszámnak látszó részt nem mentettük. Nevet, TAJ-számot ne írjon be.';
  function miFajMent(szoveg) {
    var t = azonositoTorol(szoveg).replace(/\s+/g, ' ').trim().slice(0, 120);
    if (t) { S.beteg.fajdalomSzoveg = t; naplo(MI_FAJ, t); return; }
    delete S.beteg.fajdalomSzoveg;
    S.pathLog = S.pathLog.filter(function (x) { return x.lepes !== MI_FAJ; });
  }
  function miFajMezo() {
    var d = el('div', 'mifaj');
    var l = el('label', 'card-eye', 'Mi fáj?'); l.htmlFor = 'p-fajdalomSzoveg'; d.appendChild(l);
    var i = el('input', 'mifaj-input'); i.type = 'text'; i.id = 'p-fajdalomSzoveg'; i.maxLength = 120; i.autocomplete = 'off';
    i.placeholder = 'pl. mellkas és bal váll, a pontszám a mellkasra vonatkozik';
    i.value = S.beteg.fajdalomSzoveg || '';
    i.setAttribute('aria-describedby', 'mifaj-sugo');
    i.oninput = function () { miFajMent(this.value); fig.hidden = azonositoTorol(this.value) === this.value; perzisztal(); };
    d.appendChild(i);
    var fig = el('div', 'val-uzenet', AZON_UZENET); fig.setAttribute('role', 'status'); fig.hidden = true; d.appendChild(fig);
    var h = el('div', 'skip-hint', 'Nem kötelező, a besorolást nem változtatja. Ha több minden fáj, írja ide, melyikre vonatkozik a pontszám, a hely és a jelleg. Nevet, TAJ-számot ne írjon be.');
    h.id = 'mifaj-sugo'; d.appendChild(h);
    return d;
  }

  RENDER.fajdalom = function (fo) {
    var c = kartya(lepesFelirat('fajdalom'), 'Mennyire fáj?', 'VAS 0–10. Ha fáj, a helyét és a jellegét is jelölje.');
    // VAS
    var zones = el('div', 'vas-zones');
    zones.appendChild(el('div', 'vas-zone vas-z0', 'Nincs / enyhe (0–3)'));
    zones.appendChild(el('div', 'vas-zone vas-z1', 'Közepes (4–7)'));
    zones.appendChild(el('div', 'vas-zone vas-z2', 'Súlyos (8–10)'));
    c.appendChild(zones);
    var nums = el('div', 'vas-nums');
    for (var v = 0; v <= 10; v++) (function (val) {
      var cls = val <= 3 ? 'vn0' : (val <= 7 ? 'vn1' : 'vn2');
      var b = el('button', 'vnum ' + cls + (S.beteg.fajdalomPont === val ? ' sel' : ''), String(val)); b.type = 'button';
      b.onclick = function () { S.beteg.fajdalomPont = val; S.keziMezo.fajdalomPont = true; delete S.beteg.fajdalomNincsAdat; if (val === 0) { valaszTorol('fajdalomLokalizacio'); valaszTorol('fajdalomJelleg'); miFajMent(''); } ertekel(); naplo('Fájdalom (VAS)', val + '/10'); render(); };
      nums.appendChild(b);
    })(v);
    c.appendChild(nums);
    c.appendChild(el('div', 'skip-hint', 'Ha a beteg nem tudja megmondani, az Ön megítélése számít.'));
    // Eszméletlen vagy nem együttműködő betegnél, hiányos papírlapnál: a hiány maradjon hiány, ne 0 pont.
    var nincs = el('button', 'btn btn-ghost btn-full vas-nincs' + (S.beteg.fajdalomNincsAdat ? ' sel' : ''), 'Nem értékelhető vagy nincs adat'); nincs.type = 'button'; nincs.id = 'vas-nincs';
    nincs.onclick = function () {
      delete S.beteg.fajdalomPont; delete S.keziMezo.fajdalomPont; S.beteg.fajdalomNincsAdat = true;
      valaszTorol('fajdalomLokalizacio'); valaszTorol('fajdalomJelleg'); miFajMent('');
      ertekel(); naplo('Fájdalom (VAS)', 'nem értékelhető vagy nincs adat'); render();
    };
    c.appendChild(nincs);

    var lokKotelezo = false, jelKotelezo = false, gyerek = !!(S.utolso && S.utolso.szarmaztatott.gyermek === true);   // gyermeknél a fájdalom helye nem számít (tankönyv 71. o.)
    var csakPont = valBe() && [1, 2].indexOf(padloMezoNelkul('fajdalomPont')) >= 0;
    if (S.beteg.fajdalomPont != null && S.beteg.fajdalomPont > 0 && !csakPont) {
      c.appendChild(miFajMezo());
      // szervi/testüregi panasznál a centrális auto-kitöltés (felülírható)
      if (!gyerek && S.beteg.fajdalomLokalizacio == null && !S.keziMezo.fajdalomLokalizacio &&
        PANASZ_CENTRALIS_ALAPERTELMEZETT.indexOf(S.beteg.vezetoPanaszId) !== -1) {
        S.beteg.fajdalomLokalizacio = 'centralis';
        S.autoMezo.fajdalomLokalizacio = { value: 'centralis', note: 'Testüregből eredő fájdalom, ezért centrális (tankönyv 37. o.).' };
      }
      var lok = (KB.inputFields || []).filter(function (f) { return f.id === 'fajdalomLokalizacio'; })[0];
      var jel = (KB.inputFields || []).filter(function (f) { return f.id === 'fajdalomJelleg'; })[0];
      lokKotelezo = !!lok && !gyerek; jelKotelezo = !!jel;
      if (lokKotelezo) { var sp1 = el('div'); sp1.style.height = '14px'; c.appendChild(sp1); c.appendChild(el('div', 'card-eye', 'Fájdalom helye')); sugoHozzaad(c, lok, true); c.appendChild(opcioKartyak(lok, function () { render(); })); }
      if (jel) { var sp2 = el('div'); sp2.style.height = '14px'; c.appendChild(sp2); c.appendChild(el('div', 'card-eye', 'Fájdalom jellege')); sugoHozzaad(c, jel, true); c.appendChild(opcioKartyak(jel, function () { render(); })); }
    }
    c.appendChild(navSor({
      tovabb: function () { megy(kovetkezo('fajdalom', 1)); },
      validate: function () {
        if (S.beteg.fajdalomPont == null) return !!S.beteg.fajdalomNincsAdat;
        if (lokKotelezo && S.beteg.fajdalomLokalizacio == null) return false;
        if (jelKotelezo && S.beteg.fajdalomJelleg == null) return false;
        return true;
      },
      hint: 'Válasszon pontszámot, 0 felett ' + (gyerek ? '' : 'a helyét és ') + 'a jellegét is.'
    }));
    fo.appendChild(c);
  };

  // A panaszhoz tartozó és a gyermekre vonatkozó kérdések közös lapja. Kötelező kérdésnél (enélkül a szint félrevezető
  // lenne) és amíg egyáltalán nincs szint, nincs kihagyó gomb, a Tovább pedig csak a válasz után engedélyezett.
  // Továbblépés kérdéseket tartalmazó lapról. Téves számmal nem enged. Ha a most beírt érték (vércukor) új kérdést
  // hozott, előbb azt mutatja meg, különben a súlyosabb szintet adó kérdés észrevétlenül kimaradna.
  function hibasKerdes(lista) { return lista.filter(function (f) { return hibasSzam(f.id) != null; })[0]; }
  function hibasHint(lista) { return nemSzam((hibasKerdes(lista) || {}).id) ? SZAM_HINT : 'A pirossal jelölt érték biztosan téves, ellenőrizze.'; }
  function kerdesekUtan(latott, mostani, fn) {
    var dh = hibasKerdes(latott);
    if (dh) { frissitNav(); var di = $('din-' + dh.id); if (di) di.focus(); return; }
    var uj = mostani().filter(function (f) { return latott.indexOf(f) < 0; })[0];
    if (uj) { S.ujKerdes = uj.id; render(); return; }
    fn();
  }
  function ujKerdesJelzes(cel, f) {
    if (S.ujKerdes !== f.id) return;
    S.ujKerdes = null;
    var j = el('div', 'warn', 'A beírt érték miatt ez a kérdés is számít.'); j.id = 'uj-kerdes'; cel.appendChild(j);
    setTimeout(function () { j.scrollIntoView({ block: 'center' }); }, 0);
  }
  function kerdesLap(fo, id, cim, alcim, mezok) {
    var c = kartya(lepesFelirat(id), cim, alcim);
    var kerdesek = relevansMezok(mezok);
    kerdesek = kerdesek.filter(kotelezoKerdes).concat(kerdesek.filter(function (f) { return !kotelezoKerdes(f); }));
    function nyitott(f) { return S.beteg[f.id] == null; }
    function nincsSzint() { return !(S.utolso && S.utolso.szint != null); }
    function hianyzik() { return kerdesek.some(function (f) { return kotelezoKerdes(f) && nyitott(f); }) || (nincsSzint() && kerdesek.some(nyitott)); }
    function tovabb() { kerdesekUtan(kerdesek, function () { return relevansMezok(mezok); }, function () { megy(kovetkezo(id, 1)); }); }
    var kotelezo = hianyzik();
    var alul = kotelezo ? null : kihagyoGomb(c, 'Tovább, ezekre nem válaszolok', kerdesek, tovabb);
    kerdesek.forEach(function (f) {
      feltettJelol(f); ujKerdesJelzes(c, f);
      c.appendChild(el('div', 'card-eye', f.label + (kotelezoKerdes(f) ? ' (kötelező)' : '')));
      sugoHozzaad(c, f);
      c.appendChild(opcioKartyak(f, function () { render(); }));
      var sp = el('div'); sp.style.height = '14px'; c.appendChild(sp);
    });
    if (alul) alul();     // kihagyó gomb a döntő kérdések ALÁ
    c.appendChild(navSor({
      tovabb: tovabb,
      validate: function () { return !hianyzik() && !hibasKerdes(kerdesek); },
      hint: function () { return hibasKerdes(kerdesek) ? hibasHint(kerdesek) : nincsSzint() ? 'Ennél a panasznál kötelező válaszolni, enélkül nincs szint.' : 'A kötelező kérdés nélkül a szint félrevezető lenne.'; }
    }));
    if (kotelezo && valBe()) {
      var ne = el('button', 'btn btn-ghost btn-full', 'A lapról nem derül ki'); ne.type = 'button'; ne.id = 'val-nincs-eredmeny'; ne.style.marginTop = '10px';
      ne.onclick = tovabb;
      c.appendChild(ne);
    }
    fo.appendChild(c);
  }
  RENDER.modosito = function (fo) {
    kerdesLap(fo, 'modosito', 'Panaszhoz tartozó kérdések', 'Csak az a kérdés jelenik meg, amely még változtathat a szinten.', lathatoModositok());
  };
  // Gyors-affordancia: „nincs releváns módosító" → egy koppintás továbblép (baseline érvényes; nem tippel).
  // Igaz, ha a képernyőn ténylegesen megjelenő mezők közül bármelyik SÚLYOSABB
  // (kisebb számú) szintet tudna adni a jelenleginél. Ilyenkor a "nincs releváns…"
  // gyorsgomb valótlant állítana: közvetlenül alatta ott állnak a döntő kérdések.
  function vanSulyosbitoMezo(mezok) {
    var padlo = S.utolso ? S.utolso.szint : null;
    return mezok.some(function (f) {
      var b = mezoLegjobbSzint(f.id);
      return b != null && (padlo == null || b < padlo);
    });
  }
  // Kihagyó gomb. Ha van a lapon súlyosbítani képes, megválaszolatlan kérdés, akkor
  // NEM állíthatjuk, hogy "nincs releváns" — a gomb ilyenkor a lap ALJÁRA kerül, és
  // kimondja, mit vállal az ápoló. (Lektori észrevétel: 45 éves szédülő betegnél a
  // gomb a "Szédülés jellege (MSTR 2/3)" kérdés FÖLÖTT állt, egy koppintás = MSTR 4.)
  function kihagyoGomb(c, cimke, mezok, tovabbFn) {
    if (vanSulyosbitoMezo(mezok)) {
      return function () {
        var b = el('button', 'nincs-mod-btn nincs-mod-btn-ovatos'); b.type = 'button';
        b.innerHTML = ikonSvg('warn') + ' <span>Tovább válasz nélkül (a szint túl enyhe lehet)</span>' +
          ' <span class="nm-arrow">→</span>';
        b.onclick = tovabbFn;
        c.appendChild(b);
      };
    }
    c.appendChild(nincsModositoGomb(cimke, tovabbFn));
    return null;
  }
  function nincsModositoGomb(cimke, tovabbFn) {
    var b = el('button', 'nincs-mod-btn'); b.type = 'button';
    b.innerHTML = cimke + ' <span class="nm-arrow">→</span>';
    b.onclick = tovabbFn;
    return b;
  }

  RENDER.gyermek = function (fo) {
    kerdesLap(fo, 'gyermek', 'Gyermekre vonatkozó megfigyelések', 'Csak az a kérdés jelenik meg, amely még változtathat a szinten.', gyermekMezok());
  };

  // A mért értékek olvasható, magyar címkés listája (eredmény-napló és összegzés használja).
  function mertErtekekSorok() {
    var v = [], b = S.beteg;
    if (b.hr != null) v.push('pulzus ' + b.hr + '/perc');
    if (b.rr != null) v.push('légzésszám ' + b.rr + '/perc');
    if (b.spo2 != null) v.push('SpO₂ ' + b.spo2 + '%');
    if (b.sys != null && b.dia != null) v.push('vérnyomás ' + b.sys + '/' + b.dia + ' Hgmm');
    else if (b.sys != null) v.push('szisztolés vérnyomás ' + b.sys + ' Hgmm');
    else if (b.dia != null) v.push('diasztolés vérnyomás ' + b.dia + ' Hgmm');
    if (b.temp != null) v.push('testhő ' + String(b.temp).replace('.', ',') + ' °C');
    var g = (S.utolso && S.utolso.szarmaztatott && S.utolso.szarmaztatott.gcs);
    if (g != null) v.push('GCS ' + g);
    return v.concat(['vercukor', 'pefrSzazalek', 'maghomerseklet'].map(mertSzoveg).filter(Boolean));
  }
  // Szöveges triázs-összegzés (a kötelező triázs-dokumentációhoz; MedSolba beilleszthető).
  // ---- Infekciókontroll / izolációs igény (nem szint-módosító, párhuzamos jelzés) ---
  function infekcioCfg() { return KB.infekciokontroll || { kerdesek: [], autoPanasz: {} }; }
  function infekcioKerdes(id) { return (infekcioCfg().kerdesek || []).filter(function (k) { return k.id === id; })[0] || null; }
  // A vezető panaszból automatikusan javasolt izolációs jelzés(ek).
  function infekcioAuto() {
    var m = infekcioCfg().autoPanasz || {};
    var id = m[S.beteg.vezetoPanaszId];
    return id ? [id] : [];
  }
  // Aktív jelzések: kézi kiválasztás, ha még nincs, a panaszból származó javaslattal seed-elve.
  function infekcioAktiv() {
    if (!Array.isArray(S.beteg.infekcio)) S.beteg.infekcio = infekcioAuto();
    return S.beteg.infekcio;
  }
  function infekcioToggle(id) {
    var a = infekcioAktiv();
    var i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.push(id);
    var k = infekcioKerdes(id);
    naplo('Infekciókontroll', (i >= 0 ? 'levéve: ' : 'jelölve: ') + (k ? k.cimke : id));
  }
  // Az aktív jelzések összegzése: típusok + PPE (deduplikálva).
  function infekcioOsszegzes() {
    var a = (S.beteg.infekcio && S.beteg.infekcio.length) ? S.beteg.infekcio : infekcioAktiv();
    if (!a.length) return null;
    var tipus = [], ppe = [];
    a.forEach(function (id) {
      var k = infekcioKerdes(id); if (!k) return;
      if (tipus.indexOf(k.tipus) < 0) tipus.push(k.tipus);
      if (ppe.indexOf(k.ppe) < 0) ppe.push(k.ppe);
    });
    return { tipus: tipus, ppe: ppe };
  }
  // A result-képernyő szerkeszthető infekció-vezérlője (mindig látszik: a kiszűrés kötelező).
  function infekcioVezerlo() {
    var cfg = infekcioCfg();
    var aktiv = infekcioAktiv();
    var wrap = el('div', 'klin-blokk'); wrap.style.marginTop = '10px';
    var ifj = el('div', 'klin-fejlec'); ifj.innerHTML = ikonSvg('shield') + '<span>' + (cfg.cim || 'Infekciókontroll — izolációs igény') + '</span>'; wrap.appendChild(ifj);
    // A chipek gombnak látszanak, de nem volt kérdés hozzájuk — az ápoló nem tudta, hogy jelölnie kell.
    wrap.appendChild(el('div', 'skip-hint', 'Jelölje, ami a betegre igaz (több is lehet):'));
    var hint = el('div', 'skip-hint', (cfg.megjegyzes || ''));
    wrap.appendChild(hint);
    var chips = el('div', 'inf-chips');
    (cfg.kerdesek || []).forEach(function (k) {
      var on = aktiv.indexOf(k.id) >= 0;
      var b = el('button', 'inf-chip' + (on ? ' on' : ''), (on ? '✓ ' : '') + k.cimke);
      b.type = 'button';
      b.onclick = function () { infekcioToggle(k.id); render(); };
      chips.appendChild(b);
    });
    wrap.appendChild(chips);
    var o = infekcioOsszegzes();
    if (o) {
      var ban = el('div', 'warn'); ban.style.background = '#FEF9E7'; ban.style.borderColor = '#B7950B'; ban.style.color = '#7D6608';
      ban.innerHTML = ikonSvg('warn') + ' <b>Izolációs igény:</b> ' + o.tipus.join(' + ') + '<br>PPE / elhelyezés: ' + o.ppe.join(' · ');
      wrap.appendChild(ban);
    }
    return wrap;
  }

  // Zavart tudatállapot vagy GCS < 14 → értékleltár (vagyontárgy-lista) szükséges.
  function zavartTudatE() {
    var gcs = TriazsMotor.gcsOsszeg(S.beteg);
    if (gcs != null && gcs < 14) return true;
    if (S.beteg.vezetoPanaszId === 'zavartsag' || S.beteg.vezetoPanaszId === 'modosult-tudatallapot') return true;
    if (S.beteg.furcsaViselkedesUjKeletu === true) return true;
    return false;
  }

  // Az app változatszáma: az összegzésbe is bekerül, hogy utólag látszódjon, melyik változat sorolt be.
  // Kiadáskor az index.html ?v= számával együtt léptetendő.
  var APP_VERZIO = '152';

  // Az app SAJÁT szabályai. A mérési sávok a tankönyv MEWS-táblájából valók (86. o.), de azt, hogy egy sáv melyik
  // MSTR-szintet adja, az app határozza meg, nem az MSTR. A többinél (delirium tremens, zajló anafilaxia, hirtelen
  // kettőslátás) a forrás nem ad szintet, vagy enyhébbet ad, az app a biztonság felé tér el.
  var SAJAT_SZABALY = ['esc_objektiv_vital_pontszam',
    'esc_rr_felnott_sulyos', 'esc_rr_felnott_kozepes_magas', 'esc_rr_felnott_bradypnoe',
    'esc_hr_felnott_sulyos', 'esc_hr_felnott_kozepes_magas', 'esc_hr_felnott_bradycardia',
    'esc_sbp_felnott_sulyos', 'esc_sbp_felnott_kozepes', 'esc_temp_hipotermia', 'esc_megvonas_delirium_tremens',
    'esc_allergia_anafilaxia', 'esc_kettoslatas_akut'];
  function sajatSzabaly(d) { return SAJAT_SZABALY.indexOf(d.szabalyId || d.id) >= 0; }
  // Igaz, ha a szintet KIZÁRÓLAG saját szabály adta (forrás szerinti szabály nem jutott ugyanoda).
  function csakSajatDontott(er) {
    var d = er.dontoSzabalyok || [];
    return d.length > 0 && d.every(sajatSzabaly);
  }
  var SAJAT_MEGJEGYZES = 'Ezt a szintet az app saját szabálya adta, nem az MSTR.';

  // A MedSolba másolt szöveg megfogalmazásai (mező → válasz → szöveg, null: nem írjuk ki).
  // Új válaszlehetőségnél ide is kell szöveg, a teljes_ellenorzes_jsc.js 16. pontja jelzi, ha hiányzik.
  var MEDSOL_SZOVEG = {
    kritikusMegjelenes: {"nincs": "ránézésre nem kritikus", "vitalis_distressz": "nyilvánvaló vitális disztressz, periarreszt", "csak_fajdalomra_reagal": "csak fájdalomra reagál", "aktiv_gorcs": "zajló görcsroham", "leszurkult_ernyedt": "leszürkült, erőtlen, merev tekintetű", "cianotikus_marvanyozott": "cianotikus vagy márványozott bőr", "etel_elutasitas_letargia": "nem eszik, érdektelen, levert, ingerlékeny vagy izomtónusa elveszett"},
    legzesiJelek: {"sulyos": "súlyos nehézlégzés", "kozepes": "közepes nehézlégzés", "enyhe": "enyhe nehézlégzés", "nincs": "nehézlégzés nincs"},
    nehezlegzesFok: {"sulyos": "súlyos nehézlégzés", "kozepes": "közepes nehézlégzés", "enyhe": "enyhe nehézlégzés", "nincs": "nehézlégzés nincs"},
    keringesiAllapot: {"sokk": "sokkos", "instabil": "keringése instabil", "stabil_potencialisan": "keringése stabil, de instabillá válhat", "normal": "keringése stabil"},
    lazKullem: {"immunszupprimalt": "immunszupprimált", "szeptikus": "szeptikus benyomást kelt", "sulyos_beteg": "súlyos beteg benyomását kelti", "jo_altalanos": "jó általános állapotú"},
    verzesSulyossag: {"eletet_vegtagot_veszelyezteto": "vérzékeny beteg, életet vagy végtagot veszélyeztető vérzés", "mersekelt_enyhe": "vérzékeny beteg, mérsékelt vagy enyhe vérzés", "izuleti_haemarthros": "vérzékeny beteg, ízületi vérzés gyanúja", "nem_verzekeny": null},
    serulesMagasRizikoju: {"true": "magas kockázatú sérülési mechanizmus", "false": "nem magas kockázatú sérülési mechanizmus"},
    fajdalomLokalizacio: {"centralis": "centrális", "periferias": "perifériás"},
    fajdalomJelleg: {"akut": "heveny", "kronikus": "krónikus"},
    relativO2Eses: {"true": "szaturációja legalább 10%-kal a megszokott alatt", "false": "szaturációja nem esett 10%-ot a megszokotthoz képest"},
    o2Akut: {"akut": "a szaturáció esése új keletű", "kronikus": "krónikusan alacsony szaturáció"},
    gyermekKullem: {"beteg": "lázas, betegnek tűnik", "nembeteg": "lázas, nem tűnik betegnek"},
    immunszupprimalt: {"true": "immunszupprimált", "false": "nem immunszupprimált"},
    stridor: {"nincs": "stridor nincs", "hallhato": "hallható stridor", "kifejezett": "kifejezett stridor", "elzarodott": "veszélyeztetett vagy elzáródott légút"},
    csecsemoApnoe: {"nincs": "apnoe nem volt", "most": "jelenleg vagy felvételkor apnoe", "ujkeletu": "új keletű apnoe vagy nehézlégzés", "kortortenet": "korábban volt apnoéja, most panaszmentes"},
    vigasztalhatatlanSiras: {"nincs": "nem sír vagy megnyugtatható", "ingerlekeny_megnyugtathato": "ingerlékeny, de megnyugtatható", "vigasztalhatatlan_stabil_vitalis": "vigasztalhatatlanul sír, vitális értékei stabilak", "vigasztalhatatlan_koros_vitalis": "vigasztalhatatlanul sír, vitális értékei kórosak"},
    izomtonus: {"normal": "izomtónusa normális", "csokkent_tonus": "izomtónusa csökkent", "tonustalan_fejet_nem_tartja": "tónustalan, fejét nem tartja"},
    jarasZavar: {"nincs": "járászavar nincs", "laz_nelkul": "járászavar láz nélkül", "lazzal": "járás- vagy testtartási zavar lázzal"},
    veleszuletettBetegseg: {"nincs": null, "stabil_potencialis": "veleszületett betegsége stabil", "gondozo_szerint_ellatas": "veleszületett betegsége miatt a gondozó szerint ellátásra szorul", "allapotromlas_azonnali": "veleszületett betegség, állapotromlás"},
    vercukorTunet: {"van": "vércukoreltéréssel összefüggő tünete van", "nincs": "vércukoreltéréssel összefüggő tünete nincs"},
    dehidraciofok: {"sulyos": "súlyos kiszáradás", "kozepes": "közepes kiszáradás", "enyhe": "enyhe kiszáradás", "lehetseges": "kiszáradás lehetséges, tünete nincs", "nincs": "kiszáradásra utaló jel nincs"},
    hipertoniaTunet: {"van": "magas vérnyomással összefüggő tünete van", "nincs": "magas vérnyomással összefüggő tünete nincs"},
    terhessegModosito: {"koldokzsinor_elolesese": "magzati testrész vagy köldökzsinór előesése", "huvelyi_verzes_3trimeszter": "hüvelyi vérzés a 3. trimeszterben", "vajudas_2perc_alatt": "vajúdik, a fájások között legfeljebb 2 perc telik el", "magzat_mozgas_szivveres_hiany": "magzatmozgás vagy magzati szívverés nem észlelhető", "fejfajas_odema_hasi_hipertenzio": "fejfájás a terhesség alatt", "lezajlott_szules": "lezajlott szülés, életveszélyes vérzés nélkül", "vajudas_2perc_felett": "vajúdik, a fájások között több mint 2 perc telik el", "magzatviz_szivargas": "magzatvízszivárgás lehetséges", "lezajlott_szules_verzes": "lezajlott szülés életveszélyes, atóniás vérzéssel", "egyik_sem": null},
    mentalisDepresszioOngyilkossag: {"egyertelmuen_veszelyezteto": "önmagára és környezetére egyértelműen veszélyes", "ongyilkossagi_kiserlet_vagy_pontos_terv": "öngyilkossági kísérlet vagy pontos terv", "aktiv_ongyilkossagi_szandek": "aktív öngyilkossági szándék", "szokesveszely": "szökésveszély", "biztonsagi_kockazat": "biztonsági kockázat", "ongyilkossagi_gondolat_terv_nelkul": "öngyilkossági gondolatok, terv nélkül", "depresszio_gondolat_nelkul": "depresszió, öngyilkossági gondolat nélkül"},
    biztonsagosMegfigyeles: {"megoldhato": "biztonságos megfigyelése megoldható", "nem_megoldhato": "biztonságos megfigyelése nem megoldható"},
    mentalisSzorongasHallucinacio: {"akut_pszichozis": "akut pszichózis", "sulyos_szorongas_agitacio": "súlyos szorongás vagy agitáció", "biztonsagi_kockazat": "biztonsági kockázat, szökésveszély", "kozepes_szorongas_agitacio_vagy_paranoia": "közepes szorongás, agitáció vagy paranoia", "enyhe_szorongas_stabil": "enyhe szorongás, stabil", "enyhe_szorongas_kronikus_hallucinacio": "enyhe szorongás vagy agitáció, krónikus hallucináció"},
    mentalisAlmatlansag: {"akut": "akut álmatlanság", "kronikus": "krónikus álmatlanság"},
    mentalisEroszakos: {"on_es_kozveszelyes": "ön- és közveszélyes, vagy erőszakos tervét pontosan kidolgozta", "biztonsagi_kockazat": "biztonsági kockázat, szökésveszély", "terv_nelkul": "erőszakos vagy közveszélyes, pontos terv nélkül"},
    mentalisSzocialis: {"eroszak_stressz": "fizikai vagy lelki erőszak, nagyfokú érzelmi stressz", "egyuttmukodesre_keptelen": "együttműködésre képtelen", "kronikus_nem_surgos": "krónikus, nem sürgős szociális helyzet"},
    mentalisFurcsaViselkedes: {"nem_kontrollalt": "viselkedése nem kontrollált", "biztonsagi_kockazat": "biztonsági kockázat, szökésveszély", "kontrollalt": "viselkedése kontrollált", "artalmatlan": "viselkedése ártalmatlan", "kronikus_nem_surgos": "krónikus, nem sürgős viselkedési állapot"},
    betegjoletiSzempontok: {"konfliktus_instabil": "konfliktus vagy instabil helyzet", "biztonsagi_kockazat_folyamatos_visszaeles": "biztonsági kockázat vagy folyamatban lévő visszaélés", "valoszinu_testi_nemi_eroszak": "valószínűsíthető testi, nemi vagy verbális bántalmazás", "bantalmazas_jelei_tortenete": "bántalmazás jelei vagy előzménye", "egyik_sem": null},
    gyermekViselkedeszavar: {"biztonsagi_kockazat_csaladi": "biztonsági kockázat, szökésveszély vagy családi nehézség", "akut_kornyezeti": "akut viselkedészavar vagy környezeti zavar", "tartos_problematikus": "tartósan problémás viselkedés", "kronikus_valtozatlan": "viselkedése a megszokotthoz képest változatlan", "veszelyes_onmagara_masokra": "önmagára vagy másokra veszélyes viselkedés", "nincs": null},
    nemiEroszakIdo: {"max_2ora": "legfeljebb 2 órája történt", "ket_tizenketto_ora": "2-12 órája történt", "tizenketto_ora_felett": "legalább 12 órája történt, sérülés nincs", "tizenketto_ora_felett_serult": "legalább 12 órája történt, sérüléssel"},
    palpitacioModosito: {"korabbi_cpr_ritmuszavar": "korábban újraélesztést igénylő ritmuszavara volt", "akut_friss_folyamatban": "friss, most is tartó panasz", "sziv_eredetu_mellkasi_fajdalom": "szív eredetűnek tűnő mellkasi fájdalom kíséri", "egyik_sem": null},
    mellkasiNemSzivJelleg: {"tepo_szaggato": "tépő, szaggató mellkasi fájdalom", "egyeb": "nem tépő, szaggató jellegű mellkasi fájdalom"},
    lelegeztetest_igenyel: {"true": "intubált vagy lélegeztetést igényel", "false": "lélegeztetést nem igényel"},
    legutvedelem_keptelen: {"true": "légútját nem védi", "false": "légútját védi"},
    nem_szuloszobai_ujszulott: {"true": "nem szülőszobán született újszülött", "false": null},
    borelfeketedes: {"igen": "bőrelfeketedés a panaszos területen", "nem": "bőrelfeketedés nem látható"},
    prehospitalisAjulas: {"igen": "a helyszínen eszméletvesztés volt, most éber", "nem": "eszméletvesztés nem volt"},
    furcsaViselkedesUjKeletu: {"uj_keletu_akut": "új keletű zavartság vagy viselkedésváltozás", "kronikus_valtozatlan": "zavartsága vagy viselkedése régóta változatlan"},
    kohogesJelleg: {"erosodo_kohoges_csecsemonel_elsapadassal": "kb. 1 hete erősödő köhögés, közben elsápad, szamárköhögés gyanúja", "elsapadas_keringesi_instabilitaskent": "köhögéskor elsápad, keringési instabilitás jele", "cyanotikus_kohoges_alatt": "köhögés közben cianotikus", "egyik_sem": null},
    apnoeStatus: {"zajlo": "apnoe a felvételkor", "kozelmultbeli": "nemrég apnoéra utaló epizód", "anamnesztikus": "a kórelőzményben apnoéra utaló epizód"},
    kiutesJelleg: {"purpura_petechia_beteg": "purpura vagy petechia, beteg benyomást kelt", "arc_periorbitalis_cellulitis": "cellulitis az arcon", "lokalizalt_cellulitis": "lokalizált cellulitis", "lokalizalt_kiutes": "lokalizált, nem gyulladt kiütés", "egyik_sem": null},
    szemkornyekiDuzzanatJelleg: {"gyulladt_cellulitis_gyanus": "gyulladt szemkörnyéki duzzanat, cellulitis gyanúja", "nem_gyulladt": "nem gyulladt szemkörnyéki duzzanat"},
    nyelesiNehezitettsegJelleg: {"nyaladzas_stridor": "nyáladzás és stridor", "lehetseges_idegen_test": "idegen test lehetséges", "nincs": "nyáladzás, stridor, idegen testre utaló jel nincs"},
    allergiaReakcio: {"aktiv_anafilaxia": "zajló anafilaxia gyanúja", "korabbi_sulyos_reakcio": "korábban súlyos allergiás reakciója volt", "nincs": "enyhe allergiás reakció, kiemelt kockázat nélkül"},
    megvonasSulyossag: {"zajlo_gorcs_dt": "megvonás, zajló görcs", "delirium_tremens": "delirium tremens, zajló görcs nélkül", "kozelmultbeli_gorcs_agitalt": "megvonás, nemrég zajlott görcs, súlyos szorongás, agitáció, szökésveszély vagy biztonsági kockázat", "nincs": "megvonás, görcs nélkül, enyhe tünetekkel", "kozepes_szorongas": "megvonás közepes szorongással vagy agitációval"},
    gerincNeuroDeficit: {"neuro_deficit": "neurológiai kiesés, vizelet- vagy székletürítési zavar", "nincs": "neurológiai kiesés nincs"},
    fejserulesNeuro: {"uj_fokalis": "új fokális neurológiai tünet", "nincs": "új fokális neurológiai tünet nincs"},
    orrverzesJelleg: {"csillapithatatlan": "nyomásra sem csillapodó orrvérzés", "nyomasra_all": "aktív orrvérzés, nyomásra csillapodik", "akut_nem_verzik": "friss orrvérzés, jelenleg nem vérzik", "visszatero": "visszatérő orrvérzés, jelenleg nem vérzik"},
    latasValtozas: {"akut_hirtelen": "hirtelen látásváltozás", "kronikus_fokozatos": "krónikus vagy fokozatos látásváltozás"},
    szedulesTipus: {"nem_pozicionalis": "nem helyzetfüggő szédülés", "pozicionalis": "helyzetfüggő szédülés, más neurológiai tünet nélkül", "kronikus": "krónikus vagy visszatérő szédülés"},
    fejfajasJelleg: {"hirtelen_legrosszabb": "hirtelen kezdődött, élete legrosszabb fejfájása", "latasi_zavar_szemfajdalom": "fejfájás látászavarral", "kronikus_visszaterodo": "krónikus vagy visszatérő fejfájás", "egyik_sem": null},
    gorcsAllapot: {"aktiv": "zajló görcsroham", "posztiktalis_modosult": "görcsroham után, tudata még nem tiszta", "kitisztult": "görcsroham után, tudata kitisztult, stabil", "nem_volt": "görcsroham nem volt"},
    strokeTunetKezdet: {"negy_es_fel_oran_belul": "a tünetek 4,5 órán belül kezdődtek", "tul_negy_es_fel_oran_vagy_megszunt": "a tünetek több mint 4,5 órája kezdődtek vagy megszűntek", "nincs_stroke_gyanu": "stroke gyanúja nem merül fel"},
    syncopeModosito: {"prodromalis_tunetek_nelkul": "ájulás előjelek nélkül", "uj_ritmuszavar_pulzusvaltozas": "ájulás, új keletű ritmuszavar vagy pulzusváltozás", "terhelesre_fellepo": "terhelésre jelentkező ájulás", "egyik_sem": "ájulás, nem terhelésre, új ritmuszavar nélkül", "prodroma_vagy_helyzetvaltozas": "ájulás bevezető tünetekkel vagy hirtelen felállásra"},
    toxAnyagKockazat: {"ismeretlen_vagy_magas_kockazatu": "ismeretlen vagy magas kockázatú anyag", "ismert_alacsony_kockazatu": "ismert, alacsony kockázatú anyag"},
    borElvaltozasJelleg: {"kronikus_nem_fertozott": "krónikus, nem fertőzött bőrelváltozás", "akut_gyulladt": "heveny, gyulladt vagy fertőzésre gyanús bőrelváltozás", "egyik_sem": null},
    sebJelleg: {"komplex_neurovaszkularis": "összetett seb, ér- vagy idegsérülés jeleivel", "aktiv_verzes_nyomast_igenyel": "aktívan vérző, nyomást igénylő seb", "sebvarrast_igenyel_tamponalt": "tamponált vagy varratot igénylő seb", "sebvarrast_nem_igenyel": "varratot nem igénylő seb", "nem_kontrollalt_arterias": "nem kontrollált artériás vérzés", "nincs_seb": null},
    verhanyasJelleg: {"friss_piros": "friss, piros vért hány", "kavealjszeru": "kávéaljszerű hányadék", "nincs": "a hányadék nem véres"},
    rektalisVerzesMennyiseg: {"nagy": "nagy mennyiségű végbélvérzés", "kozepes": "közepes mennyiségű végbélvérzés", "kis": "kis mennyiségű végbélvérzés"},
    huvelyiVerzesMennyiseg: {"nagy_massziv": "nagy mennyiségű hüvelyi vérzés", "mersekelt": "mérsékelt hüvelyi vérzés", "kis": "kis mennyiségű hüvelyi vérzés", "nincs_verzes": "hüvelyi vérzés nincs"},
    hasmenesJelleg: {"nagy_veres": "nagy mennyiségű vagy véres hasmenés", "enyhe": "enyhe hasmenés, jelentős folyadékvesztés nélkül"},
    szemSerulesModosito: {"athatolo_kemiai_eges_nem_megtekintheto": "áthatoló vagy égési szemsérülés, vagy a szem nem megtekinthető", "enyhe_latas_ep": "enyhe szemfájdalom, látása ép", "nincs": null, "hirtelen_latasromlas": "hirtelen látásváltozás"},
    fogElvesztes: {"fog_kieses_fogvesztes": "végleges fog kiesése vagy kimozdulása", "nincs": "végleges fog nem esett ki"},
    parafimozisGyanu: {"igen": "paraphimosis gyanúja", "nem": "paraphimosis és priapismus nincs", "priapismus": "priapismus"},
    vegtagSerulesModosito: {"neurovaszkularis_tunetek": "végtagsérülés ér- vagy idegsérülés jeleivel", "nyilt_tores": "nyílt törés", "lathato_deformitas": "látható deformitás", "szoros_gipsz_nv_tunetekkel": "szoros gipsz, ér- vagy idegtünettel", "szoros_gipsz_nv_nelkul": "szoros gipsz, ér- vagy idegtünet nélkül", "nincs": null},
    sebModosito: {"komplex_nv": "összetett seb, ér- vagy idegsérülés jeleivel", "aktiv_verzes": "aktívan vérző, nyomást igénylő seb", "tamponalt_vagy_varratot_igenyel": "tamponált vagy varratot igénylő seb", "varratot_nem_igenyel": "varratot nem igénylő seb", "nincs": null, "nem_kontrollalt_arterias": "nem kontrollált artériás vérzés"},
    amputacioTipus: {"vegtag": "traumás végtag-amputáció", "ujj": "traumás ujj- vagy ujjperc-amputáció", "nem_traumas": "nem traumás amputáció"},
    egesKiterjedes: {"tobb_mint_25": "az égés a testfelület több mint 25%-a", "szazalek_5_25": "az égés a testfelület 5-25%-a", "kevesebb_mint_5": "az égés a testfelület kevesebb mint 5%-a"},
    fagyasModosito: {"hideg_pulzus_nelkuli_vegtag": "hideg, pulzus nélküli végtag", "boron_jelentkezo_hidegartalom": "hidegártalom a bőrön", "nincs": null},
    borpirModosito: {"lokalizalt_cellulitis": "lokalizált cellulitis", "lokalizalt_borpir": "lokalizált bőrpír", "arc_cellulitis": "cellulitis az arcon vagy a szem körül", "purpura_petechia_beteg": "purpura vagy petechia, betegnek tűnik", "egyik_sem": null},
    borgyulladasKiterjedes: {"kiterjedt": "kiterjedt bőrgyulladás a végtagon", "lokalizalt": "lokalizált bőrgyulladás a végtagon"},
    verExpozicioKockazat: {"magas": "magas kockázatú vér- vagy váladékexpozíció", "alacsony": "alacsony kockázatú vér- vagy váladékexpozíció"},
    gerincRogzitesHosszu: {"igen": "hosszabb ideje gerincrögzítésben", "nem": "nincs hosszabb ideje gerincrögzítésben"},
    hallasvesztesKezdet: {"akut_hirtelen": "hirtelen hallásvesztés", "fokozatos": "fokozatos hallásvesztés"},
    genitalisTraumaEroszak: {"igen": "nemi erőszak gyanúja", "nem": null},
    idegentestTunet: {"nyaladzas_stridor_rekedtseg": "nyáladzás, stridor vagy rekedtség nyelészavarral", "nyelesi_nehezseg_hanyas": "nyelési nehezítettség vagy tartós hányás", "nincs": null},
    mergezesSzandek: {"kiserlet_vagy_terv": "öngyilkossági kísérlet vagy szándék", "szokesveszely": "szökésveszély vagy biztonsági kockázat", "gondolat_terv_nelkul": "öngyilkossági gondolat, terv nélkül", "nem_szandekos": "nem szándékos, öngyilkossági gondolata nincs"},
    orrSerulesVerzes: {"nem_csillapodik": "nyomásra sem csillapodó orrvérzés", "csillapodik_vagy_nincs": null},
    nyakiMerevseg: {"igen": "tarkókötöttség vagy meningeális jel", "nem": "tarkókötöttség nincs"},
    nyakiTraumaNeuro: {"igen": "nyaki sérülés neurológiai jellel vagy rekedtséggel", "nem": "neurológiai jel nincs"},
    torokfajasJelleg: {"nyaladzas_stridor_duzzanat": "nyáladzás, stridor, vagy az ajak, a nyelv, a garat duzzanata", "nehezen_nyel": "nyelési nehezítettség", "egyik_sem": null},
    szemVeszelyjel: {"hirtelen_latasromlas": "hirtelen látásváltozás", "athatolo_idegen_test": "áthatoló idegen test a szemben", "nincs": null},
    vegtagFajdalomJel: {"er_ideg": "a végtagon keringési zavar vagy neurológiai kiesés", "szoros_gipsz_nv_tunetekkel": "szoros gipsz miatti ér- vagy idegtünet", "szoros_gipsz": "szoros gipsz, ér- vagy idegtünet nélkül", "nincs": "a végtag keringése és beidegzése megtartott"},
    vegtagNeurovaszkularis: {"igen": "a végtagon ér- vagy idegkárosodás jele", "nem": null},
    erzeszavarKezdet: {"uj_keletu": "új keletű érzészavar", "kronikus": "régóta fennálló érzészavar"},
    vorosSzemKezdet: {"akut": "heveny szempanasz", "kronikus": "régóta fennálló szempanasz"},
    athatoloSerulesHelye: {"fej_nyak_torzs_proximalis": "áthatoló sérülés a fejen, a nyakon, a törzsön vagy a végtag felső részén", "konyok_terd_alatt": "áthatoló sérülés a könyök vagy a térd alatt"},
    egesKiemeltHely: {"igen": "legalább részleges bőrmélységű égés az arcon, a kézen, a lábfejen vagy a gáton", "nem": null},
    jaraskeptelenseg: {"igen": "újonnan nem tud járni", "nem": null},
    lazPetechia: {"igen": "láz bevérzéses bőrkiütéssel", "nem": null},
    kritikusLabor: {"igen": "kritikus laboreredmény", "nem": null},
    elektromosBorserules: {"igen": "látható bőrsérülés az áram be- vagy kilépési helyén", "nem": null},
    fulzugasAszpirin: {"igen": "aszpirin-túladagolás gyanúja", "nem": null},
    fulAmputacio: {"igen": "a fülkagyló amputációs sérülése", "nem": null},
    jelentosFogyas: {"igen": "jelentős fogyás", "nem": null},
    nagyErzelmiStressz: {"igen": "nagy fokú érzelmi stressz", "nem": null},
    tartosHanyas: {"igen": "tartós hányás", "nem": null},
    szajpadlasSzurtSeb: {"igen": "szúrt seb a szájpadláson", "nem": null},
    hetNaposnalFiatalabb: {"igen": "7 naposnál fiatalabb", "nem": null}
  };
  var MEDSOL_SZINT = { 1: 'azonnali', 2: 'kritikus', 3: 'sürgős', 4: 'kevésbé sürgős', 5: 'halasztható' };
  function hu(n) { return String(n).replace('.', ','); }
  function nagyKezdo(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // Mért értékek mezőnként, folyó szöveghez.
  function mertSzoveg(k) {
    var b = S.beteg;
    if (k === 'gcs') { var g = TriazsMotor.gcsOsszeg(b); return g != null ? 'GCS ' + g : null; }
    if (k === 'sys' || k === 'dia') {
      if (b.sys != null && b.dia != null) return 'vérnyomás ' + b.sys + '/' + b.dia + ' Hgmm';
      return b.sys != null ? 'szisztolés vérnyomás ' + b.sys + ' Hgmm' : b.dia != null ? 'diasztolés vérnyomás ' + b.dia + ' Hgmm' : null;
    }
    if (b[k] == null) return null;
    return { hr: 'pulzus ' + b.hr + '/perc', rr: 'légzésszám ' + b.rr + '/perc', spo2: 'SpO₂ ' + b.spo2 + '%', temp: 'testhő ' + hu(b.temp) + ' °C',
      vercukor: 'vércukor ' + hu(b.vercukor) + ' mmol/l', pefrSzazalek: 'PEFR ' + b.pefrSzazalek + '%', maghomerseklet: 'maghő ' + hu(b.maghomerseklet) + ' °C', fajdalomPont: 'fájdalom ' + b.fajdalomPont + '/10' }[k] || null;
  }
  var SERULES = /serul|trauma|amputacio|eges$|fagyas|horzsolas|harapas|seb$|fulladas|eroszak$|idegen-?test/;   // ezeknél szól a szövegben a sérülési mechanizmusról
  // Csak amit az ápoló maga választott ki. Az app által előre kitöltött, meg nem erősített válasz nem kerül be.
  function valaszSzoveg(k) {
    if (!S.keziMezo[k] || S.beteg[k] == null) return null;
    if (k === 'serulesMagasRizikoju' && S.beteg[k] === false && !SERULES.test(S.beteg.vezetoPanaszId || '')) return null;
    if (LAZ_KERDES[k] && !lazKerdesIllik(k)) return null;
    return (MEDSOL_SZOVEG[k] || {})[String(S.beteg[k])] || null;
  }
  // A gyermek pulzusa és légzésszáma táblázat alapján ad szintet, ezért itt az értéket és az életkort írjuk ki.
  function dontoNev(d, er) {
    var id = d.szabalyId || d.id || '', b = S.beteg;
    if (!/^band_/.test(id) || !mertSzoveg(id.slice(5))) return d.nev;
    return nagyKezdo(mertSzoveg(id.slice(5))) + ', ' + (b.eletkorHonap != null ? b.eletkorHonap + ' hónapos' : b.eletkorEv + ' éves') + ' gyermek, életkor szerinti táblázat → MSTR ' + er.szint;
  }
  // Mi alapján született a szint: a döntő szabályok feltételeiben szereplő, beírt adatok.
  function indokSzoveg(er) {
    var ki = [], osszetett = ['hr', 'rr', 'sys', 'temp', 'gcs'];
    // Az összesített pontszámnál csak a normál sávon (tankönyv 86. o.) kívüli értéket soroljuk fel.
    var NORMAL = { hr: [51, 100], rr: [9, 14], sys: [101, 199], temp: [36.1, 38], gcs: [15, 15] };
    function koros(k) { var v = k === 'gcs' ? TriazsMotor.gcsOsszeg(S.beteg) : S.beteg[k]; return v != null && (v < NORMAL[k][0] || v > NORMAL[k][1]); }
    (er.dontoSzabalyok || []).forEach(function (d) {
      var id = d.szabalyId || d.id, r = (KB.rules || []).filter(function (x) { return x.id === id; })[0];
      var mezok = r ? (r.condition || []).map(function (c) { return c.mezo; }) : /^band_/.test(id) ? [id.slice(5)] : [];
      if (mezok.indexOf('objektivVitalPontszam') >= 0) mezok = osszetett.filter(koros);
      mezok.forEach(function (m) {
        var sz = mertSzoveg(m) || valaszSzoveg(m === 'nehezlegzesFok' ? 'legzesiJelek' : m);
        if (m === 'fajdalomLokalizacio' || m === 'fajdalomJelleg') sz = null;
        if (sz && ki.indexOf(sz) < 0) ki.push(sz);
      });
    });
    return ki.length ? ki.join(', ') : 'a vezető panasz';
  }
  // A MedSolba másolt szöveg: csak a beírt és kiválasztott adatok, folyó szövegben.
  function osszegzoSzoveg(er) {
    var so = [], d = new Date(S.eset.vegTs || Date.now()), b = S.beteg;   // az eredmény ideje, nem a másolásé
    function p2(n) { return ('0' + n).slice(-2); }
    function van(x) { return x != null && x !== ''; }
    so.push('Triázs, ' + d.getFullYear() + '.' + p2(d.getMonth() + 1) + '.' + p2(d.getDate()) + '. ' + p2(d.getHours()) + ':' + p2(d.getMinutes()));
    if (S.eset.sorszam) so.push('Eset sorszáma: ' + S.eset.sorszam);
    if (S.azon.nev || S.azon.id) so.push([S.azon.nev, S.azon.id].filter(van).join(', '));
    if (S.azon.staff) so.push('Triázsolta: ' + S.azon.staff);
    var kor = b.korKat ? { 'Felnőtt': '18-75 éves', 'Idős75': '75 év feletti' }[b.korKat] : b.eletkorEv != null ? b.eletkorEv + ' éves' : b.eletkorHonap != null ? b.eletkorHonap + ' hónapos' : '';
    var pn = panaszNeve(); if (/^.[a-záéíóöőúüű]/.test(pn)) pn = pn.charAt(0).toLowerCase() + pn.slice(1);
    var elso = [kor ? kor + ' beteg' : '', pn ? 'vezető panasz: ' + pn : ''].filter(van).join(', ');
    if (elso) so.push(nagyKezdo(elso) + '.');
    var mert = ['hr', 'rr', 'spo2', b.sys != null ? 'sys' : 'dia', 'temp', 'gcs', 'vercukor', 'pefrSzazalek', 'maghomerseklet'].map(mertSzoveg).filter(van);
    if (mert.length) so.push(nagyKezdo(mert.join(', ')) + '.');
    if (b.fajdalomPont != null) so.push(b.fajdalomPont === 0 ? 'Fájdalma nincs.' :
      'Fájdalom ' + [b.fajdalomPont + '/10', valaszSzoveg('fajdalomLokalizacio'), valaszSzoveg('fajdalomJelleg')].filter(van).join(', ') + (b.fajdalomSzoveg ? ' (' + b.fajdalomSzoveg + ')' : '') + '.');
    var megf = (KB.inputFields || []).filter(function (f) { return !/^fajdalom/.test(f.id); }).map(function (f) { return valaszSzoveg(f.id); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    if (megf.length) so.push(megf.map(nagyKezdo).join('. ') + '.');
    if (er.szint != null) so.push('MSTR ' + er.szint + ' (' + MEDSOL_SZINT[er.szint] + '), indok: ' + indokSzoveg(er) + '.');
    var inf = MODUL.infekcio ? infekcioOsszegzes() : null;
    if (inf) so.push('Izoláció: ' + inf.tipus.join(', ') + '. Védőeszköz, elhelyezés: ' + inf.ppe.join(', ') + '.');
    if (MODUL.ertekleltar && zavartTudatE()) so.push('Értékleltár szükséges.');
    return so.join('\n');
  }
  function vagolapra(szoveg, gomb) {
    // A gomb eredeti tartalma (ikon és felirat) egyszer kerül mentésre, gyors ismételt kattintásnál is ez áll vissza.
    function felirat(sz, ido) {
      if (gomb._eredeti == null) gomb._eredeti = gomb.innerHTML;
      clearTimeout(gomb._idozito); gomb.textContent = sz;
      gomb._idozito = setTimeout(function () { gomb.innerHTML = gomb._eredeti; }, ido);
    }
    function kesz() { felirat('✓ Másolva', 1500); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(szoveg).then(kesz, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = szoveg; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      var siker = false; try { siker = document.execCommand('copy'); } catch (e) {}
      if (siker) kesz(); else felirat('A másolás nem sikerült', 2500);
      document.body.removeChild(ta);
    }
  }

  RENDER.eredmeny = function (fo) {
    var er = ertekel();
    valFelvesz(er);
    var c = el('div', 'card');
    c.appendChild(el('div', 'card-eye', 'Eredmény'));
    // Széles képernyőn két oszlop: bal = besorolás + döntés + jelzések, jobb = napló + részletes út.
    var ered = el('div', 'eredmeny-cols');
    var colA = el('div'); var colB = el('div');
    ered.appendChild(colA); ered.appendChild(colB); c.appendChild(ered);
    if (er.szint != null) {
      var badge = el('div', 'result-badge'); badge.style.background = szinSzint(er.szint); badge.style.color = er.szint === 3 ? 'var(--l3on)' : '';
      badge.appendChild(el('div', 'result-lv', String(er.szint)));
      badge.appendChild(el('div', 'result-name', 'MSTR ' + er.szint + ', ' + nevSzint(er.szint).toLowerCase()));
      var lvDef = (KB.levels || []).filter(function (l) { return l.level === er.szint; })[0] || {};
      badge.appendChild(el('div', 'result-wait', cimkezettIdo('Orvosi értékelés', lvDef.targetTime) + ' · Újraértékelés: ' + (lvDef.reassess || '')));
      colA.appendChild(badge);
      var reason = el('div', 'reason');
      var dontok = er.dontoSzabalyok || [];
      reason.appendChild(el('b', null, dontok.length > 1 ? 'Döntő szabályok:' : 'Döntő szabály:'));
      dontok.forEach(function (d) {
        var sor = el('div', 'donto-sor', dontoNev(d, er) + ' ');
        if ((d.forras || []).length) sor.appendChild(el('span', 'reason-src', Folyamatabra.forrasSzoveg(d.forras)));
        reason.appendChild(sor);
      });
      if (csakSajatDontott(er)) reason.appendChild(el('div', 'reason-src', SAJAT_MEGJEGYZES));
      colA.appendChild(reason);
      // dokumentáció: összegzés vágólapra (MedSolba illeszthető) + nyomtatás
      var dok = el('div', 'nav-row'); dok.style.marginTop = '4px'; dok.classList.add('no-print');
      var cp = elIko('button', 'btn btn-ghost', 'complaint', 'Összegzés vágólapra (MedSolba illeszthető)'); cp.type = 'button';
      cp.onclick = function () { vagolapra(osszegzoSzoveg(er), cp); };
      dok.appendChild(cp);
      var pr = elIko('button', 'btn btn-ghost', 'printer', 'Nyomtatás'); pr.type = 'button';
      pr.onclick = function () { window.print(); };
      dok.appendChild(pr);
      colA.appendChild(dok);
      var ny = el('div', 'csak-nyomtatva'), nd = new Date(S.eset.vegTs || Date.now()); function n2(n) { return ('0' + n).slice(-2); }
      ny.appendChild(el('div', null, 'Triázs időpontja: ' + nd.getFullYear() + '. ' + n2(nd.getMonth() + 1) + '. ' + n2(nd.getDate()) + '. ' + n2(nd.getHours()) + ':' + n2(nd.getMinutes())));
      ny.appendChild(el('div', 'cimke-hely', 'Betegcímke')); c.insertBefore(ny, c.firstChild);
      // Betegút / elhelyezés (diszpozíció) — a triázs után
      var buBtn = elIko('button', 'btn btn-full', 'utvonal', 'Betegút és elhelyezés'); buBtn.type = 'button';
      buBtn.classList.add('no-print'); buBtn.style.marginTop = '4px';
      buBtn.onclick = function () { S.betegutElozoStep = 'eredmeny'; S.step = 'betegut'; render(); };
      if (MODUL.betegut) colA.appendChild(buBtn);
    } else {
      colA.appendChild(el('div', 'result-none', 'Egyetlen szabály sem teljesült, ezért nincs javaslat. Ellenőrizze a kitöltést, vagy soroljon be az MSTR szerint.'));
      // ZSÁKUTCA-JAVÍTÁS: eddig a Betegút kizárólag akkor volt elérhető, ha a motor adott szintet —
      // pedig épp az atipikus, nehezen besorolható betegnél kell leginkább az elhelyezési út
      // (és torlódás alatt a három betegút). A szint ilyenkor KÉZI, ezt jelezzük is.
      var buBtn2 = elIko('button', 'btn btn-ghost btn-full', 'utvonal', 'Betegút és elhelyezés (kézi besorolással)');
      buBtn2.type = 'button'; buBtn2.classList.add('no-print'); buBtn2.style.marginTop = '8px';
      buBtn2.onclick = function () { S.betegutElozoStep = 'eredmeny'; S.step = 'betegut'; render(); };
      if (MODUL.betegut) colA.appendChild(buBtn2);
    }

    // előre kitöltött, megerősítésre váró (derivált) mezők jelzése
    var autoNyitott = Object.keys(S.autoMezo).filter(function (id) { return !S.keziMezo[id] && S.autoMezo[id].confirm; });
    if (autoNyitott.length) {
      var cimkeMap = {}; (KB.inputFields || []).forEach(function (f) { cimkeMap[f.id] = f.label; });
      var da = el('div', 'warn'); da.style.background = '#EBF5FB'; da.style.borderColor = 'var(--l5s)'; da.style.color = '#1A5276';
      da.innerHTML = ikonSvg('bolt') + ' <b>Előre kitöltve (megerősítendő):</b> ' + autoNyitott.map(function (id) {
        var op = ((KB.inputFields || []).filter(function (f) { return f.id === id; })[0] || {}).options || [];
        var val = (op.filter(function (o) { return o.value === S.beteg[id]; })[0] || {}).label || S.beteg[id];
        return (cimkeMap[id] || id) + ' → ' + val;
      }).join(' · ') + '. Ellenőrizze a klinikai kép alapján.';
      colA.appendChild(da);
    }

    // infekciókontroll / izolációs igény (szerkeszthető, mindig látszik — a kiszűrés kötelező)
    if (MODUL.infekcio) colA.appendChild(infekcioVezerlo());

    // zavart tudat / GCS < 14 → értékleltár szükséges
    if (MODUL.ertekleltar && zavartTudatE()) {
      var lz = el('div', 'warn'); lz.style.background = '#FEF9E7'; lz.style.borderColor = '#B7950B'; lz.style.color = '#7D6608';
      lz.innerHTML = ikonSvg('warn') + ' <b>Zavart tudatállapot / GCS &lt; 14</b> — <b>értékleltár szükséges</b>.';
      colA.appendChild(lz);
    }

    // forrás-intelmek (KB.figyelmeztetoSzabalyok) — olyan forrás-kikötések, amelyeket
    // számszerű küszöbbé alakítani nem lehet, de a besorolásnál tudni KELL róluk.
    intelemSorok(er).forEach(function (d) { colA.appendChild(d); });

    // figyelmeztetések (összevont, hiányzó mezők)
    var w = warnSor(er);
    if (w) colA.appendChild(w);

    // dinamikus kihagyás átlátható jelzése
    var kih = kihagyottKerdesek();
    if (kih > 0 && er.szint != null) {
      var note = el('div', 'reason');
      note.style.background = '#EAFAF1'; note.style.color = 'var(--l4t)';
      note.innerHTML = ikonSvg('bolt') + ' ' + kih + ' kérdés kimaradt, mert a válasz az <b>MSTR ' + er.szint + '</b> szinten nem változtatna.';
      colA.appendChild(note);
    }

    // döntési napló (ápolói lépések) — jobb oszlop
    if (S.pathLog.length) {
      var pl = el('div', 'pathlog');
      pl.appendChild(el('h3', null, 'Kitöltési napló'));
      // A döntés ALAPJA — a mért értékek — eddig csak a lenyitható részletes útban látszott.
      var mert = mertErtekekSorok();
      if (mert.length) {
        var mrow = el('div', 'plrow');
        mrow.appendChild(el('div', 'pl-n', '⌁'));
        var mb = el('div'); mb.style.flex = '1';
        mb.appendChild(el('div', 'pl-step', 'Mért értékek'));
        mb.appendChild(el('div', 'pl-choice', mert.join(' · ')));
        mrow.appendChild(mb); pl.appendChild(mrow);
      }
      S.pathLog.forEach(function (r, i) {
        var row = el('div', 'plrow');
        row.appendChild(el('div', 'pl-n', String(i + 1)));
        var b = el('div'); b.style.flex = '1';
        b.appendChild(el('div', 'pl-step', r.lepes));
        b.appendChild(el('div', 'pl-choice', r.valasztas));
        row.appendChild(b);
        pl.appendChild(row);
      });
      colB.appendChild(pl);
    }

    // részletes döntési út (flowchart, forráshivatkozásokkal) — összecsukható — jobb oszlop
    var det = el('details', 'detour-wrap');
    var sum = el('summary', null, 'Részletes döntési út és forráshivatkozások');
    det.appendChild(sum);
    var body = el('div', 'detour-body');
    var fchart = el('div'); body.appendChild(fchart);
    var jm = el('div', 'jelmagyarazat');
    jm.innerHTML = '<span>✔ teljesült</span><span>+N további: nem teljesült vagy hiányzik az adat</span><span>a szabályra kattintva látszik a forrása</span>';
    body.appendChild(jm);
    det.appendChild(body);
    colB.appendChild(det);
    Folyamatabra.folyamatabraRajzol(fchart, er, KB, reszletMutat);

    // navigáció
    var row = el('div', 'nav-row');
    var back = el('button', 'btn btn-ghost', '← Vissza'); back.type = 'button'; back.onclick = vissza;
    row.appendChild(back);
    row.appendChild(el('span', 'spacer'));
    var uj = elIko('button', 'btn', 'refresh', 'Új beteg'); uj.type = 'button'; uj.onclick = ujBeteg;  // archiválja az elkészültet az Előzményekbe
    row.appendChild(uj);
    c.appendChild(row);

    c.appendChild(el('div', 'footnote', 'Döntéstámogató eszköz, a besorolás szakmai felelőssége a triázs ápolóé. A szabályok forrása a Triázs tankönyv 2.0 (2016), az MSTR oktatói jegyzet (2022), az MSOTKE-MSTR munkacsoport posztere és a CTAS COT-2008, oldalszám szerint. Ha a szintet csak az app saját szabálya adta, azt az eredmény külön jelzi. App v' + APP_VERZIO + '.'));
    fo.appendChild(c);
  };

  // Hiányzó válaszra addig figyelmeztetünk, amíg az a mostaninál súlyosabb szintet adhatna. A visszaadott szám a legsúlyosabb elérhető szint.
  function intelemHatar(id, er) {
    var kh = (er.szarmaztatott || {}).eletkorHonap;
    if (id === 'int_laz_kullem_hianyzik_gyermek') return kh >= 192 ? 5 : kh > 36 ? 3 : 2;       // 16 éves kortól a felnőtt kérdés szól
    if (/^int_magas_vernyomas/.test(id)) return S.beteg.vezetoPanaszId === 'hipertenzio' ? 5 : /_(200_sys|110_dia)$/.test(id) ? 3 : 2;   // ott maga a kérdés jelenik meg
    return /^int_(laz_kullem|alacsony_vernyomas|gyermek_vernyomas)/.test(id) ? 2 : null;
  }
  // A tudásbázisból jövő forrás-intelmek dobozai (szint-módosítás NÉLKÜL).
  function intelemSorok(er) {
    return ((er && er.figyelmeztetesek) || [])
      .filter(function (f) { return f.tipus === 'forras_intelem' || f.tipus === 'sav_tanacsado'; })
      .filter(function (f) { var h = intelemHatar(f.szabalyId, er); return h == null || er.szint == null || er.szint > h; })
      .map(function (f) {
        var d = el('div', 'warn');
        var fej = el('div', ''); fej.innerHTML = ikonSvg('warn');
        fej.appendChild(el('span', '', f.szoveg));      // textContent — nem HTML
        d.appendChild(fej);
        var fsz = Folyamatabra.forrasSzoveg(f.forras || []);
        if (fsz) d.appendChild(el('div', 'footnote', 'Forrás: ' + fsz));
        return d;
      });
  }
  // Pulzus, felnőttnél vérnyomás, gyermeknél légzésszám, láznál testhő, vagy fájdalompontszám nélkül az MSTR 4-5 nem végleges.
  function veglegesHianyzik(er) {
    if (!er || er.szint == null || er.szint < 4) return [];
    var sz = er.szarmaztatott || {}, gy = sz.gyermek === true, nm = nemMertek();
    // Láz panasznál és 0-3 hónapos csecsemőnél a testhő is dönt (tankönyv 35. és 70. o.).
    var laz = S.beteg.vezetoPanaszId === 'laz' || (sz.eletkorHonap != null && sz.eletkorHonap <= 3) ? ['testhő'] : [];
    return (gy ? ['pulzus', 'légzésszám'] : ['pulzus', 'vérnyomás', 'szisztolés vérnyomás']).concat(laz, ['fájdalompontszám']).filter(function (x) { return nm.indexOf(x) >= 0; });
  }
  function warnSor(er) {
    // MSTR 1-2-nél a hiány csak az összegzésben szerepel, az ellátást nem késleltetjük vele.
    if (!er || er.szint == null || er.szint <= 2) return null;
    var nm = nemMertek(), vn = valaszNelkuliek();
    if (!nm.length && !vn.length) return null;
    var hianyzik = veglegesHianyzik(er), eros = hianyzik.length > 0;
    var d = el('div', 'warn' + (eros ? ' warn-danger' : '')); d.id = 'hianyzo-adat';
    if (eros) d.appendChild(el('div', null, nagyKezdo(hianyzik.join(', ').replace(/, ([^,]*)$/, ' és $1')) + ' nélkül az MSTR ' + er.szint + ' nem végleges.'));
    if (nm.length) d.appendChild(el('div', null, 'Nem mért: ' + nm.join(', ')));
    if (vn.length) d.appendChild(el('div', null, 'Nincs megválaszolva: ' + vn.join(' · ')));
    return d;
  }

  // ---- VALIDÁLÁSI MÓD: esetsorszám, automatikus mentés, export ---------------
  // Bekapcsolás: az első lépésnél a Bekapcsolás gomb, a cím végére írt ?validalas=1, vagy az Előzmények ablak alján. Az esetek a 12 órás
  // törlés alól kivételek, exportálás és kézi törlés után tűnnek el. A besorolást nem érinti.
  var STORE_VAL = 'mstr_validalas_v1', STORE_VAL_ESET = 'mstr_validalas_esetek_v1', STORE_VAL_SERULT = 'mstr_validalas_esetek_serult';
  var VAL_NEM_MENTHETO = 'Ez a böngésző nem engedi az adatok mentését, ezért a validálási mód itt nem használható.';
  var VAL_MEZOK = ['rr', 'hr', 'spo2', 'sys', 'dia', 'temp', 'gcsE', 'gcsV', 'gcsM', 'fajdalomPont'];
  function valAllapot() { try { return JSON.parse(localStorage.getItem(STORE_VAL) || '{}') || {}; } catch (e) { return {}; } }
  function valAllapotMent(o) { try { localStorage.setItem(STORE_VAL, JSON.stringify(o)); } catch (e) {} }
  function valBe() { return !!valAllapot().be; }
  function valKapcsol(be) { var o = valAllapot(); o.be = !!be; valAllapotMent(o); }
  function valEsetek() {
    try { return tombOlvas(STORE_VAL_ESET); }
    catch (e) {   // sérült lista: a nyers szövegét félretesszük, hogy menthető maradjon
      try { var ny = localStorage.getItem(STORE_VAL_ESET); if (ny) localStorage.setItem(STORE_VAL_SERULT, ny); } catch (e2) {}
      return [];
    }
  }
  function valEsetekMent(a) { try { localStorage.setItem(STORE_VAL_ESET, JSON.stringify(a)); return true; } catch (e) { return false; } }
  // Sorszám: legfeljebb öt számjegy, elé egy vagy két betű írható. Név és TAJ-szám így nem írható be. A vezető nullák
  // elmaradnak, mert az Excel is eldobná őket (001 → 1).
  function sorszamJo(v) { return /^(?:[A-Za-z]{1,2}-?)?\d{1,5}$/.test(v); }
  function sorszamAlak(v) { return /^\d+$/.test(v) ? String(parseInt(v, 10)) : v.toUpperCase(); }
  var SORSZAM_HIBA = 'A sorszám csak szám lehet, legfeljebb öt számjegy, például 128. Elé egy vagy két betű írható.';
  var KITOLTO_HIBA = 'A kitöltő jele monogram legyen, például KA.';
  function kitoltoJo(v) { return /^[A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű]{1,4}\d?$/.test(v); }
  function valValaszok(b) {
    var o = {}; b = b || S.beteg;
    Object.keys(b).sort().forEach(function (k) { var v = b[k]; if (v != null && v !== '' && !/^_/.test(k)) o[k] = v; });
    return o;
  }
  // Változott-e a képernyőn lévő eset a mentett sorához képest?
  function valValtozott(rec) {
    return JSON.stringify([valValaszok(), S.eset.nem || '', S.eset.jel || {}, S.eset.megj || '']) !== JSON.stringify([valValaszok(rec.b || {}), rec.nem || '', rec.jel || {}, rec.megj || '']);
  }
  function valFelvesz(er) {
    if (!valBe() || !S.beteg || !Object.keys(S.beteg).length) return;
    if (!S.eset.id) { S.eset.id = ujId(); S.eset.ts = most(); }
    var a = valEsetek(), i = a.map(function (x) { return x.id; }).indexOf(S.eset.id), regi = a[i];
    var valasz = valValaszok();
    var rec = { id: S.eset.id, ts: S.eset.ts, sorszam: S.eset.sorszam || '', kitolto: (regi && regi.kitolto) || valAllapot().kitolto || '', app: APP_VERZIO, allapot: er.szint == null ? 'nincs eredmény' : veglegesHianyzik(er).length ? 'nem végleges' : 'kész',
      szint: er.szint, elso: regi ? (regi.elso !== undefined ? regi.elso : regi.szint) : er.szint, jav: regi ? (regi.jav || 0) + (JSON.stringify(valValaszok(regi.b || {})) !== JSON.stringify(valasz) ? 1 : 0) : 0,
      nem: S.eset.nem || '', jel: S.eset.jel || {}, megj: S.eset.megj || '', szabaly: (er.dontoSzabalyok || []).map(function (d) { return d.szabalyId || d.id; }), nev: (er.dontoSzabalyok || []).map(function (d) { return dontoNev(d, er); }),
      sajat: csakSajatDontott(er), panasz: panaszNeve(), nemMert: !S.beteg.vezetoPanaszId && VAL_MEZOK.every(function (k) { return S.beteg[k] == null; }) ? ['nem kérdezte, a szint az első megtekintésből adódott'] : nemMertek(), valaszNelkul: feltettValaszNelkul(), gcs: TriazsMotor.gcsOsszeg(S.beteg), b: valasz };
    // exp: mikor került utoljára exportba. Változatlan esetnél megmarad, módosításnál törlődik.
    if (regi && regi.exp && ['b', 'szint', 'sorszam', 'kitolto', 'megj', 'jel', 'nem'].every(function (k) { return JSON.stringify(regi[k]) === JSON.stringify(rec[k]); })) rec.exp = regi.exp;
    if (regi) a[i] = rec; else a.push(rec);
    S.eset.hiba = !valEsetekMent(a);
  }
  function csvCella(v) {
    if (v == null) return '';
    if (typeof v === 'number') return String(v).replace('.', ',');       // magyar Excel: tizedesvessző
    if (typeof v === 'boolean') return v ? 'igen' : 'nem';
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                              // ne legyen belőle képlet
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function valaszFelirat(id, v) {
    var f = (KB.inputFields || []).filter(function (x) { return x.id === id; })[0]; if (!f) return id + ' = ' + v;
    var o = (f.options || []).filter(function (x) { return x.value === v; })[0];
    return f.label + ' = ' + (o ? o.label : v === true ? 'igen' : v === false ? 'nem' : typeof v === 'number' ? hu(v) : v);
  }
  function valCsv(a) {
    var fej = ['eset_azonosito', 'esetsorszam', 'kitolto', 'bevitel_datuma', 'bevitel_ideje', 'allapot', 'app_verzio', 'MSTR', 'elso_MSTR', 'javitasok_szama', 'nem', 'eletkor_ev', 'eletkor_honap', 'korcsoport', 'vezeto_panasz', 'elso_megtekintes',
      'legzesszam', 'pulzus', 'SpO2', 'szisztoles', 'diasztoles', 'testho', 'GCS_szem', 'GCS_verbalis', 'GCS_motoros', 'VAS', 'GCS_osszeg', 'vercukor', 'mi_faj', 'donto_szabaly', 'szabaly_azonosito', 'csak_app_sajat_szabalya', 'nem_mert', 'valasz_nelkul']
      .concat(VAL_JEL.map(function (j) { return j.oszlop; })).concat(['megjegyzes', 'valaszok']);
    var kihagy = VAL_MEZOK.concat(['eletkorEv', 'eletkorHonap', 'korKat', 'vezetoPanaszId', 'fajdalomSzoveg', 'fajdalomNincsAdat', 'gyermek', 'gcs', 'kritikusMegjelenes', 'vercukor']);
    var elsoMegt = (KB.inputFields || []).filter(function (x) { return x.id === 'kritikusMegjelenes'; })[0];
    var sorok = a.map(function (r) {
      var b = r.b || {}, d = new Date(r.ts), p2 = function (n) { return ('0' + n).slice(-2); };
      return [r.id, r.sorszam, r.kitolto, d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), p2(d.getHours()) + ':' + p2(d.getMinutes()), r.allapot || (r.szint == null ? 'nincs eredmény' : 'kész'), r.app, r.szint, r.elso, r.jav, r.nem,
        b.korKat ? null : b.eletkorEv, b.eletkorHonap, b.korKat ? korKatFelirat(b.korKat) : '', r.panasz, ((elsoMegt && elsoMegt.options || []).filter(function (o) { return o.value === b.kritikusMegjelenes; })[0] || {}).label || '']
        .concat(VAL_MEZOK.map(function (k) { return b[k]; }))
        .concat([r.gcs, b.vercukor, azonositoTorol(b.fajdalomSzoveg), (r.nev || []).join(' | '), (r.szabaly || []).join(' | '), !!r.sajat, (r.nemMert || []).join(', '), (r.valaszNelkul || []).join(' | ')])
        .concat(VAL_JEL.map(function (j) { return !!(r.jel || {})[j.k]; }))
        .concat([azonositoTorol(r.megj), Object.keys(b).filter(function (k) { return kihagy.indexOf(k) < 0; }).map(function (k) { return valaszFelirat(k, b[k]); }).join(' | ')])
        .map(csvCella).join(';');
    });
    return '\ufeff' + [fej.join(';')].concat(sorok).join('\r\n') + '\r\n';
  }
  function valExport() {
    var a = valEsetek(); if (!a.length) return;
    var d = new Date(), p2 = function (n) { return ('0' + n).slice(-2); }, kt = String(valAllapot().kitolto || '').normalize('NFD').replace(/[^A-Za-z0-9]/g, '');
    var l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([valCsv(a)], { type: 'text/csv;charset=utf-8' }));
    l.download = 'triazs_validalas_' + (kt ? kt + '_' : '') + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '_' + p2(d.getHours()) + p2(d.getMinutes()) + '.csv';
    document.body.appendChild(l); l.click(); document.body.removeChild(l);
    setTimeout(function () { URL.revokeObjectURL(l.href); }, 10000);
    valEsetekMent(valEsetek().map(function (x) { x.exp = most(); return x; }));
    valSavRajzol();
  }
  function valEsetekMutat() {
    overlayMutat('Validálási esetek', function (panel, bezar) {
      var a = valEsetek();
      panel.appendChild(el('div', 'skip-hint', a.length ? a.length + ' eset ezen a készüléken. Az export minden esetet tartalmaz, Excelben megnyitható.' : 'Még nincs eset. Az eredmény megjelenésekor kerül ide.'));
      if (a.length) {
        var g = el('div', 'nav-row');
        var ex = el('button', 'btn', 'Export (CSV)'); ex.type = 'button'; ex.id = 'val-export'; ex.onclick = valExport; g.appendChild(ex);
        var t = el('button', 'btn btn-ghost', 'Összes eset törlése'); t.type = 'button'; t.id = 'val-torol';
        t.onclick = function () {
          var ossz = valEsetek(), uj = ossz.filter(function (x) { return !x.exp; }).length, kesz = !!valRekord();
          if (!confirm('Törli az összes validálási esetet (' + ossz.length + ')? ' + (uj ? 'Ebből ' + uj + ' még nincs exportálva. ' : '') + 'Előbb nézze meg, hogy a mentett fájl megvan-e. Nem vonható vissza.')) return;
          valEsetekMent([]); bezar(); if (kesz) ujra(); else render();
        };
        g.appendChild(t); panel.appendChild(g);
      }
      a.slice().reverse().slice(0, 100).forEach(function (r) {
        var sor = el('div', 'tort-sor');
        var bd = el('span', 'opt-badge', r.szint != null ? r.szint : '–'); bd.style.background = r.szint != null ? szinSzint(r.szint) : 'var(--muted)'; bd.style.color = r.szint === 3 ? 'var(--l3on)' : ''; sor.appendChild(bd);
        var d = el('div'); d.style.flex = '1';
        d.appendChild(el('div', 'tort-cimke', r.sorszam || 'Nincs sorszám')); d.appendChild(el('div', 'tort-meta', idoStr(r.ts) + (r.panasz ? ' · ' + r.panasz : ''))); sor.appendChild(d);
        if (!r.sorszam) {
          var sg = el('button', 'btn btn-ghost val-sorszamot', 'Sorszám megadása'); sg.type = 'button';
          sg.onclick = function () {
            var v = prompt('Az eset sorszáma, például 128:', ''); if (v == null) return;
            v = v.trim(); if (!sorszamJo(v)) { alert(SORSZAM_HIBA); return; }
            v = sorszamAlak(v);
            var l = valEsetek();
            if (l.some(function (y) { return y.sorszam === v; }) && !confirm('Ezzel a sorszámmal már van mentett eset. Így is ezt adja meg?')) return;
            l.forEach(function (y) { if (y.id === r.id) { y.sorszam = v; delete y.exp; } }); valEsetekMent(l);
            if (r.id === S.eset.id) S.eset.sorszam = v;
            valEsetekMutat(); valSavRajzol();
          };
          sor.appendChild(sg);
        }
        var x = ikonBtnEl('parkolt-x', 'close'); x.setAttribute('aria-label', 'Eset törlése: ' + (r.sorszam || 'nincs sorszám'));
        x.onclick = function () { if (!confirm('Törli ezt az esetet?')) return; valEsetekMent(valEsetek().filter(function (y) { return y.id !== r.id; })); if (r.id === S.eset.id) ujra(); valEsetekMutat(); valSavRajzol(); };
        sor.appendChild(x); panel.appendChild(sor);
      });
      if (a.length > 100) panel.appendChild(el('div', 'skip-hint', 'A lista a legutóbbi 100 esetet mutatja, az export mindet tartalmazza.'));
    });
  }
  function valMagyarazat() {
    overlayMutat('Validálási mód', function (panel) {
      ['Arra való, hogy az app besorolását össze lehessen vetni a szakértők besorolásával.',
        '1. Minden esetnél írja be az eset sorszámát. Nevet, TAJ-számot ne.',
        '2. Töltse ki az appot a szokott módon. Az eset az eredmény megjelenésekor kerül a listára.',
        '3. Papírlapról dolgozva jelölje, ami a lapból nem derül ki. A jelölő annál a lépésnél látszik, ahová tartozik, az eredménynél mindegyik.',
        '4. Minden nap végén nyomja meg az Export gombot, majd mentse el a fájlt. Excelben megnyitható.',
        'Fontos: az esetek csak ebben a böngészőben vannak meg. Ha a böngésző adatait törlik, elvesznek. Másik gépen nem láthatók. Csak az exportált fájl számít biztos mentésnek. Egyszerre csak egy böngészőlapon dolgozzon, különben félkész lap veszhet el.',
        'A besorolást a mód nem változtatja meg. Kikapcsoláskor a mentett esetek megmaradnak.'].forEach(function (x) { panel.appendChild(el('p', 'val-magyarazat', x)); });
    });
  }
  // Papírlapról dolgozva: ami a lapból nem derül ki. A jelölő annál a lépésnél látszik, ahová tartozik, az eredménynél mindegyik.
  var VAL_JEL = [
    { k: 'kor', lepes: 'kor', oszlop: 'eletkor_potolt', cimke: 'Az életkor nem derül ki (18-75 évnek vesszük)' },
    { k: 'megtekintes', lepes: 'kritikus', oszlop: 'elso_megtekintes_hianyzik', cimke: 'Az első megtekintés nincs a lapon' },
    { k: 'panasz', lepes: 'panaszKat', oszlop: 'panasz_nem_egyertelmu', cimke: 'A vezető panasz nem egyértelmű' },
    { k: 'fajdalom', lepes: 'fajdalom', oszlop: 'fajdalom_helye_jellege_potolt', cimke: 'A fájdalom helye vagy jellege nem derül ki' }
  ];
  function valJelolok(d) {
    var vege = S.step === 'eredmeny', sor = el('div', 'inf-chips val-jelolok');
    function chip(id, cimke, be, fn) {
      var b = el('button', 'inf-chip' + (be ? ' on' : ''), (be ? '✓ ' : '') + cimke); b.type = 'button'; b.id = id; b.setAttribute('aria-pressed', be ? 'true' : 'false');
      b.onclick = function () { fn(); if (vege) valFelvesz(S.utolso); perzisztal(); valSavRajzol(); var u = $(id); if (u) u.focus({ preventScroll: true }); }; sor.appendChild(b);
    }
    if (S.step === 'kor' || vege) ['férfi', 'nő'].forEach(function (n, i) { chip('val-nem-' + i, nagyKezdo(n), S.eset.nem === n, function () { S.eset.nem = S.eset.nem === n ? '' : n; }); });
    VAL_JEL.forEach(function (j) {
      var jel = S.eset.jel || {};
      if (vege || S.step === j.lepes) chip('val-jel-' + j.k, j.cimke, !!jel[j.k], function () { jel[j.k] = !jel[j.k]; S.eset.jel = jel; });
    });
    if (sor.firstChild) d.appendChild(sor);
  }
  function valKikapcsol() {
    if (valRekord()) { if (!valElhagyhato()) return false; }
    else if (vanErdemiKitoltes() && !confirm('A megkezdett lap így nem kerül az esetek közé. Kikapcsolja a validálási módot?')) return false;
    valKapcsol(false); return true;
  }
  function valSavRajzol() {
    var d = $('val-sav'); if (!d) return;
    d.innerHTML = ''; d.hidden = !valBe() && S.step !== KEZDO; if (d.hidden) return;
    function gomb(id, cimke, fn, cls) { var b = el('button', cls || 'btn btn-ghost', cimke); b.type = 'button'; b.id = id; b.onclick = fn; return b; }
    // Kikapcsolva csak az első lépésnél látszik: mire való, és hogyan indítható.
    if (!valBe()) {
      var sz = el('div', 'val-szoveg');
      sz.appendChild(el('b', null, 'Validálási mód'));
      sz.appendChild(el('div', null, 'Az app és a szakértők besorolásának összevetéséhez. Az esetek csak ebben a böngészőben maradnak meg, minden nap végén exportálja őket. Napi triázshoz nem kell.'));
      d.appendChild(sz);
      d.appendChild(gomb('val-be', 'Bekapcsolás', function () { valKapcsol(true); if (!valBe()) { alert(VAL_NEM_MENTHETO); return; } render(); var i = $('val-sorszam'); if (i) i.focus(); }, 'btn'));
      d.appendChild(gomb('val-mi', 'Mi ez?', valMagyarazat));
      return;
    }
    function mezo(id, cimke, ertek, hossz, mentes) {
      var w = el('div', 'val-mezo'), l = el('label', null, cimke); l.htmlFor = id; w.appendChild(l);
      var i = el('input'); i.type = 'text'; i.id = id; i.maxLength = hossz; i.autocomplete = 'off'; i.value = ertek || '';
      i.oninput = function () { uzenet(mentes(this.value.trim())); }; w.appendChild(i); d.appendChild(w); return i;
    }
    var msg = el('div', 'val-uzenet'); msg.setAttribute('role', 'status');
    function uzenet(hiba) {
      var sz = S.eset.sorszam, m = '';
      if (hiba) m = hiba;
      else if (S.eset.hiba) m = 'NEM SIKERÜLT MENTENI, betelt a tárhely. Exportálja és törölje az eddigi eseteket.';
      else if (sz && valEsetek().some(function (x) { return x.sorszam === sz && x.id !== S.eset.id; })) m = 'Ezzel a sorszámmal már van mentett eset.';
      else if (!sz && S.step === 'eredmeny') m = 'Az esetnek nincs sorszáma. Írja be, különben nem lehet párosítani.';
      else if (!valAllapot().kitolto && S.step === 'eredmeny') m = 'Hiányzik a kitöltő jele.';
      else if (masikLap) m = MASIK_LAP;
      else if (valEsetek().some(function (x) { return !x.exp && new Date(x.ts).toDateString() !== new Date().toDateString(); })) m = 'Korábbi napról maradt nem exportált eset. Exportálja most.';
      msg.textContent = m; msg.hidden = !m;
    }
    d.appendChild(el('div', 'val-cim', 'Validálási mód. Az esetek csak ebben a böngészőben vannak meg, a nap végén exportálja őket.'));
    // Kész, sorszámozott esetnél a mező átírása csak kérdés után érvényes, különben a következő lap sorszáma
    // észrevétlenül az előző esetet nevezné át.
    var kesz = valRekord(), kerdez = !!(kesz && S.eset.sorszam);
    function sorszamMent(v) {
      S.eset.sorszam = v;
      if (S.eset.id) { var a = valEsetek(); a.forEach(function (x) { if (x.id === S.eset.id && x.sorszam !== v) { x.sorszam = v; delete x.exp; } }); valEsetekMent(a); }
      perzisztal();
    }
    var si = mezo('val-sorszam', 'Eset sorszáma', S.eset.sorszam, 60, function (v) {   // a hosszról a sorszamJo dönt, a mező szóközt nem vág le
      if (kerdez) return '';
      var jo = sorszamJo(v); sorszamMent(jo ? sorszamAlak(v) : '');
      return v && !jo && !/^[A-Za-z]{0,2}-?\d{0,5}$/.test(v) ? SORSZAM_HIBA : '';   // félig beírt sorszámnál még nem szól
    });
    si.placeholder = 'pl. 128';
    si.onchange = function () {
      var v = this.value.trim(), regi = S.eset.sorszam || '';
      if (v && !sorszamJo(v)) { if (kerdez) this.value = regi; uzenet(SORSZAM_HIBA); return; }
      v = v ? sorszamAlak(v) : '';
      if (kerdez && v !== regi && !confirm('Ez az eset eddig ' + regi + ' volt. Átírja erre: ' + (v || 'nincs sorszám') + '? Új esethez az Új beteg gombot használja.')) { this.value = regi; uzenet(); return; }
      this.value = v; sorszamMent(v); uzenet();
    };
    var rk = valRekord(), kitoltoHianyzik = !!(rk && !rk.kitolto);
    mezo('val-kitolto', 'Kitöltő jele', valAllapot().kitolto, 10, function (v) {
      var jo = kitoltoJo(v), o = valAllapot(); o.kitolto = jo ? v.toUpperCase() : ''; valAllapotMent(o);
      if (kitoltoHianyzik) { var a = valEsetek(); a.forEach(function (x) { if (x.id === S.eset.id) { x.kitolto = o.kitolto; delete x.exp; } }); valEsetekMent(a); }
      return v && !jo ? KITOLTO_HIBA : '';
    }).placeholder = 'pl. KA';
    var g = el('button', 'btn btn-ghost', 'Export (' + valEsetek().length + ' eset)'); g.type = 'button'; g.id = 'val-esetek'; g.onclick = valEsetekMutat; d.appendChild(g);
    d.appendChild(gomb('val-mi', 'Mi ez?', valMagyarazat));
    d.appendChild(gomb('val-ki', 'Kikapcsolás', function () { if (valKikapcsol()) render(); }));
    valJelolok(d);
    if (S.step === 'eredmeny') {
      var mj = mezo('val-megj', 'Megjegyzés (nem kötelező)', S.eset.megj, 200, function (v) {
        var t = azonositoTorol(v).trim();
        S.eset.megj = t; var a = valEsetek(); a.forEach(function (x) { if (x.id === S.eset.id && x.megj !== t) { x.megj = t; delete x.exp; } }); valEsetekMent(a); perzisztal();
        return t !== v ? AZON_UZENET : '';
      });
      mj.parentNode.appendChild(el('div', 'skip-hint', 'Nevet, TAJ-számot ne írjon be.'));
    }
    d.appendChild(msg); uzenet();
  }

  // ---- HIÁNYZÓ ADATOK: az eredménynél, az összegzésben és az exportban is látszik ----
  function nemMertek() {
    var b = S.beteg, h = [];
    if (b.rr == null) h.push('légzésszám'); if (b.hr == null) h.push('pulzus'); if (b.spo2 == null) h.push('SpO₂');
    if (b.sys == null) h.push(b.dia == null ? 'vérnyomás' : 'szisztolés vérnyomás'); if (b.temp == null) h.push('testhő');
    if (TriazsMotor.gcsOsszeg(b) == null) h.push('GCS');
    if (b.fajdalomNincsAdat) h.push('fájdalompontszám');
    return h;
  }
  // A feltett, de válasz nélkül hagyott kérdések, amelyek a mostaninál súlyosabb szintet adhatnának.
  // Az igen/nem jelek nem szerepelnek: ott a bejelölés hiánya maga a válasz.
  function feltettJelol(f) { (S.feltett = S.feltett || {})[f.id] = 1; }
  // Exporthoz: minden feltett, de meg nem válaszolt kérdés, a szinttől és a kérdés típusától függetlenül.
  function feltettValaszNelkul() {
    var volt = S.feltett || {}, mind = mezokCsoportban('megfigyeles').concat(lathatoModositok()).concat(gyermekMezok());
    return mind.filter(function (f, i) { return volt[f.id] && S.beteg[f.id] == null && !f.computed && mind.indexOf(f) === i; }).map(function (f) { return f.label; });
  }
  function valaszNelkuliek() {
    if (!S.utolso || S.utolso.szint === 1) return [];
    // Szint nélkül lezárt esetnél csak a panaszhoz tartozó kérdések számítanak, különben minden kérdés ide kerülne.
    var j = S.utolso.szint == null ? lathatoModositok() : mezokCsoportban('megfigyeles').concat(lathatoModositok());
    if (S.utolso.szarmaztatott.gyermek === true) j = j.concat(gyermekMezok());
    return j.filter(function (f) { return S.beteg[f.id] == null && f.type !== 'checkbox' && !f.computed && mezoRelevans(f); }).map(function (f) { return f.label; });
  }

  // ---- lelet-beillesztés ------------------------------------------------------
  function leletAtvesz(szoveg, msgEl) {
    if (!szoveg || !szoveg.trim()) { msgEl.innerHTML = '<span class="hiba">Nincs beillesztett szöveg.</span>'; return; }
    var e = LeletParser.leletFeldolgoz(szoveg);
    var nev = MEZO_NEV;
    // Új lelet: az előző leletből átvett, kézzel nem módosított értékek ne maradjanak benne keverve.
    var elozo = S.leletErtekek || {};
    Object.keys(elozo).forEach(function (k) { if (S.beteg[k] === elozo[k] || hibasSzam(k) === hu(elozo[k])) szamBeir(k, null); });
    S.leletErtekek = {};
    Object.keys(e.parameterek).forEach(function (k) { var v = e.parameterek[k]; if (k !== 'map') { szamBeir(k, v, lehetetlen(k, v) ? hu(v) : null); S.leletErtekek[k] = v; } });
    // a leletben talált pontos kor felülírja a gyors kor-kategóriát (és annak helyettesítő értékét)
    if (e.azonositok.eletkorEv != null) { szamBeir('eletkorEv', e.azonositok.eletkorEv); szamBeir('eletkorHonap', null); S.beteg.korKat = null; }
    if (e.azonositok.eletkorHonap != null) { szamBeir('eletkorHonap', e.azonositok.eletkorHonap); szamBeir('eletkorEv', null); S.beteg.korKat = null; }
    if (e.parameterek.gcsE != null || e.parameterek.gcsV != null || e.parameterek.gcsM != null) S.beteg.gcs = null;   // a részpontok érvényesek, nem a korábbi összpontszám
    ertekel();
    if (e.azonositok.eletkorEv != null || e.azonositok.eletkorHonap != null) {
      elavultValaszokTorlese(); naplo('Életkor', S.beteg.eletkorEv != null ? S.beteg.eletkorEv + ' év' : S.beteg.eletkorHonap + ' hónap');
    }
    var szulHiba = e.hibasSzulDatum ? ' A születési dátum hibás, az életkort nem vettük át.' : '';
    if (!e.talalatok.length && e.azonositok.eletkorEv == null && e.azonositok.eletkorHonap == null) {
      S.leletMsg = '<span class="hiba">A szövegben nincs mért érték. Kérem, írja be kézzel.' + szulHiba + '</span>'; msgEl.innerHTML = S.leletMsg; return;
    }
    var html = '<span class="ok">Átvéve: ' + e.talalatok.filter(function (k) { return k !== 'map'; }).map(function (k) { return nev[k] || k; }).join(', ') + '.</span>';
    if (MODUL.azonositas && e.azonositok.nev) html += ' Beteg: <b>' + htmlBiztos(e.azonositok.nev) + '</b>';
    if (e.azonositok.eletkorHonap != null) html += ' Életkor: ' + e.azonositok.eletkorHonap + ' hónap.';
    else if (e.azonositok.eletkorEv != null) html += ' Életkor: ' + e.azonositok.eletkorEv + ' év.';
    var kim = e.hianyzok.filter(function (k) { return k !== 'map'; }).map(function (k) { return nev[k] || k; });
    if (kim.length) html += ' Nem volt benne: ' + kim.join(', ') + '.';
    if (e.tobbszoros && e.tobbszoros.length) html += ' <b>Több mérés is volt a szövegben, az első került át. Ellenőrizze: ' + e.tobbszoros.map(function (k) { return nev[k] || k; }).join(', ') + '.</b>';
    if (szulHiba) html += '<b>' + szulHiba + '</b>';
    if (MODUL.azonositas && e.azonositok.kba) html += ' · KBA: ' + htmlBiztos(e.azonositok.kba);
    naplo('Lelet átvétele', !MODUL.azonositas ? e.talalatok.filter(function (k) { return k !== 'map'; }).length + ' mért érték' : (e.azonositok.nev || '') + (e.azonositok.kba ? ' · KBA ' + e.azonositok.kba : ''));
    S.leletMsg = html;
    msgEl.innerHTML = html;
  }

  // ---- részletpanel (szabály + forrás) ---------------------------------------
  // A motor belső adatneveinek és értékeinek olvasható alakja.
  var ADAT_NEV = { vezetoPanaszId: 'Vezető panasz', eletkorHonap: 'Életkor', eletkorEv: 'Életkor', eletkor: 'Korcsoport', gyermek: 'Gyermek', gcs: 'GCS',
    hr: 'Pulzus (/perc)', rr: 'Légzésszám (/perc)', spo2: 'SpO₂ (%)', sys: 'Szisztolés vérnyomás (Hgmm)', dia: 'Diasztolés vérnyomás (Hgmm)', temp: 'Testhő (°C)',
    fajdalomPont: 'Fájdalom (VAS)', nehezlegzesFok: 'Nehézlégzés foka', o2Kronikus: 'Krónikusan alacsony szaturáció', objektivVitalPontszam: 'A mért értékek riasztási pontszáma' };
  function adatMezo(k) { return (KB.inputFields || []).filter(function (f) { return f.id === k; })[0]; }
  function adatNev(k) { var f = adatMezo(k); return ADAT_NEV[k] || (f && f.label) || k; }
  function adatErtek(k, v) {
    if (k === 'vezetoPanaszId') return panaszNeve() || String(v);
    if (k === 'eletkorEv' || k === 'eletkorHonap') {
      if (S.beteg.korKat) return korKatFelirat(S.beteg.korKat) + ' (pontos kor nincs megadva)';
      return k === 'eletkorEv' ? v + ' év' : S.beteg.eletkorEv != null ? S.beteg.eletkorEv + ' év' : v + ' hónap';
    }
    var f = adatMezo(k) || (k === 'nehezlegzesFok' ? adatMezo('legzesiJelek') : null);
    var o = ((f && f.options) || []).filter(function (x) { return x.value === v; })[0];
    return o ? o.label : v === true ? 'igen' : v === false ? 'nem' : hu(v);
  }
  function reszletMutat(t) {
    var tarto = $('reszlet-tarto');
    var hatter = el('div', 'reszlet-hatter');
    hatter.onclick = function (ev) { if (ev.target === hatter) tarto.innerHTML = ''; };
    var panel = el('div', 'reszlet-panel');
    var bz = ikonBtnEl('reszlet-bezar', 'close'); bz.onclick = function () { tarto.innerHTML = ''; };
    panel.appendChild(bz);
    var st = { tuzelt: 'Teljesült', nem_teljesult: 'Nem teljesült', nincs_adat: 'Hiányzó adat', nem_alkalmazhato: 'Nem alkalmazható' };
    panel.appendChild(el('h3', null, t.nev));
    panel.appendChild(el('div', 'reszlet-statusz', st[t.statusz] + (t.javasoltSzint != null ? ' → MSTR ' + t.javasoltSzint : '')));
    function blokk(cim, tart) {
      var b = el('div', 'reszlet-blokk'); b.appendChild(el('div', 'cimke', cim));
      if (typeof tart === 'string') b.appendChild(el('div', 'ertek', tart)); else b.appendChild(tart);
      panel.appendChild(b);
    }
    if (t.feltetelSzoveg) blokk('A szabály feltétele (forrás szerint)', t.feltetelSzoveg);
    var adatok = t.hasznaltAdatok || {}, kulcsok = Object.keys(adatok).filter(function (k) { return k !== 'savhatarok' && k !== 'ertek'; });
    if (kulcsok.length) {
      var tabla = el('table', 'adat-tabla');
      kulcsok.forEach(function (k) {
        var tr = el('tr'), td = el('td'), v = adatok[k]; tr.appendChild(el('td', null, adatNev(k)));
        if (v == null) td.appendChild(el('span', 'hianyzo-ertek', 'nincs megadva')); else td.textContent = adatErtek(k, v);
        tr.appendChild(td); tabla.appendChild(tr);
      });
      blokk('Felhasznált adatok', tabla);
    }
    var fr = el('div', 'reszlet-forras'); fr.innerHTML = ikonSvg('book') + '<span>' + Folyamatabra.forrasSzoveg(t.forras) + '</span>';
    blokk('Forrás', fr);
    if (t.megjegyzes) blokk('Megjegyzés', t.megjegyzes);
    hatter.appendChild(panel);
    tarto.innerHTML = ''; tarto.appendChild(hatter);
  }

  // ===== Betegút / diszpozíció (járó vs fekvő) — a triázs UTÁN, MSTR III–V-nél =====
  RENDER.betegut = function (fo) {
    var BU = KB.betegut || {};
    S.betegut = S.betegut || {};
    var er = S.utolso || {};
    var szint = er.szint;
    var c = kartya('Betegút', 'Betegút — elhelyezés / diszpozíció', BU.megjegyzes || '');

    var ered = el('div', 'eredmeny-cols');
    var colA = el('div'); var colB = el('div');
    ered.appendChild(colA); ered.appendChild(colB); c.appendChild(ered);

    var TO = KB.torlodas || {}, torlAktiv = torlodasAktiv();
    if (szint == null) {
      var nincsSzint = el('div', 'warn');
      nincsSzint.classList.add('warn-info');
      nincsSzint.innerHTML = ikonSvg('warn') + ' <b>Nincs automatikus triázs-szint</b> — a besorolás itt KÉZI. ' +
        'A járóbeteg-ellenőrzőlista csak MSTR 3–5 betegnél alkalmazható: ha a kézi besorolás MSTR 1–2, a beteg a fekvőbeteg részlegre kerül.';
      colA.appendChild(nincsSzint);
    }
    if (szint === 1 || szint === 2) {
      var fb = el('div', 'warn'); fb.style.background = '#FDECEA'; fb.style.borderColor = 'var(--l1s)'; fb.style.color = 'var(--l1t)';
      if (torlAktiv) {
        // Torlódás alatt ez a legerősebb üzenet a képernyőn: a globális „megtelt" sáv
        // önmagában fékezne, ezért ki KELL mondani, hogy erre a betegre nem vonatkozik.
        fb.style.fontWeight = '700';
        fb.innerHTML = ikonSvg('warn') + ' <b>MSTR ' + szint + ' — ' + ((TO.kritikus || {}).szoveg || '') + '</b><br>' + ((TO.kritikus || {}).kiemelt || '');
      } else {
        fb.innerHTML = ikonSvg('warn') + ' <b>MSTR ' + szint + '</b> — <b>fekvőbeteg részleg</b> (azonnali/kritikus ellátás). A járóbeteg-ellenőrzőlista kizárólag MSTR 3–5 betegnél alkalmazható.';
      }
      colA.appendChild(fb);
    } else {
      // — auto-származtatás a triázs-adatból —
      var confusion = zavartTudatE();
      var nfok = (S.szamitott || {}).nehezlegzesFok && S.szamitott.nehezlegzesFok.value;
      var o2Igeny = (S.beteg.spo2 != null && S.beteg.spo2 < 92) || S.beteg.o2Akut === 'akut' || nfok === 'sulyos' || nfok === 'kozepes';
      var o2Ok = (S.beteg.spo2 != null && S.beteg.spo2 >= 95 && !o2Igeny);
      // Izoláció: csak a fekvőn biztosítható (kiütés/légúti → negatív nyomású szoba) blokkol;
      // a cseppfertőzés/kontakt (maszk/kesztyű) járóban is kezelhető → nem blokkol.
      var izolacioFekvo = (S.beteg.infekcio || []).indexOf('inf_kiutes') >= 0;
      var gcs15 = TriazsMotor.gcsOsszeg(S.beteg) === 15;
      S.betegut._auto = S.betegut._auto || {};
      function pre(id, val) { if (S.betegut[id] === undefined) { S.betegut[id] = val; S.betegut._auto[id] = true; } }
      if (confusion) pre('egyuttmukodo', 'nem'); else if (gcs15) pre('egyuttmukodo', 'igen');
      if (o2Igeny) pre('nincsO2', 'nem'); else if (o2Ok) pre('nincsO2', 'igen');
      pre('nincsIzolacio', izolacioFekvo ? 'nem' : 'igen');

      colA.appendChild(el('div', 'card-eye', 'Járóbeteg-irányíthatóság (minden pont IGEN)'));
      (BU.jaroFeltetelek || []).forEach(function (f) {
        var row = el('div', 'betegut-krit');
        var t = el('div', 'betegut-krit-txt'); t.textContent = f.szoveg;
        if (S.betegut._auto[f.id]) { var au = el('span', 'betegut-auto'); au.textContent = ' (a triázs-adatokból előre kitöltve — ellenőrizze)'; t.appendChild(au); }
        row.appendChild(t);
        var vsor = el('div', 'betegut-valasz');
        [['igen', 'Igen'], ['nem', 'Nem']].forEach(function (o) {
          var b = el('button', 'bk-btn' + (S.betegut[f.id] === o[0] ? ' sel-' + o[0] : '')); b.type = 'button'; b.textContent = o[1];
          b.onclick = function () { S.betegut[f.id] = o[0]; delete S.betegut._auto[f.id]; render(); };
          vsor.appendChild(b);
        });
        row.appendChild(vsor);
        colA.appendChild(row);
      });
      // életkor/frailty megfontolás
      var fr = el('button', 'tetra-toggle' + (S.betegut.frailty ? ' on' : '')); fr.type = 'button'; fr.textContent = '≥ 80 év vagy törékeny (frail) idős beteg';
      fr.style.marginTop = '10px';
      fr.onclick = function () { S.betegut.frailty = !S.betegut.frailty; render(); };
      colA.appendChild(fr);

      // — eredmény —
      var felt = BU.jaroFeltetelek || [];
      var vanNem = false, hianyzo = 0;
      felt.forEach(function (f) { var v = S.betegut[f.id]; if (v === 'nem') vanNem = true; else if (v !== 'igen') hianyzo++; });
      var out = el('div', 'betegut-eredmeny');
      if (vanNem) { out.className += ' fekvo'; out.innerHTML = '<b>Fekvőbeteg részleg</b><br>Legalább egy járó-kritérium nem teljesül.'; }
      else if (hianyzo > 0) { out.className += ' pending'; out.innerHTML = 'Még ' + hianyzo + ' kérdés megválaszolása szükséges a döntéshez.'; }
      else {
        out.className += ' jaro';
        out.innerHTML = '<b>Járóbeteg részlegre irányítható</b> — minden kritérium teljesül.' + (S.betegut.frailty ? '<br>' + ikonSvg('warn') + ' ' + (BU.eletkorMegjegyzes || '') : '');
      }
      colA.appendChild(out);

      // — TORLÓDÁS: az utasítás 3 útja. Csak torlódás módban, mert ezek a betegutak
      //   (mentőhordágyon várakozás, ülő hely kezelőszékben) torlódáson kívül nem léteznek.
      if (torlAktiv) {
        colA.appendChild(el('div', 'card-eye', 'Torlódás — elhelyezés (4/2026. utasítás)'));
        var bev = el('div', 'skip-hint'); bev.textContent = TO.utakBevezeto || ''; colA.appendChild(bev);

        // 3. kimenet, ami a mai checklistből hiányzik: „ülő hely kezelőszékben"
        var ulveOk = S.betegut['ulve'] === 'igen';
        if (vanNem && ulveOk) {
          var ulo = el('div', 'betegut-eredmeny ulo');
          ulo.innerHTML = '<b>Ülő hely kezelőszékben</b> — a fekvőbeteg-részen.<br>' +
            'Járóbeteg részlegre nem irányítható, de ágyat sem igényel (az „ülve ellátható" pont IGEN).';
          colA.appendChild(ulo);
        }

        var utBox = el('div', 'torl-utak');
        (TO.utak || []).forEach(function (u) {
          var d = el('details', 'detour-wrap');
          // A cím jelezze, ha a lenyitás mögött cselekvés (várólistára tétel) is van —
          // különben az ápoló nem tudja, hogy oda kell nyitnia.
          var akcio = (u.id === 'ut_agyat_igenyel' || u.sorszam === 3) ? ' → itt: várólistára tétel (mentőhordágy)'
                    : (u.id === 'ut_agyat_nem_igenyel' || u.sorszam === 1) ? ' → itt: ülő hely felvétele' : '';
          d.appendChild(el('summary', null, u.sorszam + '. ' + u.cim + akcio));
          var b = el('div', 'detour-body');
          var sz = el('div'); sz.style.cssText = 'font-size:12.5px;line-height:1.5;margin-bottom:7px'; sz.textContent = u.szoveg;
          b.appendChild(sz);
          if (u.dontesHozo) {
            var dh = el('div', 'torl-dontes'); dh.innerHTML = ikonSvg('shield') + '<span><b>Döntéshozó:</b> ' + u.dontesHozo + '</span>';
            b.appendChild(dh);
          }
          if (u.id === 'ut_fast_track') {
            // A fast track ÁTADÁS, nem döntés — és a TEK szándékosan NEM érhető el innen:
            // TEK + fast track + torlódási nyomás egy képernyőn = a tiltott, területi alapú továbbküldés.
            var til = el('div', 'tek-vedokorlat');
            til.innerHTML = ikonSvg('warn') + '<span>' + (u.tilalom || '') + ' Instabil beteg mindig a legközelebbi SBO-ra kerül.</span>';
            b.appendChild(til);
            var ft = el('div'); ft.style.cssText = 'font-size:12.5px;font-weight:700;margin:8px 0 4px'; ft.textContent = u.feltetelekCim || '';
            b.appendChild(ft);
            (u.feltetelek || []).forEach(function (f) {
              var li = el('div', 'torl-felt'); li.textContent = '• ' + f.szoveg; b.appendChild(li);
            });
            var amb = el('button', 'btn btn-ghost btn-full', 'Ambuláns lap váza vágólapra'); amb.type = 'button';
            amb.style.marginTop = '8px';
            amb.onclick = function () { vagolapra(ambulansLapVaz(), amb); };
            b.appendChild(amb);
          }
          if (u.id === 'ut_agyat_igenyel') {
            var rt = el('div', 'torl-dontes'); rt.innerHTML = ikonSvg('history') + '<span><b>Re-triage:</b> ' + (u.retriage || '') + '</span>';
            b.appendChild(rt);
            var vb = el('button', 'btn btn-full', 'Várólistára — mentőhordágyon vár'); vb.type = 'button';
            vb.style.marginTop = '8px';
            vb.onclick = function () { varolistaraTesz('fekvo_var'); S.varolistaElozoStep = 'betegut'; S.step = 'varolista'; render(); };
            b.appendChild(vb);
          }
          if (u.id === 'ut_nem_igenyel_agyat' && vanNem && ulveOk) {
            var ub = el('button', 'btn btn-ghost btn-full', 'Várólistára — ülő hely kezelőszékben'); ub.type = 'button';
            ub.style.marginTop = '8px';
            ub.onclick = function () { varolistaraTesz('ulo'); S.varolistaElozoStep = 'betegut'; S.step = 'varolista'; render(); };
            b.appendChild(ub);
          }
          d.appendChild(b); utBox.appendChild(d);
        });
        colA.appendChild(utBox);

        if (TO.orzo) {
          var orz = el('div', 'skip-hint'); orz.style.marginTop = '8px';
          orz.textContent = TO.orzo.cim + ': ' + TO.orzo.szoveg;
          colA.appendChild(orz);
        }
        var dok2 = el('div', 'warn warn-info warn-mt');
        dok2.innerHTML = ikonSvg('bulb') + ' <b>' + ((TO.dokumentacio || {}).cim || 'Kötelező dokumentáció') + ':</b> ' + ((TO.dokumentacio || {}).pontok || []).join(' ');
        colA.appendChild(dok2);
      }
    }

    // — Területi ellátás (TEK) offline lekérdezés + SE SOK felvételi szabályok + linkek — jobb oszlop —
    // A TEK csak KÉRÉSRE nyílik (overlay): állandó blokként mobilon a hajtás alá tolná a
    // járó-checklistet, és fontosabbnak látszana, mint maga a diszpozíciós döntés.
    if ((KB.tek || {}).telepulesek) {
      colB.appendChild(el('div', 'card-eye', 'Területi ellátás (tájékoztató)'));
      var tekBtn = elIko('button', 'btn btn-ghost btn-full', 'search', 'Területi ellátási kötelezettség (TEK) — kerület / település');
      tekBtn.type = 'button'; tekBtn.style.cssText = 'margin-bottom:6px;text-align:left';
      tekBtn.onclick = function () { tekOverlay(); };
      colB.appendChild(tekBtn);
      var tekH = el('div', 'skip-hint');
      tekH.textContent = 'Offline, a segédlet alapján. A definitív ellátó szakma azonosítására — nem a felvétel eldöntésére.';
      tekH.style.marginBottom = '14px';
      colB.appendChild(tekH);
    }
    var fsz = BU.felvetelSzabalyok || {};
    if (fsz.pontok) {
      var det = el('details', 'detour-wrap');
      det.appendChild(el('summary', null, (fsz.cim || 'SE SOK felvételi szabályok') + ' (' + (fsz.pontok || []).length + ') — pl. területi alapon más SBO-ra küldeni tilos'));
      var body = el('div', 'detour-body');
      fsz.pontok.forEach(function (p, i) {
        // sorszám + rövid, tartalmat jelző cím félkövéren, alatta a forrás teljes szövege
        var d = el('div'); d.style.cssText = 'font-size:12.5px;line-height:1.5;margin-bottom:8px;color:var(--text)';
        var rc = (fsz.cimek || [])[i];
        if (rc) { var b = el('b'); b.textContent = (i + 1) + '. ' + rc; d.appendChild(b); d.appendChild(el('br')); }
        d.appendChild(document.createTextNode(rc ? p.replace(/^\s*\d+\.\s*/, '') : p));
        body.appendChild(d);
      });
      if (fsz.forras) { var fr2 = el('div', 'reszlet-forras'); fr2.innerHTML = ikonSvg('book') + '<span>' + fsz.forras + '</span>'; body.appendChild(fr2); }
      det.appendChild(body); colB.appendChild(det);
    }
    if (BU.linkek && BU.linkek.length) {
      colB.appendChild(el('div', 'card-eye', 'Hivatalos forrás ellenőrzése (külső, hálózat kell)'));
      BU.linkek.forEach(function (lk) {
        var b = elIko('button', 'btn btn-ghost btn-full', 'utvonal', lk.cim + (lk.megjegyzes ? ' — ' + lk.megjegyzes : '')); b.type = 'button';
        b.style.marginBottom = '8px'; b.style.textAlign = 'left';
        b.onclick = function () { window.open(lk.url, '_blank'); };
        colB.appendChild(b);
      });
      var hint = el('div', 'skip-hint'); hint.textContent = 'A lekérdezés az adott adatbázisban, új lapon nyílik (a lakcím/szakma alapján).';
      colB.appendChild(hint);
    }

    var row2 = el('div', 'nav-row');
    var back = el('button', 'btn btn-ghost', '← Vissza az eredményhez'); back.type = 'button';
    back.onclick = function () { S.step = 'eredmeny'; render(); };
    row2.appendChild(back);
    row2.appendChild(el('span', 'spacer'));
    var cp2 = elIko('button', 'btn btn-ghost', 'complaint', 'Összegzés vágólapra (MedSolba illeszthető)'); cp2.type = 'button';
    cp2.onclick = function () { vagolapra(betegutSzoveg(), cp2); };
    row2.appendChild(cp2);
    c.appendChild(row2);
    fo.appendChild(c);
  };

  // ===== TERÜLETI ELLÁTÁS (TEK) — offline lekérdezés =========================
  // Az XTEK-link csak a kórházi belső hálózaton él; a segédlet táblája offline is kell.
  // VÉDŐKORLÁT: ez az adat NEM a felvétel eldöntésére való. A betegfelvételi alapelv 6.
  // szerint területi illetékességre hivatkozva más SBO-ra beteget küldeni TILOS, instabil
  // beteg pedig mindig a legközelebbi SBO-ra kerül. Ezért a modul SOHA nem ad „elküldhető"
  // típusú következtetést, és a fast track ágról szándékosan NEM érhető el.
  function overlayMutat(cim, epito, elvetve) {   // elvetve: X-szel, háttérrel vagy Esc-kel zárva fut le
    var tarto = $('reszlet-tarto');
    var hatter = el('div', 'reszlet-hatter');
    function elvet() { tarto.innerHTML = ''; if (elvetve) elvetve(); }
    hatter.onclick = function (ev) { if (ev.target === hatter) elvet(); };
    var panel = el('div', 'reszlet-panel');
    var bz = ikonBtnEl('reszlet-bezar', 'close'); bz.onclick = elvet;
    panel.appendChild(bz);
    panel.appendChild(el('h3', null, cim));
    epito(panel, function () { tarto.innerHTML = ''; });
    hatter.appendChild(panel);
    tarto.innerHTML = ''; tarto.appendChild(hatter);
    return panel;
  }

  var ROMAI = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  function romaiSzam(s) {
    s = normSzo(s).replace(/[^ivxlc]/g, '');
    if (!s) return null;
    var ossz = 0;
    for (var i = 0; i < s.length; i++) {
      var e = ROMAI[s[i]], k = ROMAI[s[i + 1]];
      if (e == null) return null;
      ossz += (k != null && k > e) ? -e : e;
    }
    return ossz || null;
  }
  var _tekCache = null;
  function tekTetelek() {
    if (_tekCache) return _tekCache;
    var T = KB.tek || {}, out = [];
    (T.keruletek || []).forEach(function (r) {
      var arab = romaiSzam(r.ker);
      var kulcsszavak = [normSzo(r.ker).replace(/\./g, '')];
      if (arab != null) { kulcsszavak.push(String(arab), ('0' + arab).slice(-2), '1' + ('0' + arab).slice(-2)); }
      out.push({
        tipus: 'kerulet', nev: r.ker + ' kerület', kulcs: r.ker,
        tagok: kulcsszavak, alias: normSzo(r.aliasok || ''),
        ellatas: r.ellatas, megjegyzesek: r.megjegyzesek || [],
      });
    });
    (T.telepulesek || []).forEach(function (r) {
      out.push({
        tipus: 'telepules', nev: r.telepules, kulcs: r.telepules,
        tagok: [normSzo(r.telepules)], alias: '',
        ellatas: r.ellatas, megjegyzesek: r.megjegyzesek || [],
      });
    });
    _tekCache = out; return out;
  }
  // Zajszavak: a nővér a mentőlapról másol, ahol „Budapest XIII. kerület" formátum van.
  var TEK_ZAJ = /\b(budapest|bp|kerulet|ker|utca|ut|u|ter|korut|krt|hrsz)\b/g;
  function tekKereses(query) {
    var q = normSzo(query).replace(/\./g, ' ').replace(TEK_ZAJ, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return [];
    // Budapesti irányítószám (1XYZ) → kerületszám. Ez a leggyorsabb út: a mentőlapon ott az irsz.
    var irsz = q.match(/\b1(\d{2})\d\b/);
    var irszKer = irsz ? String(parseInt(irsz[1], 10)) : null;
    var res = [];
    tekTetelek().forEach(function (t) {
      var score = 0;
      if (t.tipus === 'kerulet') {
        if (irszKer && t.tagok.indexOf(irszKer) >= 0) score = 120;
        else if (t.tagok.indexOf(q) >= 0) score = 100;                       // pontos tag: „ix", „9", „09"
        else if (t.alias && t.alias.indexOf(q) >= 0 && q.length >= 3) score = 60;
      } else {
        if (t.tagok[0] === q) score = 110;
        else if (t.tagok[0].indexOf(q) === 0) score = 80;
        else if (q.length >= 3 && t.tagok[0].indexOf(q) >= 0) score = 30;
      }
      if (score) res.push({ t: t, score: score });
    });
    res.sort(function (a, b) { return b.score - a.score || a.t.nev.localeCompare(b.t.nev, 'hu'); });
    return res.slice(0, 12).map(function (r) { return r.t; });
  }
  function tekRovidites(kod) {
    var alap = String(kod).split('(')[0].trim();
    return (KB.tek && KB.tek.rovidites || []).filter(function (x) { return x.kod === alap; })[0] || null;
  }
  // Az AMI területi elve CSAK munkanap 8–18 közt érvényes — ezt a készülék órájából
  // kiszámoljuk, mert pont ügyeleti időben (amikor a torlódás jellemző) NEM érvényes.
  function tekAmiAllapot() {
    var A = (KB.tek || {}).amiIdoablak; if (!A) return null;
    var d = new Date(), nap = d.getDay(), ora = d.getHours();
    var munkanap = nap >= 1 && nap <= 5;
    var ervenyes = munkanap && ora >= A.munkanapKezd && ora < A.munkanapVeg;
    var napNev = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'][nap];
    return {
      ervenyes: ervenyes,
      szoveg: 'Most (' + napNev + ' ' + ('0' + ora).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '): ' +
        (ervenyes ? A.ervenyes : A.nemErvenyes),
      figyelem: A.figyelem,
    };
  }
  function tekTalalatDoboz(t) {
    var T = KB.tek || {};
    var box = el('div', 'tek-talalat');
    var fej = el('div', 'tek-talalat-fej');
    fej.appendChild(el('span', 'tek-talalat-nev', t.nev));
    fej.appendChild(el('span', 'tek-talalat-tip', t.tipus === 'kerulet' ? 'budapesti kerület' : 'Pest vármegye'));
    box.appendChild(fej);
    t.ellatas.forEach(function (kod) {
      var r = tekRovidites(kod);
      var sor = el('button', 'tek-sor'); sor.type = 'button';
      sor.appendChild(el('span', 'tek-kod', kod));
      sor.appendChild(el('span', 'tek-nev', r ? r.rovid : '—'));
      // 2. réteg: koppintásra a teljes klinikanév + útvonal-megjegyzés
      var reszl = el('div', 'tek-reszlet'); reszl.hidden = true;
      reszl.textContent = r ? (r.nev + (r.megjegyzes ? ' — ' + r.megjegyzes : '')) : '';
      sor.onclick = function () { reszl.hidden = !reszl.hidden; };
      box.appendChild(sor); box.appendChild(reszl);
      // AMI időfüggés közvetlenül az érintett sornál
      // Az érintett kódot a TUDÁSBÁZIS mondja meg (amiIdoablak.erintettKodok = ["VSZÉK"]),
      // nem a felület. Korábban itt egy beégetett /VSZÉK/ ÉS /AMI/ minta állt, ami csak az
      // "(AMI)" utótagú 5 sorra illeszkedett — a 49 sima "VSZÉK" soron az időablak
      // figyelmeztetése sosem jelent meg, pedig a KB szerint azokra is vonatkozik.
      var ami = tekAmiAllapot();
      var amiErintett = ((KB.tek || {}).amiIdoablak || {}).erintettKodok || [];
      if (ami && amiErintett.some(function (k) { return kod.indexOf(k) !== -1; })) {
        var a = el('div', 'tek-ido' + (ami.ervenyes ? ' ok' : ' nem'));
        a.textContent = ami.szoveg + ' (' + ami.figyelem + ')';
        box.appendChild(a);
      }
    });
    // 3. réteg: a SORHOZ tartozó kivételek közvetlenül itt, nem külön blokkban
    (t.megjegyzesek || []).forEach(function (m) {
      var d = el('div', 'tek-sor-megj'); d.innerHTML = ikonSvg('warn') + '<span>' + m + '</span>';
      box.appendChild(d);
    });
    return box;
  }
  function tekOverlay() {
    var T = KB.tek || {};
    overlayMutat(T.cim || 'Területi ellátás (TEK)', function (panel) {
      // FIX védőkorlát — nem csukható, nem görgethető el a találat elől
      var vk = el('div', 'tek-vedokorlat');
      vk.innerHTML = ikonSvg('warn') + '<span>' + (T.vedokorlat || '') + '</span>';
      panel.appendChild(vk);

      var inp = el('input', 'search-box'); inp.type = 'text';
      inp.placeholder = 'Kerület, irányítószám vagy település — pl. IX, 1097, Dunaharaszti';
      inp.value = S.tekQuery || '';
      panel.appendChild(inp);
      var cimke = el('div', 'skip-hint');
      // A szöveg a TUDÁSBÁZISBÓL jön (KB.tek.korlat), nem a felületről — eddig ez a mező
      // sehol nem jelent meg, így a "nem helyettesíti a műszakvezető orvos döntését"
      // kikötés is láthatatlan maradt.
      cimke.textContent = T.korlat || 'Traumánál a SÉRÜLÉS HELYSZÍNE, stroke-nál a feltalálási hely dönt — nem a lakcím.';
      panel.appendChild(cimke);
      var lista = el('div'); lista.style.marginTop = '8px'; panel.appendChild(lista);

      function rajzol() {
        lista.innerHTML = '';
        var q = (S.tekQuery || '').trim();
        if (!q) {
          var tipp = el('div', 'skip-hint'); tipp.style.marginTop = '10px';
          tipp.textContent = (T.hasznalat ? T.hasznalat + ' ' : '') +
            'A kerület római (IX) és arab (9) számmal, valamint BUDAPESTI irányítószámmal (1097) is kereshető; ' +
            'Pest vármegyei irányítószámra a kereső nem tud keresni — ott a település nevét írja be.';
          lista.appendChild(tipp); return;
        }
        var tal = tekKereses(q);
        if (!tal.length) {
          // Nem budapesti (nem 1-gyel kezdődő) négyjegyű irányítószám: a kereső ilyet NEM
          // ismer, tehát a találat hiánya NEM jelenti, hogy a település nincs a segédletben.
          // Korábban ilyenkor is a "nincs SE-kötelezettség" szöveg jelent meg, ami valótlan.
          var videkiIrsz = /^[2-9]\d{3}$/.test(q.replace(/\s+/g, ''));
          var nincs = el('div', 'warn');
          if (videkiIrsz) {
            nincs.classList.add('warn-amber');
            nincs.innerHTML = ikonSvg('warn') +
              ' <b>Ez nem budapesti irányítószám.</b> A kereső csak a budapesti irányítószámokat ismeri ' +
              '(1xxx). Ez NEM jelenti, hogy a település hiányzik a segédletből — kérjük, a település ' +
              'NEVÉT írja be (pl. „Dunaharaszti”).';
          } else {
            nincs.classList.add('warn-danger'); nincs.style.fontWeight = '500';
            nincs.innerHTML = ikonSvg('warn') + ' ' + (T.nincsTalalat || 'Nincs találat.');
          }
          lista.appendChild(nincs); return;
        }
        if (tal.length === 1) { lista.appendChild(tekTalalatDoboz(tal[0])); return; }
        tal.forEach(function (t) {
          var b = el('button', 'c-item'); b.type = 'button';
          b.appendChild(el('span', 'ci-name', t.nev));
          b.appendChild(el('span', 'ci-cat', t.ellatas.length + ' szakma'));
          b.onclick = function () { S.tekQuery = t.kulcs; inp.value = t.kulcs; rajzol(); };
          lista.appendChild(b);
        });
      }
      inp.oninput = function () { S.tekQuery = this.value; rajzol(); };
      rajzol();

      // Általános, minden találatra érvényes szabályok (a 4 kiemelt mindig látszik)
      (T.szabalyok || []).filter(function (s) { return s.kiemelt; }).forEach(function (s) {
        var d = el('div', 'tek-kiemelt'); d.textContent = s.szoveg; panel.appendChild(d);
      });
      var egyeb = (T.szabalyok || []).filter(function (s) { return !s.kiemelt; });
      if (egyeb.length) {
        var det = el('details', 'detour-wrap'); det.style.marginTop = '8px';
        det.appendChild(el('summary', null, 'További területi szabályok és kivételek (' + egyeb.length + ')'));
        var body = el('div', 'detour-body');
        egyeb.forEach(function (s) {
          var d2 = el('div'); d2.style.cssText = 'font-size:12.5px;line-height:1.5;margin-bottom:7px';
          d2.textContent = s.szoveg; body.appendChild(d2);
        });
        det.appendChild(body); panel.appendChild(det);
      }
      var detR = el('details', 'detour-wrap'); detR.style.marginTop = '6px';
      detR.appendChild(el('summary', null, 'Rövidítések feloldása (' + (T.rovidites || []).length + ')'));
      var bodyR = el('div', 'detour-body');
      (T.rovidites || []).forEach(function (r) {
        var s2 = el('div', 'tek-sor');
        s2.appendChild(el('span', 'tek-kod', r.kod));
        s2.appendChild(el('span', 'tek-nev', r.nev + (r.megjegyzes ? ' — ' + r.megjegyzes : '')));
        bodyR.appendChild(s2);
      });
      detR.appendChild(bodyR); panel.appendChild(detR);

      var fr = el('div', 'reszlet-forras');
      fr.innerHTML = ikonSvg('book') + '<span>' + (T.forras || '') + '<br>' + (T.felulvizsgalat || '') + '</span>';
      panel.appendChild(fr);
      setTimeout(function () { inp.focus(); }, 60);
    });
  }
  // ===== TORLÓDÁSI ÜZEMMÓD (4/2026. Igazgatói Utasítás) ======================
  // HATÓKÖR: a mód SOHA nem nyúl az MSTR-besoroláshoz és nem lazít semmilyen küszöböt —
  // kizárólag a besorolás UTÁNI elhelyezést, az újraértékelés ütemezését és a dokumentációs
  // emlékeztetőket írja át. Az eljárásrend ÉLETBE LÉPÉSÉT a műszakvezető orvos rendeli el;
  // az app csak azt jelzi, hogy a nézet be van kapcsolva — az elrendelés nem itt történik.
  var STORE_TORL = 'mstr_torlodas_v1', STORE_VARO = 'mstr_varolista_v1';
  function torlodas() {
    try { return JSON.parse(localStorage.getItem(STORE_TORL) || 'null') || null; } catch (e) { return null; }
  }
  function torlodasAktiv() { if (!MODUL.torlodas) return false; var t = torlodas(); return !!(t && t.aktiv); }
  function torlodasMent(o) { try { o ? localStorage.setItem(STORE_TORL, JSON.stringify(o)) : localStorage.removeItem(STORE_TORL); } catch (e) {} }
  function percTol(ts) { return ts ? Math.floor((Date.now() - ts) / 60000) : null; }
  function idoSzoveg(perc) {
    if (perc == null) return '—';
    if (perc < 60) return perc + ' perce';
    return Math.floor(perc / 60) + ' óra ' + (perc % 60) + ' perce';
  }
  function oraPerc(ts) { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  function torlodasKapcsolo() {
    var T = KB.torlodas || {};
    var be = !torlodasAktiv();
    overlayMutat(be ? 'Torlódási eljárásrend — nézet bekapcsolása' : 'Torlódási eljárásrend — nézet kikapcsolása', function (panel, bezar) {
      var fig = el('div', 'tek-vedokorlat');
      fig.innerHTML = ikonSvg('warn') + '<span><b>' + ((T.hatalybaLepes || {}).kiRendeliEl || 'Az életbe lépést a műszakvezető orvos rendeli el.') +
        '</b> Ez a kapcsoló csak az alkalmazás nézetét állítja át — nem rendeli el és nem szünteti meg az eljárásrendet.</span>';
      panel.appendChild(fig);
      var mikor = el('div'); mikor.style.cssText = 'font-size:12.5px;line-height:1.5;color:var(--text);margin-bottom:10px';
      mikor.textContent = (T.hatalybaLepes || {}).mikor || '';
      panel.appendChild(mikor);

      var nevInp = null;
      if (be) {
        panel.appendChild(elLabel('Ki rendelte el? (műszakvezető orvos — opcionális)'));
        nevInp = el('input', 'search-box'); nevInp.type = 'text'; nevInp.placeholder = 'pl. Dr. Kovács Péter';
        panel.appendChild(nevInp);
      }
      var teendo = el('div', 'warn warn-info');
      teendo.innerHTML = ikonSvg('bulb') + ' <b>Emlékeztető:</b> ' + ((T.hatalybaLepes || {}).teendok || []).join(' ') +
        (be ? '' : ' ' + ((T.hatalybaLepes || {}).megszunes || ''));
      panel.appendChild(teendo);

      // Kikapcsoláskor MEG KELL MONDANI, ha maradtak betegek a re-triage listán —
      // korábban a párbeszéd nem említette őket, és a lista utána elérhetetlen lett.
      if (!be) {
        var maradok = varolista();
        if (maradok.length) {
          var m = el('div', 'warn');
          m.classList.add('warn-amber');
          m.innerHTML = ikonSvg('warn') + ' <b>' + maradok.length + ' beteg van még a re-triage listán.</b> ' +
            'Ők a kikapcsolás után is megmaradnak, és a felület tetején továbbra is elérhetők lesznek — ' +
            'de a re-triage emlékeztetőt innentől nem a torlódási nézet tartja szem előtt.';
          panel.appendChild(m);
        }
      }

      var sor = el('div', 'nav-row'); sor.style.marginTop = '12px';
      var megse = el('button', 'btn btn-ghost', 'Mégse'); megse.type = 'button'; megse.onclick = bezar;
      sor.appendChild(megse); sor.appendChild(el('span', 'spacer'));
      var ok = el('button', 'btn', be ? 'Nézet bekapcsolása' : 'Nézet kikapcsolása'); ok.type = 'button';
      ok.onclick = function () {
        if (be) torlodasMent({ aktiv: true, elrendelo: (nevInp && nevInp.value.trim()) || '', ido: Date.now() });
        else torlodasMent(null);
        naplo('Torlódási eljárásrend', be ? ('nézet bekapcsolva' + (nevInp && nevInp.value.trim() ? ' — elrendelte: ' + nevInp.value.trim() : '')) : 'nézet kikapcsolva');
        bezar(); render();
      };
      sor.appendChild(ok); panel.appendChild(sor);
    });
  }

  // ---- re-triage várólista (KÜLÖN a „függő betegek" sávtól!) -----------------
  // Szándékosan NEM a parkolt chip-sáv: a parkoltBetolt() visszatöltéskor vissza-parkolja
  // az éppen felvett beteget (egy téves koppintás kicserélné az aktuális felvételt), a
  // chip-sáv pedig érkezési sorrendben tárol — amit az utasítás kifejezetten tilt.
  function varolista() { try { return JSON.parse(localStorage.getItem(STORE_VARO) || '[]'); } catch (e) { return []; } }
  function varolistaMent(a) { try { localStorage.setItem(STORE_VARO, JSON.stringify(a)); } catch (e) {} }
  function varolistaraTesz(ut) {
    var er = S.utolso || {};
    var most = Date.now();
    var a = varolista();
    a.push({
      id: ujId(), cimke: betegCimke(), szint: er.szint != null ? er.szint : null,
      panasz: panaszNeve() || '', ut: ut || 'fekvo_var',
      erkezes: most, utolso: most, lanc: [{ ido: most, szint: er.szint != null ? er.szint : null, tipus: 'alaptriázs' }],
    });
    varolistaMent(a);
    naplo('Torlódás', 'várólistára helyezve (' + (ut === 'ulo' ? 'ülő hely kezelőszékben' : 'mentőhordágyon vár') + ')');
  }
  function varolistaSzint(v) { return v.szint == null ? 9 : v.szint; }
  // A csoportsorrend EGY helyen: a szint nélküli beteg (9) a kritikus (1-2) csoportok
  // után, de a rutin (3-5) elé kerül. A képernyő ÉS a vágólapra másolt lista is ezt
  // használja — korábban a javítás csak a képernyőre jutott el, és szétcsúsztak.
  var VARO_CSOPORT_SORREND = [1, 2, 9, 3, 4, 5];
  function retriagePerc(szint) {
    var l = (KB.levels || []).filter(function (x) { return x.level === szint; })[0];
    return l ? l.reassessMin : null;   // orvosi időköz KIZÁRÓLAG a KB-ből
  }
  function retriageAllapot(v) {
    var p = retriagePerc(v.szint);
    if (p == null) return null;                       // MSTR 1: folyamatos ellátás, nincs időszakos újraértékelés
    var eltelt = percTol(v.utolso);
    return { intervallum: p, eltelt: eltelt, hatra: p - eltelt, lejart: eltelt >= p };
  }

  RENDER.varolista = function (fo) {
    var T = KB.torlodas || {};
    var c = kartya('Torlódás', 'Re-triage várólista', (T.sorrend || {}).kiemelt || '');
    var lista = varolista();

    var info = el('div', 'warn warn-info');
    info.innerHTML = ikonSvg('bulb') + ' <b>Emlékeztető, nem riasztás</b> — az app nem figyeli a beteget, és nem ad hangjelzést. A lista <b>csak ezen a készüléken</b> él, a másik triázs-állomás nem látja.';
    c.appendChild(info);

    if (!lista.length) {
      c.appendChild(el('div', 'result-none', 'A várólista üres. A Betegút képernyőn, torlódási nézetben lehet ide beteget felvenni.'));
    } else {
      var kritikus = lista.filter(function (v) { return v.szint === 1 || v.szint === 2; });
      if (kritikus.length) {
        var kr = el('div', 'warn');
        kr.classList.add('warn-danger');
        kr.innerHTML = ikonSvg('warn') + ' <b>MSTR 1–2 nem várakozhat</b> — kapacitástól függetlenül azonnal az ellátótérbe, a tartalék ágyra. (' + kritikus.length + ' beteg a listán.)';
        c.appendChild(kr);
      }
      // Kategória szerint CSOPORTOSÍTVA — de sem számozás, sem „következő beteg" kijelölés:
      // a sorrendet az utasítás a nővérre és a kollégákkal való egyeztetésre bízza.
      // A 9 = „nincs automatikus szint". SZÁNDÉKOSAN a kritikus (1-2) csoportok UTÁN, de a
      // rutin (3-5) csoportok ELÉ kerül: az ismeretlen sürgősség nem azonos az alacsonnyal,
      // egy befejezetlen besorolású beteget nem szabad rutinként a lista aljára tenni.
      // (Korábban legutolsó volt, az MSTR 5 után is — lektori észrevétel.)
      var szintek = VARO_CSOPORT_SORREND.slice();
      // Biztonsági háló: ha bármely beteg szintje nem szerepel a listában, ne tűnjön el
      // nyomtalanul a képernyőről (a gomb és a vágólap ugyanis továbbra is számolná).
      lista.forEach(function (v) {
        var sz = varolistaSzint(v);
        if (szintek.indexOf(sz) < 0) szintek.push(sz);
      });
      szintek.forEach(function (sz) {
        var cs = lista.filter(function (v) { return varolistaSzint(v) === sz; });
        if (!cs.length) return;
        cs.sort(function (a, b) { return a.erkezes - b.erkezes; });
        var fej = el('div', 'varo-csoport');
        var bd = el('span', 'varo-badge'); bd.textContent = sz === 9 ? '?' : sz;
        if (sz !== 9) bd.style.background = szinSzint(sz); bd.style.color = sz === 3 ? 'var(--l3on)' : '';
        fej.appendChild(bd);
        fej.appendChild(el('span', null, sz === 9
          ? 'Nincs triázs-szint — befejezetlen besorolás (' + cs.length + ' beteg)'
          : 'MSTR ' + sz + ' — ' + cs.length + ' beteg'));
        c.appendChild(fej);
        cs.forEach(function (v) {
          var sor = el('div', 'varo-sor');
          var bal = el('div', 'varo-bal');
          bal.appendChild(el('div', 'varo-nev', v.cimke + (v.panasz ? ' · ' + v.panasz : '')));
          var meta = el('div', 'varo-meta');
          meta.textContent = 'érkezett ' + oraPerc(v.erkezes) + ' (' + idoSzoveg(percTol(v.erkezes)) + ')' +
            ' · ' + (v.ut === 'ulo' ? 'ülő hely kezelőszékben' : 'mentőhordágyon vár') +
            (v.lanc && v.lanc.length > 1 ? ' · ' + (v.lanc.length - 1) + 'x re-triage' : '');
          bal.appendChild(meta);
          if (v.elavult) {
            var ev = el('div', 'varo-retri lejart');
            ev.textContent = 'TÖBB MINT ' + MEGORZES_ORA + ' ÓRÁJA A LISTÁN, re-triage nélkül — ' +
              'ellenőrizze, hogy a beteg még itt van-e, és zárja le a bejegyzést („Ágyra került”). ' +
              'A rendszer szándékosan NEM törli automatikusan.';
            bal.appendChild(ev);
          }
          var ra = retriageAllapot(v);
          if (ra) {
            var r = el('div', 'varo-retri' + (ra.lejart ? ' lejart' : ''));
            r.textContent = ra.lejart
              ? ('ÚJRAÉRTÉKELÉS ESEDÉKES — ' + ra.eltelt + ' perc telt el az utolsó óta (előírás: ' + ra.intervallum + ' percenként)')
              : ('következő újraértékelés ' + ra.hatra + ' perc múlva (előírás: ' + ra.intervallum + ' percenként)');
            bal.appendChild(r);
          } else if (v.szint === 1) {
            var r1 = el('div', 'varo-retri lejart'); r1.textContent = 'MSTR 1 — folyamatos ellátás, nem várakoztatható';
            bal.appendChild(r1);
          } else if (v.szint == null) {
            // Nincs szint → nincs forrásból számolható re-triage időköz. Ezt kimondjuk,
            // nem hallgatjuk el, és nem is találunk ki helyette időközt.
            var rn = el('div', 'varo-retri lejart');
            rn.textContent = 'NINCS TRIÁZS-SZINT — ' + idoSzoveg(percTol(v.erkezes)) + ' vár. ' +
              'Re-triage időköz csak szinttel számolható, ezért ennél a betegnél a rendszer nem ' +
              'tud emlékeztetni. Új felvétellel pótolja a besorolást, addig kézzel tartsa szemmel.';
            bal.appendChild(rn);
          }
          sor.appendChild(bal);
          var jobb = el('div', 'varo-akciok');
          var rt = el('button', 'btn btn-ghost', 'Re-triage kész'); rt.type = 'button';
          rt.onclick = function () {
            var a = varolista();
            a.forEach(function (x) {
              if (x.id !== v.id) return;
              x.utolso = Date.now();
              x.lanc = (x.lanc || []).concat([{ ido: x.utolso, szint: x.szint, tipus: 're-triage' }]);
            });
            varolistaMent(a); render();
          };
          jobb.appendChild(rt);
          var le = el('button', 'btn btn-ghost', 'Ágyra került'); le.type = 'button';
          le.onclick = function () {
            // Megerősítés: a gomb közvetlenül a „Re-triage kész" mellett áll, és a törlés
            // visszavonhatatlan. A tömeges törlés is megerősítést kér — legyen egységes.
            if (!confirm('Leveszi a listáról: ' + v.cimke + '?\n\nEz azt jelenti, hogy a beteg ágyra került, és a re-triage emlékeztető megszűnik. A művelet nem vonható vissza.')) return;
            varolistaMent(varolista().filter(function (x) { return x.id !== v.id; })); render();
          };
          jobb.appendChild(le);
          sor.appendChild(jobb);
          c.appendChild(sor);
        });
      });
      var dok = el('div', 'nav-row'); dok.style.marginTop = '10px';
      var cp = elIko('button', 'btn btn-ghost', 'complaint', 'Várólista vágólapra'); cp.type = 'button';
      cp.onclick = function () { vagolapra(varolistaSzoveg(), cp); };
      dok.appendChild(cp);
      var ur = el('button', 'btn btn-ghost', 'Műszak zárása — lista ürítése'); ur.type = 'button';
      ur.onclick = function () {
        overlayMutat('Várólista ürítése', function (p2, bz) {
          p2.appendChild(el('div', null, 'Biztosan törli mind a ' + varolista().length + ' tételt? Ez nem vonható vissza.'));
          var s2 = el('div', 'nav-row'); s2.style.marginTop = '12px';
          var m2 = el('button', 'btn btn-ghost', 'Mégse'); m2.type = 'button'; m2.onclick = bz; s2.appendChild(m2);
          s2.appendChild(el('span', 'spacer'));
          var o2 = el('button', 'btn', 'Ürítés'); o2.type = 'button';
          o2.onclick = function () { varolistaMent([]); bz(); render(); };
          s2.appendChild(o2); p2.appendChild(s2);
        });
      };
      dok.appendChild(ur);
      c.appendChild(dok);
    }

    var row = el('div', 'nav-row');
    var back = el('button', 'btn btn-ghost', '← Vissza'); back.type = 'button';
    back.onclick = function () { S.step = S.varolistaElozoStep || 'eredmeny'; render(); };
    row.appendChild(back);
    c.appendChild(row);
    fo.appendChild(c);
  };

  // Az utasítás 4. pontja fast tracknél ambuláns lapot ír elő, MINIMUM státusszal és
  // epikrízissel. Szándékosan MÁSOLHATÓ VÁZ, nem pipálható checkbox: az app nem könyvelheti
  // el „elkészültnek" azt a dokumentációt, ami a MedSolban készül.
  function ambulansLapVaz() {
    var er = S.utolso || {}, L = [];
    L.push('AMBULÁNS LAP (fast track) — ' + oraPerc(Date.now()));
    L.push('Forrás: 4/2026. Igazgatói Utasítás 4. pont — minimálisan státusz és epikrízis.');
    L.push('');
    L.push(osszegzoSzoveg(er));
    L.push('');
    L.push('STÁTUSZ:');
    L.push('');
    L.push('EPIKRÍZIS:');
    L.push('');
    L.push('Továbbküldés (a műszakvezető orvos döntése): célintézmény ................  (NEM lehet másik SBO)');
    L.push('MedSolban rögzítve: ....');
    return L.join('\n');
  }

  // A KÉPERNYŐVEL AZONOS rendezés: a szint nélküli beteg a kritikus (1-2) csoportok után,
  // de a rutin (3-5) elé kerül. Egy helyen definiálva, hogy a képernyő és a vágólapra
  // másolt lista ne tudjon szétcsúszni (korábban a javítás csak a képernyőre jutott el).
  function varoRendezoKulcs(v) {
    var i = VARO_CSOPORT_SORREND.indexOf(varolistaSzint(v));
    return i < 0 ? VARO_CSOPORT_SORREND.length : i;   // ismeretlen szint: a végére, de nem vész el
  }
  function varolistaSzoveg() {
    var L = ['RE-TRIAGE VÁRÓLISTA (' + oraPerc(Date.now()) + ')'];
    var t = MODUL.torlodas ? torlodas() : null;
    if (t) L.push('Torlódási nézet bekapcsolva: ' + oraPerc(t.ido) + (t.elrendelo ? ' · elrendelte: ' + t.elrendelo : ''));
    L.push('FIGYELEM: a sorrendet a beteg állapota és triázs-kategóriája dönti el, NEM az érkezési idő.');
    varolista().slice().sort(function (a, b) { return varoRendezoKulcs(a) - varoRendezoKulcs(b) || a.erkezes - b.erkezes; })
      .forEach(function (v) {
        var ra = retriageAllapot(v);
        L.push('- MSTR ' + (v.szint == null ? '? (NINCS TRIÁZS-SZINT — befejezetlen besorolás)' : v.szint) +
          ' · ' + v.cimke + (v.panasz ? ' (' + v.panasz + ')' : '') +
          ' · érkezett ' + oraPerc(v.erkezes) +
          ' · ' + (v.ut === 'ulo' ? 'ülő hely kezelőszékben' : 'mentőhordágyon vár') +
          (ra ? (ra.lejart ? ' · RE-TRIAGE ESEDÉKES' : ' · re-triage ' + ra.hatra + ' perc múlva')
              : (v.szint == null ? ' · re-triage időköz csak szinttel számolható' : '')));
        (v.lanc || []).forEach(function (e) { L.push('    ' + oraPerc(e.ido) + ' ' + e.tipus + (e.szint != null ? ' — MSTR ' + e.szint : '')); });
      });
    return L.join('\n');
  }

  function betegutSzoveg() {
    var BU = KB.betegut || {}, er = S.utolso || {}, L = [];
    L.push('BETEGÚT / ELHELYEZÉS — MSTR ' + (er.szint != null ? er.szint : '?'));
    if (er.szint === 1 || er.szint === 2) { L.push('→ Fekvőbeteg részleg (MSTR ' + er.szint + ').'); return L.join('\n'); }
    (BU.jaroFeltetelek || []).forEach(function (f) { L.push((S.betegut[f.id] === 'igen' ? '[IGEN] ' : S.betegut[f.id] === 'nem' ? '[NEM]  ' : '[ ? ]  ') + f.szoveg); });
    if (S.betegut && S.betegut.frailty) L.push('≥80 év / törékeny idős beteg: IGEN — gondos mérlegelés, lehetőleg kísérővel.');
    var vanNem = (BU.jaroFeltetelek || []).some(function (f) { return S.betegut[f.id] === 'nem'; });
    var teljes = (BU.jaroFeltetelek || []).every(function (f) { return S.betegut[f.id] === 'igen'; });
    L.push('DISZPOZÍCIÓ: ' + (vanNem ? 'Fekvőbeteg részleg' : teljes ? 'Járóbeteg részlegre irányítható' : 'Hiányos — kézi döntés'));
    return L.join('\n');
  }

  // ===== TETRA / telefon riasztás adatfelvételi lap (a triázstól független modul) =====
  // ===== TUDÁSTÁR — a tudásbázis böngészhető, kereshető felülete ============
  // Eddig a KB jelentős része (39 folyamat-szabály, 45 fogalom/definíció, 12 döntési
  // tábla, a gyermek vitál-sávok) SEHOL nem jelent meg a felületen, a TEK és a
  // felvételi alapelvek pedig csak a folyamat VÉGÉN, a betegút képernyőn voltak
  // elérhetők. Ez a modul mindegyiket előhozza a kezdőképernyőről is.
  // A Tudástár a kikapcsolt modulok anyagát sem listában, sem keresésben nem mutatja.
  function tudastarKB() {
    var K = Object.create(KB);
    if (!MODUL.tek) K.tek = null;
    if (!MODUL.betegut) K.betegut = null;
    if (!MODUL.torlodas) K.torlodas = null;
    if (!MODUL.infekcio) K.infekciokontroll = null;
    return K;
  }
  function tudastarSzekciok() {
    var K = tudastarKB(), ki = [];
    ki.push({ id: 'szintek', cim: 'MSTR-szintek', leiras: 'Az 5 kategória célideje, újraértékelési időköze és tipikus esetei.', db: (K.levels || []).length });
    if ((K.tek || {}).telepulesek) ki.push({ id: 'tek', cim: 'Területi ellátás (TEK) — kereső', leiras: 'Kerület / település → mely SE-klinikák látják el. Offline kereső.', db: (K.tek.keruletek || []).length + (K.tek.telepulesek || []).length, overlay: true });
    ki.push({ id: 'tablak', cim: 'Döntési és vitál-táblák', leiras: 'Légzés, keringés, GCS, láz/SIRS, fájdalom, vérzékenység, baleseti mechanizmus.', db: (K.vitalsReference || []).length });
    ki.push({ id: 'gyermek', cim: 'Gyermek vitál-sávok', leiras: 'Életkor szerinti légzésszám- és pulzus-táblák (0–18 év), MSTR-sávokkal.', db: (K.vitalBands || []).length });
    ki.push({ id: 'folyamat', cim: 'A triázs folyamata és szabályai', leiras: 'Lépéssor, időkeretek, újraértékelés, buktatók, felül-triázsolás elve.', db: (K.processRules || []).length });
    ki.push({ id: 'fogalmak', cim: 'Fogalmak és definíciók', leiras: 'SIRS, szepszis, fájdalom-típusok, gyermek-specifikus fogalmak.', db: (K.reference || []).length });
    if ((K.betegut || {}).felvetelSzabalyok) ki.push({ id: 'felvetel', cim: 'SE SOK betegfelvételi alapelvek', leiras: 'A Sürgősségi Orvostani Klinika (SOK) 10 felvételi alapelve — pl. területi alapon más SBO-ra (sürgősségi betegellátó osztályra) küldeni tilos.', db: ((K.betegut.felvetelSzabalyok || {}).pontok || []).length });
    if ((K.torlodas || {}).utak) ki.push({ id: 'torlodas', cim: 'Torlódási eljárásrend', leiras: '4/2026. Igazgatói Utasítás — a 3 betegút, re-triage, dokumentáció.', db: (K.torlodas.utak || []).length });
    if ((K.infekciokontroll || {}).kerdesek) ki.push({ id: 'infekcio', cim: 'Infekciókontroll / izoláció', leiras: 'Izolációs igény és egyéni védőeszköz.', db: (K.infekciokontroll.kerdesek || []).length });
    // A kiírt darabszám EGYEZZEN azzal, amit megnyitva kap a felhasználó (a TEK kivétel:
    // az overlay saját kereső, ott a kerület+település szám a beszédes).
    var tet = tudastarTetelek();
    ki.forEach(function (s) {
      if (s.overlay) return;
      s.db = tet.filter(function (x) { return x.szekcio === s.id; }).length;
    });
    return ki;
  }
  function tudastarTetelek() {
    // Egységes, kereshető tételsor MINDEN szekcióból (cím + szöveg + forrás).
    if (_tudastarCache) return _tudastarCache;
    var K = tudastarKB(), t = [];
    (K.levels || []).forEach(function (l) {
      t.push({ szekcio: 'szintek', cim: 'MSTR ' + l.level + ', ' + l.name,
        szoveg: l.description + '\n\n' + cimkezettIdo('Orvosi értékelés', l.targetTime) + ' · Ápolói: ' + l.nurseTime + ' · Újraértékelés: ' + l.reassess +
          (l.typical && l.typical.length ? '\n\nTipikus: ' + l.typical.join(' · ') : ''),
        forras: l.source, szint: l.level });
    });
    (K.vitalsReference || []).forEach(function (v) {
      t.push({ szekcio: 'tablak', cim: v.name, tabla: v.data, forras: v.source });
    });
    (K.vitalBands || []).forEach(function (b) {
      t.push({ szekcio: 'gyermek', cim: b.name, szoveg: 'Az értéket a korcsoport sorában kell megkeresni: a normál tartománytól távolodva a szint 3 → 2 → 1 felé súlyosbodik.' + (b.mervadoMegjegyzes ? ' ' + b.mervadoMegjegyzes : ''), savok: b.rows, forras: b.source });
    });
    (K.processRules || []).forEach(function (p) {
      t.push({ szekcio: 'folyamat', cim: p.name, szoveg: p.condition_text || '', megjegyzes: p.notes, forras: p.source });
    });
    (K.reference || []).forEach(function (r) {
      t.push({ szekcio: 'fogalmak', cim: r.name, szoveg: r.condition_text || '', megjegyzes: r.notes, forras: r.source });
    });
    var fsz = (K.betegut || {}).felvetelSzabalyok;
    if (fsz) (fsz.pontok || []).forEach(function (p, i) {
      // A cím elárulja a tartalmat — a puszta sorszám („Felvételi alapelv 3.") miatt minden pontot le
      // kellett nyitni, hogy kiderüljön, miről szól. A rövid címek a KB-ből jönnek (fsz.cimek).
      var rc = (fsz.cimek || [])[i];
      t.push({ szekcio: 'felvetel', cim: (i + 1) + '. ' + (rc || 'Felvételi alapelv'), szoveg: p.replace(/^\s*\d+\.\s*/, ''), forrasSzoveg: fsz.forras });
    });
    var TO = K.torlodas || {};
    if (TO.utak) {
      // Az utasítás NYITÓ ALAPELVE és a triázs helyszíne eddig bent volt a tudásbázisban,
      // de sehol nem jelent meg a felületen. Az alapelv a legfontosabb mondat az ápolónak:
      // amíg van szabad ágy, a beszállított beteget át KELL venni.
      if (TO.alapelv) t.push({ szekcio: 'torlodas', cim: 'Alapelv — mikor NEM kell az eljárásrend', szoveg: TO.alapelv, forrasSzoveg: TO.forras });
      if (TO.triazsHely) t.push({ szekcio: 'torlodas', cim: 'Hol történik a triázs torlódás idején', szoveg: TO.triazsHely, forrasSzoveg: TO.forras });
      t.push({ szekcio: 'torlodas', cim: 'Hatálybalépés — mikor és ki rendeli el', szoveg: (TO.hatalybaLepes || {}).mikor + ' ' + (TO.hatalybaLepes || {}).kiRendeliEl, forrasSzoveg: TO.forras });
      t.push({ szekcio: 'torlodas', cim: 'MSTR 1–2 torlódás alatt', szoveg: (TO.kritikus || {}).szoveg, forrasSzoveg: TO.forras });
      (TO.utak || []).forEach(function (u) { t.push({ szekcio: 'torlodas', cim: u.sorszam + '. ' + u.cim, szoveg: u.szoveg, megjegyzes: 'Döntéshozó: ' + u.dontesHozo, forrasSzoveg: TO.forras }); });
      t.push({ szekcio: 'torlodas', cim: (TO.sorrend || {}).cim, szoveg: (TO.sorrend || {}).szoveg, forrasSzoveg: TO.forras });
      t.push({ szekcio: 'torlodas', cim: (TO.dokumentacio || {}).cim, szoveg: ((TO.dokumentacio || {}).pontok || []).join(' '), forrasSzoveg: TO.forras });
      if (TO.orzo) t.push({ szekcio: 'torlodas', cim: TO.orzo.cim, szoveg: TO.orzo.szoveg, forrasSzoveg: TO.forras });
    }
    var IK = K.infekciokontroll || {};
    (IK.kerdesek || []).forEach(function (q) {
      t.push({ szekcio: 'infekcio', cim: q.cimke + (q.tipus ? ' → ' + q.tipus : ''), szoveg: 'Védőeszköz (PPE) / elhelyezés: ' + (q.ppe || ''), forrasSzoveg: IK.megjegyzes });
    });
    // A TEK helységei is kereshetők legyenek: a kereső súgója településnevet is ígér, ezért
    // a találatnak meg kell lennie. Ezek a tételek a TEK-keresőt nyitják meg (ott van a
    // teljes kontextus: védőkorlát, kivételek, AMI-időablak) — nem duplikáljuk a tartalmat.
    var TK = K.tek || {};
    (TK.keruletek || []).forEach(function (r) {
      t.push({ szekcio: 'tek', cim: r.ker + ' kerület', szoveg: 'Területi ellátás: ' + (r.ellatas || []).join(', '), tekKulcs: r.ker, forrasSzoveg: TK.forras });
    });
    (TK.telepulesek || []).forEach(function (r) {
      t.push({ szekcio: 'tek', cim: r.telepules, szoveg: 'Területi ellátás: ' + (r.ellatas || []).join(', '), tekKulcs: r.telepules, forrasSzoveg: TK.forras });
    });
    _tudastarCache = t; return t;
  }
  var _tudastarCache = null;

  // A döntési táblák sorai a KB-ből nyers kulcsokkal jönnek (pl. „o2_szaturacio", „sulyos_8_10").
  // Ezek programozói nevek — a felületen olvasható oszlopcímmé alakítjuk. Ismeretlen kulcsnál
  // aláhúzás → szóköz, nagy kezdőbetű (így új tábla sem tud nyers kulcsot mutatni).
  var OSZLOP_CIM = {
    mstr: 'MSTR', MSTR: 'MSTR', o2_szaturacio: 'SpO₂', becsult_pefr: 'PEFR (becsült)', leiras: 'Leírás',
    sulyos_8_10: 'Súlyos (8–10)', kozepes_4_7: 'Közepes (4–7)', enyhe_alatt_4: 'Enyhe (<4)',
    kozepes_enyhe_alatt_8: 'Közepes / enyhe (<8)', also_gorbe: 'Alsó görbe', felso_gorbe: 'Felső görbe',
    eletkor: 'Életkor', ertek: 'Érték', fokozat: 'Fokozat', gcs: 'GCS', helyek: 'Helyek', jelentes: 'Jelentés',
    jelleg: 'Jelleg', kategoria: 'Kategória', kriterium: 'Kritérium', kullem: 'Küllem', kuszob: 'Küszöb',
    lokalizacio: 'Lokalizáció', pont: 'Pont', tudat: 'Tudat', allapot: 'Állapot'
  };
  // A „T” a GCS-táblában intubált beteget, a riasztási pontszámnál testhőmérsékletet jelent.
  function oszlopCim(k, gcsTabla) {
    if (k === 'T') return gcsTabla ? 'T' : 'Hőmérséklet';
    if (OSZLOP_CIM[k]) return OSZLOP_CIM[k];
    var t = String(k).replace(/_/g, ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function tudastarTetelDoboz(x) {
    var d = el('details', 'detour-wrap');
    var sum = el('summary', null, x.cim);
    if (x.szint != null) { var bd = el('span', 'opt-badge', String(x.szint)); bd.style.cssText += ';background:' + szinSzint(x.szint) + ';margin-left:8px' + (x.szint === 3 ? ';color:var(--l3on)' : ''); sum.appendChild(bd); }
    d.appendChild(sum);
    var b = el('div', 'detour-body');
    if (x.szoveg) { var sz = el('div'); sz.style.cssText = 'font-size:12.5px;line-height:1.55;white-space:pre-wrap'; sz.textContent = x.szoveg; b.appendChild(sz); }
    if (x.tabla) {
      var pre = el('div'); pre.style.cssText = 'font-size:12px;line-height:1.5;margin-top:6px';
      (x.tabla.rows || []).forEach(function (r) {
        var sor = el('div', 'tek-sor');
        // Ahol van kategória (GCS), az a sor neve, a többi a pontszám szerinti felsorolás: „1: Nincs, 2: Fájdalomra”.
        var gcsTabla = r.kategoria != null, kulcsok = Object.keys(r);
        if (gcsTabla) kulcsok = ['kategoria'].concat(kulcsok.filter(function (k) { return k !== 'kategoria'; }));
        // A cellák egy része tömb (pl. a vérzékenység-tábla "helyek" mezője), és a bennük
        // lévő tételek maguk is tartalmaznak vesszőt — ezért ' · '-tal fűzzük össze, különben
        // olvashatatlan vesszőlevessé folyna össze.
        function cella(v) { return Array.isArray(v) ? v.join(' · ') : String(v); }
        sor.appendChild(el('span', 'tek-kod', cella(r[kulcsok[0]])));
        sor.appendChild(el('span', 'tek-nev', kulcsok.slice(1).map(function (k) { return oszlopCim(k, gcsTabla) + ': ' + cella(r[k]); }).join(gcsTabla ? ', ' : ' · ')));
        pre.appendChild(sor);
      });
      if (x.tabla.megjegyzes) { var mj = el('div', 'skip-hint'); mj.style.marginTop = '6px'; mj.textContent = x.tabla.megjegyzes; pre.appendChild(mj); }
      b.appendChild(pre);
    }
    if (x.savok) {
      var tb = el('div'); tb.style.cssText = 'font-size:11.5px;line-height:1.5;margin-top:6px';
      x.savok.forEach(function (r) {
        var sor = el('div', 'tek-sor');
        sor.appendChild(el('span', 'tek-kod', r.eletkor));
        sor.appendChild(el('span', 'tek-nev', 'MSTR 1 <' + r.b1 + ' · MSTR 2 ' + r.b1 + '-' + (r.b2 - 1) + ' · MSTR 3 ' + r.b2 + '-' + (r.b3 - 1) + ' · normál ' + r.b3 + '-' + r.b4 + ' · MSTR 3 ' + (r.b4 + 1) + '-' + r.b5 + ' · MSTR 2 ' + (r.b5 + 1) + '-' + r.b6 + ' · MSTR 1 >' + r.b6));
        tb.appendChild(sor);
      });
      b.appendChild(tb);
    }
    if (x.megjegyzes) { var m = el('div', 'skip-hint'); m.style.marginTop = '6px'; m.textContent = x.megjegyzes; b.appendChild(m); }
    if (x.tekKulcs) {
      var tb = elIko('button', 'btn btn-ghost btn-full', 'search', 'Megnyitás a területi keresőben (kivételekkel együtt)');
      tb.type = 'button'; tb.style.cssText = 'margin-top:8px;text-align:left;font-size:12.5px';
      tb.onclick = function () { S.tekQuery = x.tekKulcs; tekOverlay(); };
      b.appendChild(tb);
    }
    var fs = x.forrasSzoveg || (x.forras && x.forras.length ? Folyamatabra.forrasSzoveg(x.forras) : null);
    if (fs) { var fr = el('div', 'reszlet-forras'); fr.innerHTML = ikonSvg('book') + '<span>' + fs + '</span>'; b.appendChild(fr); }
    d.appendChild(b); return d;
  }

  RENDER.tudastar = function (fo) {
    var c = kartya('Tudástár', 'Tudástár', 'A triázs háttéranyaga, forrásoldalakkal. Az app saját értelmezését külön jelezzük.');
    var szek = tudastarSzekciok();

    var inp = el('input', 'search-box'); inp.type = 'text';
    inp.placeholder = 'Keresés az egész tudásbázisban, pl. SIRS, GCS, fájdalom' + (MODUL.infekcio ? ', izoláció' : '') + (MODUL.tek ? ', Dunaharaszti' : '');
    inp.setAttribute('aria-label', 'Keresés a Tudástárban'); inp.value = S.tudQuery || '';
    c.appendChild(inp);

    var chipSor = el('div'); chipSor.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px';
    c.appendChild(chipSor);
    var tart = el('div'); c.appendChild(tart);

    function rajzol() {
      chipSor.innerHTML = ''; tart.innerHTML = '';
      var q = normSzo(S.tudQuery || '').trim();

      // szekció-választó chipek (kereséskor elrejtve)
      if (!q) {
        szek.forEach(function (s) {
          var b = el('button', 'gyakori-chip' + (S.tudSzekcio === s.id ? ' sel' : ''));
          b.type = 'button'; b.textContent = s.cim + ' (' + s.db + ')';
          b.onclick = function () {
            if (s.overlay) { tekOverlay(); return; }
            S.tudSzekcio = (S.tudSzekcio === s.id ? null : s.id); rajzol();
          };
          chipSor.appendChild(b);
        });
      }

      var tetelek = tudastarTetelek();
      if (q) {
        var tal = tetelek.filter(function (x) {
          return normSzo((x.cim || '') + ' ' + (x.szoveg || '') + ' ' + (x.megjegyzes || '') + ' ' + (x.tabla ? JSON.stringify([x.tabla.head || x.tabla.fejlec || '', x.tabla.rows || []]) : '')).indexOf(q) >= 0;
        });
        var fej = el('div', 'card-eye', tal.length + ' találat');
        tart.appendChild(fej);
        if (!tal.length) {
          var n = el('div', 'skip-hint'); n.textContent = 'Nincs találat. Próbálja más szóval, vagy törölje a keresést a témakörök megjelenítéséhez.';
          tart.appendChild(n);
        }
        tal.slice(0, 40).forEach(function (x) { tart.appendChild(tudastarTetelDoboz(x)); });
        if (tal.length > 40) { var tb = el('div', 'skip-hint'); tb.textContent = '… és további ' + (tal.length - 40) + ' találat. Pontosítsa a keresést.'; tart.appendChild(tb); }
        return;
      }
      if (!S.tudSzekcio) {
        szek.forEach(function (s) {
          var b = el('button', 'c-item'); b.type = 'button';
          var w = el('div'); w.style.flex = '1';
          w.appendChild(el('div', 'ci-name', s.cim));
          var l = el('div', 'skip-hint'); l.textContent = s.leiras; w.appendChild(l);
          b.appendChild(w);
          b.appendChild(el('span', 'ci-cat', s.db + ' tétel'));
          b.onclick = function () {
            if (s.overlay) { tekOverlay(); return; }
            S.tudSzekcio = s.id; rajzol();
          };
          tart.appendChild(b);
        });
        return;
      }
      var akt = szek.filter(function (s) { return s.id === S.tudSzekcio; })[0] || {};
      var vissza = el('button', 'btn btn-ghost', '← Minden témakör'); vissza.type = 'button';
      vissza.style.cssText = 'margin-bottom:10px;font-size:12.5px;padding:8px 12px';
      vissza.onclick = function () { S.tudSzekcio = null; rajzol(); };
      tart.appendChild(vissza);
      tart.appendChild(el('div', 'card-eye', akt.cim || ''));
      tetelek.filter(function (x) { return x.szekcio === S.tudSzekcio; })
        .forEach(function (x) { tart.appendChild(tudastarTetelDoboz(x)); });
    }
    inp.oninput = function () { S.tudQuery = this.value; rajzol(); };
    rajzol();

    var row = el('div', 'nav-row');
    var back = el('button', 'btn btn-ghost', '← Vissza'); back.type = 'button';
    back.onclick = function () { S.step = S.tudastarElozoStep || KEZDO; render(); };
    row.appendChild(back);
    c.appendChild(row);
    fo.appendChild(c);
  };

  // ===== TETRA / telefon riasztás adatfelvételi lap ==========================
  // A felület a VÉGLEGES nyomtatvány szerkezetét követi (SE SOK — Adatfelvételi lap,
  // TETRA_LAP_final): fejléc → betegadatok → S → STROKE → B → A → R, ugyanabban a
  // sorrendben és ugyanazokkal a mezőkkel, hogy a papír és a digitális lap 1:1 legyen.
  RENDER.tetra = function (fo) {
    S.tetra = S.tetra || {};
    var T = S.tetra;
    var c = kartya('TETRA', 'Adatfelvételi lap — TETRA / telefon riasztás', 'Prehospitális riasztás rögzítése SBAR-sorrendben (helyzet – előzmény – állapot – javaslat) — a hivatalos nyomtatvány szerint.');

    function tInput(key, label, ph, mono) {
      var w = el('div', 'pfield');
      w.appendChild(elLabel(label));
      var i = el('input'); i.type = 'text'; i.value = T[key] || ''; i.placeholder = ph || '';
      i.style.cssText = 'border:2px solid var(--border);border-radius:9px;padding:10px;font-size:14px;width:100%' + (mono ? ";font-family:'SF Mono',Consolas,monospace" : '');
      i.oninput = function () { T[key] = this.value; };
      w.appendChild(i); return w;
    }
    function tArea(key, label, ph) {
      var w = el('div', 'pfield'); w.appendChild(elLabel(label));
      var a = el('textarea'); a.value = T[key] || ''; a.placeholder = ph || '';
      a.style.cssText = 'border:2px solid var(--border);border-radius:9px;padding:10px;font-size:14px;width:100%;min-height:52px;resize:vertical;font-family:inherit';
      a.oninput = function () { T[key] = this.value; };
      w.appendChild(a); return w;
    }
    function tChoice(key, label, opts) {
      var w = el('div', 'pfield'); w.appendChild(elLabel(label));
      var row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
      opts.forEach(function (o) {
        var b = el('button', 'tetra-choice' + (T[key] === o ? ' sel' : ''), o); b.type = 'button';
        b.onclick = function () { T[key] = (T[key] === o ? null : o); render(); };
        row.appendChild(b);
      });
      w.appendChild(row); return w;
    }
    function tToggle(key, label) {
      var b = el('button', 'tetra-toggle' + (T[key] ? ' on' : ''), label); b.type = 'button';
      b.onclick = function () { T[key] = !T[key]; render(); };
      return b;
    }
    function tToggleSor(lista) {
      var row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px';
      lista.forEach(function (k) { row.appendChild(tToggle(k[0], k[1])); });
      return row;
    }
    function fejlec(txt) { return el('div', 'klin-fejlec', txt); }

    var cols = el('div', 'tetra-cols'); var colL = el('div'); var colR = el('div');
    cols.appendChild(colL); cols.appendChild(colR); c.appendChild(cols);

    // — Fejléc: bejelentkező mentőegység + idő —
    colR.appendChild(fejlec('Bejelentkezés'));
    var g0 = el('div', 'param-grid');
    g0.appendChild(tInput('mentoegyseg', 'Bejelentkező mentőegység'));
    g0.appendChild(tInput('honnan', 'Honnan'));      // a nyomtatvány fejlécsorának második mezője
    g0.appendChild(tInput('datum', 'Dátum', 'éééé.hh.nn.'));
    g0.appendChild(tInput('ido', 'Bejelentkezés időpontja', 'óó:pp'));
    colR.appendChild(g0);

    // — Betegadatok —
    colR.appendChild(fejlec('Betegadatok'));
    colR.appendChild(tChoice('nem', 'Neme', ['Nő', 'Férfi']));
    var g1 = el('div', 'param-grid');
    g1.appendChild(tInput('eletkor', 'Életkor (év)'));
    g1.appendChild(tInput('taj', 'TAJ-szám', '', true));
    colR.appendChild(g1);
    colR.appendChild(tInput('nev', 'Beteg neve'));
    colR.appendChild(tInput('feltalalasiHely', 'Feltalálási hely'));
    colR.appendChild(tInput('lakhely', 'Állandó lakhely / tartózkodási hely'));
    // A feltalálási hely / lakhely a területi ellátás (TEK) bemenete — egy koppintás oda.
    if ((KB.tek || {}).telepulesek) {
      var tekB = elIko('button', 'btn btn-ghost btn-full', 'search', 'Területi ellátás (TEK) megnézése');
      tekB.type = 'button'; tekB.style.cssText = 'margin-top:6px;text-align:left;font-size:12.5px';
      tekB.onclick = function () { tekOverlay(); };
      colR.appendChild(tekB);
    }
    colR.appendChild(tInput('hozzatartozo', 'Hozzátartozó elérhetősége'));

    // — S: jelenlegi helyzet —
    colL.appendChild(fejlec('S — Jelenlegi helyzet, mi történt?'));
    colL.appendChild(tArea('s', 'Leírás'));
    colL.appendChild(tToggleSor([['jLelegeztetes', 'Lélegeztetés'], ['jUjraeleszt', 'Újraélesztés'],
      ['jTudatzavar', 'Súlyos tudatzavar'], ['jKeringes', 'Keringéstámogatás']]));
    colL.appendChild(tInput('sEgyeb', 'Egyéb'));

    // — B: előzmények —
    colL.appendChild(fejlec('B — Előzmények, anamnézis'));
    colL.appendChild(tToggleSor([['bHT', 'HT'], ['bDM', 'DM'], ['bCOPD', 'COPD'],
      ['bISZB', 'ISZB'], ['bStroke', 'stroke'], ['bPE', 'PE']]));
    colL.appendChild(tInput('bEgyeb', 'Egyéb előzmény'));

    // — A: állapotértékelés, vitálok —
    colL.appendChild(fejlec('A — Állapotértékelés, vitális paraméterek'));
    var gv = el('div', 'param-grid');
    gv.appendChild(tInput('bp', 'Vérnyomás (Hgmm)', 'pl. 130/80', true));
    gv.appendChild(tInput('p', 'Pulzus (/min)', '', true));
    gv.appendChild(tInput('spo2', 'SpO₂ (%)', '', true));
    gv.appendChild(tInput('lsz', 'Légzésszám (/min)', '', true));
    gv.appendChild(tInput('temp', 'Testhőmérséklet (°C)', '', true));
    gv.appendChild(tInput('gcs', 'GCS (E–V–M)', 'pl. 4-5-6', true));
    gv.appendChild(tInput('vcukor', 'Vércukor (mmol/l)', '', true));
    colL.appendChild(gv);
    colL.appendChild(tInput('serulesek', 'Sérülések / egyéb fizikai eltérések'));
    colL.appendChild(tInput('terapia', 'Terápia'));
    colL.appendChild(tInput('beavatkozasok', 'A helyszínen elvégzett beavatkozások'));

    // — R: javaslat, kért előkészítés —
    colL.appendChild(fejlec('R — Javaslat, kért előkészítés'));
    colL.appendChild(tToggleSor([['rSokktalanito', 'Sokktalanító'], ['rLegut', 'Légútbiztosítási készenlét'],
      ['rNIV', 'NIV'], ['rIzolacio', 'Izoláció']]));
    var gr = el('div', 'param-grid');
    gr.appendChild(tInput('erkezes', 'Várható érkezés', 'óó:pp'));
    gr.appendChild(tInput('diszpecser', 'Diszpécser'));   // a nyomtatványon a Várható érkezés mellett
    gr.appendChild(tInput('fogado', 'Az értesítést fogadó neve'));
    gr.appendChild(tInput('kijeloltEllato', 'Kijelölt ellátó'));
    colL.appendChild(gr);
    // A „Betegút" és a „Kijelölt ellátó" NEM szerepel a TETRA-nyomtatványon: ezek a
    // 4/2026. Igazgatói Utasítás három betegútjából származó kiegészítések. Megjelöljük,
    // hogy az ápoló tudja, mit fog viszontlátni a papíron és mit nem.
    colL.appendChild(el('div', 'skip-hint',
      'A „Kijelölt ellátó” és a „Betegút” mező a 4/2026. Igazgatói Utasításból származó kiegészítés — a TETRA-nyomtatványon nem szerepel.'));
    colL.appendChild(tChoice('betegut', 'Betegút', ['Sokktalanító', 'Őrző', 'Triázs']));
    colL.appendChild(elLabel('Értesítve'));
    colL.appendChild(tToggleSor([['nEllato', 'Ellátó'], ['nNeuro', 'Neurológus'], ['nRadiol', 'Radiológus'],
      ['nBetegszallito', 'Betegszállítók'], ['nShock', 'Sokktalanító team'], ['nCT', 'CT operátor']]));
    colL.appendChild(tInput('ertesitesIdo', 'Értesítés időpontja', 'óó:pp'));

    // — STROKE panel (a nyomtatvány külön blokkja) —
    colR.appendChild(fejlec('STROKE'));
    var strokeKapcs = tToggle('jStroke', 'Stroke gyanú — panel megnyitása');
    colR.appendChild(strokeKapcs);
    if (T.jStroke) {
      var sc = el('div', 'klin-blokk'); sc.style.marginTop = '10px';
      sc.appendChild(tArea('stTunetek', 'Tünetek'));
      // A nyomtatványon KÉT KÜLÖN időpont van — korábban egybeolvasztva szerepeltek.
      // A nyomtatványon HÁROM külön időrubrika van („Tünetkezdet" / „Last seen well" /
      // „és feltalálás ideje"), nem kettő — a PDF szó-koordinátáiból igazolva.
      var gIdo = el('div', 'param-grid');
      gIdo.appendChild(tInput('stTunetkezdet', 'Tünetkezdet', 'óó:pp'));
      gIdo.appendChild(tInput('stLastSeenWell', 'Utoljára tünetmentesen látták („last seen well”)', 'óó:pp'));
      gIdo.appendChild(tInput('stFeltalalasIdo', 'Feltalálás ideje', 'óó:pp'));
      sc.appendChild(gIdo);
      sc.appendChild(tInput('stEszleloElerhetoseg', 'Észlelő személy elérhetősége'));
      // A nyomtatvány HÁROM premorbid állapotot sorol fel: Önellátó / Fennjáró / Fekvő.
      sc.appendChild(tChoice('stPremorbid', 'Premorbid állapot', ['Önellátó', 'Fennjáró', 'Fekvő']));
      var raceSp = el('div'); raceSp.style.height = '8px'; sc.appendChild(raceSp);
      sc.appendChild(raceReszletek(T, function () { render(); }));
      // A nyomtatvány saját döntési szabálya — a RACE-pontból automatikusan kiértékelve.
      var rp = raceOsszeg(T);
      if (rp != null) {
        var lvo = el('div', 'warn');
        if (rp >= 5) {
          lvo.classList.add('warn-danger');
          lvo.innerHTML = ikonSvg('warn') + ' <b>RACE ' + rp + ' — nagyérelzáródás (LVO) gyanúja.</b> A nyomtatvány ennyit mond ki: „RACE score ≥ 5 pont; high LVO risk". A célintézmény kijelölése NEM ezen a lapon dől el — arról a műszakvezető orvos dönt.';
        } else {
          lvo.classList.add('warn-ok');
          lvo.innerHTML = ikonSvg('bulb') + ' RACE ' + rp + ' — a nyomtatvány LVO-küszöbe (5) alatt.';
        }
        sc.appendChild(lvo);
        if (rp >= 5) sc.appendChild(tToggle('stINKertesitve', 'INK (Idegsebészet / neurointervenció) értesítve'));
      }
      sc.appendChild(tChoice('stAntikoag', 'Antikoaguláció', ['Nem', 'Igen']));
      if (T.stAntikoag === 'Igen') sc.appendChild(tInput('stAntikoagMit', 'Szer és utolsó bevétel ideje'));
      colR.appendChild(sc);
    }

    // — Műveletek —
    var row = el('div', 'nav-row'); row.classList.add('no-print');
    var vissza = el('button', 'btn btn-ghost', '← Vissza a triázshoz'); vissza.type = 'button';
    vissza.onclick = function () { S.step = S.tetraElozoStep || KEZDO; render(); };
    row.appendChild(vissza);
    row.appendChild(el('span', 'spacer'));
    var cp = elIko('button', 'btn btn-ghost', 'complaint', 'TETRA-lap vágólapra'); cp.type = 'button';
    cp.onclick = function () { vagolapra(tetraSzoveg(), cp); };
    row.appendChild(cp);
    var pr = elIko('button', 'btn', 'printer', 'Nyomtatás'); pr.type = 'button';
    pr.onclick = function () { window.print(); };
    row.appendChild(pr);
    c.appendChild(row);
    fo.appendChild(c);
  };
  // A vágólap-szöveg a VÉGLEGES nyomtatvány sorrendjét követi, hogy a MedSolba
  // illesztett szöveg és a papírlap ugyanaz legyen.
  function tetraSzoveg() {
    var T = S.tetra || {}, L = [];
    function add(lbl, v) { if (v != null && v !== '' && v !== false) L.push(lbl + ': ' + (v === true ? 'IGEN' : v)); }
    function jelek(lista) { var o = []; lista.forEach(function (k) { if (T[k[0]]) o.push(k[1]); }); return o; }
    L.push('SE SÜRGŐSSÉGI ORVOSTANI KLINIKA — ADATFELVÉTELI LAP (TETRA / telefon riasztás)');
    add('Bejelentkező mentőegység', T.mentoegyseg); add('Honnan', T.honnan);
    add('Dátum', T.datum); add('Bejelentkezés időpontja', T.ido);
    L.push('— BETEGADATOK —');
    add('Neme', T.nem); add('Életkor', T.eletkor); add('TAJ-szám', T.taj); add('Beteg neve', T.nev);
    add('Feltalálási hely', T.feltalalasiHely); add('Állandó lakhely / tartózkodási hely', T.lakhely);
    add('Hozzátartozó elérhetősége', T.hozzatartozo);
    L.push('— S: JELENLEGI HELYZET —');
    add('Leírás', T.s);
    var sj = jelek([['jLelegeztetes', 'lélegeztetés'], ['jUjraeleszt', 'újraélesztés'], ['jTudatzavar', 'súlyos tudatzavar'], ['jKeringes', 'keringéstámogatás']]);
    if (sj.length) L.push('Jelölők: ' + sj.join(', '));
    add('Egyéb', T.sEgyeb);
    if (T.jStroke) {
      L.push('— STROKE —');
      add('Tünetek', T.stTunetek);
      add('Tünetkezdet', T.stTunetkezdet);
      add('„Last seen well”', T.stLastSeenWell);
      add('Feltalálás ideje', T.stFeltalalasIdo);
      add('Észlelő személy elérhetősége', T.stEszleloElerhetoseg);
      add('Premorbid állapot', T.stPremorbid);
      var raceOssz = raceOsszeg(T);
      if (raceOssz != null) {
        L.push('RACE score: ' + raceOssz + '/9' + (raceOssz >= 5 ? ' — NAGYÉRELZÁRÓDÁS (LVO) GYANÚJA (a nyomtatvány szerint high LVO risk; célintézmény: a műszakvezető orvos dönt)' : ' (LVO-küszöb alatt)'));
        if (T.stINKertesitve) L.push('INK értesítve: IGEN');
      }
      add('Antikoaguláció', T.stAntikoag); add('  szer és utolsó bevétel', T.stAntikoagMit);
    }
    L.push('— B: ELŐZMÉNYEK, ANAMNÉZIS —');
    var bj = jelek([['bHT', 'HT'], ['bDM', 'DM'], ['bCOPD', 'COPD'], ['bISZB', 'ISZB'], ['bStroke', 'stroke'], ['bPE', 'PE']]);
    if (bj.length) L.push(bj.join(', '));
    add('Egyéb', T.bEgyeb);
    L.push('— A: ÁLLAPOTÉRTÉKELÉS, VITÁLIS PARAMÉTEREK —');
    var vit = [];
    if (T.bp) vit.push('RR ' + T.bp + ' Hgmm'); if (T.p) vit.push('P ' + T.p + '/min');
    if (T.spo2) vit.push('SpO₂ ' + T.spo2 + '%'); if (T.lsz) vit.push('LSZ ' + T.lsz + '/min');
    if (T.temp) vit.push('T ' + T.temp + ' °C'); if (T.gcs) vit.push('GCS ' + T.gcs);
    if (T.vcukor) vit.push('vércukor ' + T.vcukor + ' mmol/l');
    if (vit.length) L.push(vit.join(' · '));
    add('Sérülések / egyéb fizikai eltérések', T.serulesek);
    add('Terápia', T.terapia); add('Helyszíni beavatkozások', T.beavatkozasok);
    L.push('— R: JAVASLAT, KÉRT ELŐKÉSZÍTÉS —');
    var rj = jelek([['rSokktalanito', 'sokktalanító'], ['rLegut', 'légútbiztosítási készenlét'], ['rNIV', 'NIV'], ['rIzolacio', 'izoláció']]);
    if (rj.length) L.push('Kért előkészítés: ' + rj.join(', '));
    add('Várható érkezés', T.erkezes); add('Diszpécser', T.diszpecser); add('Az értesítést fogadó neve', T.fogado);
    add('Kijelölt ellátó', T.kijeloltEllato); add('Betegút', T.betegut);
    var ert = jelek([['nEllato', 'ellátó'], ['nNeuro', 'neurológus'], ['nRadiol', 'radiológus'], ['nBetegszallito', 'betegszállítók'], ['nShock', 'sokktalanító team'], ['nCT', 'CT operátor']]);
    if (ert.length) L.push('Értesítve: ' + ert.join(', '));
    add('Értesítés időpontja', T.ertesitesIdo);
    return L.join('\n');
  }

  // ---- busy-ED gyorsítók: fejléc „Új beteg" + billentyűzet ---------------------
  function fejlecGombok() {
    var hdr = document.querySelector('.hdr');
    if (!hdr || document.getElementById('uj-beteg-hdr')) return;
    var tetraBtn = elIko('button', 'btn btn-ghost', 'radio', 'TETRA'); tetraBtn.id = 'tetra-hdr'; tetraBtn.type = 'button';
    tetraBtn.title = 'TETRA / telefon riasztás adatfelvételi lap (a triázstól független)';
    tetraBtn.classList.add('btn-hdr');
    tetraBtn.onclick = function () { if (S.step !== 'tetra') { S.tetraElozoStep = S.step; S.step = 'tetra'; render(); } };
    if (MODUL.tetra) hdr.appendChild(tetraBtn);
    var tudBtn = elIko('button', 'btn btn-ghost', 'book', 'Tudástár'); tudBtn.id = 'tud-hdr'; tudBtn.type = 'button';
    tudBtn.title = 'Tudástár — MSTR-szintek, döntési táblák, ' + (MODUL.tek ? 'területi ellátás (TEK), ' : '') + 'folyamatszabályok, fogalmak. Bármikor elérhető.';
    tudBtn.classList.add('btn-hdr');
    tudBtn.onclick = function () { if (S.step !== 'tudastar') { S.tudastarElozoStep = S.step; S.step = 'tudastar'; render(); } };
    hdr.appendChild(tudBtn);
    var torlBtn = elIko('button', 'btn btn-ghost', 'bolt', 'Torlódási nézet'); torlBtn.id = 'torl-hdr'; torlBtn.type = 'button';
    torlBtn.title = 'Torlódási eljárásrend (4/2026. Igazgatói Utasítás) — a nézet be-/kikapcsolása. Az elrendelés a műszakvezető orvos hatásköre.';
    torlBtn.classList.add('btn-hdr');
    torlBtn.onclick = torlodasKapcsolo;
    if (MODUL.torlodas) hdr.appendChild(torlBtn);
    var tort = elIko('button', 'btn btn-ghost', 'history', 'Előzmények'); tort.id = 'tort-hdr'; tort.type = 'button';
    tort.classList.add('btn-hdr');
    tort.onclick = elozmenyekMutat;
    hdr.appendChild(tort);
    var b = elIko('button', 'btn btn-ghost', 'refresh', 'Új beteg'); b.id = 'uj-beteg-hdr'; b.type = 'button';
    b.title = 'A befejezett beteg az Előzményekbe, validálási módban a validálási listára kerül, a folyamatban lévő a félbehagyott felvételek közé. Utána üres lap nyílik.';
    b.onclick = function () {
      if (S.step === KEZDO && !vanErdemiKitoltes()) { if (S.eset.sorszam) ujra(); else valSavRajzol(); return; } // már üres
      ujBeteg();
    };
    hdr.appendChild(b);
  }

  // Enter = Tovább (ha engedélyezett); scanner Entert küld a barcode-mezőben (ott
  // saját kezelés van). Szám/választó fókuszban is működik, textarea-ban nem.
  function billentyuk() {
    // Másik böngészőlapon is nyitva: a két lap ugyanazt a tárolót írja, az egyik félkész lapja elveszhetne.
    window.addEventListener('storage', function (e) { if (e.key === STORE_AKTIV && e.newValue && !masikLap) { masikLap = true; valSavRajzol(); lejaratSavRajzol(); } });
    // Dupla kattintás: a második fele észrevétlenül mást választana, mert a lap közben továbblép vagy újrarajzolódik, és
    // más gomb kerül az egér alá. A bekapcsolt GCS-szám pedig kikapcsolna. Szövegmezőre és billentyűzetre nem hat.
    document.addEventListener('click', function (e) {
      if (!e.isTrusted || !(e.detail > 0) || (e.target.closest && e.target.closest('input,textarea,select,label'))) return;
      var t = esemenyIdo(e), kozel = utolsoKatt && t - utolsoKatt.t < 350 && Math.abs(e.clientX - utolsoKatt.x) < 24 && Math.abs(e.clientY - utolsoKatt.y) < 24;
      if (t - lepesValtasIdeje < 400 || e.detail % 2 === 0 || kozel) { e.preventDefault(); e.stopPropagation(); return; }
      utolsoKatt = { t: t, x: e.clientX, y: e.clientY };
    }, true);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var bz = $('reszlet-tarto').querySelector('.reszlet-bezar');  // a pilot-tájékoztatón nincs ilyen gomb
        if (bz) bz.click();
        return;
      }
      if (ev.key !== 'Enter' || ev.defaultPrevented) return;
      var a = document.activeElement;
      if (ev.repeat && !(a && a.tagName === 'TEXTAREA')) { ev.preventDefault(); return; }   // nyomva tartott Enter ne ugorjon át lapokat
      // Kijelölt GCS-számon az Enter továbblép, nem törli a választást (törölni kattintással vagy szóközzel lehet).
      var gcsKesz = !!(a && a.classList && a.classList.contains('sel') && (a.classList.contains('gcs-gyors-btn') || a.classList.contains('gnum')));
      if ($('reszlet-tarto').firstChild) return;                   // nyitott ablak: a háttérben ne lépjen tovább
      if (a && /^(BUTTON|SUMMARY|A)$/.test(a.tagName) && !gcsKesz) return;      // fókuszált gomb: az Enter azt nyomja meg
      if (gcsKesz) ev.preventDefault();
      if (a && a.closest && a.closest('#val-sav')) return;
      if (a && (a.tagName === 'TEXTAREA')) return;                // lelet-beillesztés: hagyjuk
      if (a && a.id === 'bc-input') return;                        // barcode: saját kezelés
      if (a && a.classList && a.classList.contains('search-box')) return; // kereső: saját kezelés
      if (aktTovabbBtn && !aktTovabbBtn.disabled) { ev.preventDefault(); aktTovabbBtn.click(); }
    });
  }

  // ---- indítás ----------------------------------------------------------------
  function indit() {
    // Minden felugró ablak párbeszédablakként jelenjen meg a képernyőolvasónak és kapja meg a fókuszt.
    new MutationObserver(function () {
      var pn = $('reszlet-tarto').querySelector('.reszlet-panel');
      if (!pn || pn.getAttribute('role')) return;
      var h = pn.querySelector('h3');
      pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); pn.tabIndex = -1; pn.style.outline = 'none';
      if (h) pn.setAttribute('aria-label', h.textContent);
      pn.focus({ preventScroll: true });
    }).observe($('reszlet-tarto'), { childList: true });
    fejlecGombok(); billentyuk();
    if (/[?&]validalas=1(&|$)/.test(window.location.search)) valKapcsol(true);   // a tájékoztató szövege is ettől függ
    // A re-triage esedékesség MINDEN rendereléskor az eltárolt abszolút időből számolódik,
    // nem setInterval-ból: altatott mobil-lapon a timer nem tickel, hónapokig nyitva tartott
    // AiO-fülön pedig elcsúszna. Visszatéréskor újrarajzolunk, hogy az idők frissek legyenek.
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && torlodasAktiv()) render();
    });
    lejartAdatTisztitas();   // a lejárt betegadat törlése MÉG a visszatöltés előtt
    disclaimerKapu(visszatolt());
  }
  // Adatvesztés-védelem: ha egy félbehagyott (nem lezárt) triázs volt mentve, visszatöltjük. Régi felvételnél a kérdést
  // adja vissza, amelyet a tájékoztató elfogadása után kell feltenni.
  function visszatolt() {
    try {
      var mentett = localStorage.getItem(STORE_AKTIV);
      if (mentett) {
        var o = JSON.parse(mentett);
        // Egy megkezdett TETRA-lap önmagában is érdemi tartalom (élő riasztás közben töltik),
        // akkor is, ha triázs-adat még nincs mellette — ezért az is visszatöltendő.
        // Kész eredménynél újratöltött lap: a beteg az Előzményekbe kerül, nem vész el.
        if (o && o.step === 'eredmeny' && o.beteg && Object.keys(o.beteg).length) {
          sVisszaallit(o); archival(rekordTs(o)); ujra(); return null;
        }
        var vanTetra = o && o.tetra && Object.keys(o.tetra).length > 0;
        if (o && o.step && o.step !== 'eredmeny' && ((o.beteg && Object.keys(o.beteg).length) || (o.azon && o.azon.raw) || vanTetra)) {
          var kor = rekordTs(o) == null ? null : (most() - rekordTs(o));
          if (kor != null && kor > NEMA_VISSZATOLTES_ORA * 3600 * 1000) {
            // RÉGI felvétel: nem töltjük vissza némán, mert az úgy látszana, mintha
            // ez a beteg épp most érkezett volna. Megkérdezzük.
            var felre = regiFelvetelFelre(o);   // a kérdés előtt, hogy válasz nélkül (újratöltés, bezárás) se vesszen el
            ertekel(); render();
            return function () { regiFelvetelKerdes(o, kor, felre); };
          }
          sVisszaallit(o); render(); return null;
        }
      }
    } catch (e) {}
    ertekel(); render();
    return null;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', indit);
  else indit();
})();
