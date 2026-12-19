/* ===== DEAD RECKONING — threats, scavenging, foraging ===== */

function riskWord(r) { return r <= 2 ? 'low risk' : r <= 4 ? 'some risk' : r === 5 ? 'high risk' : 'deadly'; }

/* ---------- zombies ---------- */
function zedDC(z, n, o) { return z.dc + Math.floor(n / 2) + Math.floor(S.day / 30) + ((o && o.dcMod) || 0); }
function zedScene(type, n, o) {
  o = o || {};
  const z = ZED[type]; n = n || 1;
  const label = n === 1 ? 'a ' + z.n : n + ' ' + z.pl;
  const text = o.text || (cap(label) + ' ' + pick(['lurches out of the dark', 'is between you and where you need to be', 'turns its head toward the sound of you', 'drags itself into view']) + '.');
  const dc = zedDC(z, n, o);
  const ch = [];
  ch.push({ t: 'Fight it out', sub: `Brawn · ${odds('brawn', dc, { melee: true })}%`, chk: ['brawn', dc], o: { melee: true }, ok: r => zedWin(z, n, r, 'melee', o), no: r => zedLose(z, n, r, 'melee', o) });
  const g = bestGun();
  const ammoCost = n > 2 ? 2 : 1;
  if (g) ch.push({ t: `Shoot (${ammoCost} ammo)`, sub: `Nerve · ${odds('nerve', dc - 1, { gun: true })}% · ${GEAR[g].quiet ? 'quiet' : 'loud'}`, cost: { ammo: ammoCost }, chk: ['nerve', dc - 1], o: { gun: true }, ok: r => zedWin(z, n, r, 'shoot', o), no: r => zedLose(z, n, r, 'shoot', o) });
  if (!o.noSneak) { const sdc = dc + (z.fast ? 2 : 0) + (z.scream ? 1 : 0); ch.push({ t: 'Slip away', sub: `Stealth · ${odds('stealth', sdc)}%`, chk: ['stealth', sdc], ok: () => say(pick(['You ease backward one step at a time, breath held, and they lose the thread.', 'A doorway, a turn, a long minute pressed against cold brick. When you look again, it has shuffled on.']), null, null, 'Unseen'), no: r => zedLose(z, n, r, 'sneak', o) }); }
  const rdc = dc + (z.fast ? 3 : 1);
  ch.push({ t: 'Run', sub: `Nerve · ${odds('nerve', rdc)}%`, chk: ['nerve', rdc], ok: () => { const k = pick(['food', 'water', 'scrap', 'ammo'].filter(k => S.res[k] > 0)); say('You run. You do not stop to see whether you are being followed. Eventually, you are not.', null, k ? { [k]: -1 } : null, 'Escaped'); }, no: r => zedLose(z, n, r, 'run', o) });
  if (S.items.molotov > 0) ch.push({ t: 'Throw a molotov', sub: 'sure thing · fire · loud', do: () => { S.items.molotov--; heatUp(24); S.n.kills += n; say(`The bottle bursts. ${cap(label)} go up like paper. You do not watch for long.`, null, null, 'Fire'); } });
  show({ text, head: 'Contact', choices: ch });
}
function zedWin(z, n, r, how, o) {
  S.n.kills += n; S.cause = z.cause;
  if (how === 'shoot') { const g = bestGun(); heatUp(GEAR[g].quiet ? 4 : 22); }
  let t = pick(['It is over fast. The last one folds, and the silence afterward is huge.', 'You put them down, one and then another. Your hands only start shaking when you stop.', 'Blunt, ugly work, and it is finished.']);
  const f = {};
  if (z.gas && how === 'melee' && !has('gasmask')) { t += ' The bloater bursts as it falls, and the air turns sweet and thick. You stagger out coughing.'; f.hp = -6; f.mind = -4; }
  else if (z.scream && how !== 'shoot') { t += ' But it screamed before it died, and the sound traveled.'; f.heat = 20; }
  else if (r.margin < 3) {
    const v = pickVictim(); const d = Math.round(ri(z.dmg[0], z.dmg[1]) * 0.45);
    if (v === 'me') f.hp = -d; else { hurtC(v, d, z.cause); t += ` ${v.name} takes a hit in the scrap.`; }
  }
  say(t, null, f, 'Clear');
}
function zedLose(z, n, r, how, o) {
  S.n.kills += Math.floor(n / 2);
  if (how === 'shoot') { const g = bestGun(); heatUp(GEAR[g].quiet ? 4 : 22); }
  const v = pickVictim();
  const dmg = Math.round(ri(z.dmg[0], z.dmg[1]) * (1 + (n - 1) * 0.3));
  const biteP = z.bite * (r.margin <= -4 ? 2 : 1);
  let t = pick([`It goes wrong. You are all elbows and teeth.`, `You misjudge it by a half-second, which is all it needs.`, `The fight turns against you.`]);
  if (v !== 'me') t += ` ${v.name} is caught.`;
  if (z.scream) heatUp(20);
  const died = woundVictim(v, dmg, (o && o.cause) || z.cause, biteP);
  heatUp(8);
  if (S.over) return;
  if (v !== 'me' && !S.crew.includes(v)) t += ` ${v.name} does not get up.`;
  say(t + ' You eventually drive them off, or they lose interest.', null, null, 'Wounded');
}

/* ---------- hordes ---------- */
function hordeScene(size, o) {
  o = o || {};
  size = size || ri(4, 8);
  const dc = 9 + Math.floor(size / 2) + Math.floor(S.day / 35);
  const ch = [];
  ch.push({ t: 'Hide and let them pass', sub: `Stealth · ${odds('stealth', dc)}%`, chk: ['stealth', dc], ok: () => say('You press into the dark, one hand over your own mouth. The sound of them goes by like a river. Your legs shake for an hour afterward.', null, { mind: -5 }, 'Passed'), no: r => hordeLose(size, r) });
  const v = S.veh && VEH[S.veh.kind];
  if (v && v.fuel && S.res.fuel >= 1 && S.veh.cond > 10) ch.push({ t: 'Floor it', sub: 'fuel −1 · loud', do: () => { S.veh.cond -= 8; heatUp(15); say('You turn the key and the engine catches. For a long minute there is nothing but the engine, the headlights, and their pale faces slapping against the glass. Then there is road.', null, { fuel: -1 }, 'Gone'); } });
  ch.push({ t: 'Run for it', sub: `Nerve · ${odds('nerve', dc + 1)}%`, chk: ['nerve', dc + 1], ok: () => say('You run until your lungs are wet with it. Somewhere you drop something. You do not go back for it.', null, { mind: -4, scrap: -1 }, 'Outrun'), no: r => hordeLose(size, r) });
  if (S.items.molotov > 0 || (S.res.fuel >= 2 && S.res.scrap >= 1)) ch.push({ t: 'Draw them off with fire', sub: S.items.molotov > 0 ? '1 molotov' : '2 fuel, 1 scrap', do: () => { if (S.items.molotov > 0) S.items.molotov--; else { addRes('fuel', -2); addRes('scrap', -1); } heatUp(30); S.n.fires++; say('A wall of orange down the avenue. The horde turns toward the light like moths. You walk the other way, and you do not look back.', null, null, 'Diversion'); } });
  if (bestGun() && S.res.ammo >= 4) ch.push({ t: 'Hold a chokepoint', sub: `Nerve · ${odds('nerve', dc - 1, { gun: true })}% · 4+ ammo`, chk: ['nerve', dc - 1], o: { gun: true }, ok: () => { const u = Math.min(S.res.ammo, ri(5, 8)); S.n.kills += size * 2; say('A doorway, a rifle, a very steady count. They come in ones and twos until they do not come at all. You are surrounded by stillness and spent brass.', null, { ammo: -u, heat: 40, mind: -3 }, 'Held'); }, no: r => hordeLose(size, r) });
  if (S.crew.length) ch.push({ t: 'Leave someone behind', sub: 'the weakest one', cls: 'dark', do: () => { const c = S.crew.slice().sort((a, b) => (a.hp + a.loy) - (b.hp + b.loy))[0]; S.n.cruel++; S.flags.leftBehind = c.name; killC(c, 'horde'); S.crew.forEach(x => loyC(x, -18)); mind(-12); say(`You do not give the order. You do not have to. ${c.name} understands, a half-second too late. You hear it behind you for a long time.`, null, null, 'Left Behind'); } });
  show({ text: o.text || `${size > 6 ? 'A horde' : 'A pack'} of the dead, perhaps ${size * 10}, is flowing down the road toward you like a slow brown flood. There is not enough time to be clever.`, head: 'Horde', choices: ch });
}
function hordeLose(size, r) {
  const victims = [];
  let d = ri(14, 26);
  if (S.crew.length) {
    const weakest = S.crew.slice().sort((a, b) => a.hp - b.hp)[0];
    if (chance(0.5)) { hurtC(weakest, ri(30, 60), 'horde'); victims.push(weakest); }
    S.crew.slice().forEach(c => { if (c !== weakest && chance(0.4)) hurtC(c, ri(8, 20), 'horde'); });
  }
  heatUp(15);
  if (chance(0.12)) bitePlayer();
  if (hurt(d, 'horde')) return;
  const lost = victims.filter(c => !S.crew.includes(c));
  say('The horde catches the group in the open. For a long minute there is nothing but grabbing hands, rotten weight, and your own voice shouting names.' + (lost.length ? ` ${listNames(lost.map(c => c.name))} ${lost.length > 1 ? 'are' : 'is'} gone.` : ' Somehow, everyone is still moving when it ends.'), null, { mind: -8 }, 'Overrun');
}

/* ---------- scavenging ---------- */
const COND_TXT = { untouched: 'Looks untouched.', picked: 'Picked over, but not stripped.', ransacked: 'Ransacked. Mostly scraps left.', sealed: 'Sealed from the inside. Someone is careful, or is still there.' };
function genSite() {
  const key = pick(REG().b); const b = BUILDINGS[key];
  const cond = wpick([['untouched', 1], ['picked', 3], ['ransacked', 2], ['sealed', 1.2]], x => x[1])[0];
  let haz = pick(b.haz);
  if (cond === 'sealed' && chance(0.6)) haz = 'survivor';
  return { key, name: pick(b.n), cond, risk: b.risk + Math.floor(S.day / 30), haz, mult: { untouched: 1.5, picked: 1, ransacked: 0.55, sealed: 1.8 }[cond] };
}
function actScavenge() {
  const sites = [genSite(), genSite(), genSite()];
  const ch = sites.map(s => ({
    t: cap(s.name), sub: `${COND_TXT[s.cond]} · ${riskWord(s.risk)}`, do: () => siteApproach(s)
  }));
  ch.push({ t: 'Not today', do: hub });
  scene(`Within an hour's walk, three places worth a look in ${REG().n}.`, ch, 'Scavenge');
}
function siteApproach(s) {
  const ch = [];
  const rk = s.risk;
  ch.push({ t: 'Go in quiet', sub: `Stealth · ${odds('stealth', rk + 5)}% · no noise`, chk: ['stealth', rk + 5], ok: r => dayRun(() => siteWin(s, 1, r)), no: r => dayRun(() => siteHazard(s, r)) });
  ch.push({ t: 'Take your time', sub: `Wits · ${odds('wits', rk + 4)}% · more loot`, chk: ['wits', rk + 4], ok: r => dayRun(() => siteWin(s, 1.5, r)), no: r => dayRun(() => siteHazard(s, r)) });
  ch.push({ t: 'Hit it hard', sub: `Brawn · ${odds('brawn', rk + 2, { melee: true })}% · noisy`, chk: ['brawn', rk + 2], o: { melee: true }, ok: r => { heatUp(12); dayRun(() => siteWin(s, 1.1, r)); }, no: r => { heatUp(12); dayRun(() => siteHazard(s, r)); } });
  if (has('lockpicks') && s.cond === 'sealed') ch.unshift({ t: 'Pick the lock', sub: 'Lock picks · quiet · sure', do: () => dayRun(() => siteWin(s, 1.4, { margin: 3 })) });
  ch.push({ t: 'Look elsewhere', do: actScavenge });
  scene(`${cap(s.name)}. ${COND_TXT[s.cond]} ${chance(0.5) ? 'You notice that ' + HAZ_VERB[s.haz] + '.' : ''} How do you go in?`, ch, 'The Site');
}
function lootRoll(s, mult) {
  const out = {}; const lines = [];
  const draws = ri(3, 4) + (mult > 1.4 ? 1 : 0) + Math.floor(ableCrew().length / 2);
  const base = { food: [2, 4], water: [2, 4], ammo: [3, 5], meds: [1, 2], fuel: [2, 4], scrap: [2, 4] };
  const tbl = Object.keys(BUILDINGS[s.key].loot);
  for (let i = 0; i < draws; i++) {
    const k = wpick(tbl, k => BUILDINGS[s.key].loot[k]);
    const amt = Math.max(1, Math.round(ri(base[k][0], base[k][1]) * s.mult * (mult > 1.1 ? mult * 0.8 : 1)));
    out[k] = (out[k] || 0) + amt;
  }
  return out;
}
function siteWin(s, mult, r) {
  const loot = lootRoll(s, mult);
  let t = pick(['You work room by room. Most of it is a dead person\'s ordinary life. A little of it is a living one\'s lifeline.', 'Silence. Dust. You find a few things worth carrying, and you leave the rest to the ghosts.', 'The place gives up a little more than you hoped.']);
  const keyFind = chance(0.1 + 0.08 * (mult - 1) + (r.margin >= 4 ? 0.1 : 0));
  fx(loot);
  if (keyFind) {
    if (['garage', 'gasstation', 'truck'].includes(s.key) && !S.veh && chance(0.5)) {
      const kind = pick(['car', 'car', 'truck', 'moto', 'bike']); S.veh = { kind, cond: ri(40, 80) };
      t += ` In the lot out back, keys still in the ignition: a ${VEH[kind].n}.`;
    } else {
      const g = FINDABLE.filter(x => !S.gear[x] && !(x === 'bike' && S.veh));
      if (g.length) { const f = pick(g); if (f === 'bike') S.veh = { kind: 'bike', cond: 80 }; else giveGear(f); t += ` Under a bench, wrapped in plastic: a ${GEAR[f].n.toLowerCase()}.`; }
    }
  }
  say(t, null, null, 'Salvage');
}
function siteHazard(s, r) {
  const rk = s.risk;
  switch (s.haz) {
    case 'zed': {
      const z = ['hospital', 'subway'].includes(s.key) ? pick(['runner', 'crawler', 'shambler', 'bloater']) : s.key === 'school' ? pick(['shambler', 'shambler', 'crawler']) : pick(['shambler', 'shambler', 'crawler', 'bloater', 'runner']);
      const n = ri(1, 1 + Math.ceil(rk / 3));
      zedScene(z, n, { text: `Something stirs in the dark of ${s.name}. You were not as quiet as you hoped. ${cap(n === 1 ? 'a ' + ZED[z].n : n + ' ' + ZED[z].pl)} turn${n === 1 ? 's' : ''} toward you.` });
      break;
    }
    case 'collapse':
      scene(`The floor groans. Plaster rains from above. ${cap(s.name)} is about to come down on you.`, [
        { t: 'Dive for the doorway', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You throw yourself clear as the ceiling gives way behind you. Dust and a long, bad laugh.', null, { mind: -2 }, 'Clear'), no: () => { hurt(ri(10, 20), 'fall'); if (!S.over) say('Beams and plaster and a bone-deep thud. You crawl out, bleeding and winded.', null, null, 'Crushed'); } },
        { t: 'Stay low and brace', sub: `Brawn · ${odds('brawn', 7)}%`, chk: ['brawn', 7], ok: () => say('You take it on your shoulders and shoulder-roll away. Bruises tomorrow, bones intact.', null, { hp: -4 }, 'Bruised'), no: () => { hurt(ri(12, 22), 'fall'); if (!S.over) say('It is not a choice. It lands.', null, null, 'Crushed'); } }
      ], 'Collapse');
      break;
    case 'trap':
      scene('Someone does not want visitors. A tripwire, a pit, a wedge of nails. You catch the glint a half-second late.', [
        { t: 'Throw yourself back', sub: `Stealth · ${odds('stealth', 8)}%`, chk: ['stealth', 8], ok: () => say('Wire hums past your shin. You stand very still for a long time, then back out slowly.', null, { mind: -3 }, 'Close'), no: () => { heatUp(10); hurt(ri(8, 16), 'boobytrap'); if (!S.over) say('Something punches through your boot. The noise is enormous.', null, null, 'Snared'); } },
        { t: 'Disarm it', sub: `Wits · ${odds('wits', 9)}%`, chk: ['wits', 9], ok: () => say('Cold hands, patient. The trap comes apart. Inside, the owner\'s modest stash is untouched.', null, { scrap: 2, food: 1 }, 'Disarmed'), no: () => { heatUp(10); hurt(ri(10, 18), 'boobytrap'); if (!S.over) say('It is a very good trap.', null, null, 'Snared'); } }
      ], 'Booby Trap');
      break;
    case 'fire':
      scene('Smoke. A flicker behind the wall. Whatever flammable thing was stored here has just found a spark.', [
        { t: 'Grab and go', sub: `Nerve · ${odds('nerve', 7)}%`, chk: ['nerve', 7], ok: () => say('You grab an armful and run for the door, hair crackling. Outside, you cough up a lung. It was worth it, mostly.', null, { scrap: 2, mind: -3 }, 'Out'), no: () => { hurt(ri(8, 14), 'fire'); heatUp(18); if (!S.over) say('The fire catches the room all at once. You make it out, smoking.', null, null, 'Burned'); } },
        { t: 'Leave it', do: () => { heatUp(10); say('You back out with your arms empty. It burns for hours. Anyone for ten miles can see the column.', null, null, 'Smoke'); } }
      ], 'Fire');
      break;
    case 'drown':
      scene('The lower floor is flooded, and the water has been rising since the tide turned. You are standing in the middle of the wrong decision.', [
        { t: 'Wade out fast', sub: `Brawn · ${odds('brawn', 8)}%`, chk: ['brawn', 8], ok: () => say('Cold to the chest. You fight the current to the door, soaked and shaken.', null, { mind: -2 }, 'Out'), no: () => { hurt(ri(10, 20), 'drown'); if (!S.over) say('The current takes your feet. You do not know how you came out, only that you did.', null, { scrap: -1 }, 'Soaked'); } }
      ], 'Flooded');
      break;
    case 'survivor':
    default:
      strangerScene({ kind: 'squatters', site: s });
  }
}

/* ---------- forage / hunt ---------- */
function actForage() {
  const reg = S.region, winter = S.season === 3;
  const good = reg === 'woods' || reg === 'farmland';
  const bad = reg === 'city' || reg === 'industrial';
  const hdc = 7 + (bad ? 3 : 0) - (good ? 1 : 0) + (S.weather === 'snow' ? 1 : 0);
  const g = bestGun();
  const ch = [];
  ch.push({
    t: g ? 'Hunt' : 'Set snares', sub: `Stealth · ${odds('stealth', hdc, { bonus: perk('hunter') ? 2 : 0, gun: !!g && GEAR[g].hunt })}% · food`, cost: g ? { ammo: 1 } : { scrap: 1 }, chk: ['stealth', hdc], o: { bonus: perk('hunter') ? 2 : 0 },
    ok: r => { if (g && !GEAR[g].quiet) heatUp(10); dayRun(() => say(pick(['Still air, a long wait, one breath held. Meat. It is the first fresh protein in a long time.', 'A rabbit, then another. You skin them in a creek and carry them wrapped in a shirt.']), null, { food: ri(4, 7) + (r.margin >= 4 ? 2 : 0) + (winter ? -1 : 0) + crewYield(), mind: 2 }, 'Game')); },
    no: () => dayRun(() => { if (chance(0.3)) zedScene('shambler', 1, { text: 'The sound of your effort has called something. A shambler pushes through the underbrush.' }); else say('Hours of stillness and nothing to show for it but sore knees.', null, null, 'Nothing'); })
  });
  ch.push({
    t: 'Forage', sub: `Wits · ${odds('wits', 6 + (winter ? 2 : 0) + (bad ? 2 : 0))}% · food`, chk: ['wits', 6 + (winter ? 2 : 0) + (bad ? 2 : 0)],
    ok: () => dayRun(() => say('Berries, mushrooms you recognize, a patch of wild onion, cattails by a ditch. It is not a meal, exactly, but it is a lot of small ones.', null, { food: Math.max(1, ri(3, 5) + (winter ? -1 : 0) - (bad ? 1 : 0) + crewYield()) }, 'Foraged')),
    no: () => dayRun(() => { if (chance(0.35)) { hurt(ri(5, 9), 'poison'); if (!S.over) say('You were too sure of a mushroom. A bad night, a worse day. You eat it anyway, and pay.', null, { food: 2 }, 'Sick'); } else say('Picked clean by other hands, or never there at all.', null, null, 'Nothing'); })
  });
  ch.push({
    t: 'Find water', sub: `Wits · ${odds('wits', 5)}%`, chk: ['wits', 5],
    ok: () => dayRun(() => say(pick(['A seep behind a rock wall, a pipe leaking into a ditch, a rain barrel with a lid. Clean enough.', 'You follow the greenest line in the land and find a spring.']), null, { water: ri(4, 8) + (has('filter') ? 2 : 0) + crewYield() }, 'Water')),
    no: () => dayRun(() => say('A dry creekbed, a toilet tank, a roof gutter with a bird nest in it. You find a little, and none of it good.', null, { water: 2 }, 'Scarce'))
  });
  if (['coast', 'woods', 'farmland'].includes(reg)) ch.push({
    t: 'Fish the water', sub: `Wits · ${odds('wits', 5)}%`, chk: ['wits', 5],
    ok: () => dayRun(() => say('Line and a bent pin, a net of old fabric, a patient hour. The water gives up more than you expected.', null, { food: ri(3, 6) + crewYield(), mind: 2 }, 'Fish')),
    no: () => dayRun(() => say('The fish are not interested. You pass the afternoon at the water anyway, which is its own small mercy.', null, { food: 1, mind: 2 }, 'Nothing Biting'))
  });
  ch.push({ t: 'Not today', do: hub });
  scene('The land will feed you if you work for it. How do you spend the day?', ch, 'Hunt & Forage');
}

;
'use strict';
