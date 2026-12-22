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
  // A dátum szövegéből naptári nap, vagy null, ha ilyen nap nincs (pl. 1978.13.45).
  function valodiNap(s) {
    const r = String(s).split(/[.-]\s?/).map(Number), d = new Date(r[0], r[1] - 1, r[2]);
    return d.getFullYear() === r[0] && d.getMonth() === r[1] - 1 && d.getDate() === r[2] ? d : null;
  }

  /**
   * @param {string} szoveg — a beillesztett lelet-szöveg
   * @returns {{parameterek: object, azonositok: object, talalatok: string[], hianyzok: string[], hibasSzulDatum: boolean}}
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
    // Elgépelt dátumból (nincs ilyen nap, későbbi a vizsgálatnál, 120 évnél több) nem számolunk kort.
    let hibasSzulDatum = false;
    if (azonositok.szulDatum) {
      const szul = valodiNap(azonositok.szulDatum);
      const ref = (azonositok.vizsgalatDatum && valodiNap(azonositok.vizsgalatDatum)) || new Date();
      let honap = szul ? (ref.getFullYear() - szul.getFullYear()) * 12 + (ref.getMonth() - szul.getMonth()) - (ref.getDate() < szul.getDate() ? 1 : 0) : -1;
      if (!szul || szul > ref || honap < 0 || honap > 120 * 12 + 11) hibasSzulDatum = true;
      else {
        azonositok.eletkorEv = Math.floor(honap / 12);
        if (azonositok.eletkorEv < 2) azonositok.eletkorHonap = honap;   // csecsemőknél hónap pontosság
      }
    }
    return { parameterek: parameterek, azonositok: azonositok, talalatok: talalatok, hianyzok: hianyzok, tobbszoros: tobbszoros, hibasSzulDatum: hibasSzulDatum };
  }

  const api = { leletFeldolgoz: leletFeldolgoz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.LeletParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
