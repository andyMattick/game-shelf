// No peeking, for both sides. Usage: node tests/peek.js [games=80]
//  1. Fleet bots: move the sub, the monsters, change the sub's card, battery and future dice: the fleet's view and
//     every fleet bot's orders stay exactly the same. The bot only ever touches the fields of its view (a trap proxy).
//  2. Sub bots: change what the sub can't sense (far monsters, the buoy readings, the fleet bots' personalities, the
//     dice): the sub's view and orders stay the same.
//  3. The mystery: a reading made by a monster has exactly the same fields, values and place in the list as one made by
//     the sub; no single field separates them. Pings, struck ships, lost buoys, sightings and glows carry no cause.
const SD = require('../engine.js');
const N = +process.argv[2] || 80;
let pass = 0, fail = 0, checks = 0;
const ok = (c, msg) => { checks++; if (c) pass++; else { fail++; if (fail < 12) console.log('FAIL:', msg); } };
const J = JSON.stringify;
const ALIEN_KEYS = 'side,gid,turn,phase,opts,players,terr,harbours,city,current,weather,forecast,ships,buoys,probes,probeStock,spareBuoys,relayDown,cards,subsLeft,subCount,hist,orders,winner,winners,reason,last'.split(',').sort().join();
const SUB_KEYS = 'side,pid,gid,turn,phase,opts,players,terr,harbours,city,current,weather,forecast,me,ships,contacts,ally,hist,cards,winner,winners,reason,orders,last'.split(',').sort().join();
// a view wrapped so any read of a field it doesn't have is recorded
function trap(v, seen) { return new Proxy(v, { get(o, k) { if (typeof k === 'string' && !/^-?\d+$/.test(k) && !(k in o) && k !== 'toJSON' && k !== 'then' && k !== 'personas') seen.add(k); const x = o[k]; return x && typeof x === 'object' ? trap(x, seen) : x; } }); }
const lineups = [['sub', 'alien'], ['sub', 'alien', 'alien'], ['sub', 'alien', 'alien', 'alien'], ['sub', 'sub', 'alien'], ['sub', 'sub', 'alien', 'alien']];
let reads = [];
for (let g = 0; g < N; g++) {
  const L = lineups[g % lineups.length];
  let st = SD.newGame({ seed: 5000 + g * 31, mode: g % 2 ? 'duel' : 'coop', obj: ['card', 'harbour', 'raid'][g % 3], players: L.map(side => ({ side, bot: true })) });
  st.debug = true;
  const pers = SD.personasOf(st);
  while (st.phase === 'plan') {
    for (const pid of SD.waitingFor(st)) {
      const p = st.players[pid];
      if (p.side === 'alien') {
        const av = SD.alienView(st);
        ok(Object.keys(av).sort().join() === ALIEN_KEYS, 'fleet view has only its own fields: ' + Object.keys(av).sort().join());
        const seen = new Set(); const o1 = SD.botOrders(trap(av, seen), pid, pers);
        ok(!seen.size, 'the fleet bot reached for fields it was not given: ' + [...seen].join());
        // move every hidden thing
        const st2 = SD.clone(st);
        for (const s of st2.subs) { s.x = 10 + ((s.x * 7 + 13) % 70); s.y = 10 + ((s.y * 3 + 29) % 70); s.card = s.card === 'raid' ? 'h1' : 'raid'; s.charge = (s.charge + 3) % 7; s.decoys = 0; s.track = []; }
        for (const m of st2.monsters) { m.x = 90 - m.x; m.y = 90 - m.y; m.hp = 1; m.mood = 'hunt'; }
        st2.rs = st2.rs ^ 0x55aa55; st2.weatherPlan = st2.weatherPlan.map((w, i) => (i > st2.turn + 1 ? { kind: 'storm', band: [0, 2] } : w));
        for (const q of st2.players) if (q.side === 'sub') q.persona = 'trickster';
        const av2 = SD.alienView(st2);
        ok(J(av2) === J(av), 'moving the hidden sub and monsters changed the fleet\'s view');
        ok(J(SD.botOrders(av2, pid, pers)) === J(o1), 'a fleet bot\'s orders changed when only hidden things moved');
        st = SD.apply(st, pid, o1);
      } else {
        const sv = SD.subView(st, pid);
        ok(Object.keys(sv).sort().join() === SUB_KEYS, 'sub view has only its own fields');
        const seen = new Set(); const o1 = SD.botOrders(trap(sv, seen), pid, pers);
        ok(!seen.size, 'the sub bot reached for fields it was not given: ' + [...seen].join());
        const me = st.subs.find(s => s.owner === pid), st2 = SD.clone(st);
        for (const m of st2.monsters) if (SD.dist(m, me) > 26) { m.x = Math.max(1, Math.min(88, m.x + (m.x > 45 ? -1 : 1))); m.hp = 1; }
        st2.ahist = st2.ahist.map(h => Object.assign({}, h, { readings: [], probeReports: [] }));
        for (const q of st2.players) if (q.side === 'alien') q.persona = q.persona === 'warden' ? 'listener' : 'warden';
        st2.rs = st2.rs ^ 0x1234;
        const sv2 = SD.subView(st2, pid);
        ok(J(sv2) === J(sv), 'things the sub can\'t sense changed its view');
        ok(J(SD.botOrders(sv2, pid, pers)) === J(o1), 'a sub bot\'s orders changed when only things it can\'t sense changed');
        ok(!sv.contacts.some(c => c.what === 'mon' && c.exact && SD.dist(c, me) > SD.VIEWPORT), 'a monster beyond the viewport shown exactly');
        st = SD.apply(st, pid, o1);
      }
    }
    // causes are never given to the fleet
    const A = st.ahist[st.ahist.length - 1];
    if (A) {
      for (const pg of A.pings) for (const c of pg.contacts) ok(Object.keys(c).sort().join() === 'depth,kelp,x,y', 'ping contact fields');
      for (const s of A.struck) ok(!('by' in s) && !('cause' in s), 'struck from below says who');
      for (const s of A.sightings.concat(A.glows)) ok(Object.keys(s).sort().join() === 'x,y', 'sighting/glow fields');
      ok(A.buoysLost.every(x => typeof x === 'number') && A.probesLost.every(x => typeof x === 'number'), 'lost buoys/probes carry no cause');
    }
  }
  reads = reads.concat((st.debugReads || []).map(r => Object.assign({ g }, r)));
}
// ---- the mystery: readings by source ----
const bySrc = k => reads.filter(r => r.src === k);
const subR = bySrc('sub'), monR = bySrc('mon');
ok(subR.length > 100 && monR.length > 100, `enough readings to compare (sub ${subR.length}, monsters ${monR.length})`);
const keySets = new Set(reads.map(r => Object.keys(r.reading).sort().join()));
ok(keySets.size === 1, 'every reading has the same fields: ' + [...keySets].join(' | '));
// for every field value seen at least 20 times, both a sub and a monster made it
const fields = { mag: r => r.mag, head: r => (r.head == null ? 'none' : 'some'), sure: r => r.sure, named: r => r.buoys.length, heard: r => Math.min(r.heard, 4) };
const report = [];
for (const [f, fn] of Object.entries(fields)) {
  const vals = {}; for (const r of subR.concat(monR)) { const v = fn(r.reading); const o = vals[v] || (vals[v] = { sub: 0, mon: 0 }); o[r.src]++; }
  for (const [v, c] of Object.entries(vals)) { if (c.sub + c.mon < 20) continue; ok(c.sub > 0 && c.mon > 0, `field ${f}=${v} separates the sub from monsters (${J(c)})`); report.push(`${f}=${v}: sub ${c.sub} / monster ${c.mon}`); }
}
// the order of the list gives nothing away
const turns = {}; for (const r of reads) { const k = r.g + ':' + r.turn; (turns[k] || (turns[k] = [])).push(r); }
let multi = 0, subFirst = 0; for (const list of Object.values(turns)) { if (list.length < 2 || !list.some(r => r.src === 'sub')) continue; multi++; if (list.find(r => r.idx === 0).src === 'sub') subFirst++; }
const share = subFirst / Math.max(1, multi); ok(multi > 50 && share < 0.7, `the sub's reading is first in the list ${(share * 100).toFixed(0)}% of ${multi} turns (shuffled)`);
console.log('readings by field (sub / monster):\n  ' + report.join('\n  '));
console.log(`peek: ${pass} of ${checks} checks passed, ${fail} failed (${N} games, ${reads.length} readings)`);
process.exitCode = fail ? 1 : 0;
