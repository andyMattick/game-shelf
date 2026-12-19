const load = require('./load'); const D = load(); const A = D.api; D.G.ui = { render() {}, save() {}, onEnd() {} };
let x = +process.argv[2] || 3; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
A.newGame({ seed: +process.argv[2] || 3, name: 'Kwame' });
let n = 0;
while (!A.isOver() && n < 400) {
  const sc = A.scene(); const ok = sc.choices.filter(c => !c.off);
  let p = ok[Math.floor(rand() * ok.length)];
  if (sc.hub) { const mv = ok.filter(c => c.grp === 'map' || c.grp === 'quest'); if (mv.length && rand() < 0.75) p = mv[Math.floor(rand() * mv.length)]; }
  const line = `${sc.hub ? '\n== ' : '  '}[${sc.head}] ${sc.text.replace(/\s+/g, ' ').slice(0, sc.hub ? 90 : 110)}`;
  console.log(line + (sc.notes.length ? '  {' + sc.notes.join(' ') + '}' : ''));
  if (sc.hub) { const s = A.supplies(); console.log(`   leg ${D.S.map.leg}/${D.S.map.L} tide ${D.S.map.tide} | food ${s.foodDays}d water ${s.waterDays}d pack ${s.load}/${s.cap} | crew ${D.S.crew.map(c => c.name + (c.bond ? '(' + c.bond.k + ')' : '')).join(',')} | fac ${JSON.stringify(D.S.fac)}`); console.log('   options: ' + sc.choices.map(c => c.t + (c.grp ? '<' + c.grp + '>' : '') + (c.off ? '[x]' : '')).join(' | ')); }
  console.log('   -> ' + p.t);
  A.apply(p.i); n++;
}
console.log(JSON.stringify(A.result()));
console.log(A.band().map(b => b.name + ': ' + (b.mem || []).map(m => 'd' + m.d + ' ' + m.t).join(' / ')).join('\n'));
