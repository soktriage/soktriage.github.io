/*
 * e-MedSolution spot monitoros vitálparaméter-lelet szövegének feldolgozása.
 * A felhasználó a MedSolból kimásolt lelet-szöveget beilleszti, és a mezők
 * automatikusan kitöltődnek — nem kell kézzel átgépelni semmit.
 *
 * A minta lelet "Eredmény:" blokkja soronként (név, érték, mértékegység):
 *   HR (szívfrekvencia)        71    / perc
 *   Hõmérséklet                35.0  Celsius
 *   SYS                        193   Hgmm
 *   DIA                        66    Hgmm
 *   MAP                        109   Hgmm
 *   RESP                       18    / perc
 *   SPO2                       96    %
 *   GCS Verbális válasz        5
 *   GCS Motoros valasz         6
 *   GCS Szemnyitasi valasz     4
 * Fejléc-azonosítók: KBA (11 számjegy), Esetszám, TAJ, Beteg neve, Születési dátum.
 */

(function (global) {
  'use strict';

  // Ékezet-toleráns minta: a MedSol régi kódolása miatt õ/ő, û/ű keveredhet.
  function szam(s) {
    if (s == null) return null;
    const n = parseFloat(String(s).replace(',', '.'));
    return isNaN(n) ? null : n;
  }

  // Az érték a címkével EGY SORBAN áll. Ha hiányzik, nem szabad a következő sorból venni számot.
  const KOZ = '[ \\t\\u00a0:.]*';
  const SZAM = '(\\d+(?:[.,]\\d+)?)(?![\\d.]*\\.\\d)';
  function cimke(nev) { return new RegExp(nev + KOZ + SZAM, 'i'); }
  const MEZOK = [
    { kulcs: 'hr',   minta: cimke('\\bHR(?:[ \\t]*\\([^)\\n]*\\))?') },
    { kulcs: 'temp', minta: cimke('H.m[ée]rs[ée]klet') },
    { kulcs: 'sys',  minta: cimke('\\bSYS') },
    { kulcs: 'dia',  minta: cimke('\\bDIA') },
    { kulcs: 'map',  minta: cimke('\\bMAP') },
    { kulcs: 'rr',   minta: cimke('\\bRESP') },
    { kulcs: 'spo2', minta: cimke('\\bSPO[2₂]') },
    { kulcs: 'gcsV', minta: cimke('GCS[ \\t]+Verb.lis[ \\t]+v.lasz?') },
    { kulcs: 'gcsM', minta: cimke('GCS[ \\t]+Motoros[ \\t]+v.lasz?') },
    { kulcs: 'gcsE', minta: cimke('GCS[ \\t]+Szemnyit.si?[ \\t]+v.lasz?') },
  ];
  const PAROS = /\bSYS[ \t]*\/[ \t]*DIA[ \t:.]*(\d{2,3})[ \t]*\/[ \t]*(\d{2,3})/i;   // „SYS/DIA 120/80” alak

  const DATUM = '(\\d{4}[.-]\\s?\\d{2}[.-]\\s?\\d{2})';
  const AZONOSITOK = [
    { kulcs: 'kba',      minta: /KBA\.*\s*:?\s*(\d{8,12})/i },
    { kulcs: 'esetszam', minta: /Esetsz[áa]m\s*:?\s*(\d+)/i },
    { kulcs: 'taj',      minta: /TAJ\.*\s*:?\s*([\d-]{9,12})/i },
    { kulcs: 'nev',      minta: /Beteg neve\.*\s*:?\s*(.+?)(?:\s{2,}|$)/im },
    { kulcs: 'szulDatum', minta: new RegExp('Sz[üu]let[ée]si d[áa]tum\\.*\\s*:?\\s*' + DATUM, 'i') },
    { kulcs: 'vizsgalatDatum', minta: new RegExp('Vizsg[áa]lat d[áa]tuma\\.*\\s*:?\\s*' + DATUM, 'i') },
  ];
  function datumReszek(s) { return String(s).split(/[.-]\s?/).map(Number); }   // [éééé, hh, nn]

  /**
   * @param {string} szoveg — a beillesztett lelet-szöveg
   * @returns {{parameterek: object, azonositok: object, talalatok: string[], hianyzok: string[]}}
   */
  function leletFeldolgoz(szoveg) {
    const parameterek = {};
    const azonositok = {};
    const talalatok = [];
    const hianyzok = [];
    const tobbszoros = [];   // ugyanaz a paraméter többször, eltérő értékkel

    for (const m of MEZOK) {
      const mind = (szoveg.match(new RegExp(m.minta.source, 'gi')) || []).map(function (x) { return szam(x.match(m.minta)[1]); });
      const paros = szoveg.match(PAROS);
      if (paros && m.kulcs === 'sys') mind.splice(0, mind.length, szam(paros[1]));
      if (paros && m.kulcs === 'dia') mind.splice(0, mind.length, szam(paros[2]));
      const ervenyes = mind.filter(function (x) { return x > 0; });   // a 0 lecsúszott érzékelő vagy üres mező, nem mérés
      if (!ervenyes.length) { hianyzok.push(m.kulcs); continue; }
      parameterek[m.kulcs] = ervenyes[0]; talalatok.push(m.kulcs);
      if (ervenyes.some(function (x) { return x !== ervenyes[0]; })) tobbszoros.push(m.kulcs);
    }
    for (const a of AZONOSITOK) {
      const t = szoveg.match(a.minta);
      if (t) azonositok[a.kulcs] = t[1].trim();
    }
    // Életkor a születési dátumból, ha van vizsgálati dátum is (különben mai nap).
    if (azonositok.szulDatum) {
      const sz = datumReszek(azonositok.szulDatum);
      let ref = new Date();
      if (azonositok.vizsgalatDatum) {
        const v = datumReszek(azonositok.vizsgalatDatum);
        ref = new Date(v[0], v[1] - 1, v[2]);
      }
      if (sz.length >= 3 && !isNaN(sz[0])) {
        let kor = ref.getFullYear() - sz[0];
        const szulNapja = new Date(sz[0], sz[1] - 1, sz[2]);
        const iden = new Date(ref.getFullYear(), sz[1] - 1, sz[2]);
        if (ref < iden) kor -= 1;
        if (kor >= 0 && kor < 130) azonositok.eletkorEv = kor;
        // csecsemőknél hónap pontosság
        if (kor < 2) {
          let honap = (ref.getFullYear() - szulNapja.getFullYear()) * 12 + (ref.getMonth() - szulNapja.getMonth());
          if (ref.getDate() < szulNapja.getDate()) honap -= 1;
          azonositok.eletkorHonap = Math.max(0, honap);
        }
      }
    }
    return { parameterek: parameterek, azonositok: azonositok, talalatok: talalatok, hianyzok: hianyzok, tobbszoros: tobbszoros };
  }

  const api = { leletFeldolgoz: leletFeldolgoz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.LeletParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
