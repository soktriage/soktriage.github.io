// Csak a diasztolés vérnyomás ismert: a magas vérnyomás figyelmeztetése ilyenkor is megjelenik (tankönyv 46. o.).
// Futtatás a projekt gyökeréből: jsc app/tests/figyelmeztetes_dia_jsc.js
load('./app/js/kb.js'); load('./app/js/engine.js');
var K = this.MSTR_KB, M = this.TriazsMotor, ok = 0, hiba = 0;
function all(felt, mi) { if (felt) ok++; else { hiba++; if (hiba <= 10) print('✗ ' + mi); } }
// A magas vérnyomásról szóló figyelmeztetésekben szereplő MSTR-szintek, a vérnyomás és az életkor függvényében
function jel(sys, dia, ev, t) { var b = { eletkorEv: ev || 45, kritikusMegjelenes: 'nincs', vezetoPanaszId: 'kohoges-torokszukulet', dia: dia }; if (sys != null) b.sys = sys; if (t) b.hipertoniaTunet = t;
  return M.triazsKiertekel(b, K).figyelmeztetesek.filter(function (f) { return /^int_magas_vernyomas/.test(f.szabalyId); }).map(function (f) { return (f.szoveg.match(/MSTR (\d)/) || [])[1]; }).sort().join(); }
[[null, 135, '2'], [null, 131, '2'], [null, 130, '3'], [null, 110, '3'], [null, 109, ''], [150, 135, '2'], [150, 115, '3'], [150, 109, ''], [225, 135, '2'], [225, 115, '2'], [205, 115, '3']].forEach(function (t) {
  var k = jel(t[0], t[1]); all(k === t[2], 'vérnyomás ' + (t[0] || '–') + '/' + t[1] + ': várt „' + t[2] + '”, kapott „' + k + '”');
});
all(jel(null, 135, 15) === '', 'gyermeknél is megjelenik'); all(jel(null, 135, 45, 'nincs') === '', 'megválaszolt tünetkérdés mellett is megjelenik');
print('Diasztolés figyelmeztetés: ' + ok + ' rendben' + (hiba ? ', ' + hiba + ' HIBA' : ''));
if (hiba) throw new Error(hiba + ' hibás próba');
