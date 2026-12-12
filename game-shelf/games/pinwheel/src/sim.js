/* ---------------------------------------------------------------------------
 * sim.js — the whole game simulation. NO DOM, NO rendering, NO globals.
 *   - State is plain JSON (save/load = JSON.stringify).
 *   - All randomness goes through a seeded RNG stored in state (deterministic).
 *   - Public API is a handful of pure-ish functions (see bottom).
 * Unity port: this file becomes GameState / Simulation / Pathfinder C# classes;
 * see docs/UNITY_PORT.md for the mapping.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const Bowling = (typeof require !== 'undefined' && typeof module !== 'undefined')
    ? require('./scoring.js') : root.Bowling;

  // ------------------------------------------------------------------ constants
  const W = 48, H = 32;                       // grid size in tiles
  const ENTRANCE = { x: 23, y: H - 1, w: 2 }; // door tiles (23,24) on the bottom row
  const DAY_LENGTH = 120;                     // seconds of sim time per day
  // Real time (Andy, Dec 8 2026: "Let's shoot for 10-15 games in our video game day"). The economy keeps its old clock:
  // a day is still DAY_LENGTH = 120 sim seconds, and every per-day number (income, wages, arrivals, patience, wear, stress,
  // problems, contracts, shifts) is unchanged. What changed is how long a sim second lasts on screen: REAL real seconds at
  // 1x, so a day is 120 x 12 = 1440 s = 24 minutes at 1x (12 at 2x, 6 at the fastest speed), and an in-game hour is 2
  // minutes. Things people watch happen in real seconds: walking (walk), thought bubbles and the bowling rhythm (BOWL).
  // game.js turns real seconds into sim seconds (Sim.step(sim, realDt / REAL)). See docs/GAMEPLAY-PLAN.md, section 12.
  const REAL = 12;
  const GUEST_CAP = [32, 52, 76, 104, 130];             // max guests in the building, by land size (tuned Dec 2026: the first lot was a poverty trap)
  const UPKEEP = { base: 40, item: 6, decor: 2 };      // daily running costs (tuned Dec 2026, was 50 / 8 / 2)
  const START_CASH = 3000; // was 2500: the tutorial's build (2 lanes, snack bar, restroom, ball return) left $160 (playtest, Dec 2026)
  const SAVE_VERSION = 4;
  const MAX_STARS = 5;
  // ---- parties, the front desk and decline (Andy, Dec 7 2026). Defaults are FLAGGED for Andy to tune.
  // Walk-ins arrive as parties: about 15% solo, 35% pairs, 25% threes, 25% fours (FLAG: PARTY_MIX).
  const PARTY_MIX = [{ n: 1, w: 0.15 }, { n: 2, w: 0.35 }, { n: 3, w: 0.25 }, { n: 4, w: 0.25 }];
  const PARTY_SPAWN_SCALE = 1.3;   // parties average ~2.6 people, so they come a little less often than single guests did. Dec 8 2026: was 1.3; lane games are about a quarter as long in sim time (REAL, BOWL), so lanes no longer turn parties away and the same crowd served about 1.6x the guests a day: fewer arrive, to keep a day's guests and takings where they were (FLAG)
  const PACE = { perLane: 50, ramp: 0.45, floor: 0.08, other: 0.3, clerk: 0.8, calmDays: 2, lastCall: 0.96, day1: 0.8 }; // day1 (Dec 8 2026, Andy: "the first day was really slow"): a little more walk-ins on day 1 (gap x0.8), plus the phone bookings (LB)
  const DESK = { patience: 60, clerk: 6, auto: 2, booked: 0.4, clerkDay: 3, clerkCheckins: 30, spray: 1 / 5 }; // spray: pairs of returned shoes the desk cleans a second, enough for a small alley (FLAG) // FLAG: desk patience 60 s, clerk 6 s/party, clerk unlocks on day 3 or after 30 check-ins
  // Decline and chaos (Andy: "if you just let a bowling alley go, eventually it's going to fall into disrepair"). FLAG: all tunable.
  const DECLINE = {
    buzzStart: 70, buzzDay: 7,         // buzz lost per day with nothing new (more when nothing has happened for days)
    novDay: 5,                         // appeal an attraction loses per day until it is refreshed
    ageCap: 1.6, ageMaxLoss: 45,       // how old equipment wears faster (x up to 1+ageCap) and repairs only reach 100 - age*1.5 (to 55)
    neglect: 240,                      // seconds (two days) broken or wrecked before an attraction shuts until restored
    theft: 0.012,                      // base theft chance per guest-minute... scaled by watchers, mood and mess
  };
  // Prices matter (Dec 7 2026 playtest: "raising every price didn't change anything"). Each kind of guest has a fair-price
  // sense (x the usual price); past it they skip things, leave sooner and say so in reviews; the whole price level also
  // changes how many people come (FLAG: FAIR_PRICE, valueMult).
  const FAIR_PRICE = { kid: 1.05, teen: 1.15, normal: 1.3, league: 1.5, vip: 3 };
  // Coupon days (playtest Dec 7 2026). FLAG: COUPON.pct 25% off games and shoes; more guests (budget ones especially), less each.
  const COUPON = { pct: 25, crowd: 1.6, ahead: 2, rivalCut: 0.7 };
  // Cosmic bowling: the last part of every day the lights go down (FLAG: COSMIC.from of the day, +$1 a game night-crowd bonus).
  // The cosmic price (Dec 12 2026, Andy: "I want to be able to charge more for cosmic bowling too"): the player sets the
  // extra a lane game costs once the lights go down, $0 to $6 in 50-cent steps (s.cosmicPrice; a save without it plays at
  // the old +$1, COSMIC.bonus). The night crowd has its own fair extra (COSMIC.fair: $2 for a stale, poorly rated place
  // up to $3.50 when buzz and rating are high): up to it, guests pay without a word (under +$1 a few more come, COSMIC.ease
  // a dollar); past it they grumble ("Pricey cosmic..."), fewer pick a lane (COSMIC.pick), fewer come at night
  // (COSMIC.drop a dollar over fair), and past fair + COSMIC.balk they skip the lanes. Cheapskates think 60% of it is
  // fair. At the default +$1 nothing changes from before, except that the Front Desk now sells a night game at the
  // cosmic price too (before, a party checked in at the desk never paid the +$1). FLAG: every number here.
  const COSMIC = { from: 0.86, spawn: 1.35, bonus: 1, max: 6, step: 0.5, fair: [2, 3.5], ease: 0.03, drop: 0.14, pick: 16, mood: 3, balk: 2.25 };
  // Staff shifts, breaks, stress and quitting (Andy, Dec 7 2026; the first step of GAMEPLAY-PLAN item 4). FLAG: all tunable.
  // The day runs 10 AM to 10 PM (120 s). A shift is about half of it: Morning 10 AM-4:30 PM, Evening 3:30-10 PM (an hour
  // of overlap), or a Double (all day: long hours, stress builds fast). Everyone gets 2 days off a week. A worker's week is
  // a 14-bit mask, st.rota: bit (dayOfWeek * 2 + half), half 0 = morning, 1 = evening, so the weekly calendar (plan item 4,
  // next step) can set any cell. Stress builds with long hours, a busy post, angry guests and holes (posts nobody covers);
  // breaks, days off, a raise and a Staff Room bring it down. Stressed staff work slower, warn, then quit.
  const SHIFTS = { am: { name: 'Morning', from: 0, to: 0.55, hours: '10 AM - 4:30 PM' }, pm: { name: 'Evening', from: 0.45, to: 1, hours: '3:30 - 10 PM' }, all: { name: 'Double', from: 0, to: 1, hours: '10 AM - 10 PM' } };
  const STAFF_LIFE = {
    defShift: 'am', daysOff: 2, perShift: 0.55,       // pay for each half-day shift worked, as a share of the day wage; days off unpaid (Andy, Dec 7: approved)                     // a hire with no shift chosen works mornings (FLAG)
    breakEvery: [35, 50], breakLen: { meal: 9, rest: 6, restroom: 4 }, // seconds on duty between breaks, and how long each kind lasts
    base: 0.22, longAfter: 70, long: 0.3,             // stress a second on duty; more past 7 hours in a day
    busy: 0.07, cover: 0.1, hole: 0.05, angry: 0.15, walkout: 5, // a busy post, each co-worker missing, each other post nobody covers, angry guests
    breakDrop: 0.6, roomMult: 2, roomBuild: 0.8,      // a break takes stress off (x2 in a Staff Room; a Staff Room also slows the build-up)
    night: 6, dayOff: 20, raise: 30,                  // a night's sleep, a day off, a raise
    home: 25, homeHint: 55,                           // sent home early (Andy, Dec 7 2026): stress off at once, more than a break; the post is empty for the rest of the shift
    tire: 2.5,                                        // wear that builds with every day worked and that rest cannot take away (only raises, less each time); a Staff Room slows it
                                                      // so even a well-run crew loses someone now and then (Andy: "let stress levels build so they quit periodically")
    rough: [0.07, 14],                                // life happens: some mornings a worker turns up having had a rough night
    warn: 65, quit: 85, calm: 50, slowFrom: 55,       // warning, quitting (end of the day, or at 100 any time once warned), calm again, slower from
  };
  // The weekly staff calendar (Andy, Dec 7 2026; GAMEPLAY-PLAN item 4, second step). Every number is (default, flagged).
  // st.rota stays the repeating week (14 bits); one-off changes to a single date (a day off granted, a double asked
  // for, a sick day, a call-in) live in st.ex = [{ day, half: 0 morning / 1 evening / 2 whole day, on, why }].
  const CAL = {
    reqEvery: [3, 5], reqWait: 2,     // each worker asks for something every 3-5 days; a request waits 2 days, then counts as a no
    grant: 4, deny: 8,                // stress off for a yes, on for a no
    sick: 0.03, sickStress: 0.05,     // a worker on today's calendar calls in sick (3%, up to 8% when stressed); at most one a day
    callPay: 1.5, callStress: 12,     // a called-in worker gets 1.5x the shift's pay and +12 stress
    steady: 2, steadyDays: 7, steadyMax: 6, // a week with no change to someone's calendar (6 shifts or fewer): -2 stress a night
    noDayOff: 4,                      // a week with no day off: +4 stress a night
    schedDay: 8, schedMax: 6, schedDoubles: 1, // the Scheduler: hire from day 8; plans at most 6 shifts a week each, 1 double, a day off
    fillMax: 8,                       // the "Fill holes" helper: up to 8 shifts a week each, a double only when nobody else can
  };
  // Staff hours (Andy, Dec 9 2026: "how many hours each worker wants and how many hours they are scheduled AS well as when
  // we are asking them to work overtime"). A morning or an evening is 6.5 in-game hours (10 AM-4:30 PM, 3:30-10 PM); both
  // on one day is 12 (10 AM-10 PM). A worker's week is the 7 days the calendar shows (today and the next 6). OVERTIME is
  // every hour above 40 in that week: one rule for everyone, whatever they want (a worker's own wanted hours colour the
  // calendar and set his mood, not his pay). Overtime hours are paid 1.5x and add stress. The Scheduler, Fill holes and
  // Copy a week never plan overtime; they ask first, and a worker can say no. Every number is (default, flagged).
  const HOURS = {
    half: 6.5, double: 12, otOver: 40,   // shift lengths in in-game hours; overtime above 40 a week
    otPay: 1.5, otStress: 1.2,           // overtime paid 1.5x; +1.2 stress for each overtime hour in the week, spread over the days worked
    otAsk: 3,                            // a yes to an overtime ask: +3 stress at once
    near: 4, underMood: 3,               // within 4 h of what they want: on target; 4+ h short: -3 mood a night (a nightly +2 is normal)
    part: [12, 20], full: [30, 40], more: [42, 48], mix: [0.2, 0.85], // 20% want part-time, 65% full-time, 15% want more (overtime welcome)
  };
  // Guest problems that wait for the player (GAMEPLAY-PLAN item 7, "next"). Every number is (default, flagged).
  // At most 2 wait at once (3 with 40+ guests in); they come more often with buzz and a crowd; each has a timer, gets
  // worse at half time and, ignored, costs something visible. Staff on the right post with skill 3+ handle some by
  // themselves late in the timer, and worse than the player would (no bonus).
  const PROB = { max: 2, maxBusy: 3, busyAt: 40, rate: 0.0055, firstDay: 2, minGuests: 4, autoSkill: 3, autoAt: 0.6, gap: 12 };
  const PROMOS = {
    theme:  { name: 'Theme Night', cost: 250, buzz: 18, cool: 2, blurb: 'Glow bowling, 80s night, cosmic pins: buzz +18 and every attraction feels new again.' },
    promo:  { name: 'Flyer Promotion', cost: 120, buzz: 10, cool: 1, blurb: 'Coupons around town: buzz +10.' },
  };

  // build-able land. x1/y1 exclusive.
  const PLOTS = [
    { x0: 18, y0: 14, x1: 30, y1: 29, cost: 0 },
    // FLAG (Dec 7 2026, Andy: "when do we get more of the floor?"): was 5,000 / 10,000 / 18,000 / 30,000; now 1,500 / 4,000 / 7,000 / 11,000. Paced so a decent
    // player affords the first extra plot around day 3-5 and the whole ground floor around day 15-20.
    { x0: 14, y0: 12, x1: 34, y1: 29, cost: 1500 },
    { x0: 9,  y0: 10, x1: 39, y1: 29, cost: 4000 },
    { x0: 4,  y0: 6,  x1: 44, y1: 29, cost: 7000 },
    { x0: 2,  y0: 2,  x1: 46, y1: 29, cost: 11000 },
  ];

  // Object definitions (data-driven; becomes ScriptableObjects in Unity).
  // kind: attraction (guests play), snack (food), restroom, shop, decor (passive: perk).
  // unlock = stars needed.  color/glyph are used by the renderer.
  const DEFS = {
    // ---- fun
    lane:       { name: 'Bowling Lane',    cat: 'attractions', w: 2, h: 7, cost: 700,  price: 8,  cap: 4, dur: 22, fun: 35, wear: 4, kind: 'attraction', unlock: 0, color: '#e9c27c', glyph: 'LANE', blurb: 'Classic ten-pin. Wears down with use.' },
    arcade:     { name: 'Arcade Cabinet',  cat: 'attractions', w: 1, h: 1, cost: 180,  price: 2,  cap: 1, dur: 7,  fun: 10, wear: 2, kind: 'attraction', unlock: 0, color: '#7b2cbf', glyph: 'ARC',  blurb: 'Quick, cheap fun. Pays out tickets.' },
    pinball:    { name: 'Pinball Machine', cat: 'attractions', w: 1, h: 2, cost: 320,  price: 2,  cap: 1, dur: 9,  fun: 14, wear: 3, kind: 'attraction', unlock: 1, color: '#e63946', glyph: 'PIN',  blurb: 'Flippers, bumpers, tilt. Teens love it.' },
    airhockey:  { name: 'Air Hockey',      cat: 'attractions', w: 2, h: 1, cost: 420,  price: 2,  cap: 2, dur: 10, fun: 16, wear: 2, kind: 'attraction', unlock: 1, color: '#2a9d8f', glyph: 'AIR',  blurb: 'Two players, one puck, zero mercy.' },
    bumper:     { name: 'Bumper Cars',     cat: 'attractions', w: 5, h: 4, cost: 1500, price: 7,  cap: 4, dur: 14, fun: 40, wear: 5, kind: 'attraction', unlock: 1, color: '#25396b', glyph: 'BUMP', blurb: 'Four cars at a time. Chaos guaranteed.' },
    claw:       { name: 'Claw Machine',    cat: 'attractions', w: 1, h: 1, cost: 380,  price: 2,  cap: 1, dur: 8,  fun: 12, wear: 3, kind: 'attraction', unlock: 2, gamble: true, color: '#ff9f1c', glyph: 'CLAW', blurb: 'Win a prize, or almost. Mostly almost.' },
    minigolf:   { name: 'Mini Golf',       cat: 'attractions', w: 7, h: 4, cost: 2200, price: 7,  cap: 4, dur: 20, fun: 38, wear: 2, kind: 'attraction', unlock: 2, color: '#2f9e44', glyph: 'GOLF', blurb: 'A course you design: tap it, then Design course for holes, windmills, bridges, water and sand. Tap Play a round to putt it yourself.' },
    laser:      { name: 'Laser Tag Arena', cat: 'attractions', w: 6, h: 5, cost: 3200, price: 10, cap: 6, dur: 18, fun: 55, wear: 6, kind: 'attraction', unlock: 2, color: '#1a0f2e', glyph: 'LASER', blurb: 'A small side room with the arena behind its door. Tap it, then Design course: walls, ramps, barrels, glow pillars, fog and black lights. Watch the matches. Teens and grown-ups only.' },
    photobooth: { name: 'Photo Booth',     cat: 'attractions', w: 1, h: 1, cost: 450,  price: 3,  cap: 1, dur: 6,  fun: 8,  wear: 2, kind: 'attraction', unlock: 3, souvenir: true, color: '#8338ec', glyph: 'PHOTO', blurb: 'Four silly pictures. Guests leave happier.' },
    ballpit:    { name: 'Ball Pit',        cat: 'attractions', w: 4, h: 4, cost: 1800, price: 5,  cap: 6, dur: 16, fun: 34, wear: 3, kind: 'attraction', unlock: 3, color: '#f72585', glyph: 'PIT',  blurb: 'Kids only. Contains one lost shoe.' },
    vr:         { name: 'VR Arena',        cat: 'attractions', w: 4, h: 4, cost: 5200, price: 14, cap: 4, dur: 14, fun: 70, wear: 7, kind: 'attraction', unlock: 4, color: '#00b4d8', glyph: 'VR',   blurb: 'The future of fun. Pricey to keep running.' },
    // Dec 2026: two late attractions so 4 stars opens more than one new toy (chapters 4 and 5, Roller Revival)
    escape:     { name: 'Escape Room',     cat: 'attractions', w: 4, h: 3, cost: 3600, price: 12, cap: 5, dur: 24, fun: 50, wear: 2, kind: 'attraction', unlock: 4, group: true, color: '#3d405b', glyph: 'ESCAPE', blurb: 'Five friends, one locked room, a lot of clay clues. Groups love it; little kids are too scared.' },
    rink:       { name: 'Roller Rink',     cat: 'attractions', w: 6, h: 4, cost: 4800, price: 8,  cap: 8, dur: 18, fun: 58, wear: 4, kind: 'attraction', unlock: 4, color: '#e76f51', glyph: 'RINK', blurb: 'Eight skaters, one disco ball and a lot of wobbling. Families and teens.' },
    // Dec 9 2026 (Andy: "a pool table (that you can play on) ... a mini golf or long-drive course"): see "Fun zone" below
    pool:       { name: 'Pool Table',      cat: 'attractions', w: 3, h: 2, cost: 900,  price: 3,  cap: 2, dur: 10, fun: 18, wear: 2, kind: 'attraction', unlock: 1, color: '#1b7a43', glyph: 'POOL', blurb: 'Two guests, one rack of 8-ball. Tap it, then Play a rack: beat a guest for a small prize. Upgrade the felt for happier players.' },
    drive:      { name: 'Long-Drive Bays', cat: 'attractions', w: 6, h: 3, cost: 2600, price: 6,  cap: 3, dur: 12, fun: 40, wear: 3, kind: 'attraction', unlock: 3, color: '#3a7d44', glyph: 'DRIVE', blurb: 'Three hitting bays facing a net. The longest drive of the day goes on the board. Tap it, then Hit a drive.' },
    // ---- amenities
    snack:      { name: 'Snack Bar',       cat: 'amenities',   w: 2, h: 1, cost: 400,  price: 5,  cap: 2, dur: 4,  fun: 3,  wear: 1, kind: 'snack', hunger: 70, unlock: 0, blurb: 'Restores hunger. Pretzels, mostly.' },
    prizecounter: { name: 'Prize Counter', cat: 'amenities', w: 3, h: 1, cost: 800, price: 0, cap: 2, dur: 5, fun: 6, wear: 0, kind: 'prize', unlock: 1, color: '#ff70a6', glyph: 'PRIZES', blurb: 'Guests trade arcade and bowling tickets for cheap prizes. You stock the prizes (Data > Prizes).' },
    soda:       { name: 'Soda Machine',    cat: 'amenities',   w: 1, h: 1, cost: 150,  price: 2,  cap: 1, dur: 2,  fun: 1,  wear: 1, kind: 'snack', hunger: 18, unlock: 0, color: '#d00000', glyph: 'SODA', blurb: 'A little hunger relief. Very fizzy.' },
    pizza:      { name: 'Pizza Counter',   cat: 'amenities',   w: 3, h: 1, cost: 900,  price: 10, cap: 3, dur: 6,  fun: 4,  wear: 1, kind: 'snack', hunger: 95, unlock: 1, blurb: 'A real meal. Guests stay longer.' },
    restroom:   { name: 'Restroom',        cat: 'amenities',   w: 2, h: 2, cost: 350,  price: 0,  cap: 2, dur: 4,  fun: 0,  wear: 1, kind: 'restroom', unlock: 0, blurb: 'Because guests gotta go.' },
    proshop:    { name: 'Pro Shop',        cat: 'amenities',   w: 3, h: 1, cost: 1100, price: 15, cap: 2, dur: 5,  fun: 4,  wear: 0, kind: 'shop', perk: 'proshop', unlock: 1, color: '#1d3557', glyph: 'PRO', blurb: 'Sells balls, shoes, gloves and bags to bowlers on their way out. Stock it in Data > Balls, set the price on it, and keep a Desk Clerk or a Server on staff to mind it. A stocked, fairly priced Pro Shop wins customers back from Marge.' },
    giftshop:   { name: 'Gift Shop',       cat: 'amenities',   w: 3, h: 1, cost: 1200, price: 12, cap: 3, dur: 5,  fun: 5,  wear: 0, kind: 'shop', unlock: 2, blurb: 'Happy guests buy a souvenir on the way out.' },
    staffroom:  { name: 'Staff Room',      cat: 'amenities',   w: 2, h: 2, cost: 650,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'staffroom', unlock: 0, color: '#6a994e', glyph: 'STAFF', blurb: 'A sofa, a kettle and a door that shuts. Staff on break rest here twice as fast, and stress builds a little slower for everyone.' },
    shoes:      { name: 'Shoe Racks',    cat: 'amenities',   w: 2, h: 1, cost: 300,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'shoes', unlock: 0, color: '#c1121f', glyph: 'SHOES', blurb: 'Extra shelves for rental shoes: 16 more pairs. Put them by the Front Desk, where shoes are handed out at check-in (the desk itself holds 16). Buy sizes in Data (D).' },
    sanitizer:  { name: 'Shoe Sanitizer',  cat: 'amenities',   w: 1, h: 1, cost: 450,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'sanitizer', unlock: 1, color: '#00b4d8', glyph: 'CLEAN', blurb: 'Machine that cleans returned rental shoes (about 1 pair every 8 s). Dirty shoes cannot be rented.' },
    ballreturn: { name: 'Ball Return',     cat: 'amenities',   w: 1, h: 1, cost: 120,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'ballreturn', unlock: 0, color: '#495057', glyph: 'RET', blurb: 'Sends balls back. Covers 2 lanes. Without one, games run slow and guests grumble.' },
    ballrack:   { name: 'Ball Rack',       cat: 'amenities',   w: 2, h: 1, cost: 300,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'rack', unlock: 0, color: '#6d597a', glyph: 'BALLS', blurb: 'Holds 12 balls. Buy different weights in the Data screen (D).' },
    party:      { name: 'Party Room',      cat: 'amenities',   w: 4, h: 3, cost: 2400, price: 0,  cap: 14, dur: 26, fun: 25, wear: 0, kind: 'party', perk: 'party', unlock: 3, color: '#ff70a6', glyph: 'PARTY', blurb: 'Birthday kids are herded in here for cake. Parties pay far more with one.' },
    // ---- decor
    desk:       { name: 'Front Desk',      cat: 'amenities',   w: 3, h: 1, cost: 600,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'desk', unlock: 0, color: '#264653', glyph: 'DESK', blurb: 'Every party checks in here first: shoes, a lane and payment. Check them in yourself, or hire a Desk Clerk. A second desk helps at rush hour.' },
    camera:     { name: 'Security Camera', cat: 'amenities',   w: 1, h: 1, cost: 260,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'camera', unlock: 0, color: '#343a40', glyph: 'CAM', blurb: 'Guests behave when they are watched: less theft of balls, pins and shoes (up to 3 count).' },
    locker:     { name: 'Ball Lockers',    cat: 'amenities',   w: 2, h: 1, cost: 340,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'locker', unlock: 0, color: '#577590', glyph: 'LOCK', blurb: 'Balls are locked away between games: far fewer go missing.' },
    lanetable:  { name: 'Lane Table',      cat: 'amenities',   w: 2, h: 1, cost: 220,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'table', unlock: 0, color: '#8d5a3b', glyph: 'TBL', blurb: 'Seats for bowlers waiting their turn: put it just below a lane, by its door. Comfier games, and with a Server they order food and drinks here.' },
    bench:      { name: 'Bench',           cat: 'decor',       w: 1, h: 1, cost: 40,   price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'comfort', unlock: 0, blurb: 'Comfort for tired guests.' },
    bin:        { name: 'Trash Bin',       cat: 'decor',       w: 1, h: 1, cost: 25,   price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'bin', unlock: 0, blurb: 'Cuts littering nearby.' },
    plant:      { name: 'Potted Plant',    cat: 'decor',       w: 1, h: 1, cost: 30,   price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'plant', unlock: 0, blurb: 'Makes the place feel fancy.' },
    scoreboard: { name: 'Scoreboard',     cat: 'decor',       w: 2, h: 1, cost: 450,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'scoreboard', unlock: 1, color: '#0b132b', glyph: 'SCORES', blurb: 'Click it to see every lane, the Hall of Fame and recent games. Guests like it.' },
    fountain:   { name: 'Fountain',        cat: 'decor',       w: 2, h: 2, cost: 600,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'fountain', unlock: 3, color: '#4cc9f0', glyph: 'FOUNT', blurb: 'Soothes guests within a few tiles.' },
    theater:    { name: 'Movie Theater',   cat: 'attractions', w: 5, h: 4, cost: 3400, price: 9,  cap: 60, dur: 20, fun: 46, wear: 2, kind: 'attraction', unlock: 3, color: '#7a1f2e', glyph: 'MOVIES', blurb: 'A screening room with a marquee. License films from the distributor, set the showtimes (or Auto), sell popcorn. Upgrade to 2 screens, then a Mega Screen.' },
    djbooth:    { name: 'DJ Booth',        cat: 'decor',       w: 2, h: 1, cost: 600,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'dj', unlock: 4, color: '#3c096c', glyph: 'DJ', blurb: 'Put it by the Roller Rink: pick the music (disco, 80s or pop) and call Couples Skate and Limbo. Skaters have more fun.' },
    skaterental:{ name: 'Skate Rental',    cat: 'amenities',   w: 2, h: 1, cost: 450,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'skates', unlock: 4, color: '#e76f51', glyph: 'SKATES', blurb: 'Rental skates by the Roller Rink, like the shoe counter for bowlers: $2 a pair and comfier skating.' },
    // Dec 10 2026 ("more money" in the suggestion box; Andy: "More ways to earn"): see "More ways to earn" below
    lounge:     { name: 'Lounge',          cat: 'amenities',   w: 4, h: 2, cost: 1800, price: 6,  cap: 6, dur: 14, fun: 20, wear: 2, kind: 'attraction', unlock: 2, adult: true, noVariety: true, color: '#5a189a', glyph: 'LOUNGE', blurb: 'A bar for grown-ups: comfy booths and a drinks menu. Open 5-10 PM with a Bartender on shift. Kids nearby find it loud.', earn: '$6 a drink from grown-ups, 5-10 PM. Needs a Bartender; a little mess.' },
    neon:       { name: 'Neon Sign',       cat: 'decor',       w: 1, h: 1, cost: 350,  price: 0,  cap: 0, dur: 0,  fun: 0,  wear: 0, kind: 'decor', perk: 'neon', unlock: 3, color: '#ff006e', glyph: 'OPEN', blurb: 'Draws more guests in. Up to 3 count.' },
  };
  const STAFF_DEFS = {
    handyman: { name: 'Handyman', wage: 45, unlock: 0, blurb: 'Repairs broken and worn attractions.' },
    janitor:  { name: 'Janitor',  wage: 35, unlock: 0, blurb: 'Sweeps up litter and puddles.' },
    mascot:   { name: 'Mascot',   wage: 50, unlock: 0, blurb: 'Sir Strikealot cheers up nearby guests and shoos pigeons.' },
    shoecleaner: { name: 'Shoe Cleaner', wage: 28, unlock: 1, blurb: 'Sprays and sanitizes returned rental shoes (about 1 pair every 4 s). Dirty shoes cannot be rented.' },
    server:   { name: 'Server', wage: 35, unlock: 1, blurb: 'Takes orders from bowlers sitting at Lane Tables and brings food and drinks from your Snack Bar or Pizza Counter.' },
    ballrunner: { name: 'Ball Runner', wage: 30, unlock: 0, blurb: 'Fetches balls by hand for 3-5 lanes (skill). Cheaper than nothing, dearer than a Ball Return.' },
    lawyer:   { name: 'Lawyer', wage: 65, unlock: 2, blurb: 'Reads sponsor fine print BEFORE you sign (shows how each deal can be voided) and flags the nasty ones.' },
    booker:   { name: 'Booking Assistant', wage: 40, unlock: 1, blurb: 'Answers the phone and fills your calendar. Auto-books contracts and lane reservations you can already host (skill = bookings per day).' },
    clerk:    { name: 'Desk Clerk', wage: 32, unlock: 0, blurb: 'Runs the Front Desk: checks parties in (about 6 s each, faster with skill), hands out shoes and picks a sensible lane. Unlocks on day 3 or after 30 check-ins.' },
    security: { name: 'Security', wage: 55, unlock: 1, blurb: 'Stops food fights and vandals before they start.' },
    projectionist: { name: 'Projectionist', wage: 34, unlock: 3, own: true, needs: 'theater', blurb: 'Keeps the films running. Without one, a film can stop mid-show and the audience wants its money back.' },
    usher:     { name: 'Usher', wage: 28, unlock: 3, own: true, needs: 'theater', blurb: 'Seats guests, shushes talkers and phone glow, and sweeps the room between shows. A messy room lowers the rating.' },
    concession: { name: 'Concession Clerk', wage: 26, unlock: 3, own: true, needs: 'theater', blurb: 'Runs the theater\'s popcorn stand: restocks the popcorn machine before it runs out (popcorn is the theater\'s real money).' },
    coach:     { name: 'Bowling Coach', wage: 40, unlock: 1, own: true, needs: 'lane', blurb: 'Gives beginners a lesson while they bowl: kids and families mostly. Taught bowlers score better and have more fun.', earn: '$10 a lesson, about 3-5 a shift on a busy alley. Worth it with beginners about.' },
    bartender: { name: 'Bartender', wage: 36, unlock: 2, own: true, needs: 'lounge', blurb: 'Runs the Lounge. No Bartender on shift, no Lounge: hire one for the evening (it opens at 5 PM).', earn: 'Opens the Lounge: $6 a drink in the evening.' },
    rinkguard: { name: 'Rink Guard', wage: 30, unlock: 4, own: true, needs: 'rink', blurb: 'Skates around the Roller Rink, helps fallers up and holds the limbo bar. With one on, a fall is a laugh, not a bad review.' },
    scheduler: { name: 'Scheduler', wage: 42, unlock: 0, blurb: 'Plans the weekly staff calendar every morning: covers every post with the fewest doubles, answers requests that leave no hole, and never overworks anyone (so when you are short of staff, holes stay). You can still change any cell. Hire from day 8.' },
  };
  const GOALS = [
    { star: 1, title: 'Opening Weekend', reqs: [
      { id: 'served', label: 'Serve guests', target: 20 },
      { id: 'lanes', label: 'Own bowling lanes', target: 2 } ], unlocks: 'Bumper Cars, Pinball, Air Hockey, Pool Table, Pizza, Shoe Cleaner' },
    { star: 2, title: 'Family Favourite', reqs: [
      { id: 'rating', label: 'Guest rating', target: 60 },
      { id: 'cash', label: 'Cash on hand', target: 2000 }, // Dec 7 2026: was 3,000; parties fill a lane each now, so a small alley nets less
      { id: 'bumper', label: 'Own a bumper arena', target: 1 },
      { id: 'restroom', label: 'Own a restroom', target: 1 } ], unlocks: 'Laser Tag, Mini Golf, Claw Machine, Gift Shop, Security' },
    { star: 3, title: 'Rising Star', reqs: [
      { id: 'rating', label: 'Guest rating', target: 68 },
      { id: 'lanes', label: 'Own bowling lanes', target: 4 },
      { id: 'laser', label: 'Own a laser tag arena', target: 1 },
      { id: 'attypes', label: 'Different attraction types', target: 4 },
      { id: 'served', label: 'Serve guests', target: 120 } ], unlocks: 'Party Room, Ball Pit, Photo Booth, Long-Drive Bays, Movie Theater, Fountain, Neon Sign' },
    { star: 4, title: 'Destination Attraction', reqs: [
      { id: 'rating', label: 'Guest rating', target: 75 },
      { id: 'cash', label: 'Cash on hand', target: 12000 },
      { id: 'served', label: 'Serve guests', target: 350 },
      { id: 'attypes', label: 'Different attraction types', target: 6 },
      { id: 'plot', label: 'Land size (1-5)', target: 3 } ], unlocks: 'VR Arena, Escape Room, Roller Rink, DJ Booth, Skate Rental, Rink Guard' },
    { star: 5, title: 'Fun Center of the Year', reqs: [
      { id: 'rating', label: 'Guest rating', target: 82 },
      { id: 'served', label: 'Serve guests', target: 800 },
      { id: 'attypes', label: 'Different attraction types', target: 8 },
      { id: 'staff', label: 'Staff on payroll', target: 6 },
      { id: 'plot', label: 'Land size (1-5)', target: 4 } ], unlocks: '' }, // land 4, not 5 (Dec 2026): the last $30,000 lot made star 5 a savings account
  ];
  const ACHIEVEMENTS = {
    OPEN_FOR_BUSINESS: 'Open for Business',
    FIRST_STRIKE: 'Strike!',
    TURKEY: 'Turkey (3 strikes in a row)',
    PERFECT_GAME: 'Perfect 300',
    STAR_1: 'One Star', STAR_2: 'Two Stars', STAR_3: 'Three Stars', STAR_4: 'Four Stars', STAR_5: 'Five Stars',
    EXPANDER: 'Bigger Building',
    VARIETY: 'Something for Everyone',
    RICH: 'Fat Stacks',
    PARTY_ANIMAL: 'Party Animal',
    CHAMPIONSHIP: 'Championship Host',
    BEAR_ESCAPE: 'The Bear Is Loose',
    LOYAL_REGULAR: 'Loyal Regular',
    ALL_REGULARS: 'Everybody Knows Your Name',
    WIZARD_LANE: 'Wizard Mode',
    PRIZE_WINNER: 'Prize Patrol',
    FIRST_CONTRACT: 'Booked and Busy',
    CONTRACT_ACE: 'Five-Star Service',
    FIRST_SPONSOR: 'Sell Out (Gently)',
    SPONSOR_SAINT: 'Brought To You By Me',
    BEAT_OWNER: 'Beat the Owner',
    CELEBRITY: 'Celebrity Alley',
    SCENARIO_WIN: 'Campaign Victory',
    YEAR_ONE: 'A Full Year',
    LEAGUE_NIGHT: 'League Night',
    PIGEON_PATROL: 'Pigeon Patrol',
    CLEAN_BILL: 'Clean Bill of Health',
    VIP_TREATMENT: 'VIP Treatment',
    BLACKOUT: 'Lights Out',
    SECURITY_WORKS: 'Security Works',
  };
  const NAMES_A = ['Gary', 'Bea', 'Moe', 'Dot', 'Lenny', 'Pia', 'Sal', 'Tess', 'Otis', 'Mabel', 'Nico', 'Gus', 'Fern', 'Hank', 'Ivy', 'Rex', 'Wanda', 'Dex', 'Lulu', 'Barb'];
  const NAMES_B = ['Pinkus', 'Spare', 'Gutterson', 'Rollins', 'Tenpin', 'Alley', 'Frame', 'Lanewood', 'Split', 'Bumpley', 'Zapp', 'Quarter', 'Pretzel', 'Strikeman', 'Oilworth'];
  const PA_LINES = [
    'Reminder: bowling balls obey gravity. Please do not test this on your neighbor.',
    'Lost: one left shoe, size 9. Found: seven right shoes. We are confused.',
    'The snack bar pretzel is now 12% pretzel and 88% enthusiasm.',
    'Attention guests: the floor is not lava. The lava is in the arcade.',
    'Please keep your bumper cars on the bumper car floor, and your bumpers on the cars.',
    'Today only: every strike is worth exactly one strike.',
    'Our mascot Sir Strikealot has lost his hat again. He suspects the laser tag arena.',
    'Guests are reminded that gutter balls are an artistic choice.',
    'A friendly reminder that this announcement is also being recorded by a pigeon.',
    'Management would like to apologize for the previous apology.',
    'If you find a lucky penny, please put it back. We are counting on it.',
    'Birthday party in lane three! Sing quietly, or loudly. We cannot stop you.',
  ];
  // What each kind of guest likes (added to an attraction's score; <= -900 means never).
  const KIND_PREF = {
    kid:  { arcade: 14, ballpit: 30, claw: 16, bumper: 8, minigolf: 6, airhockey: 6, pinball: 8, photobooth: 6, laser: -999, vr: -999, escape: -999, rink: 10, pool: -999, drive: -999, lounge: -999 },
    teen: { arcade: 8, bumper: 12, laser: 16, vr: 16, pinball: 12, airhockey: 10, claw: 4, lane: 2, ballpit: -999, escape: 12, rink: 14, pool: 12, drive: 8, lounge: -999 },
  };
  function prefFor(kind, type) {
    if (kind === 'league') return type === 'lane' ? 100 : -999;
    const t = KIND_PREF[kind]; return t && t[type] !== undefined ? t[type] : 0;
  }

  // Stock you manage from the Data screen.
  const SHOE_BUCKETS = [{ id: 'y', label: 'Youth 1-5' }, { id: 's6', label: 'Size 6-7' }, { id: 's8', label: 'Size 8-9' }, { id: 's10', label: 'Size 10-11' }, { id: 's12', label: 'Size 12-14' }];
  const SHOE_PAIR_COST = 22, SHOE_FEE = 3, SHOES_PER_COUNTER = 16, SHOES_AT_DESK = 16; // FLAG (Andy, Dec 7 2026: "you should have to have a counter"): the Front Desk is the shoe counter and holds 16 pairs; each Shoe Racks adds 16
  const BALL_WEIGHTS = [6, 8, 10, 12, 14, 16];
  const ballCost = (w) => 25 + w * 2;
  const BALLS_PER_RACK = 12, HOUSE_BALLS = 3;
  // item: what it restores, cost to make, daily stocking fee, which counter serves it.
  const MENU = {
    pretzel:  { name: 'Pretzel',     hunger: 55, cost: 1,   fee: 8,  at: 'snack' },
    nachos:   { name: 'Nachos',      hunger: 70, cost: 2,   fee: 12, at: 'snack' },
    candy:    { name: 'Candy',       hunger: 30, cost: 0.5, fee: 6,  at: 'snack' },
    hotdog:   { name: 'Hot dog',     hunger: 65, cost: 1.5, fee: 10, at: 'snack' },
    icecream: { name: 'Ice cream',   hunger: 50, cost: 1.5, fee: 10, at: 'snack' },
    slice:    { name: 'Pizza slice', hunger: 90, cost: 3,   fee: 12, at: 'pizza' },
    soda:     { name: 'Soda',        hunger: 25, cost: 0.7, fee: 6,  at: 'soda' },
  };
  const MENU_IDS = Object.keys(MENU);

  // Seasons: 7 days each, 28-day year.
  const SEASONS = [
    { id: 'spring', name: 'Spring', icon: '\u2614', spawn: 1.0, kids: 0.12, blurb: 'Showers bring crowds indoors.' },
    { id: 'summer', name: 'Summer', icon: '\u2600', spawn: 1.25, kids: 0.25, blurb: 'School is out. Kids everywhere.' },
    { id: 'fall',   name: 'Fall',   icon: '\u{1F383}', spawn: 1.0, kids: 0.12, blurb: 'League season and Halloween.' },
    { id: 'winter', name: 'Winter', icon: '\u2744', spawn: 0.9, kids: 0.15, blurb: 'Holiday parties galore.' },
  ];
  const seasonOf = (s) => SEASONS[Math.floor(((s.day - 1) % 28) / 7)];
  const kidRate = (s) => seasonOf(s).kids + ((s.mods && s.mods.kids) || 0);

  // ------------------------------------------------------------------ hilarity: traits, regulars, reviews
  const GTRAITS = {
    foodie: { name: 'Foodie', blurb: 'Gets hungry 40% faster.' }, cheapskate: { name: 'Cheapskate', blurb: 'Hates paying for things. Hates it a lot.' },
    germaphobe: { name: 'Germaphobe', blurb: 'Litter ruins their mood twice as hard.' }, clumsy: { name: 'Clumsy', blurb: 'Drops twice as much litter.' },
    shy: { name: 'Shy', blurb: 'Really hates queues.' }, showoff: { name: 'Show-off', blurb: 'Glows after a big score.' },
    competitive: { name: 'Competitive', blurb: 'Sulks after a bad game.' }, optimist: { name: 'Optimist', blurb: 'Naturally happier.' }, grump: { name: 'Grump', blurb: 'Naturally grumpier.' },
  };
  const REGULARS = {
    gutters: { name: 'Gary "Gutters" Pinkus', bio: 'Has not hit a pin since 1998. Has never been happier.', quote: 'It is about the journey, not the pins.' },
    dot:     { name: 'Grandma Dot Rollins', bio: 'Three-time senior league champion. Cheats at cards. Tips well.', quote: 'Back in my day the pins were heavier.' },
    moe:     { name: 'Moe "It Is Rigged" Spare', bio: 'Believes the lanes are tilted. They are, a little. He knows.', quote: 'Rigged. All of it. Even the pretzels.' },
    lenny:   { name: 'Lenny Lanewood', bio: 'League captain. 40 pounds of trophies. Speaks only in volume.', quote: 'LANE! PLEASE!' },
    tess:    { name: 'Tess the Ball Collector', bio: 'Always leaves with one more ball than she came with.', quote: 'This? I brought this. It is mine.' },
    pia:     { name: 'Pia from Accounting', bio: 'Counts everything. Including your mistakes. Sometimes finds money.', quote: 'Your numbers are... interesting.' },
    barb:    { name: 'Barb Demands-A-Manager', bio: 'Has never been satisfied. Could be. Nobody has dared.', quote: 'I would like to speak to whoever is in charge of this pretzel.' },
    sal:     { name: 'Sal the Sprinter', bio: 'Cannot walk. Only sprints. Leaves a trail of litter.', quote: 'No time! Gotta bowl!' },
    wanda:   { name: 'Wanda Claw-Queen', bio: 'Has won every claw machine prize in three counties.', quote: 'The bear wanted to come with me.' },
    fern:    { name: 'Fern the Food Critic', bio: 'Writes 900-word reviews of pretzels. Wants variety.', quote: 'The nachos had... intentions.' },
    hank:    { name: 'Hank the Hustler', bio: 'Always has a bet going. The house gets a cut.', quote: 'Double or nothing. On the next frame.' },
    gus:     { name: 'Gus Two-Shoes', bio: 'Wears size 14. Rents size 12. Complains about both.', quote: 'My feet are not a suggestion.' },
  };
  const REVIEW_LEAD = {
    5: ['Best alley in the county.', 'Would roll again. Would roll BETTER.', 'Five stars. I would give six but the form said no.', 'Came for a game, left a different person. A person with a bowling shirt.', 'My dog would love it here. I would know, I brought him.'],
    4: ['Pretty great, honestly.', 'Solid. Only mildly chaotic.', 'Four stars. The fifth is being held hostage by the restroom line.', 'Good times. Mild smell of nachos. I respect it.'],
    3: ['It was fine. I felt things, mostly neutral.', 'Perfectly average. Like a beige pretzel.', 'Three stars. Two for effort, one for the ball return.'],
    2: ['I have had better. I have also had worse, at a different alley.', 'Not great. The pigeon seemed to know something.', 'Two stars. Would have been three but I tripped.'],
    1: ['Never again. (Probably again.)', 'One star. The star is for the pretzel.', 'I am writing this review with a bowling shoe because mine were taken.', 'Zero stars would be ideal. The form said one.'],
  };
  const REVIEW_FLAG = {
    served: ['They brought nachos right to our lane. I may never stand up again.', 'Table service at a bowling alley. Fancy, and the fries were hot.'],
    noball: ['They ran out of balls. I bowled with a cantaloupe.', 'No ball for me. I bowled with my feelings.'],
    noshoes: ['Could not rent shoes in my size. Bowled in socks like an animal.', 'The shoes had a history. A long, damp history.'],
    slow: ['Waited so long in line I aged a bowling frame.', 'The queue had its own weather system.'],
    broke: ['The lane died mid-game. Mid-sentence, even.', 'The machine broke on me. It said "sorry" in beeps.'],
    favhit: ['They had my favourite snack! I cried a little.', 'The snack bar understood me. Nobody else does.'],
    nomenu: ['The snack bar had NOTHING. I ate a napkin.', 'The menu was a blank page. Existential.'],
    ace: ['I was unstoppable. Ask anyone. They will say I was loud.', 'Strike city. Population: me.'],
    gutter: ['Bowled like a person being chased.', 'The gutters and I are very close now.'],
    hungry: ['Left starving. Wrote this on an empty stomach.', 'My stomach growled louder than the strikes.'],
    bladder: ['Restroom emergency. We do not speak of it.', 'Ran for the restroom. Olympic time.'],
    pricey: ['Too expensive. Eight dollars for a pretzel is a crime.', 'Way overpriced. My wallet needs a lie-down.', 'Fun place, robbery prices.'],
    bargain: ['Great value! We bowled all night for pocket change.', 'Cheap and cheerful. We will be back.'],
    shop: ['Bought a souvenir. It is a tiny bowling ball. We are best friends.'],
    partied: ['The cake was incredible. The kids were unhinged. Perfect.'],
    lasergood: ['The laser tag course was AMAZING. Fog, black lights, a ramp. I ducked behind a barrel like a movie star.', 'Best laser arena in the state. Two ways to the base. We are going again.'],
    golfgood: ['That mini golf course! A windmill, a bridge, a sand trap. I got a hole in one (do not check).', 'Every hole was different. Hole 4 made me cry, in a good way.'],
    deadend: ['We got stuck in a dead end in laser tag. Tagged eleven times. I live there now.', 'The laser course has dead ends. I hid in one for the whole match. Not by choice.'],
    filmgood: ['Saw a film between games. Popcorn, a comfy seat and a talking pizza. Perfect.', 'The movie was GREAT. I cried at the bowling pin part.'],
    filmbad: ['The film was... a film. The popcorn was the star.', 'Two hours I will never get back. The nachos were good though.'],
    messy: ['The cinema floor was sticky. My shoe is still there.', 'Popcorn everywhere in the theater. Like a snowstorm of regret.'],
    compwin: ['Beat the owner at pool and they gave us a free game of bowling. Classy joint.', 'I won at pool! Free bowling! Best night out in years.'],
    nopop: ['A cinema with NO POPCORN. I watched the film hungry, like an animal.'],
    fell: ['I fell on the rink and nobody came. The disco ball saw everything.', 'Fell on my bottom at the rink. Need a rink guard, or a cushion.'],
  };
  const REVIEW_TRAIT = {
    foodie: 'Rating: 4 pretzels.', cheapskate: 'I have complaints about the price of air.', germaphobe: 'I did not touch anything. That is my review.',
    clumsy: 'Tripped twice. Blamed the floor. The floor denies it.', shy: 'Avoided everyone. 10/10.', showoff: 'Ask me about my form.', optimist: 'Everything is great!', grump: 'Everything is fine, I guess.', competitive: 'I want a rematch.',
  };
  const REGULAR_REVIEWS = {
    gutters: ['Zero pins. Zero regrets. The alley gets 5 stars from my heart.'], dot: ['Young man at the counter was polite. Lane 2 is a bit slow. Overall: marvelous.'],
    moe: ['I have documented 14 irregularities in the lane oil pattern. Bring a level.'], lenny: ['LEAGUE STANDARDS WERE MET. BARELY. LOUDLY.'],
    tess: ['A lovely alley. I do not know why my bag is so heavy.'], pia: ['Audited the till. Recommend a second restroom and fewer typos.'],
    barb: ['I asked for a manager. I received a PRETZEL. I am keeping the pretzel.'], sal: ['Went by too fast to review. Four stars.'],
    wanda: ['The claw machine and I have an understanding.'], fern: ['The nachos were confident. The pretzel was shy. The ice cream knew what it did.'],
    hank: ['Won $40, lost $60, tipped the machine. Even.'], gus: ['My feet have never been so confused.'],
  };
  PA_LINES.push(
    'Reminder: the fire exit is not a shortcut to the arcade. Mostly.', 'Lost: one bowling ball, red, answers to "Kevin".', 'The ball return will not return your dignity. Please keep your dignity.',
    'Attention: if you can read this, you are bowling too slowly.', 'A reminder that the lane is not a trampoline. Nor is Lane 4. Sorry, Brad.', 'Today\'s special: a pretzel the size of your regrets.',
    'Please do not feed the claw machine. It is full and sad.', 'Anyone who has seen the mascot\'s head, please return it to the mascot.', 'Pin of the day: number 7. It is shy. Be kind.',
    'Management thanks you for your patience, and apologizes for the patience.', 'Our soda is 90% sparkles and 10% legally distinct.', 'Gutter bumpers are now available for guests of all ages and self-esteems.',
    'Reminder: strike means "knock down all pins", not "leave the building angrily".', 'We are experiencing normal levels of chaos. Thank you for your cooperation.', 'The rental shoes want you to know they have seen things.',
    'A kind guest has left their sense of direction at the front desk.', 'Please keep your hands, feet and elbow-based bowling techniques to yourself.', 'The pigeon is not an employee. We keep asking.',
    'Congratulations to whoever is bowling in Lane 2. You are doing great. Please stop singing.', 'Notice: the vending machine is judging you silently.',
  );

  // Arcade tickets and the prize counter.
  const PRIZES = {
    spider:   { name: 'Plastic Spider',   tickets: 25,  cost: 0.4 },
    glow:     { name: 'Glow Necklace',    tickets: 50,  cost: 0.8 },
    ball:     { name: 'Bouncy Ball',      tickets: 40,  cost: 0.6 },
    hand:     { name: 'Sticky Hand',      tickets: 60,  cost: 1 },
    kazoo:    { name: 'Kazoo',            tickets: 80,  cost: 1.2 },
    teddy:    { name: 'Mini Teddy',       tickets: 100, cost: 2.5 },
    keychain: { name: 'Pin Keychain',     tickets: 150, cost: 3 },
    plush:    { name: 'Giant Plush Pin',  tickets: 500, cost: 12 },
  };
  const PRIZE_IDS = Object.keys(PRIZES), PRIZE_MIN = 25, PRIZE_LOT = 10, PRIZE_CAP = 60;
  const TICKETS = { arcade: 12, pinball: 15, airhockey: 14, bumper: 10, minigolf: 8, ballpit: 6, laser: 14, vr: 16 };
  const flag = (g, k) => { (g.fl || (g.fl = {}))[k] = 1; };

  // ------------------------------------------------------------------ rng
  function rand(s) { // mulberry32 on s.rngState
    let a = (s.rngState = (s.rngState + 0x6D2B79F5) | 0);
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  const rr = (s, lo, hi) => lo + rand(s) * (hi - lo);
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length) % arr.length];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Extension points for src/modes.js (mutators, challenges, VIP contracts). All optional; the sim runs fine without them.
  const HOOKS = {};

  // ------------------------------------------------------------------ state
  // Campaign maps. setup runs with free money so we can pre-build; cash is then reset.
  const SCENARIOS = {
    pinwheel: { name: 'Pinwheel Lanes', town: 'Strikeville', blurb: 'Your first alley. Earn your first star and get the till ticking before the bank loses patience.', cash: 7500, /* Dec 7 2026: was 6,000; the calm first two days earn less */ stars: 0, plot: 0, dayLimit: 8, medals: [5, 6, 8],
      reqs: [{ id: 'stars', label: 'Earn stars', target: 1 }, { id: 'served', label: 'Serve guests', target: 220 }, { id: 'rating', label: 'Guest rating', target: 56 }], build: [] },
    rustbelt: { holdRating: 54, name: 'Rust Belt Rescue', town: 'Gutter Falls', blurb: 'A run-down alley with tired lanes and a bad reputation. Save it.', cash: 2500, stars: 0, plot: 0, rating: 38, dayLimit: 7, medals: [5, 6, 7], mods: { spawn: 0.85 },
      reqs: [{ id: 'rating', label: 'Guest rating', target: 58 }, { id: 'served', label: 'Serve guests', target: 225 }, { id: 'cash', label: 'Cash on hand', target: 400 }],
      build: [['lane', 19, 16, 25], ['lane', 22, 16, 30], ['lane', 25, 16, 20], ['snack', 20, 26, 40], ['restroom', 27, 26, 35]] },
    resort: { name: 'Lakeview Resort', town: 'Pine Harbor', blurb: 'Rich tourists, rich prices. Everything costs 30% more.', cash: 10000, stars: 1, plot: 1, dayLimit: 8, medals: [5, 6, 8], mods: { wallet: 1.6, cost: 1.3 },
      special: [{ type: 'tourbus', day: 3, window: 2, by: 5 }], // Dec 9 2026: guests served (waiting) became choice for the tourists and a tour bus to host
      reqs: [{ id: 'attypes', label: 'Different attraction types (tourists want choice)', target: 4 }, { id: 'special', label: 'The Lakeview tour bus hosted', target: 1 }, { id: 'cash', label: 'Cash on hand', target: 1000 }, { id: 'rating', label: 'Guest rating', target: 58 }],
      build: [['lane', 19, 16], ['lane', 22, 16], ['snack', 20, 26], ['restroom', 27, 26]] },
    birthday: { name: 'Birthday Capital', town: 'Cakewood', blurb: 'Kids everywhere and a Party Room waiting. Book every kind of party Cakewood throws at you, toddlers to teens, and land the Mayor\'s superhero party.', cash: 6500, stars: 3, plot: 1, dayLimit: 8, medals: [5, 6, 8], mods: { kids: 0.25, offerBias: ['birthday', 'playdate', 'teen'] },
      pool: ['playdate', 'teen', 'birthday', 'reserve'], special: [{ type: 'superparty', day: 3, window: 2, by: 5 }], // Dec 9 2026 (Andy: "give them more to do"): kinds of party, a booking deadline, a streak
      reqs: [{ id: 'pkinds', label: 'Kinds of party delivered (Playdate, Teen Night, Birthday)', target: 3 }, { id: 'special', label: 'The Mayor\'s superhero party', target: 1 }, { id: 'pstreak', label: 'Perfect parties in a row', target: 2 }, { id: 'rating', label: 'Guest rating', target: 58 }],
      build: [['lane', 19, 16], ['lane', 22, 16], ['party', 26, 18], ['snack', 20, 26], ['restroom', 27, 26], ['arcade', 15, 16]] },
    league: { name: 'Championship Town', town: 'Perfect City', blurb: 'The Perfect City Open comes to your lanes: qualifiers, a semi-final and a televised final. Book each round, staff up for the crowds and keep the lanes in tournament shape.', cash: 6000, stars: 2, plot: 1, dayLimit: 8, medals: [5, 6, 8],
      chain: ['bqual', 'bsemi', 'bfinal'], // Dec 9 2026: a bracket over several days, each round booked on the calendar
      reqs: [{ id: 'bracket', label: 'Perfect City Open rounds (qualifiers, semi-final, final)', target: 3 }, { id: 'lanes', label: 'Own bowling lanes', target: 6 }, { id: 'skilled', label: 'Crew trained to skill 3', target: 3 }],
      build: [['lane', 16, 14], ['lane', 19, 14], ['lane', 22, 14], ['lane', 25, 14], ['snack', 20, 24], ['restroom', 28, 24]] },
    booked: { name: 'Booked Solid', town: 'Eventville', blurb: 'The calendar is full of clients with strong opinions. Book contracts, block off attractions and deliver. Fail three and the mission is over.', cash: 7000, stars: 3, plot: 1, dayLimit: 12, medals: [5, 8, 12], mods: { contracts: true }, maxFailed: 2,
      reqs: [{ id: 'cdone', label: 'Contracts completed', target: 2 }, { id: 'rating', label: 'Guest rating', target: 52 }],
      build: [['lane', 16, 14], ['lane', 19, 14], ['lane', 22, 14], ['lane', 25, 14], ['arcade', 14, 22], ['arcade', 15, 22], ['snack', 20, 24], ['soda', 22, 24], ['restroom', 28, 24], ['party', 28, 14]] },
    sponsors: { name: 'Brought To You By', town: 'Logoville', blurb: 'Every wall has a logo and every logo has a lawyer. See how many sponsors you can juggle at once, and keep every catch, and every clause, straight. Lose more than three deals and the town goes back to billboards.', cash: 9000, stars: 3, plot: 2, dayLimit: 10, medals: [5, 7, 10], mods: { ads: true, adSlots: 5, adRate: 2, adExpire: 3 }, maxBroke: 3,
      reqs: [{ id: 'adpeak', label: 'Sponsors held at once', target: 2 }, { id: 'adearned', label: 'Sponsor money earned', target: 450 }, { id: 'rating', label: 'Guest rating', target: 46 }],
      build: [['lane', 14, 14], ['lane', 17, 14], ['lane', 20, 14], ['lane', 23, 14], ['arcade', 14, 22], ['arcade', 15, 22], ['pizza', 20, 24], ['snack', 24, 24], ['restroom', 28, 24]] },
    pizza: { name: 'Pizza Panic', town: 'Crustville', blurb: 'The whole town runs on pizza, and the pizza runs on you. Stock the menu, keep the cheese flowing and do not let the snack bar run dry.', cash: 3500, stars: 1, plot: 0, dayLimit: 9, medals: [5, 7, 9], mods: { kids: 0.1 },
      special: [{ type: 'tasting', day: 3, window: 2, by: 4 }], // Dec 9 2026: Fern the Food Critic books a table (was: $900 cash on hand)
      reqs: [{ id: 'served', label: 'Serve guests', target: 215 }, { id: 'menu', label: 'Menu items on offer', target: 5 }, { id: 'special', label: 'Fern\'s Tasting Table delivered', target: 1 }, { id: 'rating', label: 'Guest rating', target: 58 }],
      build: [['lane', 19, 15], ['lane', 22, 15], ['arcade', 26, 15], ['arcade', 27, 15], ['snack', 19, 24], ['pizza', 23, 24], ['restroom', 27, 25]] },
    ticket: { name: 'Ticket Town', town: 'Tokenburg', blurb: 'Tokens, tickets and tiny plastic spiders. Run the prize counter like a bank, with better prizes.', cash: 5500, stars: 2, plot: 1, dayLimit: 8, medals: [5, 6, 8], mods: { kids: 0.15 },
      reqs: [{ id: 'prizes', label: 'Prizes handed out', target: 70 }, { id: 'attypes', label: 'Different attraction types', target: 5 }, { id: 'served', label: 'Serve guests', target: 360 }, { id: 'rating', label: 'Guest rating', target: 60 }],
      build: [['lane', 16, 13], ['arcade', 20, 14], ['arcade', 21, 14], ['arcade', 22, 14], ['pinball', 24, 14], ['airhockey', 26, 14], ['prizecounter', 20, 18], ['snack', 16, 24], ['soda', 20, 24], ['restroom', 29, 24]] },
    crew: { name: 'Staff Meeting', town: 'Payrollton', blurb: 'Wages are up 25% and everybody wants a raise and a nap. Build a crew that is actually good at things.', cash: 7000, stars: 3, plot: 1, dayLimit: 10, medals: [5, 7, 10], mods: { wage: 1.25 },
      reqs: [{ id: 'staff', label: 'Staff on payroll', target: 8 }, { id: 'skilled', label: 'Staff at skill 3 or more', target: 6 }, { id: 'served', label: 'Serve guests', target: 360 }, { id: 'rating', label: 'Guest rating', target: 55 }, { id: 'cash', label: 'Cash on hand', target: 1500 }],
      build: [['lane', 16, 13], ['lane', 19, 13], ['lane', 22, 13], ['bumper', 26, 13], ['arcade', 16, 22], ['snack', 20, 24], ['restroom', 29, 24], ['shoes', 24, 22]] },
    regulars: { name: 'Cheers & Gutters', town: 'Normstown', blurb: 'Everybody knows your name, mostly because Barb has been shouting it. Make friends with the regulars and keep them coming back.', cash: 5000, stars: 2, plot: 1, dayLimit: 9, medals: [5, 7, 9], mods: { spawn: 0.9 },
      reqs: [{ id: 'regs', label: 'Regulars met', target: 7 }, { id: 'served', label: 'Serve guests', target: 330 }, { id: 'rating', label: 'Guest rating', target: 60 }],
      build: [['lane', 16, 13], ['lane', 19, 13], ['lane', 22, 13], ['claw', 26, 14], ['snack', 20, 24], ['restroom', 29, 24], ['shoes', 24, 22], ['ballrack', 16, 22]] },
    acrossstreet: { name: 'Across the Street', town: 'Megaville', blurb: 'MegaBowl Corp just opened across the road. It has 60 lanes, a fog machine and a CEO. Win your customers back one strike at a time.', cash: 8500, stars: 3, plot: 1, dayLimit: 10, medals: [5, 7, 10], mods: { rival: 0.35 },
      reqs: [{ id: 'rating', label: 'Guest rating', target: 60 }, { id: 'served', label: 'Serve guests', target: 350 }, { id: 'tourneys', label: 'Tournaments hosted', target: 2 }],
      build: [['lane', 16, 13], ['lane', 19, 13], ['lane', 22, 13], ['lane', 25, 13], ['laser', 14, 22], ['snack', 21, 24], ['soda', 23, 24], ['restroom', 29, 24]] },
    inspector: { name: 'Inspection Day', town: 'Mildew Heights', blurb: 'Inspector Crumb has a clipboard and a flashlight. Keep your rating up, fix what is broken and build restrooms. Two bad days in a row and she shuts you down.', cash: 7500, stars: 3, plot: 1, dayLimit: 10, medals: [5, 7, 10], ratingFloor: 45, rating: 56,
      reqs: [{ id: 'rating', label: 'Guest rating', target: 60 }, { id: 'restroom', label: 'Own restrooms', target: 4 }, { id: 'served', label: 'Serve guests', target: 280 }],
      build: [['lane', 16, 13, 45], ['lane', 19, 13, 40], ['lane', 22, 13, 55], ['arcade', 26, 14, 35], ['arcade', 27, 14, 30], ['snack', 20, 24, 40], ['restroom', 29, 24, 30]] },
    revival: { name: 'Roller Revival', town: 'Rollerton', blurb: 'Rollerton lost its roller rink in 1987 and has talked about nothing else since. Bring the wheels back, add an Escape Room for the grown-ups, and make the place the talk of the county again.', cash: 11000, stars: 4, plot: 2, dayLimit: 10, medals: [6, 8, 10], mods: { teen: 0.12 },
      special: [{ type: 'reunion', day: 3, window: 2, by: 5 }], // Dec 9 2026: the class of 1987 wants one more skate night
      reqs: [{ id: 'rink', label: 'Own a Roller Rink', target: 1 }, { id: 'escape', label: 'Own an Escape Room', target: 1 }, { id: 'special', label: 'Class of \'87 Skate Night delivered', target: 1 }, { id: 'rating', label: 'Guest rating', target: 62 }, { id: 'served', label: 'Serve guests', target: 440 }],
      build: [['lane', 12, 12], ['lane', 15, 12], ['lane', 18, 12], ['arcade', 22, 12], ['arcade', 23, 12], ['pinball', 25, 12], ['snack', 14, 24], ['soda', 17, 24], ['restroom', 27, 24], ['ballreturn', 14, 20], ['ballreturn', 17, 20]] },
    recession: { name: 'Penny Pinchers', town: 'Thriftbury', blurb: 'Nobody has any money and everything is more expensive. Be generous with fun, stingy with everything else.', cash: 6500, stars: 4, plot: 2, dayLimit: 10, medals: [6, 8, 10], mods: { wage: 1.4, cost: 1.3, wallet: 0.7 },
      reqs: [{ id: 'served', label: 'Serve guests', target: 500 }, { id: 'profit', label: 'Profit in a single day', target: 450 }, { id: 'rating', label: 'Guest rating', target: 62 }],
      build: [['lane', 12, 12], ['lane', 15, 12], ['lane', 18, 12], ['lane', 21, 12], ['bumper', 26, 12], ['laser', 31, 12], ['snack', 14, 24], ['pizza', 18, 24], ['restroom', 24, 24], ['party', 28, 22]] },
    franchise1: { name: 'Franchise: Location One', town: 'Duplicate Springs', blurb: 'Your accountant says you should open a second location. Your accountant has never opened a second location. Grow big, grow fast.', cash: 14000, stars: 3, plot: 2, dayLimit: 11, medals: [6, 8, 11], mods: { contracts: true },
      reqs: [{ id: 'lanes', label: 'Own bowling lanes', target: 8 }, { id: 'attypes', label: 'Different attraction types', target: 7 }, { id: 'ckinds', label: 'Different kinds of booking delivered', target: 3 }, { id: 'special', label: 'The grand opening for the town council', target: 1 }, { id: 'cash', label: 'Cash on hand', target: 5000 }], // Dec 9 2026: was 3 contracts of any kind
      special: [{ type: 'opening', day: 4, window: 2, by: 6 }],
      build: [['lane', 12, 12], ['lane', 15, 12], ['lane', 18, 12], ['lane', 21, 12], ['bumper', 26, 12], ['laser', 31, 12], ['arcade', 12, 22], ['snack', 16, 24], ['soda', 18, 24], ['restroom', 24, 24], ['party', 28, 22], ['shoes', 21, 22]] },
    franchise2: { name: 'Franchise: Location Two', town: 'Triplet Bay', blurb: 'Location Two has a rival, a restless staff and a coupon problem. Hold a tournament, beat Big Lou, and keep both feet on the lanes.', cash: 16000, stars: 4, plot: 2, dayLimit: 12, medals: [7, 9, 12], mods: { contracts: true, rival: 0.25, wage: 1.15 }, maxFailed: 3,
      reqs: [{ id: 'owner', label: 'Beat Big Lou', target: 2 }, { id: 'tourneys', label: 'Tournaments hosted', target: 3 }, { id: 'cgreat', label: 'Five-star contracts', target: 2 }],
      build: [['lane', 12, 12], ['lane', 15, 12], ['lane', 18, 12], ['lane', 21, 12], ['bumper', 26, 12], ['laser', 31, 12], ['minigolf', 12, 21], ['snack', 21, 24], ['pizza', 24, 24], ['restroom', 30, 24], ['party', 33, 21], ['prizecounter', 20, 20]] },
    finale: { name: 'The MegaBowl Showdown', town: 'Megabuck Heights', blurb: 'Chet Megabuck wants your alley, your lanes and your pretzel recipe. A packed calendar, a full trophy case and a crowd that loves you. Winner keeps the town.', cash: 20000, stars: 4, plot: 3, dayLimit: 14, medals: [9, 11, 14], mods: { contracts: true, rival: 0.45, wage: 1.2 }, maxFailed: 3, ratingFloor: 40,
      reqs: [{ id: 'rating', label: 'Guest rating', target: 60 }, { id: 'cgreat', label: 'Five-star contracts', target: 3 }, { id: 'tourneys', label: 'Tournaments hosted', target: 3 }, { id: 'owner', label: 'Beat Big Lou', target: 2 }, { id: 'cash', label: 'Cash on hand', target: 10000 }],
      build: [['lane', 8, 11], ['lane', 11, 11], ['lane', 14, 11], ['lane', 17, 11], ['lane', 20, 11], ['bumper', 25, 11], ['laser', 31, 11], ['arcade', 8, 21], ['snack', 14, 24], ['pizza', 18, 24], ['soda', 22, 24], ['restroom', 26, 24], ['party', 30, 21], ['prizecounter', 12, 20], ['shoes', 22, 21]] },
    sandbox: { name: 'Sandbox', town: 'Anywhere', blurb: 'Big budget, all unlocked, no bankruptcy. Just build.', cash: 60000, stars: 5, plot: 4, noBankrupt: true, reqs: [], build: [] },
  };
  // ------------------------------------------------------------------ campaign: chapters, story beats, unlocks
  // A chapter opens when the previous chapter is half done and you hold `pts` medal points (bronze 1, silver 2, gold 3). Inside a chapter, maps unlock in order.
  const MEDAL_PTS = { bronze: 1, silver: 2, gold: 3 };
  const CHAPTERS = [
    { id: 1, name: 'Chapter 1: Grand Opening', blurb: 'Strikeville, Gutter Falls and a very large pizza.', list: ['pinwheel', 'rustbelt', 'pizza'], pts: 0 },
    { id: 2, name: 'Chapter 2: Family Business', blurb: 'Birthdays, tourists, tickets and a league that takes itself seriously.', list: ['birthday', 'resort', 'ticket', 'league'], pts: 3 },
    { id: 3, name: 'Chapter 3: Open for Business', blurb: 'Clients, crew and a bar full of regulars.', list: ['booked', 'sponsors', 'crew', 'regulars'], pts: 7 },
    { id: 4, name: 'Chapter 4: MegaBowl Rising', blurb: 'A rival, an inspector, a roller rink and a recession walk into a bowling alley.', list: ['acrossstreet', 'inspector', 'revival', 'recession'], pts: 12 },
    { id: 5, name: 'Chapter 5: Franchise Fever', blurb: 'Two more locations, one more headache, and the end of the road.', list: ['franchise1', 'franchise2', 'finale'], pts: 17 },
  ];
  const FINALE_PTS = 26; // the finale also needs about silver everywhere, with a few golds
  const SPEAKERS = {
    spare: { name: 'Coach Spare', icon: '\u{1F3B3}' }, lou: { name: 'Big Lou', icon: '\u{1F9D4}' }, mayor: { name: 'Mayor Bunting', icon: '\u{1F3A9}' },
    crumb: { name: 'Inspector Crumb', icon: '\u{1F4CB}' }, chet: { name: 'Chet Megabuck', icon: '\u{1F574}' }, pia: { name: 'Pia from Accounting', icon: '\u{1F9EE}' }, you: { name: 'You', icon: '\u{1F60E}' },
  };
  // intro/outro: lines of [speaker, text]. days: beats shown on the morning of that day.
  const STORY = {
    pinwheel: { intro: [['spare', 'Welcome to Pinwheel Lanes. The roof leaks only on weekdays, which is basically a feature.'], ['spare', 'Earn your first star and get the till ticking before the bank loses patience. It already lost its sense of humor.']],
      days: { 2: [['spare', 'Day 2. Business is not exploding. That is great, explosions are expensive.']] },
      outro: [['spare', 'A star and a full till! I am so proud I could cry, or at least squeak.'], ['lou', 'Not bad, kid. The next town has a worse alley and a better pretzel.']] },
    rustbelt: { intro: [['mayor', 'Welcome to Gutter Falls! Population: shrinking. Our alley is the town\'s last pride.'], ['mayor', 'Please fix it. Also the roof. Also the floor. Mostly the smell.']],
      days: { 2: [['mayor', 'I heard a rumor that you might not leave immediately. That is a good rumor. Please keep it alive.']] },
      outro: [['mayor', 'The alley glows! The floor shines! The smell is only mostly gone!'], ['mayor', 'Gutter Falls will never forget you. Or the pretzel.']] },
    pizza: { intro: [['pia', 'Crustville! Population 4,000, pizza consumption 40,000. I checked twice.'], ['pia', 'Keep the menu stocked or the town will riot. Politely. With coupons.']],
      days: { 2: [['pia', 'Reminder: the pizza counter is not a beanbag chair. Ask me how I know.']], 3: [['pia', 'Fern the Food Critic wants a tasting table: five dishes, Lane Tables and a Server bringing it all over. She has opinions about crust. And sauce. And your face.']] },
      outro: [['pia', 'The town is fed. Spiritually, financially and cheesily.'], ['pia', 'Next stop: families. Many small ones. They have sticky hands.']] },
    birthday: { intro: [['mayor', 'Cakewood! Population: 60% under the age of nine.'], ['mayor', 'Every Saturday is a birthday. Every birthday is a crisis. Good luck.']],
      days: { 2: [['pia', 'One party brought a pony. We do not have a pony policy. We have one now.'], ['pia', 'Toddlers book playdates, teens book Teen Nights (evenings only, and they want air hockey and pinball). Deliver one of each kind.']],
        3: [['mayor', 'My grandson Theo turns six. He wants a SUPERHERO party: sixteen kids, a photo booth, neon, ice cream and Sir Strikealot himself.'], ['mayor', 'Book it by tomorrow night. Please. His mother is very organized.']],
        4: [['pia', 'Two perfect parties in a row and Cakewood will name a cake after you. Order the cake, stock the shoes, keep the lanes working.']] },
      outro: [['mayor', 'Party after party, a superhero in every lane, and only one cake incident.'], ['pia', 'The cake incident is still being investigated.']] },
    resort: { intro: [['mayor', 'Pine Harbor welcomes you! Please note that everything costs 30% more. The lake demands it.'], ['pia', 'Tourists tip well, complain loudly and leave their sunglasses everywhere.']],
      days: { 2: [['pia', 'A guest asked if the lanes come with a sea view. They do not. Sell it anyway.']], 3: [['mayor', 'A tour bus wants a Lakeview afternoon: two lanes, hot dogs brought to a Lane Table by a Server. Tourists do not walk to food. Book it by tomorrow.']] },
      outro: [['pia', 'Your till is heavy, your guests are sunburnt and your pretzels are artisanal.'], ['lou', 'Artisanal pretzels. The kid has gone fancy. I respect it.']] },
    ticket: { intro: [['pia', 'Tokenburg: the one place where a plastic spider is a legitimate form of currency.'], ['pia', 'Run the arcade, keep the prize counter stocked and never, ever run out of the good prizes.']],
      days: { 2: [['pia', 'Wanda Claw-Queen was seen outside. She is looking at your claw machine like it owes her money.']], 5: [['pia', 'A child traded 4,000 tickets for a plush pin. He cried tears of joy. Let that sink in.']] },
      outro: [['pia', 'You handed out a shocking number of prizes. The spider supplier sent a fruit basket.'], ['spare', 'In Tokenburg you are a legend, with a little plastic spider for a crown.']] },
    league: { intro: [['lou', 'Perfect City! Where every game is a perfect game, and also a lot of arguing.'], ['lou', 'Lenny runs the league. Do not speak to Lenny unless you are prepared for volume.']],
      days: { 2: [['lou', 'The Perfect City Open: qualifiers first, then the semi-final, then the final. One round at a time, and each one booked ahead.'], ['lou', 'Get the heavy balls and the big shoes in. These bowlers have feet like canoes.']],
        3: [['lou', 'LENNY HAS REQUESTED ADDITIONAL LANES. HE REQUESTED THEM LOUDLY. The semi-final draws a crowd: hire some Security.']],
        4: [['lou', 'Channel 6 wants the final. TV means a scoreboard, two handymen keeping the lanes perfect, and somebody on your crew who knows what they are doing. Train them up.']] },
      outro: [['lou', 'Qualifiers, semi-final and a final on TV. Lenny cried. Loudly. You have the makings of a real owner.'], ['lou', 'Now go find clients. Real money comes from clients, and real clients have opinions.']] },
    booked: { intro: [['pia', 'Eventville has an entire calendar. And an entire intern who hates the calendar.'], ['pia', 'Book contracts, block off the right attractions, and do NOT fail more than two.']],
      days: { 4: [['pia', 'A client wants "a classy event but with a pinata". We have said yes to the pinata.']] },
      outro: [['pia', 'The calendar is full, the clients are happy and the intern has been promoted.'], ['chet', 'Well, well. Someone has been busy. Someone I should watch.']] },
    sponsors: { intro: [['pia', 'Logoville. Every sponsor here wants something. Several of them want things that contradict each other.'], ['spare', 'Juggling is just bowling with more things in the air. Do not drop the pins.']],
      days: { 2: [['pia', 'A sponsor wants you closed on Tuesdays. Another wants you open on Tuesdays. I have framed both emails.']], 6: [['spare', 'Read the fine print. Then read it again. Then ask the pigeon, it has been here longest.']] },
      outro: [['pia', 'A full wall of logos, a full till and, somehow, no lawsuits. I did not think that was possible.'], ['chet', 'Sponsors, eh? Mine are bigger. Mine have yachts.']] },
    crew: { intro: [['pia', 'Payrollton. Wages are up 25%. My spreadsheets have started to hum.'], ['pia', 'Hire good people, train them, and give them raises before they quit. I would call that a pun, but I do not make puns.']],
      days: { 3: [['pia', 'Staff morale is a thing, apparently. I wrote it down. In red. Twice.']], 6: [['pia', 'The mascot has asked for a stunt double. I told him to ask the pigeon.']] },
      outro: [['pia', 'Your crew is skilled, rested and mostly unionized. The pigeon is still not an employee.'], ['spare', 'A great team is the best strike you can throw.']] },
    regulars: { intro: [['lou', 'Normstown! Everybody knows everybody and everybody has a bowling ball in the trunk.'], ['lou', 'Meet the regulars. Treat them well. They will tip you in compliments and the occasional casserole.']],
      days: { 3: [['lou', 'Moe says the lanes are tilted. They are, slightly. He is also right about the pretzels.']], 6: [['lou', 'Barb asked for the manager. You are the manager. She is thrilled and terrified.']] },
      outro: [['lou', 'An alley full of regulars is an alley that never closes. I am so proud I might forgive you for the pretzel.'], ['pia', 'Everyone knows your name now. That is both good and a liability.']] },
    acrossstreet: { intro: [['chet', 'Chet Megabuck, CEO of MegaBowl Corp. I just opened across the street. Say hi to my 60 lanes.'], ['chet', 'Your alley is cute. Like a hobby. My lawyers love hobbies.']],
      days: { 2: [['chet', 'Free fog machines at MegaBowl this weekend. Free fog. The people love fog.']], 6: [['chet', 'I notice you are still in business. I am impressed and mildly annoyed.']] },
      outro: [['chet', 'Fine. You win this round. But I own the building next door.'], ['lou', 'Chet is a sore loser. That is a good sign. Everybody likes a rivalry.']] },
    inspector: { intro: [['crumb', 'Inspector Dolores Crumb. I have a clipboard, a flashlight and no sense of humor.'], ['crumb', 'I am watching your rating. Two bad days in a row and I close you down. It is not personal. It is a Tuesday.']],
      days: { 2: [['crumb', 'I found a sticky substance. It is on the third lane. I have named it Gerald.']], 6: [['crumb', 'The restrooms are... adequate. That is high praise. Do not tell anyone I said it.']] },
      outro: [['crumb', 'You pass. I would shake your hand but I do not shake hands. Here is a very small smile.'], ['crumb', 'My report says: "Surprisingly clean. Suspicious. Approved."']] },
    revival: { intro: [['mayor', 'Rollerton! We had a roller rink once. 1987. The disco ball still hangs in the town hall. We salute it on Fridays.'], ['spare', 'A rink for the families, an Escape Room for the clever ones. Get the town rolling again and keep the rating high.']],
      days: { 2: [['pia', 'Someone asked if the Escape Room has a way out. It does. It is the door. Nobody has tried the door.']], 3: [['mayor', 'The class of 1987 wants one more skate night, on the new rink, with neon and a snack bar. Evenings only. They need an answer by tomorrow.']], 5: [['mayor', 'Grandpa Gus skated backwards for the first time since 1987. He has asked us to stop clapping.']] },
      outro: [['mayor', 'The wheels are back! Rollerton is rolling! I have declared a public holiday, which I am not allowed to do.'], ['chet', 'Roller skates. Escape rooms. Is there anything you will not put in a bowling alley? Do not answer that.']] },
    recession: { intro: [['pia', 'Thriftbury. Nobody has any money and everything costs more. Even the coupons are on sale.'], ['pia', 'Wages up 40%, costs up 30%, wallets down 30%. I have been calling this "a challenge". I do not mean it.']],
      days: { 3: [['pia', 'Guests are splitting one pretzel into twelve pieces. We are calling it a "tasting menu".']], 7: [['pia', 'We have a profit! A small one. I did not cry. It is just allergies.']] },
      outro: [['pia', 'Somehow you made money in a place where money fled. I am running out of ways to be impressed.'], ['chet', 'Cheap alley, cheap thrills, cheap trophy. I am bored of this. Franchise time.']] },
    franchise1: { intro: [['pia', 'Duplicate Springs! The town where everything looks like everything else. It is on purpose.'], ['pia', 'We are expanding. The bank is nervous. The bank is always nervous. It is in the bank\'s nature.']],
      days: { 3: [['lou', 'A second location means a second set of problems. Congratulations on the second set.']], 4: [['pia', 'The town council wants a grand opening: six lanes, laser tag, the party room, a scoreboard with the town\'s name on it and Sir Strikealot to cut the ribbon. Book it by tomorrow.']], 8: [['pia', 'We have 8 lanes, a calendar and a pigeon. The pigeon is on the calendar.']] },
      outro: [['pia', 'Location One is open. It has your face on a sign. Your face looks nervous.'], ['lou', 'Keep going, kid. You are a chain now. A small, anxious chain.']] },
    franchise2: { intro: [['pia', 'Triplet Bay. Rival next door, staff on edge, coupons everywhere. Your kind of town.'], ['lou', 'Beat me on the lanes, kid. I have been practicing. Mostly in my head.']],
      days: { 4: [['chet', 'I bought the fog machine factory. Let us see you compete with FOG.']], 10: [['lou', 'You are good. I mean it. Good enough to worry me. That is a compliment, so say thanks.']] },
      outro: [['lou', 'You beat me. I am fine. I am totally fine. Here, have a trophy. It is my favorite one.'], ['chet', 'Final round, kid. My place. My rules. My fog.']] },
    finale: { intro: [['chet', 'Welcome to Megabuck Heights. I have 200 lanes, 12 lawyers and one very large pretzel.'], ['chet', 'Win, and I will leave your town alone. Lose, and your alley becomes a parking lot with a very nice sign.'], ['lou', 'You have got this, kid. A packed calendar. A full trophy case. A crowd that loves you. And me in your corner.']],
      days: { 3: [['chet', 'I notice you are still here. I find that unsettling.']], 6: [['pia', 'We are at the halfway mark and the numbers are weirdly good. I do not trust it.']], 10: [['crumb', 'Inspector Crumb, dropping by. Everything looks clean. I would be suspicious but I am too tired.']] },
      outro: [['chet', 'Impossible. You beat me. A bowling alley beat me. I need to sit down.'], ['lou', 'That is my kid. That is my kid.'], ['pia', 'The final audit is in: you are the best fun center in the county. The pigeon would like to say a few words. It will not.'], ['spare', 'The end! Or the beginning. In bowling, they are the same frame.']] },
  };
  // Chapters with lock state. medals: {scenarioId: 'gold'|'silver'|'bronze'}.
  function campaignState(medals) {
    medals = medals || {};
    const pts = Object.keys(medals).reduce((a, id) => a + (SCENARIOS[id] ? MEDAL_PTS[medals[id]] || 0 : 0), 0);
    const doneCnt = (ids) => ids.filter(i => medals[i]).length;
    let prevList = [];
    const out = CHAPTERS.map((ch, ci) => {
      const chapterOpen = ci === 0 || (pts >= ch.pts && doneCnt(prevList) >= Math.ceil(prevList.length / 2));
      const items = ch.list.map((id, i) => {
        const prev = i > 0 ? ch.list[i - 1] : null;
        let unlocked = !!medals[id] || (chapterOpen && (i === 0 || !!medals[prev]));
        let why = '';
        if (!unlocked) why = !chapterOpen ? (pts < ch.pts ? 'Needs ' + ch.pts + ' medal points (you have ' + pts + ').' : 'Finish more of the chapter before.') : 'Finish ' + SCENARIOS[prev].name + ' first.';
        if (id === 'finale' && !medals[id] && pts < FINALE_PTS) { unlocked = false; why = 'Needs ' + FINALE_PTS + ' medal points (you have ' + pts + '). Replay maps for better medals.'; }
        // the same rules as a checklist (✓ done / ✗ to do), so a locked map says exactly what is left
        const checks = [];
        if (!unlocked) {
          if (ci > 0) { checks.push({ ok: pts >= ch.pts, text: ch.pts + ' medal points (you have ' + pts + ')' }); checks.push({ ok: doneCnt(prevList) >= Math.ceil(prevList.length / 2), text: 'A medal on ' + Math.ceil(prevList.length / 2) + ' of ' + prevList.length + ' maps in ' + CHAPTERS[ci - 1].name.split(':')[0] + ' (' + doneCnt(prevList) + ')' }); }
          if (prev) checks.push({ ok: !!medals[prev], text: 'A medal on ' + SCENARIOS[prev].name });
          if (id === 'finale') checks.push({ ok: pts >= FINALE_PTS, text: FINALE_PTS + ' medal points for the finale (you have ' + pts + ')' });
        }
        return { id, name: SCENARIOS[id].name, town: SCENARIOS[id].town, medal: medals[id] || null, unlocked, why, checks };
      });
      prevList = ch.list; return { id: ch.id, name: ch.name, blurb: ch.blurb, pts: ch.pts, open: chapterOpen, items };
    });
    return { chapters: out, points: pts, maxPoints: 3 * CHAPTERS.reduce((a, c) => a + c.list.length, 0), finalePts: FINALE_PTS };
  }
  // ------------------------------------------------------------------ starting situations (Dec 11 2026)
  // Andy: "every time we start a campaign it's the same thing: get 4 lanes, enough workers and wait for money to come in.
  // How can we give a different experience every time? Maybe come in to a broken-down establishment with a couple of crew?"
  // Every campaign map (and free play) now starts in one of these situations, picked on a screen of three cards drawn from
  // the run's seed (or 🎲 Surprise me). Each changes the venue, the crew, the money and the first goals, and some change a
  // rule for the first days (a loan, a rival, a flood, evening hours, a calendar the last owner filled). The map's own
  // goals and medals stay as they were. A game without s.sit (old saves, golden replays, the pipeline's API games, Daily,
  // Random Town...) plays exactly as before: every rule below is behind `s.sit`. Numbers are FLAG for Andy (SIT_TUNE).
  const QUIRKS = {
    lazy:   { name: 'Lazy',   icon: '\u{1F634}', blurb: 'Works 25% slower', speed: 0.75 },
    star:   { name: 'Star',   icon: '\u{1F31F}', blurb: 'Top skill and 20% faster, and knows it', speed: 1.2 },
    clumsy: { name: 'Clumsy', icon: '\u{1F92D}', blurb: 'Drops things (a little mess) and repairs only to 80%', speed: 1 },
    chatty: { name: 'Chatty', icon: '\u{1F4AC}', blurb: 'Guests nearby love the chat; works 10% slower', speed: 0.9 },
  };
  const quirkSpeed = (st) => (st.quirk && QUIRKS[st.quirk] ? QUIRKS[st.quirk].speed : 1);
  const SIT_TUNE = { derelictCost: 150, derelictWork: 6, loanShare: 0.07, loanMin: 300, loanEvery: 2, insure: 1.6, crowdDays: 1.2, nightOpen: 0.5, nightSpawn: 2, nightWallet: 1.3, nightLand: 1.6,
    hqPrep: { 1: 0.35, 2: 0.6 }, hqAsk: 30, hqShortPay: 0.6, hqShortMood: 15, hqCancelBuzz: 10 };
  // the venue a situation uses where the map starts on an empty floor (free play, Pinwheel Lanes): a small old alley
  const SIT_VENUE = [['lane', 19, 16], ['lane', 22, 16], ['lane', 25, 16], ['snack', 20, 26], ['restroom', 27, 26]];
  const SITUATIONS = {
    fixer: { name: 'Fixer-upper', icon: '\u{1F528}', diff: 'Normal', who: 'spare',
      story: 'You bought an old alley for a song. Most lanes are boarded up, the floor is sticky and the windows are nailed shut. Fix it up and throw a grand reopening.',
      hook: 'An old alley bought for a song: boarded-up lanes and a sticky floor.', what: ['Repair the lanes before they earn', '2 crew, and cash for repairs only'] },
    debt: { name: 'Inherited, in debt', icon: '\u{1F3E6}', diff: 'Normal', who: 'pia',
      story: 'Great-aunt Dot left you her alley, her star desk clerk Rosa and her bank loan. The bank takes a payment every other night. Miss two and it calls the loan in.',
      hook: 'Great-aunt Dot left you her alley, her star clerk and her bank loan.', what: ['A loan payment every other night', 'Rosa wants a raise by day 3'] },
    rival: { name: 'Rival across the street', icon: '\u{1F3E2}', diff: 'Normal', who: 'chet',
      story: 'MegaBowl just opened across the road with $2 games. Your guests compare every price. Win them back with themes, food and a packed house.',
      hook: 'MegaBowl just opened across the road with $2 games.', what: ['Fewer guests, and prices feel high', 'Each opening goal wins the town back'] },
    lot: { name: 'Empty lot', icon: '\u{1F3D7}\u{FE0F}', diff: 'Easy', who: 'lou',
      story: 'Bare concrete, a big check from the investors and nobody on the payroll. Slow to start, but you build it exactly your way.',
      hook: 'Bare concrete, a big check and nobody on the payroll.', what: ['Build it your way and hire everyone', 'Lots of cash and a curious town'] },
    storm: { name: 'Storm damage', icon: '\u{1F327}\u{FE0F}', diff: 'Normal', who: 'mayor',
      story: 'Last night\'s storm flooded half the building. Those machines are closed and that floor is under water. The insurance pays out a part each time you reopen one.',
      hook: "Last night's storm flooded half the building.", what: ['Half the place is flooded shut', 'Insurance pays as you reopen'] },
    favourite: { name: 'The town\'s favourite', icon: '\u{2764}\u{FE0F}', diff: 'Hard', who: 'lou',
      story: 'Everyone in town grew up here. It is packed from day one, but it is old and tired, things break often, and the regulars expect the best.',
      hook: 'Everyone in town grew up here. Packed, old and tired.', what: ['Busy from the first minute', 'Things break; guests expect a lot'] },
    league: { name: 'League headquarters', icon: '\u{1F4C5}', diff: 'Normal', who: 'lou',
      story: 'The last owner filled the calendar before he left: leagues, a club championship and parties. None of them are ready. The doors are quiet for a couple of days: get ready.',
      hook: 'The last owner filled the calendar. Nothing is ready yet.', what: ['First booking on day 3', 'Quiet first days to get ready'] },
    nightowl: { name: 'Night owl', icon: '\u{1F319}', diff: 'Hard', who: 'pia',
      story: 'A strip-mall unit that only opens at 4 PM. The late crowd spends more, but the hours are short and the landlord charges a lot to expand.',
      hook: 'A strip-mall unit that opens at 4 PM.', what: ['The late crowd spends more', 'More land costs 60% extra'] },
  };
  const SIT_IDS = Object.keys(SITUATIONS);
  // maps a situation is never drawn for (FLAG): the scripted player won under 85% there (Dec 11 2026 fairness run). Roller
  // Revival needs every dollar for a rink and an Escape Room; Birthday Capital's party kinds need the calendar free.
  const SIT_SKIP = { fixer: ['revival', 'birthday', 'league'], debt: ['revival'], favourite: ['revival', 'inspector', 'ticket', 'league'], storm: ['revival'], league: ['birthday'], nightowl: ['ticket', 'revival', 'recession', 'crew', 'rustbelt', 'pizza', 'regulars', 'finale'] };
  const SIT_LOT = ['pinwheel', 'rustbelt', 'pizza', 'birthday', 'ticket', 'league', 'booked', 'sponsors', 'regulars'];
  const sitOf = (s) => (s && s.sit && SITUATIONS[s.sit.id]) || null;
  // which situations a map can draw (FLAG; widened or narrowed by the fairness runs, tools/situation-report.js)
  function sitFits(id, mapId) {
    const sc = mapId && SCENARIOS[mapId]; if (!SITUATIONS[id]) return false; if (mapId === 'sandbox') return false;
    if (id === 'rival' && sc && sc.mods && sc.mods.rival) return false; // MegaBowl is already across the street there
    if (sc && (SIT_SKIP[id] || []).includes(mapId)) return false;      // the fairness runs found these too tight (tools/situation-report.js)
    if (id === 'lot' && sc && !SIT_LOT.includes(mapId)) return false;  // building the whole place again only fits the smaller maps
    return true;
  }
  const sitFitting = (mapId) => SIT_IDS.filter(id => sitFits(id, mapId));
  // the three cards for a new run: drawn from the run's seed; the one played last on this map is never the first card
  function sitOffer(seed, mapId, last) {
    const L = sitFitting(mapId || null), r = mkRng((seed | 0) ^ 0x51A7 ^ (mapId ? mapId.length * 7919 : 0));
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    if (last && L[0] === last && L.length > 1) L.push(L.shift());
    return L.slice(0, 3);
  }
  function sitSurprise(seed, mapId, last) { const L = sitFitting(mapId || null).filter(id => id !== last), r = mkRng((seed | 0) ^ 0x7E57); return L[Math.floor(r() * L.length) % L.length]; }
  function mkRng(seed) { let a = seed | 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- setting the scene
  function sitVenue(s) { // free play and an empty map: put the small old alley up first
    if (s.objects.some(o => o.type !== 'desk')) return;
    const c0 = s.cash; s.cash = 999999; for (const [t, x, y] of SIT_VENUE) place(s, t, x, y); s.cash = c0;
    s.objects.forEach(o => { o.paid = Math.round((o.paid || 0) * 0.5); });
  }
  function sitCrew(s, type, quirk, o) {
    o = o || {}; const st0 = s.stars, ck = s.stats.checkins; s.stars = 5; s.stats.checkins = 9999;
    const r = hire(s, type, 0, o.shift || 'am'); s.stars = st0; s.stats.checkins = ck; if (!r.ok) return null;
    const st = s.staff.find(q => q.id === r.id); if (quirk) st.quirk = quirk;
    if (quirk === 'star') { st.skill = 5; st.wage = staffWage(type, 5, st.trait); }
    if (o.skill) { st.skill = o.skill; st.wage = staffWage(type, o.skill, st.trait); }
    if (o.name) st.name = o.name;
    return st;
  }
  function sitMess(s, n, kind) {
    const p = PLOTS[s.plot]; let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) { const x = p.x0 + 0.5 + rand(s) * (p.x1 - p.x0 - 1), y = p.y0 + 0.5 + rand(s) * (p.y1 - p.y0 - 1); if (!walkable(s, Math.floor(x), Math.floor(y)) || s.objects.some(o => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h)) continue;
      s.litter.push({ x, y, old: 1, big: rand(s) < 0.3 ? true : undefined, wet: kind === 'wet' ? 1 : undefined }); k++; }
  }
  const atts0 = (s) => s.objects.filter(o => DEFS[o.type].kind === 'attraction');
  function applySituation(s, id, opts) {
    const D = SITUATIONS[id]; if (!D || s.sit) return { ok: false };
    const sc = s.scenario && SCENARIOS[s.scenario], cash0 = s.cash; s.mods = s.mods || {};
    s.sit = { id, day0: s.day, done: {}, goals: [] };
    const S = s.sit, G = (gid, label, target, reward) => S.goals.push({ id: gid, label, target, reward: reward || null });
    if (id !== 'lot') sitVenue(s);
    if (id === 'fixer') {
      const lanes = s.objects.filter(o => o.type === 'lane'), others = atts0(s).filter(o => o.type !== 'lane');
      const bad = lanes.slice(lanes.length > 1 ? 1 : 0).concat(others.filter((o, i) => i % 2 === 0));
      for (const o of bad) { o.broken = true; o.derelict = 1; o.cond = 8; }
      for (const o of s.objects) if (!o.derelict && DEFS[o.type].kind !== 'decor' && o.type !== 'desk') o.cond = Math.min(o.cond, 50);
      S.ids = bad.map(o => o.id); S.lanesBad = bad.filter(o => o.type === 'lane').length; S.windows = 4;
      sitMess(s, 20); S.mess = s.litter.filter(l => l.old).length;
      sitCrew(s, 'handyman', 'clumsy', { shift: 'am' }); sitCrew(s, 'janitor', 'chatty', { shift: 'pm' });
      s.cash = Math.max(1600, Math.round(cash0 * 0.75 / 50) * 50); s.rating = Math.min(s.rating, 42);
      G('fixlanes', 'Repair ' + Math.min(3, S.lanesBad) + ' boarded-up lane' + (Math.min(3, S.lanesBad) > 1 ? 's' : ''), Math.min(3, S.lanesBad), { buzz: 8, text: 'The lanes are back! Word is getting round town.' });
      G('sweep', 'Sweep up the old mess', S.mess, { rating: 3, text: 'The floor shines. Guests stop sticking to it.' });
      G('reopen', 'Grand reopening: fix everything boarded up', S.ids.length, { buzz: 25, crowd: 1.8, rating: 4, cash: 0, text: 'GRAND REOPENING! The whole town came to see the new old Pinwheel.', big: true });
    } else if (id === 'debt') {
      const pay = Math.max(SIT_TUNE.loanMin, Math.round(cash0 * SIT_TUNE.loanShare / 50) * 50);
      S.loan = { pay, left: 3, paid: 0, missed: 0, due: 2 };
      const rosa = sitCrew(s, 'clerk', 'star', { shift: 'all', name: 'Rosa Delgado' }); sitCrew(s, 'handyman', 'lazy', { shift: 'am' });
      if (rosa) { S.star = { id: rosa.id, wage: rosa.wage, by: 3 }; }
      s.cash = Math.round(cash0 * 0.9 / 50) * 50;
      G('loan1', 'Make the first loan payment ($' + pay + ')', 1, { rating: 1, text: 'First payment in. The bank manager almost smiled.' });
      G('rosa', 'Keep Rosa: give her a raise by day 3', 1, { buzz: 5, text: 'Rosa is staying. She hums when she is happy.' });
      G('loanall', 'Pay off the loan (3 payments)', 3, { buzz: 12, rating: 3, text: 'Loan paid off! The alley is really yours now.', big: true });
    } else if (id === 'rival') {
      S.rival = 0.3; S.undercut = 0.82; s.mods.rival = (s.mods.rival || 0) + S.rival; s.buzz = Math.min(s.buzz, 55);
      S.crowd = Math.max(30, Math.min(60, 22 + 5 * atts0(s).length));
      sitCrew(s, 'janitor', 'chatty', { shift: 'am' });
      G('theme', 'Answer MegaBowl with a Theme Night', 1, { buzz: 6, win: 1, text: 'Glow bowling beats fog. Some of the town is back.' });
      G('food', 'Better food than MegaBowl: 4 menu items', 4, { win: 1, text: 'MegaBowl has hot dogs. You have a menu. More guests come back.' });
      G('crowd', 'Beat MegaBowl\'s Tuesday crowd: ' + S.crowd + ' guests in one day', S.crowd, { win: 1, buzz: 10, text: 'You out-drew MegaBowl! Chet is on the phone to his lawyers.', big: true });
    } else if (id === 'lot') {
      let worth = 0; for (const o of s.objects) if (o.type !== 'desk') worth += DEFS[o.type].cost;
      s.objects = s.objects.filter(o => o.type === 'desk'); s._grid = null; s.staff = [];
      if (!sc || !sc.build.length) { s.plot = Math.min(PLOTS.length - 1, s.plot + 1); }
      s.cash = Math.round((cash0 + worth * 1.1 + (sc ? 800 : 4000)) / 50) * 50; s.buzz = 85;
      if (sc) ensureDesk(s);
      G('lanes3', 'Build 3 lanes', 3, { buzz: 6, text: 'Three shiny new lanes. The first bowlers are queueing.' });
      G('crew2', 'Hire your first two crew', 2, { rating: 2, text: 'A crew! Somebody else can find the mop now.' });
      G('kinds', 'Opening night: 3 kinds of fun', 3, { buzz: 15, crowd: 1.6, text: 'Opening night! The town turned out to see the new place.', big: true });
    } else if (id === 'storm') {
      const p = PLOTS[s.plot], mid = Math.floor((p.x0 + p.x1) / 2);
      let wet = s.objects.filter(o => o.type !== 'desk' && DEFS[o.type].kind !== 'decor' && o.x + o.w / 2 >= mid);
      if (wet.length < 2) wet = s.objects.filter(o => o.type !== 'desk' && DEFS[o.type].kind !== 'decor').filter((o, i) => i % 2 === 1);
      for (const o of wet) { o.closed = true; o.broken = true; o.flood = 1; o.cond = 20; }
      S.ids = wet.map(o => o.id); S.flood = { x0: mid, y0: p.y0, x1: p.x1, y1: p.y1 }; S.floodX = mid;
      S.claim = Math.round(wet.reduce((a, o) => a + restoreCost(o), 0) * SIT_TUNE.insure / 10) * 10; S.paidOut = 0;
      sitMess(s, 10, 'wet'); S.mess = s.litter.filter(l => l.old).length;
      sitCrew(s, 'janitor', 'lazy', { shift: 'am' });
      s.cash = Math.round(cash0 * 0.75 / 50) * 50;
      G('dry1', 'Reopen the first flooded machine', 1, { rating: 1, text: 'One back up! The insurer sent the first check.' });
      G('mop', 'Mop up the puddles', S.mess, { rating: 2, text: 'Dry floors. Nobody slipped. Small miracles.' });
      G('dryall', 'Dry out the building: reopen all ' + S.ids.length, S.ids.length, { buzz: 14, crowd: 1.5, text: 'Back in business! The insurance paid in full and the crowd is back.', big: true });
    } else if (id === 'favourite') {
      for (const o of s.objects) if (DEFS[o.type].kind === 'attraction') { o.age = 5; o.cond = 45 + Math.floor(rand(s) * 15); }
      s.mods.wear = (s.mods.wear || 1) * 1.25; s.mods.expect = 3; s.buzz = 95; s.rating = Math.max(s.rating, 62); S.crowdUntil = 3; S.tidy0 = s.tidyDays || 0; S.renewed = 0; S.hold = 0;
      sitCrew(s, 'handyman', 'lazy', { shift: 'am' }); sitCrew(s, 'janitor', 'chatty', { shift: 'pm' }); sitCrew(s, 'clerk', null, { shift: 'pm' });
      s.cash = Math.round(cash0 * 0.85 / 50) * 50;
      G('renew', 'Replace 2 worn-out machines', 2, { rating: 2, text: 'New machines! The regulars noticed straight away.' });
      G('tidy', 'Close a day with nothing broken', 1, { buzz: 6, text: 'Nothing broke all day. The regulars are impressed.' });
      G('hold', 'Close 2 days at rating 58 or more', 2, { buzz: 10, rating: 2, calm: 1, text: 'Still the town\'s favourite. The regulars relax a little.', big: true });
    } else if (id === 'league') {
      sitCrew(s, 'handyman', 'star', { shift: 'am' });
      s.cash = Math.round(cash0 * 0.9 / 50) * 50;
      hqBook(s, opts && opts.prep);
      G('hqfirst', 'Get ready: deliver the first booking', 1, { buzz: 8, text: 'The first booking went off without a hitch. The league is talking.' });
      G('hqhappy', 'Keep the leagues happy: 3 league nights done well', 3, { buzz: 8, rating: 2, text: 'Three good league nights. The league wants more.' });
      G('hqsecond', 'Grow to a second league night: own ' + S.hq.lanesFor2 + ' lanes', S.hq.lanesFor2, { buzz: 12, text: 'A second league signed up! Two league nights a week now.', big: true });
    } else if (id === 'nightowl') {
      S.opens = SIT_TUNE.nightOpen; s.mods.wallet = (s.mods.wallet || 1) * SIT_TUNE.nightWallet; S.peak = 0; S.best = 0;
      sitCrew(s, 'clerk', 'chatty', { shift: 'pm' });
      s.cash = Math.round(cash0 * 0.9 / 50) * 50;
      G('late', 'The late crowd: 20 guests in at once', 20, { buzz: 6, text: 'The place is packed after dark!' });
      G('cosmic', 'Run a Theme Night for the night owls', 1, { buzz: 6, text: 'Glow bowling at midnight-ish. The owls approve.' });
      G('night', 'A $600 night (money in, one day)', 600, { buzz: 10, rating: 2, text: 'A $600 night! The landlord wants to renegotiate. Ignore him.', big: true });
    }
    S.tidy0 = S.tidy0 === undefined ? (s.tidyDays || 0) : S.tidy0;
    s.events = s.events.filter(e => e.type !== 'cash' && e.type !== 'sfx'); // setting the scene costs nothing on screen
    emit(s, { type: 'sit', stage: 'start', id, name: D.name, icon: D.icon });
    return { ok: true };
  }
  // ---- League headquarters (Andy, Dec 11: "walking into a full calendar and you have a certain amount of time to get ready")
  // The last owner booked the next week: league nights, a club championship and a couple of parties, using the real
  // contracts and calendar. He pocketed the deposits, so cancelling one means paying its deposit back.
  function hqReqs(s, kind, lanes) {
    const R = [], O = (t, k) => R.push({ k: 'obj', type: t, n: k }), B = (w, k) => R.push({ k: 'ball', w, n: k }), Hs = (b, k) => R.push({ k: 'shoe', b, n: k }), M = (id) => R.push({ k: 'menu', id });
    if (kind === 'league') { O('lane', Math.max(1, Math.min(3, lanes))); B(14, 2); B(16, 2); Hs('s10', 3); Hs('s12', 3); M('soda'); M('pretzel'); }
    else if (kind === 'champ') { O('lane', Math.max(1, Math.min(3, lanes))); B(14, 2); B(16, 2); Hs('s10', 3); Hs('s12', 3); M('soda'); M('pretzel'); M('hotdog'); O('ballreturn', 1); }
    else if (kind === 'playdate') { O('lane', Math.max(1, Math.min(2, lanes))); O('arcade', 2); B(6, 2); B(8, 2); Hs('y', 4); M('soda'); }
    else { O('lane', 1); B(10, 2); B(12, 2); Hs('s8', 2); Hs('s10', 2); }
    return R;
  }
  function hqAdd(s, type, kind, day, slot, client, pay, n) {
    const C = ctr(s), lanes = count(s, 'lane'), id = C.nextId++;
    const c = { id, type, client, base: client, n, kind: CTYPES[type].kind, pay, deposit: Math.round(pay * 0.3 / 10) * 10, penalty: Math.round(pay * 0.25 / 10) * 10, reqs: hqReqs(s, kind, lanes), expires: day, from: day,
      day, slot, phase: 'booked', sats: [], played: 0, left: 0, guestIds: [], bookedDay: s.day, sitHQ: kind };
    C.booked.push(c); C.booked.sort((a, b) => a.day - b.day || a.slot - b.slot); return c;
  }
  function hqBook(s, prep) {
    const first = 1 + (prep || 2), sc = s.scenario && SCENARIOS[s.scenario], lim = sc && sc.dayLimit ? sc.dayLimit - 1 : 99;
    const plan = [[first, 1, 'league', 'league', 'The Tuesday Tri-County League', 600, 8], [first + 1, 0, 'playdate', 'playdate', 'The Park-Reyes family', 300, 6], [first + 2, 1, 'league', 'champ', 'Tri-County Club Championship', 900, 10], [first + 3, 0, 'reserve', 'reserve', 'The Hendersons (booked in March)', 220, 5], [first + 4, 1, 'league', 'league', 'The Tuesday Tri-County League', 600, 8]];
    for (const [d, sl, type, kind, client, pay, n] of plan) if (d <= lim) hqAdd(s, type, kind, d, sl, client, pay, n);
    s.sit.hq = { first, lanes0: count(s, 'lane'), lanesFor2: Math.max(4, count(s, 'lane') + 2), happy: 0, done: 0, second: false };
  }
  // the regulars keep the calendar filling after the opening rush: one league night ahead (two once a second league signs)
  function hqMorning(s) {
    const H = s.sit.hq; if (!H || s.day < H.first) return; const C = ctr(s), sc = s.scenario && SCENARIOS[s.scenario], lim = sc && sc.dayLimit ? sc.dayLimit : 999;
    const ahead = C.booked.filter(c => c.sitHQ === 'league' && c.phase === 'booked').length, want = H.second ? 2 : 1;
    for (let k = ahead, d = s.day + 2; k < want && d <= Math.min(lim, s.day + 7); d++) {
      if (C.booked.some(c => c.day === d && c.slot === 1 && c.phase !== 'done')) continue;
      hqAdd(s, 'league', 'league', d, 1, H.second && k ? 'The Thursday Night Strikers' : 'The Tuesday Tri-County League', 600, 8); k++;
    }
  }
  // a booking that is not ready when its guests arrive: never fail silently. The player chooses (the game waits for him
  // a little; no answer runs it short-handed): cancel (pay the deposit back, buzz down) or run it short-handed.
  function hqAsk(s, c) {
    if (c.phase === 'decide') return; c.phase = 'decide'; if (s.sit && s.sit.hq) s.sit.hq.asked = (s.sit.hq.asked || 0) + 1; c.askUntil = s.time + SIT_TUNE.hqAsk; const st = reqStatus(s, c);
    s.sit.ask = c.id; emit(s, { type: 'sit', stage: 'ask', id: c.id, client: c.client, title: CTYPES[c.type].name, missing: st.reqs.filter(q => !q.ok && !q.addon).map(q => q.label + ' (have ' + q.have + ')'), deposit: c.deposit, pay: Math.round(c.pay * SIT_TUNE.hqShortPay) });
  }
  function sitChoose(s, cid, k) {
    const C = ctr(s), c = C.booked.find(q => q.id === cid); if (!c || c.phase !== 'decide') return { ok: false, reason: 'Nothing to decide.' };
    if (s.sit && s.sit.ask === cid) s.sit.ask = 0;
    if (k === 'cancel') {
      s.cash -= c.deposit; s.stats.dayProfit -= c.deposit; bumpBuzz(s, -SIT_TUNE.hqCancelBuzz); s.rating = clamp(s.rating - 2, 0, 100);
      release(s, c); c.phase = 'done'; C.booked = C.booked.filter(q => q !== c);
      C.log.unshift({ day: s.day, title: CTYPES[c.type].name, client: c.client, result: 'cancelled', net: -c.deposit }); C.log.length = Math.min(C.log.length, 12);
      pa(s, c.client + ' got their deposit back and a very sincere apology.');
      return { ok: true, text: 'Cancelled: $' + c.deposit + ' deposit paid back, buzz -' + SIT_TUNE.hqCancelBuzz + '.' };
    }
    c.short = true; c.phase = 'prep'; contractStart(s, c, true);
    for (const g of s.guests) if (g.contract === c.id) { g.mood = clamp(g.mood - SIT_TUNE.hqShortMood, 0, 100); think(g, 'This is not what we booked...', 3); }
    return { ok: true, text: 'Running it short-handed: ' + Math.round(SIT_TUNE.hqShortPay * 100) + '% of the pay, and a grumpy group.' };
  }
  function hqEnd(s, c, grade) {
    const S = s.sit; if (!S || !S.hq || !c.sitHQ) return;
    if (grade !== 'poor' && !c.short) { S.hq.done++; bumpBuzz(s, 6, 'A booking the last owner took, delivered'); if (c.sitHQ === 'league' || c.sitHQ === 'champ') S.hq.happy++; }
  }

  // ---- every second, morning and closing
  function sitGoalValue(s, g) {
    const S = s.sit;
    switch (g.id) {
      case 'fixlanes': return s.objects.filter(o => o.type === 'lane' && S.ids.includes(o.id) && !o.derelict).length;
      case 'reopen': case 'dryall': return S.ids.filter(id => { const o = s.objects.find(q => q.id === id); return !o || !(o.derelict || o.flood); }).length;
      case 'dry1': return Math.min(1, S.ids.filter(id => { const o = s.objects.find(q => q.id === id); return !o || !o.flood; }).length);
      case 'sweep': case 'mop': return S.mess - s.litter.filter(l => l.old).length;
      case 'loan1': return Math.min(1, S.loan.paid); case 'loanall': return S.loan.paid;
      case 'rosa': return S.star && S.star.ok ? 1 : 0;
      case 'theme': case 'cosmic': return s.promoDay && s.promoDay.theme !== undefined && s.promoDay.theme >= S.day0 ? 1 : 0;
      case 'food': return MENU_IDS.filter(id => s.menu[id] && servesItem(s, id)).length;
      case 'crowd': return Math.max(S.bestDay || 0, s.served - (s.servedDawn || 0));
      case 'lanes3': return count(s, 'lane'); case 'crew2': return s.staff.length; case 'kinds': return attractionTypes(s).size;
      case 'renew': return S.renewed || 0; case 'tidy': return Math.min(1, (s.tidyDays || 0) - S.tidy0); case 'hold': return S.hold || 0;
      case 'hqfirst': return Math.min(1, S.hq.done); case 'hqhappy': return S.hq.happy; case 'hqsecond': return count(s, 'lane');
      case 'late': return S.peak || 0; case 'night': return Math.max(S.best || 0, Math.round(s.stats.dayProfit > 0 ? s.stats.dayProfit : 0));
    }
    return 0;
  }
  function stepSit(s) {
    const S = s.sit; if (!S || !SITUATIONS[S.id]) return;
    for (const o of s.objects) { if (o.derelict && !o.broken) delete o.derelict; }
    if (S.flood) { const left = S.ids.filter(id => s.objects.some(o => o.id === id && o.flood)).length, p = PLOTS[s.plot]; if (!left) { S.flood = null; s._grid = null; } else S.flood.x0 = Math.round(S.floodX + (p.x1 - S.floodX) * (1 - left / S.ids.length)); }
    if (S.id === 'nightowl') S.peak = Math.max(S.peak || 0, s.guests.filter(g => g.delay <= 0).length);
    if (S.star && !S.star.ok && !S.star.gone) { const st = s.staff.find(q => q.id === S.star.id); if (st && st.wage > S.star.wage) S.star.ok = true; }
    if (S.ask) { const c = ctr(s).booked.find(q => q.id === S.ask); if (!c || c.phase !== 'decide') S.ask = 0; else if (s.time >= c.askUntil) sitChoose(s, c.id, 'short'); }
    // quirks: a clumsy worker drops things, a chatty one cheers up the guests around
    for (const st of s.staff) { if (!st.quirk || st.off) continue;
      if (st.quirk === 'clumsy' && s.litter.length < 70 && rand(s) < 0.02) s.litter.push({ x: clamp(st.x + (rand(s) - 0.5), 1, W - 1), y: clamp(st.y + 0.4, 1, H - 1) });
      if (st.quirk === 'chatty') for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - st.x) + Math.abs(g.y - st.y) < 3) g.mood = clamp(g.mood + 1.2, 0, 100); }
    for (const g of S.goals) {
      if (S.done[g.id]) continue; if (sitGoalValue(s, g) < g.target) continue;
      S.done[g.id] = s.day; const R = g.reward || {};
      if (R.buzz) bumpBuzz(s, R.buzz); if (R.rating) s.rating = clamp(s.rating + R.rating, 0, 100);
      if (R.crowd) { s.boostT = Math.max(s.boostT || 0, DAY_LENGTH * 0.5); s.boostMult = R.crowd; }
      if (R.win && S.rival > 0) { const cut = Math.min(S.rival, 0.1); S.rival -= cut; s.mods.rival = Math.max(0, (s.mods.rival || 0) - cut); S.undercut = Math.min(1, S.undercut + 0.06); }
      if (R.calm) s.mods.expect = 0;
      const o = (S.ids && s.objects.find(q => q.id === S.ids[0])) || s.objects.find(q => q.type === 'desk');
      emit(s, { type: 'sit', stage: 'goal', goal: g.id, label: g.label, text: R.text || g.label, big: !!R.big, x: o ? o.x + o.w / 2 : ENTRANCE.x, y: o ? o.y + o.h / 2 : H - 4 });
      if (R.big) emit(s, { type: 'confetti' });
    }
  }
  function sitSpawn(s) { // a multiplier on arrivals (1 without a situation)
    const S = s.sit; if (!S) return 1; let k = 1;
    if (S.id === 'favourite' && s.day <= S.crowdUntil) k *= SIT_TUNE.crowdDays;
    if (S.id === 'nightowl') k *= SIT_TUNE.nightSpawn;
    if (S.hq && s.day < S.hq.first) k *= SIT_TUNE.hqPrep[s.day] || 1;
    return k;
  }
  const sitShut = (s) => !!(s.sit && s.sit.opens && s.dayTime < DAY_LENGTH * s.sit.opens); // the night owl's doors open at 4 PM
  const sitFair = (s) => (s.sit && s.sit.undercut) || 1;
  const repCost = (o) => (o && o.derelict ? SIT_TUNE.derelictCost : 75);
  const inFlood = (s, x, y) => { const F = s.sit && s.sit.flood; return !!F && x >= F.x0 && x < F.x1 && y >= F.y0 && y < F.y1; };
  function sitClose(s) { // closing time: the loan, Rosa, the regulars' patience, the best day so far
    const S = s.sit; if (!S) return;
    const today = s.served - (s.servedDawn || 0); S.bestDay = Math.max(S.bestDay || 0, today);
    if (S.id === 'nightowl') S.best = Math.max(S.best || 0, Math.round(s.stats.dayProfit));
    if (S.id === 'favourite' && Math.round(s.rating) >= 58) S.hold = (S.hold || 0) + 1;
    const L = S.loan;
    if (L && L.left > 0 && s.day >= L.due) {
      if (s.cash >= L.pay) { s.cash -= L.pay; s.stats.dayProfit -= L.pay; L.left--; L.paid++; L.due = s.day + SIT_TUNE.loanEvery; emit(s, { type: 'sit', stage: 'loan', paid: L.paid, left: L.left, pay: L.pay }); }
      else { L.missed++; L.due = s.day + 1;
        if (L.missed >= 2) { const owed = L.pay * L.left; L.left = 0; L.called = true; s.cash -= owed; s.stats.dayProfit -= owed;
          emit(s, { type: 'sit', stage: 'called', owed });
          if (s.scenario && !s.scDone && !s.scFailed) { s.scFailed = true; emit(s, { type: 'scenario', result: 'fail', id: s.scenario, name: SCENARIOS[s.scenario].name, day: s.day, why: 'You missed two loan payments and the bank called the loan in.' }); } }
        else emit(s, { type: 'sit', stage: 'missed', pay: L.pay }); }
    }
    if (S.star && !S.star.ok && !S.star.gone) { const st = s.staff.find(q => q.id === S.star.id);
      if (!st) S.star.gone = true; else if (st.wage > S.star.wage) S.star.ok = true; else if (s.day >= S.star.by) { S.star.gone = true; quitStaff(s, st, '"Aunt Dot always said I was worth more."'); } }
  }
  function sitMorning(s) {
    const S = s.sit; if (!S) return;
    if (S.hq) hqMorning(s);
    if (S.star && !S.star.ok && !S.star.gone && s.day === 2) emit(s, { type: 'sit', stage: 'raise', id: S.star.id, by: S.star.by });
    if (S.loan && S.loan.left > 0 && S.loan.due === s.day) emit(s, { type: 'sit', stage: 'due', pay: S.loan.pay });
  }
  // what the goals panel shows: the situation's opening goals, and for League HQ the countdown and the Get ready list
  function sitProgress(s) {
    const S = s.sit, D = sitOf(s); if (!D) return null;
    const out = { id: S.id, name: D.name, icon: D.icon, diff: D.diff, goals: S.goals.map(g => ({ id: g.id, label: g.label, target: g.target, value: Math.min(g.target, Math.max(0, sitGoalValue(s, g))), done: !!S.done[g.id] })) };
    if (S.loan && S.loan.left > 0) out.note = '\u{1F3E6} Loan: $' + S.loan.pay + ' due at closing on day ' + S.loan.due + (S.loan.missed ? ' (one missed: miss another and the bank calls it in)' : '') + '. ' + S.loan.left + ' to go.';
    if (S.star && !S.star.ok && !S.star.gone) out.note = (out.note ? out.note + ' ' : '') + '\u{1F31F} Rosa wants a raise by the end of day ' + S.star.by + '.';
    if (S.id === 'nightowl') out.note = '\u{1F319} Doors open at 4 PM.' + (sitShut(s) ? ' Closed until then.' : '');
    if (S.id === 'nightowl' && sitShut(s)) out.banner = '\u{1F319} Doors open at 4 PM · skipping ahead';
    if (S.hq) {
      const list = ctr(s).booked.filter(c => c.sitHQ && (c.phase === 'booked' || c.phase === 'prep' || c.phase === 'decide')).sort((a, b) => a.day - b.day || a.slot - b.slot);
      const nx = list[0], dd = nx ? nx.day - s.day : 0;
      out.banner = nx ? '⏳ ' + (s.day < S.hq.first ? 'First booking' : 'Next booking') + (dd <= 0 ? ' today, ' + CSLOTS[nx.slot].name.toLowerCase() : dd === 1 ? ' tomorrow' : ' in ' + dd + ' days') : null;
      out.ready = list.slice(0, 4).map(c => { const st = reqStatus(s, c); return { id: c.id, client: c.client, title: CTYPES[c.type].name, day: c.day, slot: c.slot, when: c.day === s.day ? 'today' : c.day === s.day + 1 ? 'tomorrow' : 'day ' + c.day, ready: st.ready, missing: st.reqs.filter(q => !q.ok && !q.addon).map(q => ({ label: q.label, have: q.have, need: q.need, r: q.r })) }; });
    }
    return out;
  }
  const storyOf = (id) => STORY[id] || { intro: [], outro: [], days: {} };
  function newGame(seed, scenarioId, opts) {
    const s = newGame0(seed, scenarioId);
    if (opts && opts.situation && SITUATIONS[opts.situation]) applySituation(s, opts.situation, opts); // a starting situation (Dec 11 2026)
    return s;
  }
  function newGame0(seed, scenarioId) {
    const s = baseGame(seed); refreshCandidates(s);
    const sc = scenarioId && SCENARIOS[scenarioId];
    if (sc) {
      s.scenario = scenarioId; s.cash = 999999; s.stars = sc.stars || 0; s.plot = sc.plot || 0; s.mods = Object.assign({}, sc.mods); s.noBankrupt = !!sc.noBankrupt;
      for (const [t, x, y, cond] of sc.build) { const r = place(s, t, x, y); if (r.ok && cond !== undefined) s.objects[s.objects.length - 1].cond = cond; }
      s.cash = sc.cash; if (sc.rating !== undefined) s.rating = sc.rating;
      s.objects.forEach(o => { o.paid = Math.round((o.paid || 0) * 0.5); });
      s.events = []; refreshOffers(s);
      if (STORY[scenarioId]) emit(s, { type: 'beat', stage: 'intro', id: scenarioId, name: sc.name, lines: STORY[scenarioId].intro });
      ensureDesk(s);
    }
    return s; // free play: the Front Desk goes in when the clock first runs (step), after any start layout is placed
  }
  function scenarioProgress(s) {
    const sc = s.scenario && SCENARIOS[s.scenario]; if (!sc) return HOOKS.progress ? HOOKS.progress(s) : null;
    return { id: s.scenario, name: sc.name, dayLimit: sc.dayLimit || 0, day: s.day, done: !!s.scDone, failed: !!s.scFailed, medal: s.scMedal || null,
      reqs: sc.reqs.map(r => ({ label: r.label, target: r.target, value: goalValue(s, r.id), met: goalValue(s, r.id) >= r.target })) };
  }
  // Morning of a new day in a campaign map: story beats, rating-floor watch, halfway nudge.
  function campaignDay(s) {
    const sc = s.scenario && SCENARIOS[s.scenario]; if (!sc || s.scDone) return;
    if (sc.ratingFloor) {
      if (Math.round(s.rating) < sc.ratingFloor) {
        s.scLow = (s.scLow || 0) + 1;
        if (s.scLow === 1) emit(s, { type: 'toast', text: 'Inspector Crumb is circling. Get your rating above ' + sc.ratingFloor + ' today or the doors close.' });
      } else s.scLow = 0;
    }
    const lines = storyOf(s.scenario).days[s.day];
    if (lines) emit(s, { type: 'beat', stage: 'day', id: s.scenario, name: sc.name, day: s.day, lines });
    else if (sc.dayLimit && s.day === Math.floor(sc.dayLimit * 0.75)) emit(s, { type: 'toast', text: 'Day ' + s.day + ' of ' + sc.dayLimit + ': the deadline is getting close.' });
  }
  function checkScenario(s) {
    const sc = s.scenario && SCENARIOS[s.scenario]; if (!sc || !sc.reqs.length || s.scDone) return;
    if (sc.reqs.every(r => goalValue(s, r.id) >= r.target)) {
      s.scDone = true; const m = sc.medals || [0, 0, 0]; s.scMedal = s.day <= m[0] ? 'gold' : s.day <= m[1] ? 'silver' : 'bronze';
      unlock(s, 'SCENARIO_WIN'); emit(s, { type: 'scenario', result: 'win', id: s.scenario, name: sc.name, medal: s.scMedal, day: s.day, outro: storyOf(s.scenario).outro });
    } else if (sc.maxFailed !== undefined && s.contracts && s.contracts.failed > sc.maxFailed && !s.scFailed) {
      s.scFailed = true; emit(s, { type: 'scenario', result: 'fail', id: s.scenario, name: sc.name, day: s.day, why: 'You failed too many contracts.' });
    } else if (sc.maxBroke !== undefined && s.ads && s.ads.broke > sc.maxBroke && !s.scFailed) {
      s.scFailed = true; emit(s, { type: 'scenario', result: 'fail', id: s.scenario, name: sc.name, day: s.day, why: 'Too many sponsors walked away or voided on you.' });
    } else if (sc.ratingFloor && (s.scLow || 0) >= 2 && !s.scFailed) {
      s.scFailed = true; emit(s, { type: 'scenario', result: 'fail', id: s.scenario, name: sc.name, day: s.day, why: 'Your rating stayed under ' + sc.ratingFloor + ' for two days and the inspector shut you down.' });
    } else if (sc.dayLimit && s.day > sc.dayLimit && !s.scFailed) {
      s.scFailed = true; emit(s, { type: 'scenario', result: 'fail', id: s.scenario, name: sc.name, day: s.day });
    }
  }
  function baseGame(seed) {
    seed = (seed === undefined ? Date.now() : seed) | 0;
    return {
      v: SAVE_VERSION, seed, rngState: seed,
      time: 0, day: 1, dayTime: 0,
      cash: START_CASH, totalEarned: 0, served: 0, rating: 50,
      plot: 0, stars: 0, nextId: 1,
      objects: [], staff: [], guests: [], litter: [],
      ach: {}, bankrupt: false, spawnT: 3, paT: 25, eventT: 70, groupId: 1,
      blackout: 0, rain: 0, pigeon: null,
      scores: { best: [], recent: [] },
      inv: { balls: { 10: 1, 12: 1, 14: 1 }, shoes: { y: 2, s6: 2, s8: 2, s10: 2, s12: 2 } },
      menu: { pretzel: true, soda: true, slice: true },
      data: { snacks: {}, shoes: {}, balls: {} },
      stats: { lanesPlayed: 0, strikes: 0, bestScore: 0, breakdowns: 0, dayProfit: 0, events: 0, stopped: 0, groups: 0, parties: 0, tourneys: 0, lastTourney: -99 },
      cands: null, hist: [], hourly: { cur: [], last: [] }, heat: new Array(W * H).fill(0), hotT: 0, sampT: 0,
      auto: { shoes: { on: false, min: 2 }, balls: { on: false, min: 1 }, price: { on: false }, repair: { on: false, below: 40 }, prizes: { on: false, min: 5 } }, autolog: [], autoT: 10, rivalT: 0, rogueT: 0, regs: {}, reviews: [], prizes: {}, prizeStarter: false, discoT: 0, tourney: null, trophies: [], owner: { lastDay: -99, wins: 0, losses: 0, best: 0 }, boostT: 0, boostMult: 1,
      lastReport: null, events: [],
      buzz: DECLINE.buzzStart, lastNew: 1, desk: { q: [], nextId: 1, done: 0, lost: 0 }, stolen: { balls: 0, shoes: 0, pins: 0, today: 0 }, policy: { deposit: false }, decos: [], decoId: 1, promoDay: {},
      humanDesk: false, rgoal: null, rgoalsDone: 0,
    };
  }

  function emit(s, ev) { if (s.events.length < 200) s.events.push(ev); }
  function pa(s, text) { emit(s, { type: 'pa', text }); }
  function chaos(s, text) { pa(s, text); emit(s, { type: 'toast', text }); emit(s, { type: 'sfx', name: 'chaos' }); s.stats.events++; }
  // Income by source (Dec 10 2026, "More ways to earn"): every dollar a guest, client or sponsor pays is tallied by where
  // it came from, for the closing report's Income list and the Data screen. s.inc is today's; endDay hands it to the
  // report (r.inc) and the day's history, then starts a fresh one. Pure bookkeeping: it never changes cash or chance.
  const INC_SRC = {
    lanes: { name: 'Lane games', icon: '\u{1F3B3}' }, rentals: { name: 'Shoe and skate rental', icon: '\u{1F45F}' }, arcade: { name: 'Arcade and games', icon: '\u{1F579}\u{FE0F}' },
    rides: { name: 'Rides and rooms', icon: '\u{1F697}' }, funzone: { name: 'Fun zone', icon: '\u{1F3AF}' }, food: { name: 'Food and drink', icon: '\u{1F968}' },
    shops: { name: 'Shops', icon: '\u{1F6CD}\u{FE0F}' }, bookings: { name: 'Bookings and events', icon: '\u{1F4C5}' }, sponsors: { name: 'Sponsors', icon: '\u{1F4E3}' },
    tourneys: { name: 'Tournaments', icon: '\u{1F3C6}' }, other: { name: 'Tips, goals and prizes', icon: '\u{1F381}' },
    // the new money makers (Dec 10 2026)
    lounge: { name: 'Lounge', icon: '\u{1F378}' }, lessons: { name: 'Bowling lessons', icon: '\u{1F9D1}\u{200D}\u{1F3EB}' }, members: { name: 'Membership dues', icon: '\u{1F4B3}' },
    afterhours: { name: 'Party Room after hours', icon: '\u{1F319}' }, ads: { name: 'Scoreboard ads', icon: '\u{1F4FA}' },
  };
  const INC_OF = { lane: 'lanes', arcade: 'arcade', pinball: 'arcade', airhockey: 'arcade', claw: 'arcade', photobooth: 'arcade', bumper: 'rides', ballpit: 'rides', vr: 'rides', escape: 'rides',
    laser: 'funzone', minigolf: 'funzone', pool: 'funzone', drive: 'funzone', rink: 'funzone', theater: 'funzone', snack: 'food', soda: 'food', pizza: 'food', proshop: 'shops', giftshop: 'shops', lounge: 'lounge' };
  const srcOf = (type) => INC_OF[type] || 'other';
  function tally(s, src, n) { if (!(n > 0)) return; const L = s.inc || (s.inc = {}); L[src] = Math.round(((L[src] || 0) + n) * 100) / 100; }
  function unlock(s, id) {
    if (s.ach[id]) return;
    s.ach[id] = true;
    emit(s, { type: 'ach', id, name: ACHIEVEMENTS[id] });
  }

  // ------------------------------------------------------------------ grid helpers
  // Rotation (Dec 7 2026, Andy: "can we rotate the furniture?"): o.rot is 0-3 quarter turns clockwise (absent = 0, so old
  // saves and every unrotated layout stay exactly as they were). o.w / o.h are always the footprint ON THE FLOOR (swapped
  // for a quarter turn). Unturned, an item faces down (+y) and guests use it from the tile below the middle of its bottom
  // edge; turned, that service point turns with it: 1 = faces left, 2 = up, 3 = right.
  const rotOf = (o) => ((o && o.rot) | 0) & 3;
  function dimsOf(type, rot) { const d = DEFS[type]; return (rot & 1) ? { w: d.h, h: d.w } : { w: d.w, h: d.h }; }
  // a point given in the item's own unturned frame (0..w0 across, 0..h0 down; the front is y = h0) -> floor coordinates
  function localPt(o, lx, ly) {
    const r = rotOf(o), w0 = (r & 1) ? o.h : o.w, h0 = (r & 1) ? o.w : o.h;
    if (r === 0) return { x: o.x + lx, y: o.y + ly };
    if (r === 1) return { x: o.x + h0 - ly, y: o.y + lx };
    if (r === 2) return { x: o.x + w0 - lx, y: o.y + h0 - ly };
    return { x: o.x + ly, y: o.y + w0 - lx };
  }
  // the same for a whole tile (cx, cy) of the unturned frame
  function localCell(o, cx, cy) { const p = localPt(o, cx + 0.5, cy + 0.5); return { x: Math.floor(p.x), y: Math.floor(p.y) }; }
  const FACING = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }];
  const facingOf = (o) => FACING[rotOf(o)];
  function accessOf(o) { const r = rotOf(o); if (!r) return { x: o.x + Math.floor(o.w / 2), y: o.y + o.h }; const w0 = (r & 1) ? o.h : o.w, h0 = (r & 1) ? o.w : o.h; return localCell(o, Math.floor(w0 / 2), h0); }
  // the middle of the front edge (where a clerk faces the line, where a party table's food is handed over)
  function frontOf(o) { const r = rotOf(o); if (!r) return { x: o.x + o.w / 2, y: o.y + o.h }; const w0 = (r & 1) ? o.h : o.w, h0 = (r & 1) ? o.w : o.h; return localPt(o, w0 / 2, h0); }
  function inPlot(s, x, y) { const p = PLOTS[s.plot]; return x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1; }
  function isEntranceTile(x, y) { return y >= H - 2 && x >= ENTRANCE.x - 2 && x < ENTRANCE.x + ENTRANCE.w + 2; }

  // walkable floor: the owned plot plus the lobby strip from the plot to the door (Dec 7 2026: guests walked over unbought land)
  function walkable(s, x, y) {
    const p = PLOTS[s.plot] || PLOTS[0];
    if (x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1) return true;
    return y >= p.y1 && y < H && x >= ENTRANCE.x - 2 && x < ENTRANCE.x + ENTRANCE.w + 2;
  }
  function blockedGrid(s, extra) {
    const g = new Uint8Array(W * H);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (!walkable(s, xx, yy)) g[yy * W + xx] = 1;
    for (const o of s.objects) for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) g[yy * W + xx] = 1;
    if (extra) for (let yy = extra.y; yy < extra.y + extra.h; yy++) for (let xx = extra.x; xx < extra.x + extra.w; xx++) g[yy * W + xx] = 1;
    return g;
  }
  function grid(s) { if (!s._grid) s._grid = blockedGrid(s); return s._grid; }
  function bfs(g, sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    const prev = new Int32Array(W * H).fill(-1);
    const q = [sy * W + sx]; prev[sy * W + sx] = sy * W + sx;
    const goal = ty * W + tx;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi];
      if (c === goal) break;
      const cx = c % W, cy = (c / W) | 0;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (prev[ni] !== -1 || g[ni]) continue;
        prev[ni] = c; q.push(ni);
      }
    }
    if (prev[goal] === -1) return null;
    const path = [];
    for (let c = goal; c !== sy * W + sx; c = prev[c]) path.push({ x: c % W, y: (c / W) | 0 });
    return path.reverse();
  }
  function reachable(g, sx, sy) {
    const seen = new Uint8Array(W * H); const q = [sy * W + sx]; seen[q[0]] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], cx = c % W, cy = (c / W) | 0;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (seen[ni] || g[ni]) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    return seen;
  }

  // ------------------------------------------------------------------ stock + data
  function dd(s, group, key, field) { // data counter accessor, tolerant of old saves
    s.data = s.data || { snacks: {}, shoes: {}, balls: {} };
    const g = s.data[group] = s.data[group] || {};
    return g[key] = g[key] || { want: 0, miss: 0, sold: 0, hit: 0, rev: 0, cogs: 0 };
  }
  const ballCapacity = (s) => HOUSE_BALLS + count(s, 'ballrack') * BALLS_PER_RACK;
  // shoes are always needed: every venue has a Front Desk, and the desk is the shoe counter (Dec 7 2026). Shoe Racks
  // (id 'shoes', kept for saves) add storage. A venue with neither (an old test layout) rents no shoes, as before.
  const shoesOn = (s) => count(s, 'desk') > 0 || count(s, 'shoes') > 0, shoesOnAt = shoesOn;
  const shoeCapacity = (s) => count(s, 'desk') * SHOES_AT_DESK + count(s, 'shoes') * SHOES_PER_COUNTER;
  const sumVals = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  // ballReport(s, w): the ONE set of ball numbers the Data screen and Coach Spare both show (playtest Dec 7 2026: the advice
  // kept asking for 6 lb balls because it read lifetime misses, while the Data screen showed 12 owned).
  //   owned: in the racks (stolen ones are gone from it), out: in use on a lane now, stolen: taken so far,
  //   wanted: asked for, today plus yesterday, missed: guests who got no ball or one more than 2 lb off, today plus yesterday,
  //   buy: how many to buy now (0 = enough).
  function ballReport(s, w) {
    const r = ((s.data || {}).balls || {})[w] || {}, owned = s.inv.balls[w] || 0, out = gearOut(s, 'ballOut', w);
    const missed = (r.missDay || 0) + (r.missPrev || 0), wanted = (r.wantDay || 0) + (r.wantPrev || 0), stolen = ((s.stolen && s.stolen.w) || {})[w] || 0;
    const room = Math.max(0, ballCapacity(s) - ballsOwned(s));
    const buy = missed >= 2 && wanted >= 3 && missed / wanted > 0.2 ? Math.min(room || 0, Math.max(1, Math.min(3, Math.ceil(missed / 3)))) : 0;
    return { w, owned, out, free: Math.max(0, owned - out), stolen, wanted, missed, buy, full: missed >= 2 && room <= 0 };
  }
  function ballsOwned(s) { return sumVals(s.inv.balls); }
  function shoesOwned(s) { return sumVals(s.inv.shoes); }
  function lanesCovered(s) { // fraction of lanes whose balls come back on their own (returns + runners)
    const lanes = count(s, 'lane'); if (!lanes) return 1;
    return Math.min(1, (count(s, 'ballreturn') * 2 + s.staff.filter(q => q.type === 'ballrunner').reduce((a, q) => a + 3 + Math.floor((q.skill || 1) / 2), 0)) / lanes);
  }
  function buyStock(s, kind, key, n) {
    n = Math.floor(+n); if (!(n >= 1)) n = (n === 0 || n !== n) ? 1 : 0; // robustness: negative/NaN counts must not mint cash
    if (n < 1) return { ok: false, reason: 'Nothing to buy.' };
    if (kind === 'ball') {
      const w = +key; if (!BALL_WEIGHTS.includes(w)) return { ok: false, reason: 'Unknown weight.' };
      if (ballsOwned(s) + n > ballCapacity(s)) return { ok: false, reason: 'Racks full. Build a Ball Rack (12 balls each).' };
      const c = Math.round(ballCost(w) * ((s.mods && s.mods.ballCost) || 1)) * n; if (s.cash < c) return { ok: false, reason: 'Not enough cash.' };
      s.cash -= c; s.inv.balls[w] = (s.inv.balls[w] || 0) + n; return { ok: true };
    }
    if (kind === 'shoe') {
      if (!SHOE_BUCKETS.some(b => b.id === key)) return { ok: false, reason: 'Unknown size.' };
      if (!shoesOn(s)) return { ok: false, reason: 'Shoes are kept at the Front Desk: place a desk first.' };
      if (shoesOwned(s) + n > shoeCapacity(s)) return { ok: false, reason: 'Shoe shelves full. Build Shoe Racks by the desk (16 pairs each).' };
      const c = SHOE_PAIR_COST * n; if (s.cash < c) return { ok: false, reason: 'Not enough cash.' };
      s.cash -= c; s.inv.shoes[key] = (s.inv.shoes[key] || 0) + n; return { ok: true };
    }
    return { ok: false };
  }
  function setMenu(s, id, on) { if (MENU[id]) s.menu[id] = !!on; }
  const servesItem = (s, id) => s.objects.some(o => o.type === MENU[id].at);
  const dirtyOf = (s, b) => ((s.inv.dirty || (s.inv.dirty = {}))[b]) || 0;
  const cleanShoes = (s, b) => (s.inv.shoes[b] || 0) - dirtyOf(s, b) - gearOut(s, 'shoeOut', b);
  const shoesBlocked = (s, g) => shoesOn(s) && cleanShoes(s, g.shoeB) <= 0;
  const cleanRate = (s) => s.staff.filter(q => q.type === 'shoecleaner' && !q.off).reduce((a, q) => a + speedOf(q) / 4, 0) + count(s, 'sanitizer') / 8 + count(s, 'desk') * DESK.spray; // the desk sprays returned shoes slowly; a Sanitizer or Shoe Cleaner keeps up with a crowd
  function cleanOne(s) {
    let best = null; for (const b of SHOE_BUCKETS) if (dirtyOf(s, b.id) > 0 && (!best || dirtyOf(s, b.id) > dirtyOf(s, best))) best = b.id;
    if (!best) return false; s.inv.dirty[best]--; return true;
  }
  function gearOut(s, key, val) { let n = 0; for (const q of s.guests) if (q.state === 'using' && q[key] === val) n++; return n; }

  // Called when a guest starts a lane game: take a ball and (if there is a counter) rent shoes.
  function gearUp(s, g) {
    g.ballOut = 0; g.shoeOut = '';
    const want = g.ballW, bd = dd(s, 'balls', want); bd.want++; bd.wantDay = (bd.wantDay || 0) + 1;
    let best = 0;
    for (const w of BALL_WEIGHTS) {
      const avail = (s.inv.balls[w] || 0) - gearOut(s, 'ballOut', w);
      if (avail > 0 && (!best || Math.abs(w - want) < Math.abs(best - want))) best = w;
    }
    if (!best) { bd.miss++; bd.missDay = (bd.missDay || 0) + 1; g.mood -= 5; flag(g, 'noball'); think(g, 'No ball free!', 3); }
    else {
      g.ballOut = best;
      if (Math.abs(best - want) > 2) { bd.miss++; bd.missDay = (bd.missDay || 0) + 1; g.mood -= 3; think(g, best > want ? 'Ball is too heavy!' : 'Ball is too light!', 3); }
      else if (best === want) g.mood += 1.5;
    }
    if (shoesOn(s)) {
      const sd = dd(s, 'shoes', g.shoeB); sd.want++;
      if (cleanShoes(s, g.shoeB) > 0) { const fee = SHOE_FEE * couponMult(s), keep = fee - margeTake(s, 'rental', fee); g.shoeOut = g.shoeB; s.cash += keep; s.totalEarned += keep; s.stats.dayProfit += keep; sd.rev += keep; tally(s, 'rentals', keep); }
      else { sd.miss++; g.mood -= 4; think(g, 'No shoes in my size!', 3); }
    }
  }

  // ------------------------------------------------------------------ building
  function isUnlocked(s, type) { return s.stars >= DEFS[type].unlock; }
  function count(s, type) { let n = 0; for (const o of s.objects) if (o.type === type) n++; return n; }
  // Buying more of the same thing costs more (+10% per one you already own), except decor.
  function costOf(s, type) {
    const d = DEFS[type];
    if (d.kind === 'decor') return d.cost;
    return Math.round(d.cost * (1 + 0.1 * count(s, type)) * ((s.mods && s.mods.cost) || 1) / 5) * 5;
  }
  function attractionTypes(s) { return new Set(s.objects.filter(o => DEFS[o.type].kind === 'attraction' && !DEFS[o.type].noVariety).map(o => o.type)); } // the Lounge (Dec 10 2026) is a bar, not another kind of fun

  // opts.free: skip the unlock + cash checks (used when relocating something you already own)
  function canPlace(s, type, x, y, opts) {
    const d0 = DEFS[type];
    const free = !!(opts && opts.free);
    if (!d0) return { ok: false, reason: 'Unknown item.' };
    const rot = ((opts && opts.rot) | 0) & 3, d = rot ? Object.assign({}, d0, dimsOf(type, rot)) : d0;
    if (!free && !isUnlocked(s, type)) return { ok: false, reason: 'Locked. Earn more stars.' };
    if (!free && s.cash < costOf(s, type)) return { ok: false, reason: 'Not enough cash.' };
    for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) return { ok: false, reason: 'Out of bounds.' };
      if (!inPlot(s, xx, yy)) return { ok: false, reason: 'Outside your land.' };
      if (s.sit && inFlood(s, xx, yy)) return { ok: false, reason: 'That floor is flooded: reopen the flooded machines to drain it.' };
      if (isEntranceTile(xx, yy)) return { ok: false, reason: 'Keep the entrance clear.' };
    }
    const g = grid(s);
    for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) if (g[yy * W + xx]) return { ok: false, reason: 'Something is in the way.' };
    const probe = { x, y, w: d.w, h: d.h };
    if (rot) probe.rot = rot;
    const acc = accessOf(probe), ax = acc.x, ay = acc.y;
    const needsAccess = d.kind !== 'decor';
    if (needsAccess) {
      if (ay >= H || ay < 0 || ax < 0 || ax >= W) return { ok: false, reason: 'No room for guests to stand in front.' };
      if (g[ay * W + ax]) return { ok: false, reason: 'Front of it is blocked.' };
    }
    const g2 = blockedGrid(s, probe);
    const reach = reachable(g2, ENTRANCE.x, ENTRANCE.y);
    if (needsAccess && (g2[ay * W + ax] || !reach[ay * W + ax])) return { ok: false, reason: 'Guests could not reach it.' };
    for (const o of s.objects) {
      if (DEFS[o.type].kind === 'decor') continue;
      const a = accessOf(o);
      if (g2[a.y * W + a.x] || !reach[a.y * W + a.x]) return { ok: false, reason: 'That would block another attraction.' };
    }
    return { ok: true, reason: '' };
  }

  // rot (optional): quarter turns clockwise, 0-3 (see accessOf)
  function place(s, type, x, y, rot) {
    rot = (rot | 0) & 3;
    const c = canPlace(s, type, x, y, rot ? { rot } : undefined);
    if (!c.ok) return c;
    const d = DEFS[type]; const cost = costOf(s, type), dm = dimsOf(type, rot);
    s.cash -= cost;
    const o = { id: s.nextId++, type, x, y, w: dm.w, h: dm.h, price: d.price, cond: 100, broken: false, paid: cost,
      users: [], queue: [], uses: 0, earned: 0, anim: null, lastScore: null, repairing: false };
    if (rot) o.rot = rot;
    const newKind = d.kind === 'attraction' && !count(s, type);
    o.age = 0; if (d.kind === 'attraction') o.nov = 100;
    s.objects.push(o); s._grid = null;
    if (d.kind === 'attraction') bumpBuzz(s, newKind ? 10 : 3, newKind ? 'A new ' + d.name : '');
    emit(s, { type: 'sfx', name: 'build' }); emit(s, { type: 'cash', x: x + dm.w / 2, y: y + dm.h / 2, amount: -cost });
    if (type === 'prizecounter') starterPrizes(s);
    if (type === 'theater') cin(s); // the first theater: two starter films and the distributor's first call (Dec 9 2026)
    if (attractionTypes(s).size >= 3) unlock(s, 'VARIETY');
    return { ok: true, id: o.id };
  }

  function sell(s, id) {
    const i = s.objects.findIndex(o => o.id === id);
    if (i < 0) return false;
    const o = s.objects[i];
    for (const gid of o.users.concat(o.queue)) { const g = s.guests.find(q => q.id === gid); if (g) { g.state = 'choose'; g.target = null; g.path = []; } }
    for (const g of s.guests) if (g.target === id && g.state === 'walk') { g.state = 'choose'; g.target = null; g.path = []; }
    for (const st of s.staff) if (st.target === id) { st.target = null; st.path = []; st.state = 'idle'; }
    s.cash += Math.floor((o.paid || DEFS[o.type].cost) * 0.5);
    s.objects.splice(i, 1); s._grid = null;
    return true;
  }

  // Can the placed object `id` be relocated so its top-left corner is (x, y)? Free of charge. rot: the new facing (default:
  // keep the one it has).
  function canMove(s, id, x, y, rot) {
    const i = s.objects.findIndex(o => o.id === id);
    if (i < 0) return { ok: false, reason: 'Nothing to move.' };
    const o = s.objects[i];
    s.objects.splice(i, 1); s._grid = null; // judge the new spot as if it were not here
    let r;
    try { r = canPlace(s, o.type, x, y, { free: true, rot: rot === undefined ? rotOf(o) : rot }); }
    finally { s.objects.splice(i, 0, o); s._grid = null; }
    return r;
  }
  function move(s, id, x, y, rot) {
    const r = canMove(s, id, x, y, rot);
    if (!r.ok) return r;
    const o = s.objects.find(q => q.id === id);
    if (rot !== undefined && ((rot | 0) & 3) !== rotOf(o)) { const nr = (rot | 0) & 3, dm = dimsOf(o.type, nr); o.w = dm.w; o.h = dm.h; if (nr) o.rot = nr; else delete o.rot; }
    for (const g of s.guests) {
      if (g.target === id && (g.state === 'walk' || g.state === 'queue' || g.state === 'using')) { g.state = 'choose'; g.target = null; g.path = []; }
    }
    for (const st of s.staff) if (st.target === id) { st.target = null; st.path = []; st.state = 'idle'; }
    o.users = []; o.queue = []; o.anim = null; o.repairing = false;
    o.x = x; o.y = y; s._grid = null;
    emit(s, { type: 'sfx', name: 'build' });
    return { ok: true };
  }

  // Turn a placed item a quarter turn clockwise where it stands (Dec 7 2026). It turns about its middle; if that does not
  // fit, the nearest spot (up to 2 tiles away) where the turned item fits. Free, like Move.
  function rotateObj(s, id, dir) {
    const o = s.objects.find(q => q.id === id); if (!o) return { ok: false, reason: 'Nothing to turn.' };
    const nr = (rotOf(o) + (dir === -1 ? 3 : 1)) & 3, dm = dimsOf(o.type, nr);
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, bx = Math.round(cx - dm.w / 2), by = Math.round(cy - dm.h / 2);
    let first = null;
    for (let r = 0; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = canMove(s, id, bx + dx, by + dy, nr); if (c.ok) return move(s, id, bx + dx, by + dy, nr);
      if (!first) first = c;
    }
    return { ok: false, reason: 'No room to turn it here (' + ((first && first.reason) || 'blocked').replace(/\.$/, '').toLowerCase() + '). Move it first.' };
  }

  const plotCost = (s, i) => Math.round((PLOTS[i] ? PLOTS[i].cost : 0) * (s.sit && s.sit.id === 'nightowl' ? SIT_TUNE.nightLand : 1)); // the night owl's landlord (Dec 11 2026)
  function buyPlot(s) {
    const next = PLOTS[s.plot + 1];
    if (!next) return { ok: false, reason: 'Fully expanded.' };
    const pc = plotCost(s, s.plot + 1); if (s.cash < pc) return { ok: false, reason: 'Need $' + pc + '.' };
    s.cash -= pc; s.plot++; s._grid = null; unlock(s, 'EXPANDER'); bumpBuzz(s, 12, 'More floor to explore');
    pa(s, 'Construction complete! The building has grown. So has the mortgage.');
    return { ok: true };
  }
  function setPrice(s, id, price) {
    const o = s.objects.find(q => q.id === id); if (!o) return;
    price = Math.round(+price); if (!Number.isFinite(price)) return; // robustness: NaN/undefined from UI must never reach state
    o.price = clamp(price, 0, 40);
  }
  function repairManual(s, id) {
    const o = s.objects.find(q => q.id === id); if (!o || DEFS[o.type].kind === 'decor') return { ok: false };
    if (o.closed) return { ok: false, reason: 'It was left too long and is closed: restore it ($' + restoreCost(o) + ').' };
    const rc = repCost(o); if (s.cash < rc) return { ok: false, reason: 'Need $' + rc + '.' }; // a boarded-up lane costs more (starting situations, Dec 11 2026)
    s.cash -= rc; s.stats.dayProfit -= rc; o.cond = maxCond(o); o.broken = false; o.pins = 0; o.neglect = 0; if (o.derelict) delete o.derelict; emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h / 2, amount: -rc }); return { ok: true };
  }
  const TRAITS = { speedy: 'Speedy', sloppy: 'Sloppy', frugal: 'Frugal', steady: 'Steady', charming: 'Charming' };
  const TRAIT_BLURB = { speedy: 'Works 25% faster', sloppy: 'Works 20% slower, repairs only to 85%', frugal: 'Asks 15% less pay', steady: 'Morale rarely drops', charming: 'Cheers up guests nearby' };
  const staffWage = (type, skill, trait) => Math.max(15, Math.round(STAFF_DEFS[type].wage * (0.75 + 0.2 * skill) * (trait === 'frugal' ? 0.85 : 1)));
  function makeCandidate(s, type) {
    if (type === 'scheduler') { const k = (s.nextId || 1) + ((s.cands && s.cands.scheduler) || []).length * 7, h = (n) => mhash(s, 900 + k * 13 + n), sk = 1 + Math.floor(h(1) * 3), tk = [null, 'steady', 'frugal', null][Math.floor(h(2) * 4)]; // no draw from the game's generator (a later unlock must not reshuffle every game)
      return { name: NAMES_A[Math.floor(h(3) * NAMES_A.length)] + ' ' + NAMES_B[Math.floor(h(4) * NAMES_B.length)], skill: sk, trait: tk, wage: staffWage(type, sk, tk) }; }
    const top = 3 + (s.stars >= 3 ? 1 : 0) + (s.stars >= 5 ? 1 : 0);
    const skill = 1 + Math.floor(rand(s) * rand(s) * top + rand(s) * 0.6 * top / 2);
    const sk = clamp(skill, 1, top), tk = pick(s, ['speedy', 'sloppy', 'frugal', 'steady', 'charming', null, null]);
    const name = pick(s, NAMES_A) + ' ' + pick(s, NAMES_B);
    return { name, skill: sk, trait: tk, wage: staffWage(type, sk, tk), hours: wantFor(type + ':' + name + ':' + (s.seed | 0) + ':' + (s.nextId | 0) + ':' + s.day) };
  }
  // the hours a worker wants a week (Dec 9 2026): from a hash of who they are, never from the game's dice (so every
  // game plays the same as before up to the hire)
  function strHash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function wantFor(key) { const a = strHash(key), b = strHash(key + '#h'), r = a < HOURS.mix[0] ? HOURS.part : a < HOURS.mix[1] ? HOURS.full : HOURS.more; return r[0] + Math.floor(b * (r[1] - r[0] + 1)); }
  const wantKind = (h) => (h <= HOURS.part[1] ? 'part-time' : h > HOURS.otOver ? 'wants overtime' : 'full-time');
  function refreshCandidates(s, force) {
    s.cands = s.cands || {};
    for (const type of Object.keys(STAFF_DEFS)) {
      const SD = STAFF_DEFS[type]; if (SD.own && !(s.stars >= SD.unlock && (!SD.needs || count(s, SD.needs) > 0))) { if (s.cands[type]) delete s.cands[type]; continue; } // a Rink Guard only once there is a rink to guard
      const list = s.cands[type] = force ? [] : (s.cands[type] || []);
      while (list.length < 3) {
        if (!STAFF_DEFS[type].own) { list.push(makeCandidate(s, type)); continue; }
        // a job added later (the Rink Guard, Dec 9 2026) draws its candidates from its own seed, so the game's dice (and every
        // game, save and golden replay from before) roll exactly as they did
        const keep = s.rngState; s.rngState = (strHash('cand:' + type + ':' + (s.seed | 0) + ':' + s.day + ':' + list.length + ':' + (s.nextId | 0)) * 4294967296) | 0;
        try { list.push(makeCandidate(s, type)); } finally { s.rngState = keep; }
      }
    }
  }
  function hire(s, type, idx, shift) {
    const d = STAFF_DEFS[type]; if (!d) return { ok: false };
    if (shift !== undefined && !SHIFTS[shift]) return { ok: false, reason: 'Pick a shift: morning, evening or double.' };
    if (s.stars < d.unlock) return { ok: false, reason: 'Locked. Earn more stars.' };
    if (d.needs && !count(s, d.needs)) return { ok: false, reason: 'Build a ' + DEFS[d.needs].name + ' first.' }; // the Rink Guard (Dec 9 2026)
    if (d.own && !(s.cands && s.cands[type])) refreshCandidates(s);
    if (type === 'clerk' && !clerkUnlocked(s)) return { ok: false, reason: 'Desk Clerks are hiring from day ' + DESK.clerkDay + ' (or after ' + DESK.clerkCheckins + ' check-ins).' };
    if (type === 'scheduler' && s.day < CAL.schedDay) return { ok: false, reason: 'A Scheduler is hiring from day ' + CAL.schedDay + '.' };
    if (type === 'scheduler' && s.staff.some(q => q.type === 'scheduler')) return { ok: false, reason: 'One Scheduler is enough.' };
    if (s.staff.filter(q => q.type === type).length >= 4) return { ok: false, reason: 'Max 4 of each.' };
    refreshCandidates(s);
    const list = s.cands[type], c = list[idx === undefined ? 0 : idx]; if (!c) return { ok: false, reason: 'Candidate gone.' };
    list.splice(list.indexOf(c), 1); refreshCandidates(s);
    const st = { id: s.nextId++, type, name: c.name, skill: c.skill, trait: c.trait, xp: 0, mood: 70, x: ENTRANCE.x, y: ENTRANCE.y - 1, path: [], target: null, timer: 0, state: 'idle', wage: c.wage };
    const sh = OFFICE[type] ? 'all' : (shift || STAFF_LIFE.defShift);
    Object.assign(st, { shift: sh, daysOff: OFFICE[type] ? [] : pickDaysOff(s, type, sh), stress: 10, warned: false, off: '', brk: null, brkDue: 0, dutyT: 0, grit: Math.round((0.8 + 0.4 * ((st.id * 0.6180339887) % 1)) * 100) / 100 });
    if (!OFFICE[type]) st.hoursWant = c.hours > 0 ? c.hours : wantFor(type + ':' + c.name + ':' + st.id); // the hours a week they want (Dec 9 2026); office staff keep office hours
    st.rota = rotaMask(sh, st.daysOff); st.rotaDay = s.day; st.lock = 0; st.ex = []; st.reqNext = s.day + 2 + st.id % 3; st.brkDue = STAFF_LIFE.breakEvery[0] + (st.id * 7) % (STAFF_LIFE.breakEvery[1] - STAFF_LIFE.breakEvery[0]);
    const vi = (s.vacant || []).findIndex(v => v.type === type); if (vi >= 0) s.vacant.splice(vi, 1); // the hole is filled
    s.staff.push(st); if (type === 'scheduler' || (hasScheduler(s) && !OFFICE[type])) planWeek(s);
    if (!onShiftNow(s, st)) { st.off = dayBits(s, st, s.day) ? 'shift' : 'dayoff'; st.state = 'off'; }
    return { ok: true, id: st.id };
  }
  function fire(s, id) { const i = s.staff.findIndex(q => q.id === id); if (i >= 0) { dropWork(s, s.staff[i]); orphanJobs(s, s.staff[i], 'was let go'); s.staff.splice(i, 1); } }

  // ---- shifts, breaks, stress and quitting (Dec 7 2026). Wages stay per day; the rota decides when a worker is in.
  const PM_ONLY = { bartender: true }; // the Lounge opens at 5 PM (Dec 10 2026): an empty bar in the morning is not a hole
  const OFFICE = { lawyer: true, booker: true, scheduler: true }; // office jobs (the fine print, the phone) keep office hours: no shifts or breaks, no stress (FLAG)
  const dowOf = (s, day) => (((day === undefined ? s.day : day) - 1) % 7 + 7) % 7;
  function rotaMask(shift, daysOff) { let m = 0; for (let d = 0; d < 7; d++) { if ((daysOff || []).includes(d)) continue; if (shift === 'am' || shift === 'all') m |= 1 << (d * 2); if (shift === 'pm' || shift === 'all') m |= 1 << (d * 2 + 1); } return m; }
  // two days off in a row, on the days the same job is best covered by others on the same shift (so days off are staggered)
  function pickDaysOff(s, type, shift) {
    const mates = s.staff.filter(q => q.type === type && q.rota !== undefined); let best = 0, bv = 1e9;
    for (let k = 0; k < 7; k++) { const d0 = (dowOf(s) + 2 + k) % 7, d1 = (d0 + 1) % 7; let v = 0;
      for (const q of mates) for (const d of [d0, d1]) { const h = q.rota >> (d * 2) & 3; v += ((shift === 'am' ? h & 1 : shift === 'pm' ? h & 2 : h) ? -2 : 2) + (h ? -1 : 1); } // off on days the others work (the same shift most of all)
      if (v < bv) { bv = v; best = d0; } }
    return [best, (best + 1) % 7];
  }
  const halfNow = (s) => s.dayTime / DAY_LENGTH;
  function onRota(st, dow, half) { return st.rota === undefined ? true : !!(st.rota >> (dow * 2 + half) & 1); }
  function onShiftNow(s, st) { const t = halfNow(s), b = dayBits(s, st, s.day); if (t >= 1 && s.late && lateTonight(s)) return lateCrewOn(s, st); /* past 10 PM on a late night: the late crew only */ return (!!(b & 1) && t < SHIFTS.am.to) || (!!(b & 2) && t >= SHIFTS.pm.from); }
  // a worker's two halves on one date (bit 0 morning, bit 1 evening): the weekly rota with that date's one-off changes
  function dayBits(s, st, day) {
    if (st.rota === undefined) return 3;
    let h = st.rota >> (dowOf(s, day) * 2) & 3;
    for (const e of (st.ex || [])) if (e.day === day) { const m = e.half === 2 ? 3 : 1 << e.half; h = e.on ? (h | m) : (h & ~m); }
    return h;
  }
  const worksOn = (s, st, day, half) => !!(dayBits(s, st, day) >> half & 1);
  const onDuty = (st) => !st.off;
  const dutyStaff = (s, type) => s.staff.filter(q => !q.off && (!type || q.type === type));
  function setShift(s, id, shift) {
    const st = s.staff.find(q => q.id === id); if (!st || !SHIFTS[shift]) return { ok: false, reason: 'Pick morning, evening or double.' };
    st.shift = shift; const was = st.rota; st.rota = rotaMask(shift, st.daysOff || []); if (st.rota !== was) st.rotaDay = s.day; return { ok: true };
  }
  function setDaysOff(s, id, d0) { // two days in a row from d0 (0 = Monday); the weekly calendar will set any cell later
    const st = s.staff.find(q => q.id === id); if (!st || !(d0 >= 0 && d0 < 7)) return { ok: false };
    st.daysOff = [d0 | 0, ((d0 | 0) + 1) % 7]; const was = st.rota; st.rota = rotaMask(st.shift || 'all', st.daysOff); if (st.rota !== was) st.rotaDay = s.day; return { ok: true };
  }
  function dropWork(s, st) { // a worker leaving the floor puts down what he was doing
    if (st.target) { const o = s.objects.find(q => q.id === st.target); if (o && st.type === 'handyman') o.repairing = s.staff.some(q => q !== st && q.target === o.id); }
    if (st.order) { s.orders = s.orders || []; s.orders.unshift(st.order); }
    st.order = null; st.leg = null; st.target = null; st.litterRef = null; st.path = []; st.timer = 0; if (st.type === 'clerk') st.desk = 0;
    if (st.job) st.job = 0; // an assigned job in hand goes back on his list (Dec 9 2026): he starts it again when he is back
  }
  function staffRoom(s) { return s.objects.find(o => o.type === 'staffroom') || null; }
  const roleName = (type) => STAFF_DEFS[type].name;
  function postAt(s, st) { // where a worker's post is (for "Show me")
    if (st.type === 'clerk') { const d = s.objects.find(o => o.type === 'desk'); if (d) return frontOf(d); }
    return { x: Math.round(st.x * 10) / 10, y: Math.round(st.y * 10) / 10 };
  }
  // send a worker on a break now (the player can, at a calm moment): the post is empty while he is away
  function sendBreak(s, id, kind) {
    const st = s.staff.find(q => q.id === id); if (!st) return { ok: false };
    if (OFFICE[st.type]) return { ok: false, reason: 'Office staff take their own breaks.' };
    if (st.off) return { ok: false, reason: st.off === 'break' ? st.name + ' is already on a break.' : st.name + ' is not on shift now.' };
    startBreak(s, st, kind || 'rest', true); return { ok: true };
  }
  // send a worker home early (Andy, Dec 7 2026: "good managers can figure out how to destress (send people home, pay
  // raises, etc)"): the shift ends now, he is paid for the half-day he started, stress drops more than a break, and
  // the post stays empty for the rest of his shift (a Double: the rest of the day)
  function sendHome(s, id) {
    const st = s.staff.find(q => q.id === id); if (!st) return { ok: false };
    if (OFFICE[st.type]) return { ok: false, reason: 'Office staff keep office hours.' };
    if (st.off === 'shift' || st.off === 'dayoff') return { ok: false, reason: st.sentHome === s.day ? st.name + ' has already gone home.' : st.name + ' is not on shift now.' };
    dropWork(s, st); st.brk = null; st.sentHome = s.day; st.homeHalf = halfNow(s) < SHIFTS.pm.from ? 0 : 1;
    st.stress = clamp((st.stress || 0) - STAFF_LIFE.home, 0, 100); if (st.warned && st.stress < STAFF_LIFE.calm) st.warned = false;
    st.off = 'shift'; st.state = 'off'; startPath(s, st, ENTRANCE.x, ENTRANCE.y - 1);
    return { ok: true };
  }
  const sentHomeToday = (s, st) => st.sentHome === s.day;
  // who Coach Spare (and the scripted player) would send home: someone near the warning level, on the floor, while the
  // alley is quiet (no line at the desk or at any attraction). FLAG: STAFF_LIFE.homeHint stress, from the warning level down.
  function sendHomeHint(s) {
    if (s.objects.some(o => o.type === 'desk' && deskLine(s, o.id).length > 1)) return null;
    if (s.objects.some(o => DEFS[o.type].kind === 'attraction' && o.queue && o.queue.length >= 2)) return null;
    return s.staff.filter(q => !q.off && !OFFICE[q.type] && q.rota !== undefined && (q.stress || 0) >= STAFF_LIFE.homeHint && !(q.type === 'server' && q.order)).sort((a, b) => b.stress - a.stress)[0] || null;
  }
  function startBreak(s, st, kind, given) {
    dropWork(s, st); st.off = 'break'; st.state = 'off'; st.brk = { kind, left: STAFF_LIFE.breakLen[kind] || 8, given: !!given };
    st.brkDue = rr(s, STAFF_LIFE.breakEvery[0], STAFF_LIFE.breakEvery[1]);
    const room = staffRoom(s), a = room ? accessOf(room) : { x: ENTRANCE.x, y: ENTRANCE.y - 1 };
    startPath(s, st, a.x, a.y);
    // a break that leaves a post empty is loud (the desk line waits for you, theft goes up...)
    if (!dutyStaff(s, st.type).length) {
      s.brkSaid = s.brkSaid || {};
      if (!(s.brkSaid[st.type] > s.time - 30)) { s.brkSaid[st.type] = s.time; const p = postAt(s, st);
        trouble(s, 'onbreak', st.name + ' the ' + roleName(st.type) + ' is on a ' + (kind === 'meal' ? 'meal' : kind === 'restroom' ? 'restroom' : 'rest') + ' break (' + st.brk.left + ' s). ' + POST_EMPTY[st.type], p.x, p.y, 'staff'); }
    }
  }
  const POST_EMPTY = { clerk: 'Nobody is at the desk: check parties in yourself.', security: 'Nobody is watching: theft goes up.', handyman: 'Repairs wait until they are back.', janitor: 'The mess piles up meanwhile.',
    server: 'Table orders wait.', shoecleaner: 'Dirty shoes pile up.', mascot: 'Sir Strikealot is off the floor.', ballrunner: 'Balls come back slowly.', rinkguard: 'Skaters who fall get up on their own (and grumble).', projectionist: 'Films can stop mid-show.', usher: 'The theater stays messy between shows.', concession: 'The popcorn machine is not restocked.', lawyer: 'The fine print waits.', booker: 'The phone rings out.' };
  function quitStaff(s, st, why) {
    const i = s.staff.indexOf(st); if (i < 0) return; const p = postAt(s, st);
    dropWork(s, st); orphanJobs(s, st, 'quit'); s.staff.splice(i, 1); s.vacant = s.vacant || []; s.vacant.push({ type: st.type, name: st.name, day: s.day });
    s.stats.quits = (s.stats.quits || 0) + 1; adsEvent(s, 'quit');
    trouble(s, 'quit', st.name + ' the ' + roleName(st.type) + ' quit! ' + why + ' Their post is empty until you hire someone.', p.x, p.y, 'staff');
    emit(s, { type: 'sfx', name: 'chaos' });
  }
  function closePost(s, type) { const n = (s.vacant || []).length; s.vacant = (s.vacant || []).filter(v => v.type !== type); return { ok: s.vacant.length < n }; }
  // the posts the place is set up for: every job with someone hired, or a hole left by a quit
  function posts(s) { const p = new Set(s.staff.map(q => q.type)); for (const v of (s.vacant || [])) p.add(v.type); return [...p].filter(t => !OFFICE[t]); }
  // holes today: a job with nobody on the rota for the morning or the evening (and the empty posts quits left)
  function staffHoles(s, day) {
    day = day || s.day; const d = dowOf(s, day), t = day === s.day ? halfNow(s) : 0, out = [];
    for (const type of posts(s)) {
      const mine = s.staff.filter(q => q.type === type), am = mine.some(q => worksOn(s, q, day, 0)), pm = mine.some(q => worksOn(s, q, day, 1));
      const nm = roleName(type).toLowerCase(), when = day === s.day ? '' : ' on ' + DOW[d];
      if (!am && !pm) out.push({ type, half: 'day', text: (mine.length ? 'No ' + nm + ' today' + when + ' (day off)' : 'No ' + nm + ': the post is empty') });
      else { if (!am && t < SHIFTS.am.to && !PM_ONLY[type]) out.push({ type, half: 'am', text: 'No ' + nm + ' this morning' + when });
        if (!pm) out.push({ type, half: 'pm', text: 'No ' + nm + ' this evening' + when }); }
    }
    return out;
  }
  const staffShown = (st) => !(st.off === 'shift' || st.off === 'dayoff') || !!(st.path && st.path.length); // off-shift staff have gone home
  function staffStatus(s, st) {
    if (st.off === 'break') return { k: 'break', text: '\u2615 on break', left: Math.max(0, Math.ceil((st.brk && st.brk.left) || 0)) };
    if (st.off === 'dayoff') return sickOn(st, s.day) ? { k: 'sick', text: '\u{1F912} Off sick' } : { k: 'dayoff', text: 'Day off' };
    if (st.off === 'shift') return sentHomeToday(s, st) ? { k: 'off', text: 'Sent home' } : { k: 'off', text: 'Off shift' };
    return { k: 'on', text: 'On now' };
  }
  // once a second: who is in, breaks, stress, warnings, quits and holes
  function stepStaffLife(s) {
    const L = STAFF_LIFE, gs = s.guests.filter(g => g.delay <= 0), angry = gs.length ? gs.filter(g => g.mood < 35).length / gs.length : 0;
    const room = staffRoom(s), roomB = room ? L.roomBuild : 1;
    // shift changes
    for (const st of s.staff) {
      if (st.rota === undefined) Object.assign(st, { shift: 'all', rota: 0x3fff, daysOff: [], stress: 40, warned: false, off: '', brk: null, brkDue: 20, dutyT: 0, grit: 1 }); // an old save: everyone worked every shift
      if (!(st.hoursWant > 0) && !OFFICE[st.type]) ensureWant(st); // a save from before Dec 9 2026: the hours he works now
      const want = onShiftNow(s, st) && !sentHomeToday(s, st);
      if (!want) { const why = dayBits(s, st, s.day) ? 'shift' : 'dayoff';
        if (st.off !== 'shift' && st.off !== 'dayoff') { dropWork(s, st); st.brk = null; st.off = why; st.state = 'off'; startPath(s, st, ENTRANCE.x, ENTRANCE.y - 1); }
        else st.off = why; }
      else if (want && (st.off === 'shift' || st.off === 'dayoff')) { st.off = ''; st.state = 'idle'; st.path = []; st.x = ENTRANCE.x; st.y = ENTRANCE.y - 1; }
    }
    // a new half of the day: say which jobs nobody covers
    const half = halfNow(s) < SHIFTS.pm.from ? 0 : 1, key = s.day * 2 + half;
    if (s.holeKey !== key) { s.holeKey = key;
      if (s.staff.length || (s.vacant || []).length) for (const h of staffHoles(s)) if (h.half === 'day' || h.half === (half ? 'pm' : 'am')) {
        const q = s.staff.find(x => x.type === h.type), p = q ? postAt(s, q) : { x: ENTRANCE.x, y: H - 3 };
        trouble(s, 'hole', h.text + '. ' + (POST_EMPTY[h.type] || ''), p.x, p.y, 'staff'); } }
    const missing = {}; for (const st of s.staff) if (st.off === 'break') missing[st.type] = (missing[st.type] || 0) + 1;
    for (const v of (s.vacant || [])) missing[v.type] = (missing[v.type] || 0) + 1;
    const holesNow = posts(s).filter(t => !dutyStaff(s, t).length);
    for (const st of s.staff.slice()) {
      if (OFFICE[st.type]) continue;
      if (st.off === 'break') {
        st.brk.left -= 1; st.stress = clamp(st.stress - L.breakDrop * (room ? L.roomMult : 1), 0, 100);
        if (st.brk.left <= 0) { st.off = ''; st.brk = null; st.state = 'idle'; st.path = []; }
        continue;
      }
      if (st.off) continue;
      st.dutyT = (st.dutyT || 0) + 1; st.brkDue -= 1;
      if (!st.wk || st.wk.day !== s.day) st.wk = { day: s.day, m: 0 }; st.wk.m |= (dayBits(s, st, s.day) & 1) && halfNow(s) < SHIFTS.am.to ? 1 : 2; // the halves actually worked today (paid even if the calendar changes later)
      // what weighs on this worker right now
      let load = 0;
      if (st.type === 'clerk') { const n = st.desk ? deskLine(s, st.desk).length : 0; load = Math.max(0, n - 1); }
      else if (st.type === 'handyman') load = s.objects.filter(o => o.broken && !o.closed).length;
      else if (st.type === 'janitor') load = s.litter.length / 10;
      else if (st.type === 'security') load = Math.max(0, mischief(s) - 1) * 2;
      else if (st.type === 'server') load = ((s.orders || []).length) / 2;
      else if (st.type === 'shoecleaner') { let dirty = 0; for (const b of SHOE_BUCKETS) dirty += ((s.inv.dirty || {})[b.id] || 0); load = dirty / 8; }
      const others = holesNow.filter(t => t !== st.type).length;
      const gain = L.base + (st.dutyT > L.longAfter ? L.long : 0) + L.busy * Math.min(4, load) + L.cover * Math.min(3, missing[st.type] || 0) + L.hole * Math.min(4, others) + L.angry * angry;
      st.stress = clamp(st.stress + gain * roomB * (st.grit || 1) * (st.trait === 'steady' ? 0.75 : 1), 0, 100);
      if (st.stress >= L.warn && !st.warned) { st.warned = true; const p = postAt(s, st);
        trouble(s, 'stress', st.name + ' the ' + roleName(st.type) + ' is stressed and may quit. A break, a day off, a raise or a Staff Room helps.', p.x, p.y, 'staff'); }
      if (st.warned && st.stress >= 100) { quitStaff(s, st, '"I can\'t do this any more." (walked out mid-shift)'); continue; }
      // a break when one is due, once the job in hand is done
      if (st.brkDue <= 0 && st.state !== 'work' && !(st.type === 'server' && st.order)) startBreak(s, st, st.dutyT > 40 && rand(s) < 0.5 ? 'meal' : rand(s) < 0.5 ? 'rest' : 'restroom');
    }
  }
  // closing time: quit if still at the end of the rope; then a night's sleep or a day off; some mornings start rough
  function staffNight(s) {
    const L = STAFF_LIFE, tomorrow = dowOf(s, s.day + 1);
    for (const st of s.staff.slice()) {
      if (st.rota === undefined || OFFICE[st.type]) continue;
      if (st.warned && st.stress >= L.quit) { quitStaff(s, st, '"' + (st.dutyT > L.longAfter ? 'These hours are too long.' : 'It is too much. Nobody covers anything.') + '"'); continue; }
      if (st.tiredLate) { st.stress = clamp((st.stress || 0) + st.tiredLate, 0, 100); delete st.tiredLate; } // a late night (Dec 12 2026): a tired start tomorrow
      const worked = (st.dutyT || 0) > 0;
      if (worked) st.tired = Math.min(90, (st.tired || 0) + L.tire * (staffRoom(s) ? L.roomBuild : 1) * (st.grit || 1) * (st.shift === 'all' ? 1.5 : 1));
      st.stress = clamp(Math.max(st.tired || 0, st.stress - (worked ? L.night : L.dayOff)), 0, 100);
      { const p = weekPlan(s, st), want = ensureWant(st); // hours (Dec 9 2026): overtime wears on them; too few hours, when they want more, lowers their mood
        if (worked && p.ot > 0 && p.hours > 0) st.stress = clamp(st.stress + HOURS.otStress * p.ot * dayHours(dayBits(s, st, s.day)) / p.hours, 0, 100);
        if (want && p.hours < want - HOURS.near) st.mood = clamp((st.mood === undefined ? 70 : st.mood) - HOURS.underMood, 0, 100); }
      if (st.warned && st.stress < L.calm) { st.warned = false; emit(s, { type: 'toast', text: st.name + ' the ' + roleName(st.type) + ' feels better.' }); }
      if (dayBits(s, st, s.day + 1) && rand(s) < L.rough[0]) st.stress = clamp(st.stress + L.rough[1], 0, 100);
      calNight(s, st);
      st.dutyT = 0;
    }
  }

  // ---- the weekly staff calendar, requests, sick days and the Scheduler (Andy, Dec 7 2026; plan item 4, second step)
  const hasScheduler = (s) => s.staff.some(q => q.type === 'scheduler');
  const calStaff = (s) => s.staff.filter(q => !OFFICE[q.type] && q.rota !== undefined);
  const halvesOf = (r) => { let n = 0; for (let i = 0; i < 14; i++) if (r >> i & 1) n++; return n; };
  const doublesOf = (r) => { let n = 0; for (let d = 0; d < 7; d++) if ((r >> (d * 2) & 3) === 3) n++; return n; };
  const daysWorked = (r) => { let n = 0; for (let d = 0; d < 7; d++) if (r >> (d * 2) & 3) n++; return n; };
  // st.shift and st.daysOff follow the calendar (a Double once 3+ days are doubles)
  function syncShift(st) {
    const r = st.rota; let am = 0, pm = 0; const off = [];
    for (let d = 0; d < 7; d++) { const h = r >> (d * 2) & 3; if (h & 1) am++; if (h & 2) pm++; if (!h) off.push(d); }
    st.shift = doublesOf(r) >= 3 ? 'all' : !am && pm ? 'pm' : !pm ? 'am' : am >= pm ? 'am' : 'pm'; st.daysOff = off;
  }
  function setRota(s, st, r) { r &= 0x3fff; if (st.rota !== r) { st.rota = r; st.rotaDay = s.day; } syncShift(st); }
  const sickOn = (st, day) => (st.ex || []).some(e => e.day === day && e.why === 'sick');
  // tap a cell: the date's half on or off. It sets that weekday in the repeating week (and clears a one-off change on
  // that date); the cell is "set by you", so the Scheduler leaves it alone.
  function setCell(s, id, day, half, on) {
    const st = s.staff.find(q => q.id === id); if (!st || OFFICE[st.type] || st.rota === undefined || !(half === 0 || half === 1)) return { ok: false };
    if (day < s.day || day > s.day + 13) return { ok: false, reason: 'That day is not on the calendar.' };
    if (sickOn(st, day)) return { ok: false, reason: st.name + ' is off sick that day. Call someone else in.' };
    if (on === undefined) on = !worksOn(s, st, day, half);
    const bit = 1 << (dowOf(s, day) * 2 + half);
    st.ex = (st.ex || []).flatMap(e => { if (e.day !== day) return [e]; if (e.half === half) return []; if (e.half === 2) return [Object.assign({}, e, { half: 1 - half })]; return [e]; });
    setRota(s, st, on ? st.rota | bit : st.rota & ~bit); st.lock = (st.lock || 0) | bit;
    return { ok: true, on };
  }
  // a week that would put someone past 40 hours is overtime: not without asking him (Dec 9 2026). force: he said yes.
  const otFrom = (s, st, r) => { const was = st.rota, h0 = weekPlan(s, st); st.rota = r; const h1 = weekPlan(s, st); st.rota = was; return h1.ot > h0.ot ? { id: st.id, name: st.name, hours: h1.hours, ot: h1.ot } : null; };
  function copyRota(s, fromId, toId, force) {
    const a = s.staff.find(q => q.id === fromId), b = s.staff.find(q => q.id === toId);
    if (!a || !b || a === b || OFFICE[a.type] || OFFICE[b.type] || a.rota === undefined || b.rota === undefined) return { ok: false, reason: 'Pick two different floor staff.' };
    const ot = !force && otFrom(s, b, a.rota); if (ot) return { ok: false, ot: Object.assign(ot, { copy: a.id }), reason: 'That week is ' + ot.hours + ' h for ' + b.name.split(' ')[0] + ': ' + ot.ot + ' h of overtime. Ask first.' };
    setRota(s, b, a.rota); b.lock = 0x3fff; return { ok: true };
  }
  function swapRota(s, idA, idB, force) {
    const a = s.staff.find(q => q.id === idA), b = s.staff.find(q => q.id === idB);
    if (!a || !b || a === b || OFFICE[a.type] || OFFICE[b.type] || a.rota === undefined || b.rota === undefined) return { ok: false, reason: 'Pick two different floor staff.' };
    const ot = !force && (otFrom(s, b, a.rota) || otFrom(s, a, b.rota)); if (ot) return { ok: false, ot: Object.assign(ot, { swap: ot.id === b.id ? a.id : b.id }), reason: 'The swap gives ' + ot.name.split(' ')[0] + ' ' + ot.hours + ' h: ' + ot.ot + ' h of overtime. Ask first.' };
    const ra = a.rota, la = a.lock || 0; setRota(s, a, b.rota); a.lock = b.lock || 0; setRota(s, b, ra); b.lock = la; return { ok: true };
  }
  // how many of each job work a date's half (one-off changes included); a hole is a post with 0
  function cover(s, day, half, type) { let n = 0; for (const q of s.staff) if (q.type === type && worksOn(s, q, day, half)) n++; return n; }
  function calHoles(s, days) {
    const out = []; days = days || 7;
    for (let d = s.day; d < s.day + days; d++) for (let h = 0; h < 2; h++) {
      if (d === s.day && h === 0 && halfNow(s) >= SHIFTS.am.to) continue; // this morning is over
      for (const type of posts(s)) if (!cover(s, d, h, type) && !(h === 0 && PM_ONLY[type])) out.push({ day: d, dow: dowOf(s, d), half: h, type });
    }
    return out;
  }
  // ---- staff hours and overtime (Dec 9 2026; see HOURS)
  const dayHours = (b) => (b & 3) === 3 ? HOURS.double : (b & 3) ? HOURS.half : 0;
  const r1 = (x) => Math.round(x * 10) / 10;
  function rotaHours(r) { let n = 0; for (let d = 0; d < 7; d++) n += dayHours(r >> (d * 2)); return n; }
  // a worker with no wanted hours yet (a save from before Dec 9 2026): what he works now, so his calendar starts on target
  function ensureWant(st) {
    if (!st || OFFICE[st.type] || (st.hoursWant > 0)) return st && st.hoursWant;
    st.hoursWant = st.rota === undefined ? HOURS.otOver : clamp(Math.round(rotaHours(st.rota)), HOURS.part[0], HOURS.otOver);
    return st.hoursWant;
  }
  // the calendar's 7 days for one worker: hours, overtime hours, and the halves that run past 40 (in calendar order)
  function weekPlan(s, st, from, noCalls) { // noCalls: leave out called-in shifts (already paid CAL.callPay times)
    from = from === undefined ? s.day : from; let sum = 0; const cells = [];
    if (!st || OFFICE[st.type] || st.rota === undefined) return { hours: 0, ot: 0, cells };
    for (let d = from; d < from + 7; d++) { let b = dayBits(s, st, d); if (noCalls) for (const e of (st.ex || [])) if (e.day === d && e.on && e.why === 'call') b &= ~(e.half === 2 ? 3 : 1 << e.half);
      for (let h = 0; h < 2; h++) { if (!(b >> h & 1)) continue; const add = h === 1 && (b & 1) ? HOURS.double - HOURS.half : HOURS.half, before = sum; sum += add;
        if (sum > HOURS.otOver + 1e-9) cells.push({ day: d, half: h, hrs: r1(Math.min(add, sum - Math.max(before, HOURS.otOver))) }); } }
    return { hours: r1(sum), ot: r1(Math.max(0, sum - HOURS.otOver)), cells };
  }
  // hours for the screens: { want, hours, ot, diff, k: ok | under | over, kind, cells, text }
  function hoursInfo(s, st) {
    if (!st || OFFICE[st.type] || st.rota === undefined) return null;
    const want = ensureWant(st), p = weekPlan(s, st), diff = r1(p.hours - want);
    const k = diff > HOURS.near ? 'over' : diff < -HOURS.near ? 'under' : 'ok';
    return { want, hours: p.hours, ot: p.ot, diff, k, kind: wantKind(want), cells: p.cells, text: p.hours + ' / ' + want + ' h' + (p.ot ? ' · ' + p.ot + ' h OT' : '') };
  }
  const hourPay = (s, st) => st.wage * STAFF_LIFE.perShift / HOURS.half * ((s.mods && s.mods.wage) || 1);
  // what one more half-shift on a date would do to a worker's week: { add (hours), hours, ot (the overtime it adds), cost }
  function addShiftCost(s, st, day, half) {
    const b = dayBits(s, st, day), p = weekPlan(s, st), add = dayHours(b | (1 << half)) - dayHours(b), hours = r1(p.hours + add), ot = r1(Math.max(0, hours - HOURS.otOver) - p.ot);
    return { add, hours, ot, cost: Math.round(st.wage * STAFF_LIFE.perShift * ((s.mods && s.mods.wage) || 1) + hourPay(s, st) * (HOURS.otPay - 1) * ot) };
  }
  // would this worker say yes to overtime? Deterministic (never a draw from the game's dice): the same ask on the same day
  // gets the same answer. More likely no when stressed, unhappy, already at the hours he wants, or on his day off;
  // more likely yes when he wants more hours than 40.
  function otWilling(s, st, day, half) {
    if (!st || OFFICE[st.type]) return { yes: false, why: 'office' };
    const want = ensureWant(st), p = weekPlan(s, st), str = st.stress || 0, mood = st.mood === undefined ? 70 : st.mood, off = day !== undefined && !dayBits(s, st, day);
    if (str >= STAFF_LIFE.warn || st.warned) return { yes: false, why: 'stress' };
    const no = clamp(0.12 + Math.max(0, str - 25) / 80 + Math.max(0, 60 - mood) / 100 + (want > HOURS.otOver ? -0.3 : 0) + (p.hours >= want ? 0.15 : 0) + (off ? 0.15 : 0), 0.03, 0.92);
    const roll = mhash(s, 7300 + st.id * 29 + ((day || 0) % 97) * 3 + (half || 0));
    return roll < no ? { yes: false, why: str >= 45 ? 'stress' : off ? 'dayoff' : p.hours >= want ? 'enough' : 'plans' } : { yes: true, why: want > HOURS.otOver ? 'money' : 'ok' };
  }
  const OT_SAY = { yes: { money: 'Yes please, I could use the money.', ok: 'Okay, just this once.' },
    no: { stress: "Sorry, I'm worn out. I can't.", dayoff: "That's my day off. I have plans.", enough: 'I already work all the hours I want.', plans: "Sorry, I can't make it that day.", office: 'Office staff keep office hours.' } };
  // the best person to ask for overtime to cover one hole on one date (null: nobody on that job could)
  function otOffer(s, day, half, type) {
    if (cover(s, day, half, type)) return null; let best = null, bv = 1e9;
    for (const q of s.staff) {
      if (q.type !== type || OFFICE[q.type] || q.rota === undefined || worksOn(s, q, day, half) || sickOn(q, day) || (q.ex || []).some(e => e.day === day && !e.on)) continue;
      if (q.otNo === s.day) continue; // he said no today already
      const c = addShiftCost(s, q, day, half); if (c.ot <= 0) continue; // no overtime: Fill does it without asking
      const v = (q.stress || 0) + c.ot * 2 - (ensureWant(q) > HOURS.otOver ? 30 : 0) + q.id * 1e-4;
      if (v < bv) { bv = v; best = { id: q.id, name: q.name, type, day, half, hours: c.hours, ot: c.ot, cost: c.cost }; }
    }
    return best;
  }
  // the first hole on the calendar that only overtime would cover, with who to ask
  function otAskFirst(s) { for (const h of calHoles(s)) { const o = otOffer(s, h.day, h.half, h.type); if (o) return o; } return null; }
  // ask a worker to work overtime: a shift on one date ({ day, half }, a one-off "this date only" change), or another
  // worker's week ({ copy: fromId }), or a swap ({ swap: otherId }). He may say no. { ok, yes, text, name }
  function askOvertime(s, id, what) {
    const st = s.staff.find(q => q.id === id); what = what || {};
    if (!st || OFFICE[st.type] || st.rota === undefined) return { ok: false, reason: 'Pick someone from the floor staff.' };
    const first = st.name.split(' ')[0], day = what.day === undefined ? s.day : what.day;
    if (what.day !== undefined && worksOn(s, st, what.day, what.half)) return { ok: false, reason: first + ' already works then.' };
    const w = otWilling(s, st, day, what.half || 0); s.stats.ot = s.stats.ot || { yes: 0, no: 0 };
    if (!w.yes) { st.otNo = s.day; s.stats.ot.no++; const text = first + ': "' + OT_SAY.no[w.why] + '"'; emit(s, { type: 'toast', text: text + ' (said no to overtime)' }); return { ok: true, yes: false, why: w.why, name: st.name, text }; }
    if (what.copy !== undefined) { const r = copyRota(s, what.copy, id, true); if (!r.ok) return r; }
    else if (what.swap !== undefined) { const r = swapRota(s, what.swap, id, true); if (!r.ok) return r; }
    else { if (!(what.half === 0 || what.half === 1) || what.day < s.day || what.day > s.day + 13) return { ok: false, reason: 'Pick a shift on the calendar.' };
      st.ex = (st.ex || []).filter(e => !(e.day === what.day && e.half === what.half)); st.ex.push({ day: what.day, half: what.half, on: true, why: 'ot' }); }
    st.stress = clamp((st.stress || 0) + HOURS.otAsk, 0, 100); s.stats.ot.yes++;
    const text = first + ': "' + OT_SAY.yes[w.why] + '"';
    emit(s, { type: 'toast', text: text + ' (overtime: 1.5x pay, a little more stress)' });
    return { ok: true, yes: true, name: st.name, text };
  }
  // fill the week's holes from the same job: the person with the fewest shifts, avoiding doubles, never past a limit,
  // always leaving a day off, never in a cell the player switched off himself. Returns { filled, left }.
  function fillHoles(s, opt) {
    opt = opt || {}; const max = opt.max || CAL.fillMax, dbl = opt.doubles === undefined ? 7 : opt.doubles; let filled = 0, left = 0; const touched = new Set(), keep = opt.dry ? s.staff.map(q => q.rota) : null;
    for (const type of posts(s)) {
      const mine = s.staff.filter(q => q.type === type && !OFFICE[q.type] && q.rota !== undefined);
      for (let d = 0; d < 7; d++) for (let h = 0; h < 2; h++) {
        const bit = 1 << (d * 2 + h); if (mine.some(q => q.rota & bit) || (h === 0 && PM_ONLY[type])) continue;
        let best = null, bv = 1e9;
        for (const q of mine) {
          if ((q.lock || 0) & bit) continue;
          if (halvesOf(q.rota) >= max) continue;
          const other = q.rota & (1 << (d * 2 + 1 - h)); if (other && doublesOf(q.rota) >= dbl) continue;
          if (!(q.rota >> (d * 2) & 3) && 7 - daysWorked(q.rota) <= 1) continue; // keep a day off
          const hrs = rotaHours(q.rota | bit); if (hrs > HOURS.otOver) continue; // never overtime without asking (Dec 9 2026)
          const v = (other ? 1000 : 0) + (hrs > ensureWant(q) + HOURS.near ? 500 : 0) + halvesOf(q.rota) * 10 + (opt.sched ? 0 : (q.stress || 0) / 20) + q.id * 1e-4; // more than he wants only when nobody else can
          if (v < bv) { bv = v; best = q; }
        }
        if (best) { best.rota |= bit; touched.add(best); filled++; } else left++;
      }
    }
    if (keep) { s.staff.forEach((q, i) => { q.rota = keep[i]; }); return { filled, left }; }
    for (const q of touched) { q.rotaDay = s.day; syncShift(q); }
    return { filled, left: calHoles(s).length, weekLeft: left, ot: opt.noAsk ? null : otAskFirst(s) }; // ot: who to ask to cover a hole left with overtime (Dec 9 2026). left: the holes the calendar shows (next 7 days, by date), so every message counts the same holes (Dec 8 2026, Andy: "the scheduler often said there were holes, but it wasn't always clear on the schedule when they were")
  }
  // one hole on one date (the calendar's Fill button on a red cell): the least busy person on that job who can take it
  function fillHole(s, day, half, type) {
    if (!(half === 0 || half === 1) || !STAFF_DEFS[type]) return { ok: false, reason: 'Pick a hole.' };
    if (cover(s, day, half, type)) return { ok: false, reason: 'That shift is covered.' };
    const d = dowOf(s, day), mine = s.staff.filter(q => q.type === type && !OFFICE[q.type] && q.rota !== undefined);
    let best = null, bv = 1e9;
    for (const q of mine) {
      if (worksOn(s, q, day, half) || (q.ex || []).some(e => e.day === day && !e.on)) continue; // off sick, or a day off you granted
      if (halvesOf(q.rota) >= CAL.fillMax) continue;
      if (!(q.rota >> (d * 2) & 3) && 7 - daysWorked(q.rota) <= 1) continue; // keep a day off
      const c = addShiftCost(s, q, day, half); if (c.ot > 0) continue; // never overtime without asking (Dec 9 2026)
      const other = q.rota & (1 << (d * 2 + 1 - half)), v = (other ? 1000 : 0) + (c.hours > ensureWant(q) + HOURS.near ? 500 : 0) + halvesOf(q.rota) * 10 + (q.stress || 0) / 20 + q.id * 1e-4;
      if (v < bv) { bv = v; best = q; }
    }
    if (!best) { const ot = otOffer(s, day, half, type); // only overtime would cover it: the calendar asks first
      return { ok: false, ot, reason: ot ? 'Only overtime covers it: ask ' + ot.name.split(' ')[0] + '? (' + ot.ot + ' h at 1.5x)' : mine.length ? 'Nobody on that job can take another shift: hire someone.' : 'Nobody does that job: hire someone.' }; }
    const r = setCell(s, best.id, day, half, true); if (!r.ok) return r;
    return { ok: true, id: best.id, name: best.name, left: calHoles(s).length };
  }
  // a hole in words: "Tuesday evening: no Desk Clerk"
  const holeText = (s, h) => (h.day === s.day ? 'Today' : h.day === s.day + 1 ? 'Tomorrow' : DOW[h.dow === undefined ? dowOf(s, h.day) : h.dow]) + (h.half ? ' evening' : ' morning') + ': no ' + roleName(h.type);
  // the Scheduler plans the week: every cell the player has not set is planned again from scratch (the same staff
  // always get the same plan, so a steady crew keeps a steady calendar)
  function planWeek(s) {
    if (!hasScheduler(s)) return { ok: false, reason: 'Hire a Scheduler first.' };
    const was = new Map();
    for (const q of calStaff(s)) { was.set(q, [q.rota, q.rotaDay]); q.rota = q.rota & (q.lock || 0); }
    const r = fillHoles(s, { max: CAL.schedMax, doubles: CAL.schedDoubles, sched: true, noAsk: true });
    for (const [q, [r0, d0]] of was) { q.rotaDay = q.rota !== r0 ? s.day : d0; syncShift(q); }
    return { ok: true, left: calHoles(s).length, holes: calHoles(s) }; // the same holes the calendar marks (Dec 8 2026)
  }
  // ---- requests: "Can I have Friday off?", "Can I swap to evenings?", "I need a double (money)"
  function makeRequest(s, st) {
    const opts = { dayoff: [], double: [], swap: [] };
    for (let d = s.day + 2; d <= s.day + 5; d++) if (dayBits(s, st, d) && !(st.ex || []).some(e => e.day === d)) opts.dayoff.push(d);
    for (let d = s.day + 3; d <= s.day + 7; d++) { const b = dayBits(s, st, d); if ((b === 1 || b === 2) && !(st.ex || []).some(e => e.day === d)) opts.double.push(d); }
    if (st.shift === 'am' || st.shift === 'pm') opts.swap.push(0);
    const r = rand(s), want = r < 0.5 ? 'dayoff' : r < 0.75 ? 'swap' : 'double';
    const kind = opts[want].length ? want : ['dayoff', 'double', 'swap'].find(k => opts[k].length); if (!kind) return null;
    const day = opts[kind][Math.floor(rand(s) * opts[kind].length)] || 0, first = st.name.split(' ')[0];
    const when = (d) => (d - s.day >= 7 ? 'next ' : '') + DOW[dowOf(s, d)];
    const half = kind === 'double' ? (dayBits(s, st, day) === 1 ? 1 : 0) : 2;
    const text = kind === 'dayoff' ? 'Can I have ' + when(day) + ' off?' : kind === 'swap' ? 'Can I swap to ' + (st.shift === 'am' ? 'evenings' : 'mornings') + '?' : 'I need a double on ' + when(day) + ' (money). Can I work the ' + (half ? 'evening' : 'morning') + ' too?';
    s.reqId = (s.reqId || 0) + 1;
    const q = { id: s.reqId, staff: st.id, kind, day, half, text, name: first, type: st.type, made: s.day, until: s.day + CAL.reqWait };
    (s.requests = s.requests || []).push(q);
    emit(s, { type: 'request', id: q.id, text: first + ' the ' + roleName(st.type) + ' asks: "' + text + '"' });
    return q;
  }
  function answerRequest(s, id, yes, by) {
    const R = s.requests || [], i = R.findIndex(r => r.id === id); if (i < 0) return { ok: false, reason: 'That request is gone.' };
    const r = R[i], st = s.staff.find(q => q.id === r.staff); R.splice(i, 1); if (!st) return { ok: true };
    s.stats.reqs = s.stats.reqs || { yes: 0, no: 0 };
    if (yes) {
      st.ex = st.ex || [];
      if (r.kind === 'dayoff') st.ex.push({ day: r.day, half: 2, on: false, why: 'req' });
      else if (r.kind === 'double') st.ex.push({ day: r.day, half: r.half, on: true, why: 'req' });
      else { const to = st.shift === 'am' ? 'pm' : 'am'; let m = 0; for (let d = 0; d < 7; d++) if (st.rota >> (d * 2) & 3) m |= 1 << (d * 2 + (to === 'pm' ? 1 : 0)); setRota(s, st, m); }
      st.stress = clamp((st.stress || 0) - CAL.grant, 0, 100); st.granted = (st.granted || 0) + 1; s.stats.reqs.yes++;
      if (st.warned && st.stress < STAFF_LIFE.calm) st.warned = false;
    } else { st.stress = clamp((st.stress || 0) + CAL.deny, 0, 100); s.stats.reqs.no++; }
    emit(s, { type: 'toast', text: (by === 'sched' ? 'Your Scheduler said yes to ' + r.name + ': "' + r.text + '"' : by === 'late' ? r.name + ' never got an answer and took it as a no (stress +' + CAL.deny + ').' : yes ? r.name + ' is happy: "' + r.text + '" Yes. (stress -' + CAL.grant + ')' : r.name + ' heard no (stress +' + CAL.deny + ').') });
    return { ok: true };
  }
  // would a yes leave a hole? (what the Scheduler, and a sensible player, checks first)
  function requestHoles(s, r) {
    const st = s.staff.find(q => q.id === r.staff); if (!st) return 0;
    if (r.kind === 'double') return 0;
    if (r.kind === 'dayoff') { let n = 0; for (let h = 0; h < 2; h++) if (worksOn(s, st, r.day, h) && cover(s, r.day, h, st.type) <= 1) n++; return n; }
    const to = st.shift === 'am' ? 1 : 0; let n = 0; // a swap: each day he leaves a half nobody else works
    for (let d = s.day; d < s.day + 7; d++) { const from = 1 - to; if (worksOn(s, st, d, from) && cover(s, d, from, st.type) <= 1) n++; }
    return n;
  }
  // the overtime hours a yes would add (a double asked for can run past 40 a week): 0 for none
  function requestOT(s, r) { const st = s.staff.find(q => q.id === r.staff); if (!st || r.kind !== 'double' || st.rota === undefined) return 0; return addShiftCost(s, st, r.day, r.half).ot; }
  // ---- sick days and call-ins
  function callInOptions(s) {
    const out = [], t = halfNow(s);
    for (let h = 0; h < 2; h++) {
      if (h === 0 && t >= SHIFTS.am.to - 0.05) continue; if (h === 1 && t >= 0.95) continue;
      for (const type of posts(s)) {
        if (cover(s, s.day, h, type)) continue;
        const sick = s.staff.some(q => q.type === type && sickOn(q, s.day));
        for (const q of s.staff) if (q.type === type && !OFFICE[q.type] && q.rota !== undefined && !sickOn(q, s.day) && !worksOn(s, q, s.day, h) && q.sentHome !== s.day)
          out.push({ id: q.id, name: q.name, type, half: h, sick, pay: Math.round(q.wage * STAFF_LIFE.perShift * CAL.callPay) });
      }
    }
    return out.sort((a, b) => (b.sick - a.sick) || a.half - b.half || ((s.staff.find(q => q.id === a.id).stress || 0) - (s.staff.find(q => q.id === b.id).stress || 0)) || a.id - b.id);
  }
  function callIn(s, id, half) {
    const o = callInOptions(s).find(x => x.id === id && (half === undefined || x.half === half)); if (!o) return { ok: false, reason: 'Nobody to call in for that.' };
    const st = s.staff.find(q => q.id === id); (st.ex = st.ex || []).push({ day: s.day, half: o.half, on: true, why: 'call' });
    st.stress = clamp((st.stress || 0) + CAL.callStress, 0, 100); st.calls = (st.calls || 0) + 1; s.stats.callins = (s.stats.callins || 0) + 1;
    emit(s, { type: 'toast', text: st.name + ' is coming in for the ' + (o.half ? 'evening' : 'morning') + ' (' + CAL.callPay + 'x pay, a little more stress).' });
    return { ok: true, half: o.half };
  }
  // closing time, for each worker: a week with no day off wears on them; a steady calendar calms them
  function calNight(s, st) {
    if (daysWorked(st.rota) >= 7) st.stress = clamp(st.stress + CAL.noDayOff, 0, 100);
    if (s.day - (st.rotaDay || 0) >= CAL.steadyDays && halvesOf(st.rota) <= CAL.steadyMax) st.stress = clamp(Math.max(st.tired || 0, st.stress - CAL.steady), 0, 100);
  }
  // each morning: old one-off changes drop off, unanswered requests count as a no, new requests, a sick call now and
  // then, and the Scheduler plans the week and answers what it safely can
  function calMorning(s) {
    for (const st of s.staff) if (st.ex && st.ex.length) st.ex = st.ex.filter(e => e.day >= s.day);
    s.requests = (s.requests || []).filter(r => s.staff.some(q => q.id === r.staff));
    for (const r of s.requests.slice()) if (r.until < s.day || (r.day && r.day <= s.day)) answerRequest(s, r.id, false, 'late');
    const staff = calStaff(s);
    if (staff.length && s.sickDay !== s.day) for (const st of staff) {
      if (!dayBits(s, st, s.day) || rand(s) >= CAL.sick + (st.stress || 0) / 100 * CAL.sickStress) continue;
      const had = dayBits(s, st, s.day); (st.ex = st.ex || []).push({ day: s.day, half: 2, on: false, why: 'sick' }); s.sickDay = s.day; s.stats.sick = (s.stats.sick || 0) + 1; st.sickN = (st.sickN || 0) + 1;
      const p = postAt(s, st), left = [0, 1].filter(h => (had >> h & 1) && !cover(s, s.day, h, st.type));
      trouble(s, 'sick', st.name + ' the ' + roleName(st.type) + ' called in sick today.' + (left.length ? ' No ' + roleName(st.type).toLowerCase() + ' ' + (left.length === 2 ? 'all day' : left[0] ? 'this evening' : 'this morning') + ': call someone in?' : ' The others have it covered.'), p.x, p.y, 'staff');
      break;
    }
    for (const st of staff) {
      if (st.reqNext === undefined) st.reqNext = s.day + 2 + st.id % 3;
      if (s.day < st.reqNext || s.requests.some(r => r.staff === st.id)) continue;
      st.reqNext = s.day + CAL.reqEvery[0] + Math.floor(rand(s) * (CAL.reqEvery[1] - CAL.reqEvery[0] + 1));
      makeRequest(s, st);
    }
    if (anyJobs(s)) jobsMorning(s); // jobs you gave to someone with no shift this week wait for someone else (Dec 9 2026)
    if (hasScheduler(s)) { planWeek(s); for (const r of s.requests.slice()) if (!requestHoles(s, r) && !(r.kind === 'double' && halvesOf((s.staff.find(q => q.id === r.staff) || {}).rota || 0) > CAL.schedMax) && !requestOT(s, r)) answerRequest(s, r.id, true, 'sched'); } // never says yes to overtime (Dec 9 2026): that is yours to decide
  }
  const trainCost = (st) => 150 * st.skill;
  function trainStaff(s, id) {
    const st = s.staff.find(q => q.id === id); if (!st) return { ok: false };
    if (st.skill >= 5) return { ok: false, reason: 'Already a master.' };
    const c = trainCost(st); if (s.cash < c) return { ok: false, reason: 'Need $' + c + '.' };
    s.cash -= c; st.skill++; st.mood = clamp(st.mood + 10, 0, 100); st.wage = Math.round(st.wage * 1.12); return { ok: true };
  }
  function raiseStaff(s, id) {
    const st = s.staff.find(q => q.id === id); if (!st) return { ok: false };
    if (st.wage >= STAFF_DEFS[st.type].wage * 3) return { ok: false, reason: 'Already very well paid.' };
    st.wage += 5; st.mood = clamp(st.mood + 25, 0, 100); st.raises = (st.raises || 0) + 1; st.stress = clamp((st.stress || 0) - STAFF_LIFE.raise / st.raises, 0, 100); st.tired = Math.max(0, (st.tired || 0) - 12 / st.raises); /* each raise helps less than the last (FLAG): money does not fix everything, so even a well-run alley loses someone now and then */ if (st.warned && st.stress < STAFF_LIFE.calm) st.warned = false; return { ok: true };
  }
  const speedOf = (st) => (0.7 + 0.15 * (st.skill || 1)) * (st.quirk ? quirkSpeed(st) : 1) * (st.trait === 'speedy' ? 1.25 : st.trait === 'sloppy' ? 0.8 : 1) * ((st.stress || 0) > STAFF_LIFE.slowFrom ? 1 - ((st.stress || 0) - STAFF_LIFE.slowFrom) / 110 : 1); // stressed staff work slower
  const workTime = (st, o) => (st.type === 'handyman' ? 6 : 1.5) / speedOf(st) * (o && o.derelict ? SIT_TUNE.derelictWork : 1); // a boarded-up lane is a long job (Dec 11 2026)
  function addXp(s, st, n) {
    st.xp = (st.xp || 0) + n;
    if (st.skill < 5 && st.xp >= 60 * st.skill) { st.xp = 0; st.skill++; st.wage = Math.round(st.wage * 1.1); emit(s, { type: 'toast', text: st.name + ' the ' + STAFF_DEFS[st.type].name + ' reached skill ' + st.skill + '!' }); }
  }
  function secStops(s) { // does security prevent this incident?
    const secs = s.staff.filter(q => q.type === 'security' && !q.off); if (!secs.length) return false;
    const best = secs.reduce((a, q) => (q.skill > a.skill ? q : a), secs[0]);
    const ok = rand(s) < 0.5 + 0.1 * best.skill + (best.trait === 'steady' ? 0.05 : 0);
    if (ok) addXp(s, best, 20);
    return ok;
  }
  const hasStaff = (s, type) => s.staff.some(q => q.type === type && !q.off); // on the floor now (not on a break, off shift or a day off)

  // ---- Assigned jobs (Andy, Dec 9 2026: "make the things I assign go to that worker and that changes their priorities.
  // For instance, we end the night with 2 broken things, we give the handyman his order for the next time he's in.")
  // Every worker has a small queue, st.jobs = [{ id, k, target, x, y, role, day }]. Assigned jobs come before the
  // worker's own rounds, in the order given (the player can reorder or remove them); a job waits for the worker's next
  // shift when he is not in. A job nobody needs any more (fixed by someone else, sold, already clean, already dealt with)
  // drops off with a note. A job whose worker quit, was fired or has no shift in the next week goes to s.orphans until it
  // is handed to someone else on that job (Clarity's alert, Your list). Kinds: repair (handyman), clean (janitor: a spot
  // on the floor), problem (the problem's post: the desk clerk for a lost child, the janitor for a spill...). Nothing here
  // runs, draws from the dice or changes anything until a job is assigned (old saves and the golden replays are untouched).
  const JOB_ROLE = { repair: 'handyman', clean: 'janitor' };
  const JOB_MAX = 8;
  const jobsOf = (st) => (st && Array.isArray(st.jobs)) ? st.jobs : [];
  const anyJobs = (s) => (s.orphans && s.orphans.length) || s.staff.some(q => q.jobs && q.jobs.length);
  function objLabel(s, o) { const same = s.objects.filter(q => q.type === o.type); return same.length > 1 ? (o.type === 'lane' ? 'Lane ' : DEFS[o.type].name + ' #') + (same.indexOf(o) + 1) : DEFS[o.type].name; }
  function jobRole(s, j) { if (!j) return null; if (j.k === 'problem') { const p = (s.problems || []).find(q => q.id === j.target); return p ? PROBLEMS[p.kind].post : (j.role || null); } return JOB_ROLE[j.k] || j.role || null; }
  // the job made from something on the floor (a card, a long-press, the closing report): { k, target, x, y } or null
  function jobFor(s, t) {
    if (!t) return null;
    if (t.kind === 'obj') { const o = s.objects.find(q => q.id === t.id); return o && needsFix(o) && !o.closed ? { k: 'repair', target: o.id } : null; }
    if (t.kind === 'problem') { const p = (s.problems || []).find(q => q.id === t.id); return p && s.staff.some(q => q.type === PROBLEMS[p.kind].post) ? { k: 'problem', target: p.id } : null; }
    if (t.kind === 'litter') return { k: 'clean', target: 0, x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10 };
    return null;
  }
  // why a job is no longer needed ('' while it still is)
  function jobDead(s, j) {
    if (j.k === 'repair') { const o = s.objects.find(q => q.id === j.target); if (!o) return 'it was sold'; if (o.closed) return 'it closed: it needs restoring now, not a repair'; return needsFix(o) ? '' : 'it was already fixed'; }
    if (j.k === 'clean') return s.litter.some(l => Math.abs(l.x - j.x) < 2.5 && Math.abs(l.y - j.y) < 2.5) ? '' : 'it was already clean';
    if (j.k === 'problem') return (s.problems || []).some(p => p.id === j.target) ? '' : 'it was already dealt with';
    return 'nobody knows that job';
  }
  // what a job is about, in words, and where it is on the floor
  function jobText(s, j) {
    if (j.k === 'repair') { const o = s.objects.find(q => q.id === j.target); return (o && o.type === 'rink' && !o.broken ? 'Resurface ' : 'Repair ') + (o ? objLabel(s, o) : 'it'); } // the rink's wear is its floor (Dec 9 2026)
    if (j.k === 'clean') { const near = s.objects.filter(o => DEFS[o.type].kind !== 'decor').sort((a, b) => Math.hypot(a.x + a.w / 2 - j.x, a.y + a.h / 2 - j.y) - Math.hypot(b.x + b.w / 2 - j.x, b.y + b.h / 2 - j.y))[0]; return 'Sweep up' + (near ? ' by ' + objLabel(s, near) : ''); }
    if (j.k === 'problem') { const p = (s.problems || []).find(q => q.id === j.target); return p ? PROBLEMS[p.kind].name : 'A guest problem'; }
    return 'A job';
  }
  function jobAt(s, j) {
    if (j.k === 'repair') { const o = s.objects.find(q => q.id === j.target); return o ? { x: o.x + o.w / 2, y: o.y + o.h / 2 } : null; }
    if (j.k === 'clean') return { x: j.x, y: j.y };
    if (j.k === 'problem') { const p = (s.problems || []).find(q => q.id === j.target); return p ? { x: p.x, y: p.y } : null; }
    return null;
  }
  const lc1 = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const sameJob = (a, b) => a.k === b.k && (a.k === 'clean' ? Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 : a.target === b.target);
  // the nearest floor tile people can stand on, next to (x, y)
  function freeNear(s, x, y) {
    const g = grid(s), cx = clamp(Math.round(x - 0.5), 0, W - 1), cy = clamp(Math.round(y - 0.5), 0, H - 1);
    for (let r = 0; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const tx = cx + dx, ty = cy + dy; if (tx >= 0 && ty >= 0 && tx < W && ty < H && !g[ty * W + tx] && inPlot(s, tx, ty)) return { x: tx, y: ty }; }
    return null;
  }
  // when a worker is next in: { now, at (sort key), day, half, text } or null (no shift in the next 7 days)
  function nextShift(s, st) {
    if (!st || OFFICE[st.type]) return null;
    const t = halfNow(s), home = sentHomeToday(s, st);
    if (onShiftNow(s, st) && !home && !sickOn(st, s.day)) return st.off === 'break' ? { now: false, at: 0.5, day: s.day, text: 'back from a break soon' } : { now: true, at: 0, day: s.day, text: s.dayTime < 2 ? 'first thing this morning' : 'now' };
    for (let i = 0; i <= 7; i++) { const d = s.day + i, b = dayBits(s, st, d);
      for (let h = 0; h < 2; h++) { if (!(b >> h & 1)) continue; const start = h ? SHIFTS.pm.from : 0; if (i === 0 && (start <= t || home)) continue;
        return { now: false, at: 1 + i * 2 + h, day: d, half: h, text: (i === 0 ? 'this evening' : (i === 1 ? 'tomorrow' : DOW[dowOf(s, d)]) + (h ? ' evening' : ' morning')) + ' (' + (h ? '3:30 PM' : '10 AM') + ')' }; } }
    return null;
  }
  // who could take a job, best first: on now, then the soonest next shift, then the fewest jobs, then skill
  function jobCands(s, j) {
    const role = jobRole(s, j); if (!role) return [];
    return s.staff.filter(q => q.type === role).map(q => ({ q, nx: nextShift(s, q) })).filter(x => x.nx)
      .sort((a, b) => a.nx.at - b.nx.at || jobsOf(a.q).length - jobsOf(b.q).length || b.q.skill - a.q.skill || a.q.id - b.q.id)
      .map(x => ({ id: x.q.id, name: x.q.name, type: role, now: x.nx.now, when: x.nx.text, jobs: jobsOf(x.q).length }));
  }
  function assignJob(s, id, job) {
    if (!job || !job.k) return { ok: false, reason: 'Nothing to hand over.' };
    const role = jobRole(s, job); if (!role || !STAFF_DEFS[role]) return { ok: false, reason: 'Nobody on the staff does that.' };
    const why = jobDead(s, job); if (why) return { ok: false, reason: 'No need: ' + why + '.' };
    let st = id ? s.staff.find(q => q.id === id) : null;
    if (!st) { const c = jobCands(s, job)[0]; st = c ? s.staff.find(q => q.id === c.id) : null; }
    if (!st) return { ok: false, reason: s.staff.some(q => q.type === role) ? 'No ' + roleName(role).toLowerCase() + ' has a shift this week.' : 'Hire a ' + roleName(role) + ' first.' };
    if (st.type !== role) return { ok: false, reason: st.name.split(' ')[0] + ' is not a ' + roleName(role).toLowerCase() + '.' };
    const nx = nextShift(s, st); if (!nx) return { ok: false, reason: st.name.split(' ')[0] + ' has no shift this week.' };
    for (const q of s.staff) { const i = jobsOf(q).findIndex(x => sameJob(x, job)); if (i < 0) continue; // already with someone: it moves to this worker
      if (q === st) return { ok: true, already: true, id: q.jobs[i].id, staff: st.id, now: nx.now, when: nx.text, text: st.name.split(' ')[0] + ' already has it (job ' + (i + 1) + ')' };
      const x = q.jobs.splice(i, 1)[0]; if (q.job === x.id) dropWork(s, q); }
    if (s.orphans) { s.orphans = s.orphans.filter(x => !sameJob(x, job)); if (!s.orphans.length) delete s.orphans; }
    if (!Array.isArray(st.jobs)) st.jobs = [];
    if (st.jobs.length >= JOB_MAX) return { ok: false, reason: st.name.split(' ')[0] + ' already has ' + JOB_MAX + ' jobs.' };
    s.jobId = (s.jobId || 0) + 1;
    const j = { id: s.jobId, k: job.k, target: job.target || 0, role, day: s.day }; if (job.k === 'clean') { j.x = job.x; j.y = job.y; }
    st.jobs.push(j);
    if (nx.now && !st.job && st.state !== 'work' && !st.order && st.type !== 'clerk') dropWork(s, st); // he puts down his own rounds and starts on it
    const p = jobAt(s, j) || postAt(s, st), first = st.name.split(' ')[0], n = st.jobs.length;
    const text = nx.now && s.dayTime >= 2 ? first + ' is on it' + (n > 1 ? ' (job ' + n + ' in line)' : '') : first + ' will do it ' + nx.text.replace(/ \(.*\)$/, '') + (n > 1 ? ' (job ' + n + ' on the list)' : '');
    emit(s, { type: 'job', stage: 'assign', staff: st.id, name: st.name, text: jobText(s, j) + ': ' + text, x: p.x, y: p.y });
    return { ok: true, id: j.id, staff: st.id, now: nx.now, when: nx.text, text };
  }
  function unassignJob(s, staffId, jobId) {
    const st = s.staff.find(q => q.id === staffId), i = jobsOf(st).findIndex(j => j.id === jobId); if (i < 0) return { ok: false, reason: 'That job is gone.' };
    st.jobs.splice(i, 1); if (st.job === jobId) dropWork(s, st); return { ok: true };
  }
  function moveJob(s, staffId, jobId, dir) { // dir -1: sooner, +1: later
    const st = s.staff.find(q => q.id === staffId), L = jobsOf(st), i = L.findIndex(j => j.id === jobId), k = i + (dir < 0 ? -1 : 1); if (i < 0 || k < 0 || k >= L.length) return { ok: false, reason: i < 0 ? 'That job is gone.' : dir < 0 ? 'It is already first.' : 'It is already last.' };
    const t = L[i]; L[i] = L[k]; L[k] = t; if (st.job && st.job !== L[0].id && st.state !== 'work') dropWork(s, st); return { ok: true };
  }
  // a job off the list: done, or no longer needed (with a note where it was)
  function endJob(s, st, j, why) {
    const i = jobsOf(st).indexOf(j); if (i >= 0) st.jobs.splice(i, 1); if (st.job === j.id) st.job = 0;
    const p = jobAt(s, j) || postAt(s, st), first = st.name.split(' ')[0];
    if (why) { st.jobNote = { day: s.day, text: jobText(s, j) + ': dropped, ' + why + '.' }; emit(s, { type: 'job', stage: 'drop', staff: st.id, name: st.name, text: first + "'s job dropped off: " + lc1(jobText(s, j)) + ' (' + why + ')', x: p.x, y: p.y }); }
    else { s.stats.jobsDone = (s.stats.jobsDone || 0) + 1; emit(s, { type: 'job', stage: 'done', staff: st.id, name: st.name, text: first + ' did the job you gave: ' + lc1(jobText(s, j)), x: p.x, y: p.y }); }
  }
  // a worker who can no longer do his jobs (quit, fired, no shift in the next week): they wait for someone else on that job
  function orphanJobs(s, st, why) {
    if (!jobsOf(st).length) return 0; const n = st.jobs.length; s.orphans = s.orphans || [];
    for (const j of st.jobs) s.orphans.push(Object.assign({}, j, { role: jobRole(s, j) || st.type, from: st.name, why }));
    st.jobs = []; st.job = 0;
    const p = postAt(s, st); trouble(s, 'orphan', st.name + ' the ' + roleName(st.type) + ' ' + why + ' with ' + n + ' job' + (n > 1 ? 's' : '') + ' you gave. Hand ' + (n > 1 ? 'them' : 'it') + ' to someone else on the job.', p.x, p.y, 'staff');
    return n;
  }
  // hand the orphaned jobs of one job type to a worker (the best fit when no id)
  function reassignJobs(s, toId, role) {
    const O = (s.orphans || []).filter(j => !role || j.role === role); if (!O.length) return { ok: false, reason: 'Nothing is waiting for a new worker.' };
    let n = 0, name = ''; for (const j of O) { const r = assignJob(s, toId, j); if (r.ok) { n++; name = (s.staff.find(q => q.id === r.staff) || {}).name || name; } }
    if (s.orphans) { s.orphans = s.orphans.filter(j => !jobDead(s, j)); if (!s.orphans.length) delete s.orphans; } // (assignJob took the ones it handed over off the list)
    return n ? { ok: true, n, text: n + ' job' + (n > 1 ? 's' : '') + ' handed to ' + name.split(' ')[0] } : { ok: false, reason: 'Nobody on that job can take them: hire someone.' };
  }
  // the worker starts the first job he can (his own rounds wait); false when there is none
  function startJob(s, st) {
    for (const j of jobsOf(st).slice()) {
      const why = jobDead(s, j); if (why) { endJob(s, st, j, why); continue; }
      if (j.wait > s.time) continue; // could not get there a moment ago: the next job meanwhile
      if (j.k === 'repair' && s.staff.some(q => q !== st && q.target === j.target && q.state === 'work')) continue; // someone is fixing it right now: the next job meanwhile
      let at = null;
      if (j.k === 'repair') { const o = s.objects.find(q => q.id === j.target); at = accessOf(o); }
      else if (j.k === 'clean') { const l = s.litter.filter(q => Math.abs(q.x - j.x) < 2.5 && Math.abs(q.y - j.y) < 2.5).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0]; at = l ? freeNear(s, l.x, l.y) : null; }
      else if (j.k === 'problem') { const p = (s.problems || []).find(q => q.id === j.target); at = st.type === 'clerk' ? { here: true } : freeNear(s, p.x, p.y) || { here: true }; } // the desk clerk deals with it from the desk
      if (!at) { endJob(s, st, j, 'nobody can reach it'); continue; }
      if (st.type !== 'clerk') dropWork(s, st);
      st.job = j.id;
      if (j.k === 'repair') { st.target = j.target; const o = s.objects.find(q => q.id === j.target); if (o) o.repairing = true; }
      if (at.here || !startPath(s, st, at.x, at.y)) { if (!at.here) { st.job = 0; st.target = null; const o = j.k === 'repair' && s.objects.find(q => q.id === j.target); if (o) o.repairing = s.staff.some(q => q !== st && q.target === o.id);
          j.fails = (j.fails || 0) + 1; if (j.fails >= 20) endJob(s, st, j, 'nobody can reach it'); else j.wait = Math.round((s.time + 3) * 100) / 100; continue; } st.path = []; } // no way there right now: try again in a moment, give up after a while
      st.state = st.path.length ? 'goto' : 'work'; if (st.state === 'work') st.timer = jobTime(st, j, s.objects.find(q => q.id === j.target)); st.travT = 0;
      return true;
    }
    return false;
  }
  const jobTime = (st, j, o) => j.k === 'repair' ? workTime(st, o) : j.k === 'problem' ? 1.2 / speedOf(st) : 1.5 / speedOf(st);
  // the job in hand is done (the worker's work timer ran out)
  function finishJob(s, st) {
    const j = jobsOf(st).find(q => q.id === st.job); st.job = 0; if (!j) return;
    if (j.k === 'repair') { const o = s.objects.find(q => q.id === j.target); if (o && !o.closed) { o.cond = Math.min(st.trait === 'sloppy' ? 85 : st.quirk === 'clumsy' ? 80 : 100, maxCond(o)); o.broken = false; o.repairing = s.staff.some(q => q !== st && q.target === o.id && q.state === 'work'); o.pins = 0; o.neglect = 0; addXp(s, st, 10); } }
    else if (j.k === 'clean') { const rad = 1.2 + 0.25 * (st.skill || 1) + 0.6, before = s.litter.length; s.litter = s.litter.filter(l => !(Math.abs(l.x - st.x) < rad && Math.abs(l.y - st.y) < rad) && !(Math.abs(l.x - j.x) < 1.2 && Math.abs(l.y - j.y) < 1.2)); addXp(s, st, 2 * Math.max(1, before - s.litter.length));
      if (s.litter.some(l => Math.abs(l.x - j.x) < 2.5 && Math.abs(l.y - j.y) < 2.5)) return; } // more mess there: the job stays first, he sweeps the next bit
    else if (j.k === 'problem') { const p = (s.problems || []).find(q => q.id === j.target); if (p) { const ch = probChoices(s, p), pick = (TAP_PICK[p.kind] || []).map(k => ch.find(c => c.k === k && c.ok)).find(Boolean) || ch.find(c => c.k === PROBLEMS[p.kind].auto) || ch.find(c => c.ok); if (pick) handleProblem(s, p.id, pick.k, 'job'); addXp(s, st, 8); } }
    endJob(s, st, j, '');
  }
  // once a second while any job exists: jobs nobody needs drop off; orphans that sorted themselves out go quietly
  function stepJobs(s) {
    for (const st of s.staff) for (const j of jobsOf(st).slice()) if (j.id !== st.job) { const why = jobDead(s, j); if (why) endJob(s, st, j, why); }
    if (s.orphans) { s.orphans = s.orphans.filter(j => !jobDead(s, j)); if (!s.orphans.length) delete s.orphans; }
  }
  // each morning: a worker with jobs and no shift in the next week cannot do them
  function jobsMorning(s) { for (const st of s.staff) if (jobsOf(st).length && !nextShift(s, st)) orphanJobs(s, st, 'has no shift this week'); }
  // the queues for the screens: [{ id, name, type, jobs: [{ id, text, x, y }], when, now, note }]
  function jobQueues(s) {
    return s.staff.filter(q => jobsOf(q).length).map(q => { const nx = nextShift(s, q); return { id: q.id, name: q.name, type: q.type, now: !!(nx && nx.now), when: nx ? nx.text : 'no shift this week', jobs: q.jobs.map(j => Object.assign({ id: j.id, k: j.k, text: jobText(s, j), doing: q.job === j.id }, jobAt(s, j) || {})) }; });
  }

  // ---- the worker panel (Andy, Dec 9 2026: "I don't see the ability to click on a worker to figure out what is on their
  // list of things to do"). What he is doing now, what he will do next (your jobs first, then his own rounds as far as
  // the sim can tell), and the jobs he could take right now. Reads only: nothing here changes the game.
  const OFFICE_NOW = { lawyer: 'Reading sponsor fine print in the office', booker: 'On the phone, filling the calendar', scheduler: 'Planning the staff calendar in the office' };
  function nowText(s, st) {
    if (st.off === 'break') return 'On a ' + ((st.brk && st.brk.kind) || 'rest') + ' break';
    if (st.off === 'dayoff') return sickOn(st, s.day) ? 'Off sick today' : 'Day off';
    if (st.off === 'shift') return sentHomeToday(s, st) ? 'Sent home for the day' : 'Off shift (at home)';
    if (OFFICE[st.type]) return OFFICE_NOW[st.type] || 'In the office';
    const walking = st.state !== 'work' && st.path && st.path.length;
    const j = st.job && jobsOf(st).find(q => q.id === st.job);
    if (j) { const o = j.k === 'repair' && s.objects.find(q => q.id === j.target), t = jobText(s, j);
      if (j.k === 'repair') return (walking ? 'Walking to ' : 'Repairing ') + (o ? objLabel(s, o) : 'it') + ' (your job)';
      if (j.k === 'clean') return walking ? 'Walking to a mess (your job)' : t + ' (your job)';
      return (walking ? 'On the way: ' : 'Dealing with: ') + t + ' (your job)'; }
    if (st.type === 'clerk') { const d = s.objects.find(o => o.id === st.desk && o.type === 'desk'); if (!d) return s.objects.some(o => o.type === 'desk') ? 'Heading for the Front Desk' : 'Waiting for a Front Desk to be built';
      const n = deskLine(s, d.id).length; return st.state === 'desk' ? 'At the Front Desk' + (n ? ' (' + n + ' part' + (n > 1 ? 'ies' : 'y') + ' waiting)' : '') : 'Walking to the Front Desk'; }
    if (st.type === 'handyman' && st.target) { const o = s.objects.find(q => q.id === st.target); if (o) return (walking ? 'Walking to ' : (o.broken ? 'Repairing ' : o.type === 'rink' ? 'Resurfacing ' : 'Servicing ')) + objLabel(s, o) + (o.type === 'rink' && !walking && !o.broken ? ' floor' : ''); }
    if (st.type === 'projectionist' || st.type === 'usher' || st.type === 'concession') return s.objects.some(o => o.type === 'theater') ? ({ projectionist: 'Running the projector', usher: 'Ushering at the theater', concession: 'Popping popcorn at the theater' })[st.type] : 'Waiting for a Movie Theater to be built';
    if (st.type === 'coach') return st.lesson ? 'Giving a bowling lesson' : 'By the lanes, looking for beginners';
    if (st.type === 'bartender') return !s.objects.some(o => o.type === 'lounge') ? 'Waiting for a Lounge to be built' : s.dayTime >= EARN.lounge.from ? 'Pouring drinks in the Lounge' : 'Setting up the Lounge (it opens at 5 PM)';
    if (st.type === 'rinkguard') return s.objects.some(o => o.type === 'rink') ? 'Watching the rink, ready to help fallers up' : 'Waiting for a Roller Rink to be built';
    if (st.type === 'janitor' && st.litterRef) return walking ? 'Walking to a mess' : 'Sweeping up';
    if (st.type === 'server' && st.order) { const c = s.objects.find(q => q.id === st.order.counter); return st.leg === 'pickup' ? 'Fetching an order' + (c ? ' from the ' + DEFS[c.type].name : '') : 'Bringing an order to a table'; }
    if (st.type === 'mascot') return 'Cheering up guests';
    if (st.type === 'security') return 'On patrol';
    if (st.type === 'ballrunner') return 'Running balls back to the lanes';
    if (st.type === 'shoecleaner') return 'Cleaning rental shoes';
    return walking ? 'Walking the floor' : 'Looking for something to do';
  }
  // the things on the floor a handyman would see to next, in the order his own rounds pick them (broken first, nearest)
  function repairsAhead(s, st, skip) {
    const out = [];
    for (const o of s.objects) {
      if (DEFS[o.type].kind === 'decor' || o.closed || skip.has(o.id) || o.id === st.target) continue;
      if (s.staff.some(q => q !== st && q.type === 'handyman' && q.target === o.id)) continue;
      const need = o.broken ? 100 : (o.cond < Math.min(55, maxCond(o) - 8) || (o.pins || 0) > 0 ? 100 - o.cond : 0); if (!need) continue;
      const a = accessOf(o); out.push({ o, v: Math.abs(a.x - st.x) + Math.abs(a.y - st.y) - need * (o.broken ? 1 : 0.2) });
    }
    return out.sort((a, b) => a.v - b.v).map(x => x.o);
  }
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  function roundsText(s, st) {
    const t = st.type, out = [];
    if (t === 'handyman') { const skip = new Set(jobsOf(st).filter(j => j.k === 'repair').map(j => j.target)), L = repairsAhead(s, st, skip);
      for (const o of L.slice(0, 3)) out.push(o.broken ? 'Repair ' + objLabel(s, o) + ' (broken)' : (o.pins || 0) > 0 && o.cond >= 55 ? 'Fix the pins on ' + objLabel(s, o) : o.type === 'rink' ? 'Resurface the ' + objLabel(s, o) + ' floor (' + Math.round(o.cond) + '%)' : 'Check worn ' + objLabel(s, o) + ' (' + Math.round(o.cond) + '%)');
      if (L.length > 3) out.push('and ' + plural(L.length - 3, 'more thing', 'more things') + ' that need work');
      if (!L.length) out.push('Walk the floor checking for wear (nothing needs work now)'); }
    else if (t === 'janitor') { const n = s.litter.length; out.push(n ? 'Sweep up ' + plural(n, 'mess', 'messes') + ', nearest first' : 'Keep the floor clean (it is clean now)'); }
    else if (t === 'server') { const n = (s.orders || []).length; out.push(n ? 'Take ' + plural(n, 'table order', 'table orders') : 'Wait for table orders'); }
    else if (t === 'clerk') { let n = 0; for (const o of s.objects) if (o.type === 'desk') n += deskLine(s, o.id).length; out.push(n ? 'Check in ' + plural(n, 'party', 'parties') : 'Check in the next party'); }
    else if (t === 'shoecleaner') { let n = 0; for (const b of SHOE_BUCKETS) n += ((s.inv.dirty || {})[b.id] || 0); out.push(n ? 'Clean ' + plural(n, 'pair', 'pairs') + ' of returned shoes' : 'Clean shoes as they come back'); }
    else if (t === 'security') out.push('Patrol and stop trouble before it starts');
    else if (t === 'mascot') out.push('Cheer up guests and shoo pigeons');
    else if (t === 'ballrunner') out.push('Bring balls back to the lanes');
    else if (t === 'rinkguard') out.push('Skate the rink, help fallers up, hold the limbo bar');
    else if (t === 'projectionist') out.push('Keep every film running (a film that stops is fixed at once)');
    else if (t === 'usher') out.push('Seat guests, shush talkers, sweep the room after each show');
    else if (t === 'concession') out.push('Restock the popcorn machine before it runs out');
    return out;
  }
  function workerPanel(s, id) {
    const st = s.staff.find(q => q.id === id); if (!st) return null;
    const office = !!OFFICE[st.type], nx = office ? null : nextShift(s, st), J = jobsOf(st), first = st.name.split(' ')[0], next = [];
    const onFloor = !st.off && !office;
    if (!office && !onFloor) next.push(nx ? 'Next shift: ' + nx.text : 'No shift in the next 7 days');
    for (const j of J) if (j.id !== st.job) next.push('Your job: ' + jobText(s, j));
    if (!office) { const r = roundsText(s, st); next.push(...(J.length ? r.map((x, i) => (i ? '' : 'then: ') + lc1(x)) : r)); }
    if (onFloor) { const b = dayBits(s, st, s.day), ends = (b & 2) ? '10 PM' : '4:30 PM'; if (st.brkDue !== undefined && st.brkDue < 12) next.push('A break soon'); next.push('Goes home at ' + ends + (b === 3 ? ' (a double today)' : '')); }
    const hrs = hoursInfo(s, st);
    return { id: st.id, name: st.name, first, type: st.type, role: roleName(st.type), office, status: staffStatus(s, st), now: nowText(s, st), next, hours: hrs, wantsMore: !!(hrs && hrs.k === 'under'),
      jobs: J.map(j => ({ id: j.id, text: jobText(s, j), doing: st.job === j.id })), when: nx ? nx.text : (office ? 'office hours' : 'no shift this week'), canJobs: !office, stress: Math.round(st.stress || 0) };
  }
  // the jobs this worker could be given right now (the panel's "Add a job"): a handyman, everything broken or worn; a
  // janitor, every mess (nearby bits count as one); anyone, the waiting guest problems that are his job
  function addableJobs(s, id) {
    const st = s.staff.find(q => q.id === id); if (!st || OFFICE[st.type]) return []; const out = [], mine = jobsOf(st), has = (j) => mine.some(x => sameJob(x, j));
    if (st.type === 'handyman') for (const o of s.objects) { if (!needsFix(o) || o.closed) continue; const j = { k: 'repair', target: o.id }; if (has(j)) continue;
      out.push({ job: j, icon: o.broken ? '\u{1F527}' : '⚠', text: 'Repair ' + objLabel(s, o) + (o.broken ? ' (broken)' : (o.pins || 0) > 0 && o.cond >= 55 ? ' (pins missing)' : ' (worn, ' + Math.round(o.cond) + '%)'), v: o.broken ? 0 : 1 + o.cond / 100, x: o.x + o.w / 2, y: o.y + o.h / 2 }); }
    if (st.type === 'janitor') { const spots = [];
      for (const l of s.litter) { const sp = spots.find(p => Math.abs(p.x - l.x) < 2.5 && Math.abs(p.y - l.y) < 2.5); if (sp) { sp.n++; sp.sx += l.x; sp.sy += l.y; } else spots.push({ x: l.x, y: l.y, sx: l.x, sy: l.y, n: 1 }); }
      for (const p of spots) { const j = { k: 'clean', target: 0, x: r1(p.sx / p.n), y: r1(p.sy / p.n) }; if (has(j)) continue; out.push({ job: j, icon: '\u{1F9F9}', text: jobText(s, j) + (p.n > 1 ? ' (' + p.n + ' bits)' : ''), v: 2 - p.n / 10, x: j.x, y: j.y }); } }
    for (const p of (s.problems || [])) { if (PROBLEMS[p.kind].post !== st.type) continue; const j = { k: 'problem', target: p.id }; if (has(j)) continue; out.push({ job: j, icon: PROBLEMS[p.kind].icon, text: PROBLEMS[p.kind].name, v: -1, x: p.x, y: p.y }); }
    return out.sort((a, b) => a.v - b.v).slice(0, 12);
  }

  // ------------------------------------------------------------------ guests
  function guestCap(s) { return Math.floor(GUEST_CAP[s.plot] * (s.rivalT > 0 ? 0.7 : 1)); }

  function pickShoe(s, kind) {
    const r = rand(s);
    if (kind === 'kid') return r < 0.8 ? 'y' : 's6';
    if (kind === 'teen') return r < 0.3 ? 's6' : r < 0.65 ? 's8' : 's10';
    if (kind === 'league') return r < 0.25 ? 's8' : r < 0.7 ? 's10' : 's12';
    return r < 0.15 ? 's6' : r < 0.4 ? 's8' : r < 0.75 ? 's10' : 's12';
  }
  function pickBall(s, kind, skill) {
    const r = rand(s);
    if (kind === 'kid') return r < 0.5 ? 6 : 8;
    if (kind === 'teen') return r < 0.5 ? 10 : 12;
    if (kind === 'league') return r < 0.5 ? 14 : 16;
    return r < 0.2 ? 8 : r < 0.5 ? 10 : r < 0.8 ? 12 : 14;
  }
  function spawnGuest(s, kind, delay, group) {
    kind = kind || 'normal';
    const skillBase = rand(s);
    let skill = clamp(skillBase * skillBase * 0.4 + skillBase * 0.6, 0, 1), wallet = Math.round(rr(s, 30, 80) * ((s.mods && s.mods.wallet) || 1)), stay = rr(s, 150, 260), hunger = rr(s, 55, 100);
    if (kind === 'kid') { skill = rr(s, 0.1, 0.5); wallet = Math.round(rr(s, 12, 28)); stay = rr(s, 110, 170); hunger = rr(s, 40, 85); }
    else if (kind === 'teen') { skill = rr(s, 0.3, 0.8); wallet = Math.round(rr(s, 22, 45)); stay = rr(s, 120, 200); }
    else if (kind === 'league') { skill = rr(s, 0.7, 0.95); wallet = Math.round(rr(s, 60, 100)); stay = rr(s, 200, 300); }
    else if (kind === 'vip') { wallet = 300; stay = 320; }
    const g = {
      id: s.nextId++, name: pick(s, NAMES_A) + ' ' + pick(s, NAMES_B), kind, group: group || 0,
      x: ENTRANCE.x + rand(s), y: ENTRANCE.y, path: [], state: 'choose', target: null, timer: 0, delay: delay || 0,
      skill, wallet, fun: 15, hunger, bladder: rr(s, 60, 100), mood: 60, age: 0, stay,
      patience: 0, thought: '', thoughtT: 0, hue: Math.floor(rand(s) * 360), visits: {}, idle: 0, spent: 0,
      shopped: false, exiting: false, partyRoom: 0, partied: false,
      trait: rand(s) < 0.55 ? pick(s, Object.keys(GTRAITS)) : null, fl: {}, fast: false, tickets: 0, best: 0, pzSeen: 0, prizedExit: false,
      shoeB: pickShoe(s, kind), ballW: pickBall(s, kind, skill), favSnack: pick(s, kind === 'kid' ? ['candy', 'icecream', 'nachos', 'pretzel', 'soda', 'slice'] : MENU_IDS), ballOut: 0, shoeOut: '',
    };
    if (s.sit && s.sit.undercut < 1) g.fairK = s.sit.undercut; // MegaBowl's prices are in every guest's head (Dec 11 2026)
    if (couponToday(s) && kind !== 'vip' && kind !== 'league') { g.wallet = Math.round(g.wallet * 0.75); if (!g.trait && rand(s) < 0.5) g.trait = 'cheapskate'; g.coupon = true; } // coupon crowds: budget guests
    g.checkin = deskOn(s) ? 1 : 0; // every walk-in party checks in at the Front Desk first (fix 5)
    s.guests.push(g);
    if (HOOKS.guest) HOOKS.guest(s, g);
    if (s.late && isLate(s) && kind !== 'vip' && !g.contract && g.wallet >= LATE.cover) { g.wallet -= LATE.cover; g.spent += LATE.cover; s.cash += LATE.cover; s.totalEarned += LATE.cover; s.stats.dayProfit += LATE.cover; tally(s, 'bookings', LATE.cover); if (s.lateNow) s.lateNow.door = (s.lateNow.door || 0) + LATE.cover; } // a late night's wristband at the door (Dec 12 2026)
    return g;
  }
  const deskOn = (s) => s.objects.some(o => o.type === 'desk') && s.objects.some(o => o.type === 'lane');
  // A walk-in party: 1 to 4 people who arrive, check in, bowl and leave together (PARTY_MIX). Shared shirt colour.
  function partySize(s) { let r = rand(s); for (const m of PARTY_MIX) { if (r < m.w) return m.n; r -= m.w; } return 2; }
  function spawnParty(s) {
    const n = room(s, partySize(s)); if (n <= 0) return 0;
    const kr = s.late && isLate(s) ? 0 : kidRate(s); // a late night: no kids after 10 PM (Dec 12 2026)
    if (n === 1) { const r = rand(s); spawnGuest(s, r < kr ? 'kid' : r < kr + 0.12 + ((s.mods && s.mods.teen) || 0) ? 'teen' : 'normal'); return 1; }
    const grp = s.groupId++, r = rand(s), teen = 0.25 + ((s.mods && s.mods.teen) || 0) * 2, kid = kr;
    let type, kinds;
    if (n === 2) { type = r < teen ? 'friends' : r < teen + kid ? 'family' : 'couple'; kinds = type === 'friends' ? ['teen', 'teen'] : type === 'family' ? ['normal', 'kid'] : ['normal', 'normal']; }
    else { type = r < 0.45 + kid * 0.5 ? 'family' : r < 0.75 + kid * 0.25 ? 'friends' : 'pals'; kinds = []; for (let i = 0; i < n; i++) kinds.push(type === 'family' ? (i < 2 ? 'normal' : 'kid') : type === 'friends' ? 'teen' : 'normal'); }
    const hue = Math.floor(rand(s) * 12) * 30;
    kinds.forEach((k, i) => { const g = spawnGuest(s, k, i * 0.45, grp); g.groupKind = type === 'pals' ? 'friends' : type; g.hue = (hue + [0, 40, 320, 80][i % 4]) % 360; g.pSize = n; }); // shirts in the party's colour family, but each their own (Dec 8 2026: at the lane two matching shirts looked like one person bowling for both)
    if (n >= 3) s.stats.groups++;
    return n;
  }
  function think(g, text, t, lock) { if (g.thLock > 0 && !lock) return; g.thought = text; g.thoughtT = t || 3; if (lock) g.thLock = lock; } // lock: a grumble that holds the bubble a few real seconds (Dec 12 2026)

  function startPath(s, ent, tx, ty) {
    const sx = clamp(Math.round(ent.x - 0.0001), 0, W - 1), sy = clamp(Math.round(ent.y - 0.0001), 0, H - 1);
    const p = bfs(grid(s), sx, sy, tx, ty);
    ent.path = p || [];
    return p !== null;
  }
  function sendOut(s, g) {
    g.state = 'leaving'; g.target = null; g.exiting = false;
    startPath(s, g, ENTRANCE.x + (rand(s) < 0.5 ? 0 : 1), ENTRANCE.y);
  }

  function envScore(s, g) {
    let e = 80;
    for (const l of s.litter) if (Math.abs(l.x - g.x) + Math.abs(l.y - g.y) < 4) e -= (l.big ? 14 : 8) * (g.trait === 'germaphobe' ? 2 : 1);
    let comfort = 0, neons = 0;
    for (const o of s.objects) {
      const d = DEFS[o.type]; if (d.kind !== 'decor') continue;
      const dd = Math.abs(o.x - g.x) + Math.abs(o.y - g.y);
      if (d.perk === 'comfort' && dd < 6) comfort += 6;
      else if (d.perk === 'plant' && dd < 5) comfort += 5;
      else if (d.perk === 'fountain' && dd < 8) comfort += 10;
      else if (d.perk === 'scoreboard' && dd < 8) comfort += 7;
    }
    e += Math.min(26, comfort);
    for (const o of s.objects) if (o.broken && Math.abs(o.x + o.w / 2 - g.x) + Math.abs(o.y + o.h - g.y) < 5) e -= o.closed ? 10 : 6; // broken and closed things make the place feel run-down (fix 6)
    let near = 0;
    for (const st of s.staff) if (st.type === 'mascot' && Math.abs(st.x - g.x) + Math.abs(st.y - g.y) < 4 + 0.6 * (st.skill || 1)) near = Math.max(near, (10 + 3 * (st.skill || 1)) * (st.trait === 'charming' ? 1.3 : 1));
    e += near;
    if (g.kind === 'kid' && s.dayTime >= EARN.lounge.from) for (const o of s.objects) if (o.type === 'lounge' && Math.abs(o.x + o.w / 2 - g.x) + Math.abs(o.y + o.h / 2 - g.y) < EARN.lounge.kidNear && loungeOpen(s, o)) { e -= EARN.lounge.kidMood; break; } // the Lounge is loud (Dec 10 2026)
    return clamp(e, 0, 100);
  }

  function nearestBy(g, list) {
    let best = null, bd = 1e9;
    for (const o of list) { const a = accessOf(o); const dd = Math.abs(a.x - g.x) + Math.abs(a.y - g.y) + o.queue.length * 4; if (dd < bd) { bd = dd; best = o; } }
    return best;
  }

  function choose(s, g) {
    if (g.exiting) { sendOut(s, g); return; }
    if (g.checkin === 1) { if (goDesk(s, g)) return; g.checkin = 0; } // fix 5: the party checks in at the Front Desk first
    const myBook = g.lbook ? lbById(s, g.lbook) : null; // the lane schedule (Dec 8 2026): a party with a booking goes to its lane at its time
    if (myBook && !lbLive(myBook, s)) g.lbook = 0;
    else if (myBook && myBook.state === 'wait' && s.dayTime >= myBook.from - LB.lead && g.bladder >= 22) {
      const o = s.objects.find(q => q.id === myBook.lane);
      if (o && !o.broken && !o.closed) { g.laneAssigned = o.id; g.target = o.id; const a = accessOf(o); if (startPath(s, g, a.x, a.y)) { g.state = 'walk'; g.idle = 0; think(g, 'Our lane is ready!', 2); return; } g.target = null; }
    }
    if (g.partyRoom && !g.partied) {
      const room = s.objects.find(q => q.id === g.partyRoom && !q.broken);
      if (!room) g.partyRoom = 0;
      else { g.target = room.id; const a = accessOf(room); if (startPath(s, g, a.x, a.y)) { g.state = 'walk'; think(g, 'Party time!', 3); return; } }
    }
    const atts = [], food = [], rest = [];
    for (const o of s.objects) {
      const d = DEFS[o.type];
      if (d.kind === 'decor' || d.kind === 'shop' || d.kind === 'party' || d.kind === 'prize' || d.kind === 'desk' || o.broken) continue;
      if (d.kind !== 'snack' && d.kind !== 'restroom' && ((o.resv && o.resv !== g.contract) || (g.contract && o.resv !== g.contract))) continue; // blocked off for a contract
      if (d.kind === 'snack') food.push(o); else if (d.kind === 'restroom') rest.push(o); else atts.push(o);
    }
    let target = null;
    if (g.bladder < 22 && rest.length) { target = nearestBy(g, rest); think(g, 'Need a restroom!', 3); }
    else if (g.hunger < 28 && food.length) {
      let bs = -1e9;
      for (const o of food) {
        if (o.price > g.wallet && g.kind !== 'vip') continue;
        const d = DEFS[o.type], a = accessOf(o);
        const sc = d.hunger - (Math.abs(a.x - g.x) + Math.abs(a.y - g.y)) * 2 - o.queue.length * 6 - o.price * 1.0;
        if (sc > bs) { bs = sc; target = o; }
      }
      if (target) think(g, 'Snack time!', 3);
    }
    if (!target && g.tickets >= Math.max(100, g.pzSeen + 20)) { const pc = pickPrize(s, g); if (pc) { target = pc; think(g, 'Prize time! ' + g.tickets + ' tickets!', 3); } }
    let mateT = null;
    if (g.group) { mateT = new Set(); for (const q of s.guests) if (q !== g && q.group === g.group && q.target && (q.state === 'walk' || q.state === 'queue' || q.state === 'using')) mateT.add(q.target); }
    if (!target) {
      let best = null, bs = -1e9; const mt = {};
      if (g.contract) for (const q of s.guests) if (q !== g && q.contract === g.contract && q.target && (q.state === 'walk' || q.state === 'queue' || q.state === 'using')) { const k = q.target.id || q.target; mt[k] = (mt[k] || 0) + 1; }
      for (const o of atts) {
        if (o.price > g.wallet) continue;
        if (o.type === 'theater' && !boarding(s, o, true)) continue; // the movie theater (Dec 9 2026): only when a show is about to start
        if (o.type === 'lounge' && !loungeOpen(s, o)) continue; // the Lounge (Dec 10 2026): evenings, with a Bartender on
        if (o.type === 'lane' && s.tourney && s.tourney.state === 'running' && g.tourney !== s.tourney.id) continue; // lanes reserved
        if (o.type === 'lane' && lastLaneCall(s)) continue; // last lane call: no new games tonight
        if (o.type === 'lane' && g.checkin === 2 && !g.tourney && o.id !== g.laneAssigned && !(g.visits.lane && !o.anim && !o.users.length && !o.queue.length && !claimedByOthers(s, o, g))) continue; // checked in: the party bowls on the lane the desk gave it (after a game, any free lane for the next one)
        if (o.type === 'lane' && !laneOkFor(s, o, g)) continue; // the lane schedule: booked by someone else now or before this game would end, or not our time yet (Dec 8 2026)
        if (o.type === 'lane' && ((g.noLane || 0) > s.time || shoesBlocked(s, g))) { if (!(g.noLane > s.time)) { const sd = dd(s, 'shoes', g.shoeB); sd.want++; sd.miss++; g.mood -= 3; g.noLane = s.time + 25; flag(g, 'noshoes'); think(g, 'No clean shoes!', 3); } continue; }
        const pf = prefFor(g.kind, o.type); if (pf <= -900) continue;
        const d = DEFS[o.type]; const a = accessOf(o);
        const pr = priceRatio(o), fair = fairOf(g);
        if (pr > fair * 1.6 && g.kind !== 'vip') { if (!g.fl.pricey) { flag(g, 'pricey'); g.mood -= 4; think(g, 'Too expensive!', 3); s.stats.priceySkips = (s.stats.priceySkips || 0) + 1; } continue; } // way over what they think is fair: not even considered
        const cex = o.type === 'lane' && isCosmic(s) && !(g.contract || g.prepaid === o.id || g.member) ? cosmicOver(s, g) : 0; // the cosmic price past what this guest thinks is fair (Dec 12 2026)
        if (cex > COSMIC.balk) { if (!g.fl.cosmicNo) { g.fl.cosmicNo = 1; flag(g, 'pricey'); g.mood -= 4; think(g, 'Cosmic costs HOW much? We will skip the lanes.', 3); s.stats.priceySkips = (s.stats.priceySkips || 0) + 1; const C = cosmOf(s); C.pricey++; } continue; }
        let sc = (pr > fair ? -(pr - fair) * 45 : 0) + d.fun * fzMult(s, o) * (0.5 + o.cond / 200) - (Math.abs(a.x - g.x) + Math.abs(a.y - g.y)) * 0.6 - o.queue.length * (g.trait === 'shy' ? 14 : 7)
          - (g.kind === 'vip' ? 0 : o.price * (g.trait === 'cheapskate' ? 1.8 : 0.9)) - (g.visits[o.type] || 0) * 14 / fzRepeat(o) + rr(s, 0, 14) + pf + (g.contract ? -(mt[o.id] || 0) * 9 : (mateT && mateT.has(o.id) ? 18 : 0)) + fzPref(s, g, o); // Fun zone (Dec 9 2026): a better course or table is more tempting and worth another go
        if (o.type === 'lane' && g.kind !== 'kid') sc += 6;
        if (cex > 0) sc -= cex * COSMIC.pick; // a dear cosmic game: something else looks better
        if (o.type === 'lane' && g.laneAssigned === o.id) sc += 25; // our lane
        else if (o.type === 'lane' && !g.tourney && claimedByOthers(s, o, g)) sc -= 30; // strangers do not join another party's game (Dec 7 2026)
        sc += ((o.nov === undefined ? 100 : o.nov) - 60) * 0.12; // novelty: a tired old attraction is less tempting (fix 6)
        if (d.group && g.group) sc += 10; // the Escape Room is best with your own group
        if (sc > bs) { bs = sc; best = o; }
      }
      target = best;
      if (target) think(g, ({ lane: "Let's bowl!", arcade: 'Arcade time!', bumper: 'Bumper cars!', laser: 'Laser tag!', minigolf: 'Fore!', ballpit: 'Ball pit!', vr: 'Whoa, VR!', claw: 'I will win that bear!', pool: 'Rack \'em up!', drive: 'Grip it and rip it!', rink: 'Let\'s skate!' })[target.type] || 'Fun time!', 3);
    }
    if (!target && g.contract && !g.exiting) { g.idle = 0; g.state = 'wait'; g.timer = rr(s, 2, 4); think(g, 'Waiting our turn...', 2); return; } // contract guests never wander off
    if (!target && g.lbook && !g.exiting && lbLive(lbById(s, g.lbook) || {}, s)) { const b = lbById(s, g.lbook); g.idle = 0; g.state = 'wait'; g.timer = rr(s, 1, 2); think(g, 'Lane ' + laneNo(s, s.objects.find(o => o.id === b.lane)) + ' at ' + clockHM(b.from), 2); return; } // booked: they wait for their time (Dec 8 2026)
    if (!target) {
      g.idle += 1;
      if (g.idle > 4 || g.wallet < 3) { think(g, g.wallet < 3 ? 'Broke!' : 'Nothing to do...', 4); g.mood -= 3; sendOut(s, g); }
      else { g.state = 'wait'; g.timer = rr(s, 2, 4); think(g, g.fl && g.fl.cosmicNo && isCosmic(s) ? COSMIC_NO[(g.id + g.idle) % COSMIC_NO.length] : 'Hmm...', 2); } // put off the lanes by the cosmic price: they say so (Dec 12 2026)
      return;
    }
    g.idle = 0;
    if (target.type === 'lane' && g.checkin === 2 && g.laneAssigned !== target.id && !g.tourney) g.laneAssigned = target.id; // the party moves to a free lane for its next game
    g.target = target.id;
    const a = accessOf(target);
    if (startPath(s, g, a.x, a.y)) g.state = 'walk';
    else { g.state = 'wait'; g.timer = 2; g.target = null; think(g, 'Lost!', 2); g.mood -= 2; return; }
    // Another game: the party goes together (Dec 8 2026, Andy: a party of 2 where "the same person played both"). Before,
    // whoever picked the next lane went alone and their mate, still assigned to the old lane, could not join, so one
    // bowled a solo game while the other stood in line. Mates who are free (not hungry, not off to the restroom, not
    // leaving) come along to the same lane.
    if (target.type === 'lane' && g.group && !g.tourney && !g.contract) for (const q of s.guests) {
      if (q === g || q.group !== g.group || q.gone || q.exiting || q.delay > 0 || !(q.state === 'choose' || q.state === 'wait') || q.tourney || q.contract) continue;
      if (q.bladder < 22 || q.hunger < 28 || q.age > q.stay - 12 || q.mood < 8 || q.fun >= 92 || target.price > q.wallet || (q.noLane || 0) > s.time || shoesBlocked(s, q)) continue;
      q.laneAssigned = g.laneAssigned || 0; q.target = target.id; q.idle = 0;
      if (startPath(s, q, a.x, a.y)) { q.state = 'walk'; think(q, 'Another game!', 2); } else { q.target = null; q.state = 'wait'; q.timer = 1; }
    }
  }

  function beginUse(s, g, o) {
    const d = DEFS[o.type];
    const show = o.type === 'theater' ? boarding(s, o, false) : null; if (o.type === 'theater' && !show) { g.state = 'choose'; g.target = null; g.path = []; return false; } // the movie theater (Dec 9 2026)
    const tmul = show ? theaterTicket(s, g, o, show) : 1;
    if (o.type === 'lane' && shoesBlocked(s, g)) { // no clean rental shoes in their size: they cannot bowl
      const sd = dd(s, 'shoes', g.shoeB); sd.want++; sd.miss++; g.mood -= 4; g.noLane = s.time + 25; g.state = 'choose'; g.target = null; g.path = [];
      flag(g, 'noshoes'); think(g, dirtyOf(s, g.shoeB) > 0 ? 'No clean shoes!' : 'No shoes in my size!', 3); return false;
    }
    const cx = o.type === 'lane' && isCosmic(s) && !(g.contract || g.prepaid === o.id || g.member) ? cosmicPrice(s) : 0; // cosmic bowling: the player's night price on top (Dec 12 2026)
    const pr = (g.contract || (o.type === 'lane' && (g.prepaid === o.id || g.member))) ? 0 : Math.round(o.price * tmul * (d.kind === 'attraction' ? couponMult(s) : 1) * 100) / 100 + cx; // contract guests are prepaid; a party checked in at the desk paid there; coupon days take a slice off; cosmic bowling adds the player's cosmic price
    if (o.type === 'lane' && isCosmic(s)) { cosmTally(s, g, o, pr, cx); if (cx > 0 || (g.prepaid === o.id && g.cosPaid > 0)) cosmicGrumble(s, g); }
    if (o.type === 'lane') g.cosPaid = 0;
    if (o.type === 'lane') { if (g.comp && pr === 0) { g.comp = 0; const F = fzDay(s); F.compPlayed = (F.compPlayed || 0) + 1; think(g, 'Free game!', 2); } g.prepaid = 0; } // a free game won at pool (Dec 9 2026)
    if (g.contract && !g.cplayed) { g.cplayed = 1; const cc = contractById(s, g.contract); if (cc) cc.played++; }
    const take = d.kind === 'shop' ? margeTake(s, 'shop', pr) : d.kind === 'snack' ? margeTake(s, 'food', pr) : 0; // Marge's business takes its bite (her empire, Dec 7 2026)
    if (o.type === 'proshop') proSell(s, g);
    g.wallet -= pr; g.spent += pr; s.cash += pr - take; s.totalEarned += pr - take; o.earned += pr - take; tally(s, srcOf(o.type), pr - take);
    s.stats.dayProfit += pr - take;
    if (o.type === 'rink' && !g.contract && count(s, 'skaterental') && skatesNear(s, o) && g.wallet >= RINK.fee) { g.wallet -= RINK.fee; g.spent += RINK.fee; s.cash += RINK.fee; s.totalEarned += RINK.fee; o.earned += RINK.fee; s.stats.dayProfit += RINK.fee; tally(s, 'rentals', RINK.fee); g.mood += 2; } // rental skates (Dec 9 2026), like the shoe counter
    g.ballOut = 0; g.shoeOut = '';
    if (o.type === 'lane') gearUp(s, g);
    if (pr > 0) emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h, amount: pr });
    if (o.type !== 'lane') emit(s, { type: 'sfx', name: 'use:' + o.type, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    o.users.push(g.id);
    g.state = 'using'; g.timer = show ? Math.max(1, g.showEnd - s.dayTime) : d.dur * fzDur(o) * rr(s, 0.85, 1.15); g.useTotal = g.timer;
    if (d.kind === 'attraction' && g.kind !== 'vip' && priceRatio(o) > fairOf(g)) { g.mood -= 3 + 6 * (priceRatio(o) - fairOf(g)); flag(g, 'pricey'); g.stay -= 15; think(g, 'Pricey...', 2); } // paid more than felt fair: grumpier, leaves sooner
    else if (d.kind === 'attraction' && priceRatio(o) < 0.85) { g.mood += 2; flag(g, 'bargain'); }
    if (o.type === 'lane') startLaneGame(s, o, g);
    unlock(s, 'OPEN_FOR_BUSINESS');
  }
  // A lane game is for up to 4 bowlers (Andy, Dec 2026: "instead of just 1 person per lane, allow up to 4"). The guest
  // who starts it brings along up to three more from the lane's queue; they take turns frame by frame, and the game lasts
  // longer the more there are (about 1.6x for two, 2.8x for four). Everyone pays and everyone gets their own score.
  function laneGameFor(s, o, g) {
    const dl = decoOnLane(s, o.id), bump = dl && DECO_KINDS[dl.kind] && DECO_KINDS[dl.kind].bumpers && g.kind === 'kid';
    let rolls = Bowling.simulateGame(Math.min(1, g.skill + (bump ? 0.3 : 0)), { oil: o.cond / 100, condition: o.cond / 100 }, () => rand(s));
    if (o.wizardT > 0) { rolls = new Array(12).fill(10); g.mood += 8; think(g, 'I AM A WIZARD!', 3); }
    if (o.ghostT > 0) { g.mood -= 3; g.fun = clamp(g.fun + 8, 0, 100); think(g, 'Boo! ...fun?', 3); }
    const total = Bowling.scoreGame(rolls).total; g.bowlScore = total;
    return { guest: g.id, name: g.name, rolls, total, checked: 0, streak: 0 };
  }
  // the Lane Table that seats this lane's bowlers: one whose tiles are within 2 of the lane's door
  function tableFor(s, o) {
    const a = accessOf(o); let best = null, bd = 9;
    for (const t of s.objects) if (t.type === 'lanetable' && !t.broken) { const dx = Math.max(t.x - a.x, 0, a.x - (t.x + t.w - 1)), dy = Math.max(t.y - a.y, 0, a.y - (t.y + t.h - 1)), d = dx + dy; if (d <= 2 && d < bd) { bd = d; best = t; } }
    return best;
  }
  // ---- the bowling rhythm (Andy, Dec 8 2026: "I want to see more of a bowl, pause, get the ball, bowl, celebrate/complain,
  // then switch places, but not instantly. I want to enjoy watching the people bowl."). Each turn (one bowler, one frame):
  //   up     stands up from the seat and walks to the ball return     pick   picks up the ball
  //   aim    steps onto the approach, pauses and lines up             ball   release, roll, pins fall, sweep, respot
  //   fetch  (second ball) back to the return, picks up, lines up     react  celebrates a strike or spare, slumps on a bad frame
  //   back   walks back and sits down                                 beat   a pause before the next bowler stands; mates cheer
  // Times are REAL seconds at 1x (about 5 s a turn: a game for 2 is about 100 s, 50 in-game minutes; for 4 about 100
  // in-game minutes, so one lane busy all day hosts about 10-15 games). wait: extra at the return when the lane has no
  // Ball Return or Ball Runner. Tempo 'quick' (Settings > Bowling pace) halves every phase. All FLAG.
  const BOWL = { up: 0.5, pick: 0.25, aim: 0.4, ball: 1.0, fetch: 0.55, react: 0.55, back: 0.5, beat: 1.0, wait: 0.6 };
  const BOWL_TEMPO = { watch: 1, quick: 0.5 };
  const BOWL_PH = ['up', 'pick', 'aim', 'ball', 'fetch', 'react', 'back', 'beat'];
  const bowlTempo = (s) => BOWL_TEMPO[s.bowlTempo] || 1;
  // frame f of a bowler's rolls: [first roll index, end index)
  function frameSpans(rolls) { const out = []; let i = 0; for (let f = 0; f < 10 && i < rolls.length; f++) { const st0 = i; if (f < 9) i += rolls[i] === 10 ? 1 : 2; else i = rolls.length; out.push([st0, Math.min(i, rolls.length)]); } return out; }
  // the whole game as segments [end time (sim s), player, phase, roll], in playing order: frame 1 for everyone, then frame 2...
  function bowlPlan(s, players, fast) {
    const k = bowlTempo(s) / REAL, w = fast ? 0 : BOWL.wait, plan = [], spans = players.map(p => frameSpans(p.rolls));
    let t = 0; const add = (ph, p, d, r) => { t += d * k; plan.push([Math.round(t * 1e4) / 1e4, p, ph, r]); };
    for (let f = 0; f < 10; f++) players.forEach((P, p) => { const fr = spans[p][f]; if (!fr) return;
      add(0, p, BOWL.up, fr[0]); add(1, p, BOWL.pick + w, fr[0]); add(2, p, BOWL.aim, fr[0]);
      for (let r = fr[0]; r < fr[1]; r++) { if (r > fr[0]) add(4, p, BOWL.fetch + w, r); add(3, p, BOWL.ball, r); }
      add(5, p, BOWL.react, fr[1] - 1); add(6, p, BOWL.back, fr[1] - 1); add(7, p, BOWL.beat, fr[1] - 1); });
    return plan;
  }
  // how a turn went, for the reaction: strike, spare, good, meh, bad (gutter or a poor frame)
  function turnResult(rolls, a, b) {
    const before = Bowling.pinsStanding(rolls.slice(0, a)), fr = rolls.slice(a, b), tot = fr.reduce((x, y) => x + y, 0);
    if (fr[0] === 10 && before === 10) return 'strike';
    if (fr.length > 1 && fr[0] + fr[1] === 10 && fr[0] < 10) return 'spare';
    if (fr.some(x => x === 0) && tot <= 4 || tot <= 3) return 'bad';
    return tot >= 8 ? 'good' : 'meh';
  }
  function startLaneGame(s, o, g) {
    const lesson = lessonFor(s, o, g); // a Bowling Coach's lesson (Dec 10 2026): before the rolls, so the taught party bowls better
    const players = [laneGameFor(s, o, g)];
    // friends waiting in this lane's queue join the same game (they pay and gear up as usual)
    // only the bowler's own party joins (Andy, Dec 7 2026: "a group of 4 goes to a lane and bowls", strangers no longer merge)
    for (const qid of o.queue.slice()) {
      if (players.length >= DEFS.lane.cap) break;
      const q = s.guests.find(x => x.id === qid);
      if (!q) { o.queue = o.queue.filter(x => x !== qid); continue; }
      if (q.state !== 'queue' || q.target !== o.id || !sameParty(q, g)) continue;
      o.queue = o.queue.filter(x => x !== qid);
      if (!joinLaneGame(s, q, o)) { q.state = 'choose'; q.target = null; q.path = []; q.noLane = s.time + 25; flag(q, 'noshoes'); think(q, 'No shoes in my size!', 3); continue; }
      players.push(laneGameFor(s, o, q));
    }
    // Ball returns and Ball Runners (Andy, Dec 2026: "make the ball return more useful"). Each Ball Return brings the
    // balls back for 2 lanes, a runner for 3 or more; a covered lane's ball is waiting at the hood when the bowler walks
    // over (a quicker, happier game), an uncovered lane's bowler stands at the hood waiting for it (BOWL.wait).
    const lanes = s.objects.filter(q => q.type === 'lane').sort((p, q) => p.x - q.x || p.y - q.y), slots = lanesCovered(s) * lanes.length;
    const fast = lanes.indexOf(o) < Math.round(slots);
    // every turn played out in order (bowlPlan): the game lasts exactly as long as its turns
    const plan = bowlPlan(s, players, fast), T = plan.length ? plan[plan.length - 1][0] : 1, P0 = players[0];
    o.anim = { players, plan, T, i: 0, rolls: P0.rolls, guest: P0.guest, name: P0.name, total: P0.total, idx: 0, sub: 0, ph: 'up', pt: 0, k: 0, checked: 0, streak: 0, fast };
    { const b = g.lbook ? lbById(s, g.lbook) : null; if (b && lbLive(b, s) && b.lane === o.id) { b.state = 'on'; b.start = Math.round(s.dayTime * 100) / 100; b.stuck = 0; } } // the booking is under way (Dec 8 2026)
    for (const p of players) { p.done = 0; const q = s.guests.find(x => x.id === p.guest); if (!q) continue; q.timer = q.useTotal = T; q.laneN = players.length;
      if (fast) q.mood = clamp(q.mood + 1.5, 0, 100); else q.mood -= 2.5; }
    if (ern(s).ads) laneAds(s, o, players); // ads between frames on the scoreboards (Dec 10 2026)
    if (!fast && rand(s) < 0.4) think(g, 'Where is my ball?', 3);
    if (players.length > 1) think(g, players.length === 4 ? 'Full lane!' : 'Bowling with friends!', 2);
    // seats: a Lane Table by the lane makes the wait between turns comfy, and with a Server they order from it
    const tb = tableFor(s, o); o.anim.table = tb ? tb.id : null;
    if (tb) { for (const p of players) { const q = s.guests.find(x => x.id === p.guest); if (q) q.mood = clamp(q.mood + 3, 0, 100); } tb.uses = (tb.uses || 0) + 1;
      if (s.staff.some(q => q.type === 'server')) for (const p of players) { const q = s.guests.find(x => x.id === p.guest); if (q && q.hunger < 75 && rand(s) < 0.7) placeOrder(s, q, o, tb); } }
  }
  // ---- table service: orders from bowlers at a Lane Table, brought by a Server from the nearest food counter
  function placeOrder(s, g, lane, table) {
    const counters = s.objects.filter(q => DEFS[q.type].kind === 'snack' && !q.broken && MENU_IDS.some(id => s.menu[id] && MENU[id].at === q.type));
    if (!counters.length) return false;
    const ta = { x: table.x, y: table.y + table.h }, c = counters.sort((a, b) => (Math.abs(accessOf(a).x - ta.x) + Math.abs(accessOf(a).y - ta.y)) - (Math.abs(accessOf(b).x - ta.x) + Math.abs(accessOf(b).y - ta.y)))[0];
    const ids = MENU_IDS.filter(id => s.menu[id] && MENU[id].at === c.type), item = ids.includes(g.favSnack) ? g.favSnack : pick(s, ids);
    s.orders = s.orders || []; s.orders.push({ guest: g.id, lane: lane.id, table: table.id, counter: c.id, item, t: s.time });
    think(g, 'Ordering ' + MENU[item].name.toLowerCase() + '!', 2); return true;
  }
  function deliverOrder(s, st, ord) {
    const g = s.guests.find(x => x.id === ord.guest), c = s.objects.find(x => x.id === ord.counter), it = MENU[ord.item];
    if (!g || !c || !it || g.gone || g.state === 'leaving') return false;
    const pr = c.price; g.wallet -= pr; g.spent += pr; s.cash += pr; s.totalEarned += pr; c.earned += pr; s.stats.dayProfit += pr; tally(s, 'food', pr);
    s.cash -= it.cost; s.stats.dayProfit -= it.cost; const rec = dd(s, 'snacks', ord.item); rec.sold++; rec.rev += pr; rec.cogs += it.cost;
    g.hunger = clamp(g.hunger + it.hunger, 0, 100); g.mood = clamp(g.mood + 4 + (ord.item === g.favSnack ? 4 : 0), 0, 100); flag(g, 'served');
    think(g, ord.item === g.favSnack ? 'My favourite, at the lane!' : 'Table service!', 3);
    const t = s.objects.find(x => x.id === ord.table) || c; emit(s, { type: 'cash', x: t.x + t.w / 2, y: t.y + t.h / 2, amount: pr });
    addXp(s, st, 4); return true;
  }
  // one more bowler joins a lane game as it starts: pays, gets shoes and a ball (no game of their own until startLaneGame)
  function joinLaneGame(s, g, o) {
    if (shoesBlocked(s, g)) return false;
    const cx = isCosmic(s) && !(g.contract || g.prepaid === o.id || g.member) ? cosmicPrice(s) : 0; // cosmic bowling: the player's night price on top (Dec 12 2026)
    const pr = (g.contract || g.prepaid === o.id || g.member) ? 0 : Math.round(o.price * couponMult(s) * 100) / 100 + cx; if (isCosmic(s)) { cosmTally(s, g, o, pr, cx); if (cx > 0 || (g.prepaid === o.id && g.cosPaid > 0)) cosmicGrumble(s, g); } g.prepaid = 0; g.cosPaid = 0; if (g.comp && pr === 0) { g.comp = 0; const F = fzDay(s); F.compPlayed = (F.compPlayed || 0) + 1; } // a free game won at pool (Dec 9 2026)
    if (g.contract && !g.cplayed) { g.cplayed = 1; const cc = contractById(s, g.contract); if (cc) cc.played++; }
    g.wallet -= pr; g.spent += pr; s.cash += pr; s.totalEarned += pr; o.earned += pr; s.stats.dayProfit += pr; tally(s, 'lanes', pr);
    g.ballOut = 0; g.shoeOut = ''; gearUp(s, g);
    if (pr > 0) emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h, amount: pr });
    o.users.push(g.id); g.state = 'using';
    return true;
  }
  // can a guest start using this object now? (a lane game in progress is closed to newcomers until it ends)
  // parties: who bowls with whom. Same party (group or booking) and the same lane from the desk.
  const sameParty = (q, g) => q !== g && ((g.group && q.group === g.group) || (g.contract && q.contract === g.contract)) && (q.laneAssigned || 0) === (g.laneAssigned || 0);
  const matesComing = (s, o, g) => s.guests.some(q => q.target === o.id && q.state === 'walk' && sameParty(q, g));
  const claimedByOthers = (s, o, g) => s.guests.some(q => q !== g && q.target === o.id && (q.state === 'walk' || q.state === 'queue') && !sameParty(q, g) && !(g.group && q.group === g.group)) || s.guests.some(q => q.laneAssigned === o.id && q.checkin === 2 && q.state !== 'using' && q.state !== 'leaving' && !q.exiting && !q.gone && q.group !== g.group && !(q.visits && q.visits.lane));
  const canStart = (o, s) => o.type === 'lane' ? !o.anim && o.users.length === 0 && !(s && lastLaneCall(s)) : o.type === 'theater' ? !!(s && boarding(s, o, false)) : o.users.length < DEFS[o.type].cap; // a theater seats you when your show is boarding
  // last lane call (Dec 8 2026): no new lane game in the last LAST_GAME sim seconds of the day (about 9:10 PM), so games
  // finish before closing; whatever is still going at closing time is wrapped up then (closeUp)
  // a countdown in sim seconds as the player sees it at 1x: "40 s" or "6 min" (short: "40s", "6m")
  function realSecs(sec, short) { const r = Math.max(0, Math.ceil((+sec || 0) * REAL)); if (r < 90) return r + (short ? 's' : ' s'); const m = Math.ceil(r / 60); return m + (short ? 'm' : ' min'); }
  const LAST_GAME = 10;
  // each guest who leaves pulls the rating toward how they felt. Dec 8 2026: was 0.1; lanes no longer hold parties up, so
  // a day serves more guests and the rating swung further in a day than it used to (a hands-off owner could catch a
  // good swing and win). 0.07 keeps the swing per day about where it was (FLAG)
  const RATING_W = 0.07;
  // how fast guests get hungry and need the restroom. Dec 8 2026: x2. Guests used to stay overnight (the day-reset bug)
  // and got hungry the next morning; now everyone goes home at closing, so at the old rate (about 13 in-game hours to get
  // hungry) almost nobody ate: snack takings fell to a quarter. x2 is about 6 hours (FLAG)
  const NEED_RATE = 2;
  const HOLD_SERVED = 40; // Rust Belt Rescue: a day holds the rating only with this many guests served (was 20; a day serves about twice as many now) (FLAG)
  const LANE_WEAR_REF = 24; // sim seconds a solo game used to take (lane dur 22 x about 1.1)
  const LANE_WEAR_POW = 0.5; // a game wears the lane by (length ratio)^this: lanes are used for more games a day now, so wear per
  // hour of play alone (1) left a neglected alley healthy for days; 0.5 keeps an untended alley falling apart about as fast
  // as it did (FLAG)
  const LANE_FUN_POW = 0.25; // how much of the fun of an old (4x longer) game a new one gives: (length ratio)^this
  // this bowler's game against the length an old game used to have (about 0.25 for the watchable pace)
  const laneWear = (g) => g.useTotal > 0 ? clamp(g.useTotal / (LANE_WEAR_REF * (1 + 0.6 * (Math.max(1, g.laneN || 1) - 1))), 0.1, 1.5) : 1;
  const lastLaneCall = (s) => s.dayTime > closeAt(s) - (s.late && lateTonight(s) ? LATE.lastGame : LAST_GAME); // a late night (Dec 12 2026) closes later, and its crowd bowls nearer to closing

  function endUse(s, g, o) {
    const d = DEFS[o.type];
    o.users = o.users.filter(id => id !== g.id);
    if (g.shoeOut) { // rental shoes come back dirty, or (no deposit, nobody watching) do not come back at all (fix 6)
      if (rand(s) < 0.03 * mischief(s) * (s.policy && s.policy.deposit ? 0.15 : 1)) { s.inv.shoes[g.shoeOut] = Math.max(0, (s.inv.shoes[g.shoeOut] || 0) - 1); steal(s, 'shoes', o); }
      else { s.inv.dirty = s.inv.dirty || {}; s.inv.dirty[g.shoeOut] = (s.inv.dirty[g.shoeOut] || 0) + 1; }
      g.shoeOut = ''; }
    g.ballOut = 0;
    o.uses++; g.visits[o.type] = (g.visits[o.type] || 0) + 1;
    if (d.kind === 'snack') {
      const cands = MENU_IDS.filter(id => s.menu[id] && MENU[id].at === o.type);
      const favHere = MENU[g.favSnack] && MENU[g.favSnack].at === o.type;
      if (favHere) dd(s, 'snacks', g.favSnack).want++;
      if (!cands.length) { g.hunger = clamp(g.hunger + 10, 0, 100); g.mood -= 3; flag(g, 'nomenu'); think(g, 'Nothing on the menu!', 3); }
      else {
        const id = (favHere && cands.includes(g.favSnack)) ? g.favSnack : pick(s, cands), it = MENU[id], rec = dd(s, 'snacks', id);
        if (favHere) { if (id === g.favSnack) { rec.hit++; g.mood += 4; flag(g, 'favhit'); think(g, 'My favourite!', 3); } else rec.miss++; }
        rec.sold++; rec.rev += o.price; rec.cogs += it.cost; s.cash -= it.cost; s.stats.dayProfit -= it.cost;
        if (HOOKS.snack) HOOKS.snack(s, o, id);
        g.hunger = clamp(g.hunger + it.hunger, 0, 100);
      }
      g.fun += d.fun;
    }
    else if (d.kind === 'restroom') { g.bladder = 100; }
    else if (d.kind === 'party') { g.mood = clamp(g.mood + 18, 0, 100); g.fun = clamp(g.fun + d.fun, 0, 100); g.hunger = clamp(g.hunger + 30, 0, 100); g.partied = true; flag(g, 'partied'); g.partyRoom = 0; think(g, 'Best cake ever!', 3); }
    else if (d.kind === 'prize') { redeemPrize(s, g); }
    else if (d.kind === 'shop') { g.mood = clamp(g.mood + 8, 0, 100); g.fun = clamp(g.fun + d.fun, 0, 100); g.shopped = true; flag(g, 'shop'); think(g, 'Souvenir!', 3); }
    else {
      let gain = d.fun * fzMult(s, o) * (0.6 + 0.4 * o.cond / 100);
      if (FZ_TYPES[o.type]) fzEndUse(s, g, o); // Fun zone (Dec 9 2026): falls, drives, what the course was like
      if (o.type === 'theater') { gain *= theaterOut(s, g, o); g.show = ''; } // out of the film, with an opinion
      if (o.type === 'lane') {
        const sc = g.bowlScore || 0;
        gain += clamp(sc / 200, 0, 1) * 25;
        g.tickets += Math.floor(sc / 6); g.best = Math.max(g.best || 0, sc);
        if (sc >= 200) flag(g, 'ace'); else if (sc < 60) flag(g, 'gutter');
        if (g.trait === 'showoff' && sc >= 170) { g.mood += 10; think(g, 'Did you SEE that?', 3); }
        if (g.trait === 'competitive' && sc < 110) { g.mood -= 6; think(g, 'Rematch!', 3); }
        if (g.reg === 'gutters') { g.mood += 10; think(g, 'Beautiful gutter!', 3); }
        if (g.reg === 'hank') { s.cash += 10; s.totalEarned += 10; s.stats.dayProfit += 10; tally(s, 'other', 10); emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h, amount: 10 }); think(g, 'House cut!', 3); }
        if (g.reg === 'moe' && sc < 170) { g.mood -= 8; s.rating = clamp(s.rating - 0.4, 0, 100); think(g, 'RIGGED!', 3); pa(s, 'Moe has discovered that the lane is, in his words, "tilted by exactly 4 degrees toward betrayal".'); }
        const mine = o.anim && o.anim.players ? o.anim.players.find(p => p.guest === g.id) : null; // each bowler's own game (Dec 8 2026)
        o.lastScore = { name: g.name, total: sc, rolls: mine ? mine.rolls : o.anim ? o.anim.rolls : [] };
        if (o.anim && o.anim.players && o.anim.players.length > 1) o.lastGame = o.anim.players.map(p => ({ name: p.name, total: p.total, rolls: p.rolls }));
        else if (o.anim) o.lastGame = null;
        if (g.kind === 'league') { // score pressure: league bowlers notice the lane and the ball (fix 3)
          if (o.cond < 70) { g.mood -= (70 - o.cond) / 6; think(g, 'This lane needs oil!', 3); }
          if (g.ballOut && Math.abs(g.ballOut - g.ballW) > 0) { g.mood -= 3; think(g, 'Not my ball weight. Unacceptable.', 3); }
          if (o.pins) { g.mood -= 4; think(g, 'Pins are missing from the deck!', 3); }
        }
        { const dc = decoOnLane(s, o.id); if (dc && dc.teams && g.team !== undefined) dc.teams[g.team] += sc; }
        if (g.tourney && s.tourney && s.tourney.id === g.tourney && s.tourney.state === 'running') {
          const T = s.tourney; (T.scores[g.id] = T.scores[g.id] || []).push(sc); T.names[g.id] = g.name;
          if (T.scores[g.id].length >= T.games) { g.exiting = true; think(g, 'Final score: ' + T.scores[g.id].reduce((a, b) => a + b, 0), 4); }
        }
        o.history = (o.history || []); o.history.unshift({ name: g.name, total: sc }); o.history.length = Math.min(o.history.length, 6);
        s.scores = s.scores || { best: [], recent: [] };
        const rec = { name: g.name, total: sc, day: s.day, lane: o.id };
        s.scores.recent.unshift(rec); s.scores.recent.length = Math.min(s.scores.recent.length, 8);
        { const wk = Math.floor((s.day - 1) / 7), W = s.scores.week; if (!W || W.wk !== wk) s.scores.week = { wk, top: [] }; s.scores.week.top.push(rec); s.scores.week.top.sort((x, y) => y.total - x.total); s.scores.week.top.length = Math.min(s.scores.week.top.length, 10); }
        s.scores.best.push(rec); s.scores.best.sort((x, y) => y.total - x.total); s.scores.best.length = Math.min(s.scores.best.length, 5);
        s.stats.lanesPlayed++; s.stats.bestScore = Math.max(s.stats.bestScore, sc);
        if (sc === 300) { unlock(s, 'PERFECT_GAME'); pa(s, g.name + ' just bowled a PERFECT 300! Somebody check the lane for wizardry.'); }
        if (!(o.anim && o.anim.players && o.anim.players.some(p => o.users.includes(p.guest)))) o.anim = null; // the game ends when its last bowler is done
        g.bowlScore = 0;
        if (g.lbook) { const b = lbById(s, g.lbook); if (b && b.state === 'on' && b.lane === o.id) { b.state = 'done'; b.end = Math.round(s.dayTime * 100) / 100; b.to = Math.max(b.from + 0.5, Math.min(b.to, b.end)); for (const q of partyOf(s, b)) q.lbook = 0; } g.lbook = 0; } // the booking is over: the rest of its time is free again (Dec 8 2026)
      }
      if (d.gamble) {
        if (g.reg === 'wanda' || rand(s) < 0.3) { gain += 20; think(g, 'Won a prize!', 3); g.mood += 5; if (g.reg === 'wanda') { o.cond = clamp(o.cond - 12, 0, 100); if (rand(s) < 0.3) pa(s, 'Wanda cleaned out the claw machine again. The bear went willingly.'); } }
        else { gain *= 0.5; think(g, 'So close!', 3); g.mood -= 2; }
      }
      if (d.souvenir) g.mood += 6;
      g.tickets += (TICKETS[o.type] || 0);
      if (o.type === 'lane') gain *= Math.pow(laneWear(g), LANE_FUN_POW); // a shorter game is a little less of a day out: parties bowl again more often (FLAG)
      g.fun = clamp(g.fun + gain, 0, 100);
      g.mood += 4;
    }
    if (d.wear) { // old equipment wears faster (fix 6: a full crew cannot hold everything forever)
      // a lane wears by the hour, not by the game (Dec 8 2026): games are about a quarter as long as they were, so each
      // bowler's game wears it (and risks a breakdown) in proportion to its length against the old game (LANE_WEAR_REF s)
      const wf = o.type === 'lane' ? Math.pow(laneWear(g), LANE_WEAR_POW) : 1;
      o.cond = clamp(o.cond - wf * d.wear * rr(s, 0.7, 1.4) * (1 + Math.min(DECLINE.ageCap, (o.age || 0) / 12)) * ((s.mods && s.mods.wear) || 1), 0, 100);
      let p = 0.004;
      if (o.cond < 40) p += (40 - o.cond) / 40 * 0.30;
      p *= wf;
      if (rand(s) < p) breakDown(s, o);
    }
    if (o.type === 'lounge') loungeAfter(s, g, o); // drinks cost something, and grown-ups make a mess (Dec 10 2026)
    g.target = null;
    if (g.exiting) sendOut(s, g); else g.state = 'choose';
  }

  function breakDown(s, o, quip) {
    if (o.broken) return;
    o.broken = true; s.stats.breakdowns++;
    trouble(s, 'break', 'The ' + DEFS[o.type].name + ' broke down!', o.x + o.w / 2, o.y + o.h / 2);
    emit(s, { type: 'sfx', name: 'break', x: o.x + o.w / 2, y: o.y + o.h / 2 });
    for (const gid of o.users.concat(o.queue)) {
      const g = s.guests.find(q => q.id === gid);
      if (g) { g.mood -= 8; g.state = 'choose'; g.target = null; g.path = []; flag(g, 'broke'); think(g, 'It broke!', 3); }
    }
    o.users = []; o.queue = []; o.anim = null;
    pa(s, quip || ('Attention: the ' + DEFS[o.type].name + ' has decided to take an unscheduled break. Please be patient.'));
  }

  function leaveStore(s, g) {
    if (g.marge && !g.margeDone) { g.margeAt = 0; stepMarge(s); }
    else if (g.crewOf && !g.margeDone) { const M = margeS(s); if (M.crew && M.crew.length) { g.margeAt = 0; stepCrew(s, M); } } // her crew too // she tries it on her way out at the latest (walking out is quick now: REAL)
    if (g.marge || g.crewOf) { g.gone = true; return; } // Marge never leaves a review: she was never here
    if (g.noReview) { g.gone = true; return; } // a party that would not wait for the next free lane: no visit, no review (Dec 8 2026)
    if (s.late) lateRefund(s, g); // an angry late guest wants their money back (Dec 12 2026)
    let sat = g.mood + (g.fun >= 70 ? 10 : 0) - (g.fun < 30 ? 15 : 0) - (g.fl && g.fl.pricey ? 12 : 0);
    sat = clamp(sat, 0, 100);
    if (g.kind === 'vip') {
      if (sat >= 70) { s.cash += 120; s.totalEarned += 120; tally(s, 'other', 120); s.rating = clamp(s.rating + 2, 0, 100); unlock(s, 'VIP_TREATMENT'); chaos(s, 'The VIP left a $120 tip and a glowing review!'); }
      else { s.rating = clamp(s.rating - 3, 0, 100); pa(s, 'The VIP left without a word. Their review is being written in capital letters.'); }
    }
    if (g.hunger < 25) flag(g, 'hungry'); if (g.bladder < 20) flag(g, 'bladder');
    if (g.contract) { const cc = contractById(s, g.contract); if (cc) { cc.sats.push(sat); cc.left++; } }
    if (g.regular) regularLeave(s, g, sat);
    if (ern(s).members) memberJoin(s, g, sat); // memberships (Dec 10 2026)
    maybeReview(s, g, sat);
    if (sat < 30 && g.group && !g.tourney) for (const q of s.guests) if (q !== g && q.group === g.group) q.mood = clamp(q.mood - 8, 0, 100);
    s.rating = clamp(s.rating * (1 - RATING_W) + sat * RATING_W, 0, 100);
    s.served++;
    g.gone = true;
  }

  const priceRatio = (o) => { const d = DEFS[o.type]; return d.price > 0 ? o.price / (d.price * fzMultO(o)) : 1; }; // Fun zone (Dec 9 2026): a better course or table is fairly worth more
  // coupon days and cosmic bowling
  const couponToday = (s) => (s.coupons || []).find(c => c.day === s.day) || null;
  const couponMult = (s) => { const c = couponToday(s); return c ? 1 - c.pct / 100 : 1; };
  const isCosmic = (s) => s.dayTime >= DAY_LENGTH * cosmicFrom(s); // the player picks when (Dec 12 2026; cosmicFrom below)
  // ---- When cosmic starts (Dec 12 2026, Andy: "let users decide when they want it to start with customers complaining
  // its too late or not long enough"). s.cosmicFrom: the share of the 10 AM-10 PM day at which the lights go down (a save
  // without it keeps the old 0.86, about 8:20 PM). The player picks 6 PM to 9:30 PM in 10-minute steps. Two crowds pull
  // against each other (FLAG: every number in START):
  //  - families and day bowlers: before their "dark is fine" time (darkOK: 7 PM for a grown-up crowd, up to 8:20 PM with
  //    lots of kids and in summer, earlier in winter) the kids find it too dark: grumbles, families leave sooner, fewer
  //    kids come; grown-ups grumble mildly before 6:30 PM.
  //  - night owls: past their "owl" time (8:20 to 9 PM, earlier with a teen crowd and high buzz, later in summer) cosmic
  //    starts too late: grumbles, fewer come in the evening and the night bonus shrinks; a night under 75 minutes is
  //    "barely one glow game".
  // 8:20 PM is never wrong for either crowd, so the default plays exactly as before. The sweet spot is the earliest start
  // the families accept: more cosmic hours at the cosmic price, without the dark-too-early grumbles.
  const START = { min: 1080, max: 1290, step: 10, tol: 15, adultOK: 1110, darkBase: 1140, darkKids: 270, owlBase: 1265, owlTeen: 100, owlHype: 40, season: { summer: 20, winter: -20 }, short: 75,
    darkMood: 5, darkStay: 25, darkCrowd: 1.2, owlDrop: 0.3, owlMood: 4 };
  const minToFrac = (m) => (m - 600) / 720, fracToMin = (f) => 600 + f * 720;
  const DEF_START = fracToMin(COSMIC.from); // 1219.2: 8:19 PM
  const cosmicFrom = (s) => { const v = s && s.cosmicFrom; return typeof v === 'number' && Number.isFinite(v) ? clamp(v, minToFrac(START.min), minToFrac(START.max)) : COSMIC.from; };
  const cosmicStartMin = (s) => fracToMin(cosmicFrom(s));
  function setCosmicStart(s, min) {
    min = Math.round(+min / START.step) * START.step; if (!Number.isFinite(min)) return { ok: false, reason: 'Not a time.' };
    min = clamp(min, START.min, START.max); s.cosmicFrom = minToFrac(min); return { ok: true, min };
  }
  const crowdKids = (s) => clamp(kidRate(s), 0, 0.6), crowdTeens = (s) => clamp(0.25 + ((s.mods && s.mods.teen) || 0) * 2, 0, 0.8);
  // the latest the families' "too dark" lasts, and the latest night owls will wait, in clock minutes
  const darkOK = (s) => clamp(START.darkBase + START.darkKids * (crowdKids(s) - 0.1) + (START.season[seasonOf(s).id] || 0), START.min, DEF_START);
  const owlLate = (s) => clamp(START.owlBase - START.owlTeen * (crowdTeens(s) - 0.25) - START.owlHype * cosmicHype(s) + (START.season[seasonOf(s).id] || 0), DEF_START, 1260);
  function startFeel(s) { // how the chosen start sits with both crowds (hours too early for families, too late for owls)
    const m = cosmicStartMin(s), end = fracToMin(closeAt(s) / DAY_LENGTH);
    return { min: m, darkOK: darkOK(s), owlLate: owlLate(s), early: Math.max(0, darkOK(s) - START.tol - m) / 60, adultEarly: Math.max(0, START.adultOK - m) / 60, late: Math.max(0, m - owlLate(s) - START.tol) / 60, short: end - m < START.short }; // within 15 minutes of either limit nobody minds
  }
  // arrivals: owls stay away from 6 PM when it starts late; kids stay away while it is dark too early (exactly 1 by default)
  function startCrowd(s) {
    if (s.cosmicFrom === undefined) return 1; const F = startFeel(s), now = fracToMin(s.dayTime / DAY_LENGTH); let k = 1;
    if (F.late > 0 && now >= START.min) k *= 1 - START.owlDrop * F.late;
    if (F.early > 0 && isCosmic(s) && now < F.darkOK - START.tol) k *= 1 - crowdKids(s) * START.darkCrowd * Math.min(1, F.early);
    return clamp(k, 0.4, 1);
  }
  const OWL_LINES = ['Cosmic starts way too late.', 'Still waiting for the glow pins...', 'Why do the lights stay on so late?'], DARK_LINES = ['Too dark for the kids at {t}.', 'It is dinner time and the lights are off?', 'The little one is scared of the dark.'];
  const pickLine = (C, key, n, len) => { let k = n % len; if (k === C[key]) k = (k + 1) % len; C[key] = k; return k; }; // never the same line twice in a row
  function startGuest(s, g) { // once per guest: a grumble about the start time (no dice)
    if (s.cosmicFrom === undefined || g.kind === 'vip' || g.contract) return; const F = startFeel(s), now = fracToMin(s.dayTime / DAY_LENGTH), C = cosmOf(s);
    if (!g.fl.cosStart && F.late > 0 && (g.kind === 'teen' || g.kind === 'normal') && g.groupKind !== 'family' && now >= F.owlLate + START.tol && !isCosmic(s)) {
      g.fl.cosStart = 1; g.fl.cosLate = 1; g.mood -= START.owlMood * (1 + F.late); C.late = (C.late || 0) + 1; think(g, OWL_LINES[pickLine(C, 'lastO', g.id + C.late, OWL_LINES.length)], 3, 2.5); return; }
    if (!g.fl.cosStart && F.early > 0 && isCosmic(s) && now < F.darkOK - START.tol && (g.kind === 'kid' || g.groupKind === 'family')) {
      g.fl.cosStart = 1; g.fl.tooDark = 1; g.mood -= START.darkMood * (1 + F.early); g.stay -= START.darkStay * Math.min(1.5, F.early + 0.3); C.dark = (C.dark || 0) + 1;
      think(g, DARK_LINES[pickLine(C, 'lastD', g.id + C.dark, DARK_LINES.length)].replace('{t}', clockHM(Math.floor(s.dayTime / 5) * 5)), 3, 2.5); return; }
    if (!g.fl.cosStart && F.adultEarly > 0 && isCosmic(s) && now < START.adultOK && g.kind === 'normal') { g.fl.cosStart = 1; g.mood -= 2; g.stay -= 8; C.dark = (C.dark || 0) + 1; think(g, 'Bit early for the disco lights, no?', 3, 2.5); }
  }
  function shortGrumble(s, g) { // a cosmic night under 75 minutes, said at the start of a night game
    if (s.cosmicFrom === undefined || !startFeel(s).short || g.fl.cosShort || g.kind === 'vip') return; g.fl.cosShort = 1; g.mood -= 2; const C = cosmOf(s); C.short = (C.short || 0) + 1; think(g, 'Barely got one glow game in.', 3, 2.5);
  }

  // ---- Late nights (Dec 12 2026, Andy: "we could have events like midnight bowl or bowl all night to make more? if we
  // have staff to cover it"). Booked like a coupon day, tomorrow or later, at the Front Desk (or Data > Money): posters go
  // up at once (LATE[kind].ad) and the town hears the day before. On the night the place stays open past 10 PM: Midnight
  // Bowl until 12 AM, Bowl All Night until 2 AM (2 AM, not dawn: one extra shift's worth of hours, a late crowd that thins
  // after midnight, and a crew that can still work the next day). The extra hours run at the same pace as the rest of the
  // day (an hour is an hour: 10 sim seconds), so the day is longer, and they are cosmic hours at the cosmic price, with a
  // late crowd of teens and grown-ups (no kids) and more of them.
  // Staff: after 10 PM only the late crew works: one worker for each post the night needs (the desk, a janitor, Security
  // when Marge is about, a server if you have servers), asked ahead (askLate / fillLate; a worker over 70 stress says no).
  // They are paid LATE.pay times their hourly rate (at least LATE.minPay each) and come in tired the next morning. A post
  // with nobody on it makes every guest grumpier by the minute, angry guests ask for their money back on the way out,
  // and the floor is left a mess for the morning. FLAG: every number in LATE.
  const LATE = {
    midnight: { name: 'Midnight Bowl', icon: '\u{1F319}', hours: 2, ad: 50, crowd: 3, buzz: 6, stars: 0, until: '12 AM' },
    allnight: { name: 'Bowl All Night', icon: '\u{1F30C}', hours: 4, ad: 160, crowd: 2, buzz: 10, stars: 1, until: '2 AM' },
    cover: 6, pay: 1.75, minPay: 20, ask: 3, noAbove: 70, tired: 4, afterMid: 0.65, holeMood: 4, refund: 10, holeCrowd: 0.3, refundBelow: 40, lastGame: 6, windDown: 4, mess: 0.25, messNoJan: 2, ahead: 14,
  };
  const LATE_IDS = ['midnight', 'allnight'];
  const lateOf = (s, day) => (s.late || []).find(e => e.day === day) || null;
  const lateTonight = (s) => lateOf(s, s.day);
  const closeAt = (s) => { const e = lateTonight(s); return DAY_LENGTH + (e && LATE[e.kind] ? LATE[e.kind].hours * DAY_LENGTH / 12 : 0); };
  const isLate = (s) => s.dayTime >= DAY_LENGTH && !!lateTonight(s);
  function lateNeeds(s) { // the posts a late night needs
    const out = []; if (s.objects.some(o => o.type === 'desk')) out.push('clerk'); out.push('janitor');
    if (s.marge && s.marge.stage > 0) out.push('security'); if (s.staff.some(q => q.type === 'server')) out.push('server'); return out;
  }
  const hourlyOf = (q) => q.wage * STAFF_LIFE.perShift / HOURS.half;
  const latePayOf = (q, hours) => Math.max(LATE.minPay, Math.round(hourlyOf(q) * LATE.pay * hours));
  function lateStatus(s, day) {
    const e = lateOf(s, day); if (!e) return null; const L = LATE[e.kind], crew = e.crew || {};
    const needs = lateNeeds(s).map(type => { const q = s.staff.find(x => x.id === crew[type]); const cands = s.staff.filter(x => x.type === type);
      return { type, role: roleName(type), id: q ? q.id : 0, name: q ? q.name : '', ok: !!q, pay: q ? latePayOf(q, L.hours) : 0, none: !cands.length }; });
    return { day, kind: e.kind, name: L.name, icon: L.icon, until: L.until, hours: L.hours, ad: L.ad, needs, holes: needs.filter(n => !n.ok).length, wages: needs.reduce((a, n) => a + n.pay, 0) };
  }
  function bookLate(s, day, kind) {
    const L = LATE[kind]; day = Math.floor(day); if (!L) return { ok: false, reason: 'Pick Midnight Bowl or Bowl All Night.' };
    if (!(day > s.day)) return { ok: false, reason: 'Pick tomorrow or later, so word gets around.' };
    if (day > s.day + LATE.ahead) return { ok: false, reason: 'Too far ahead.' };
    if (lateOf(s, day)) return { ok: false, reason: 'That night is already booked.' };
    if (!s.objects.some(o => o.type === 'lane')) return { ok: false, reason: 'Build a lane first.' };
    if ((s.stars || 0) < L.stars) return { ok: false, reason: L.name + ' needs ' + L.stars + ' star' + (L.stars > 1 ? 's' : '') + '.' };
    if (s.cash < L.ad) return { ok: false, reason: 'Need $' + L.ad + ' for the posters.' };
    s.cash -= L.ad; s.stats.dayProfit -= L.ad; s.late = (s.late || []).filter(e => e.day >= s.day); s.late.push({ day, kind, crew: {} }); s.late.sort((a, b) => a.day - b.day);
    emit(s, { type: 'toast', text: L.icon + ' ' + L.name + ' booked for day ' + day + ' (open until ' + L.until + '). Posters are up. Now ask a late crew to stay.' });
    return { ok: true };
  }
  function cancelLate(s, day) {
    const e = lateOf(s, day); if (!e || day <= s.day && s.dayTime > 0 && day === s.day && isLate(s)) return { ok: false, reason: 'It is under way.' };
    const back = Math.round(LATE[e.kind].ad / 2); s.cash += back; s.late = s.late.filter(x => x !== e); return { ok: true, back };
  }
  function askLate(s, day, id) {
    const e = lateOf(s, day), st = s.staff.find(q => q.id === id); if (!e || !st) return { ok: false, reason: 'Nothing to ask.' };
    if (!lateNeeds(s).includes(st.type)) return { ok: false, reason: 'The late night does not need a ' + roleName(st.type) + '.' };
    if (sickOn(st, day)) return { ok: false, reason: st.name.split(' ')[0] + ' is off sick that day.' };
    if ((st.stress || 0) > LATE.noAbove) return { ok: false, reason: st.name.split(' ')[0] + ' says no: too tired for a late night (stress ' + Math.round(st.stress) + ').' };
    e.crew = e.crew || {}; e.crew[st.type] = st.id; st.stress = clamp((st.stress || 0) + LATE.ask, 0, 100);
    return { ok: true, text: st.name.split(' ')[0] + ' will stay until ' + LATE[e.kind].until + ' (' + '$' + latePayOf(st, LATE[e.kind].hours) + ')' };
  }
  function fillLate(s, day) { // ask the least stressed worker for each post nobody covers yet
    const e = lateOf(s, day); if (!e) return { ok: false, reason: 'No late night booked.' }; let filled = 0; const left = [];
    for (const type of lateNeeds(s)) { if (e.crew && s.staff.some(q => q.id === e.crew[type])) continue;
      const c = s.staff.filter(q => q.type === type && !sickOn(q, day) && (q.stress || 0) <= LATE.noAbove).sort((a, b) => (worksOn(s, b, day, 1) - worksOn(s, a, day, 1)) || (a.stress || 0) - (b.stress || 0))[0];
      if (c && askLate(s, day, c.id).ok) filled++; else left.push(type); }
    return { ok: filled > 0 || !left.length, filled, left, reason: left.length ? 'Nobody free for: ' + left.map(t => roleName(t).toLowerCase()).join(', ') : '' };
  }
  const lateCrewOn = (s, st) => { const e = lateTonight(s); return !!(e && e.crew && Object.values(e.crew).includes(st.id)); };
  function latePay(s) { const e = lateTonight(s); if (!e) return 0; let n = 0; for (const id of Object.values(e.crew || {})) { const q = s.staff.find(x => x.id === id); if (q) n += latePayOf(q, LATE[e.kind].hours); } return n; }
  function lateHoles(s) { const e = lateTonight(s); if (!e) return 0; return lateNeeds(s).filter(t => !s.staff.some(q => q.id === (e.crew || {})[t] && q.off !== 'shift' && q.off !== 'dayoff')).length; } // a crew member on a break still counts
  const lateCrowd = (s) => { const e = lateTonight(s); if (!e || s.dayTime < DAY_LENGTH) return 1; return LATE[e.kind].crowd * (s.dayTime >= DAY_LENGTH + 20 ? LATE.afterMid : 1) * Math.max(0.2, 1 - LATE.holeCrowd * ((s.lateNow && s.lateNow.holes) || 0)); }; // word gets round fast when nobody is working
  function lateGuest(s, g, dt) { // a short-handed late night wears on everyone
    const h = s.lateNow && s.lateNow.holes; if (!h) return; g.mood -= LATE.holeMood * h * dt; if (!g.fl.lateShort && g.mood < 40) { g.fl.lateShort = 1; think(g, ['Nobody is working here?', 'Where is everybody?', 'This place is a mess tonight.'][g.id % 3], 3, 2.5); }
  }
  function lateTick(s) { // once a sim second on a late night: who is short, the money since 10 PM
    const e = lateTonight(s); if (!e || s.dayTime < DAY_LENGTH) return;
    if (!s.lateNow || s.lateNow.day !== s.day) { s.lateNow = { day: s.day, snap: s.stats.dayProfit, served: s.served, refunds: 0, holes: 0 };
      const st = lateStatus(s, s.day); emit(s, { type: 'toast', text: LATE[e.kind].icon + ' ' + LATE[e.kind].name + ': open until ' + LATE[e.kind].until + '. ' + (st.holes ? 'Short-handed: no ' + st.needs.filter(n => !n.ok).map(n => n.role.toLowerCase()).join(', ') + ' tonight.' : 'The late crew is in.') }); }
    s.lateNow.holes = lateHoles(s);
  }
  function lateRefund(s, g) { // an angry late guest wants their money back on the way out
    if (!isLate(s) || !(s.lateNow && s.lateNow.holes) || !(g.mood < LATE.refundBelow) || !(g.spent > 0)) return; /* only when short-handed */ const r = Math.min(g.spent, LATE.refund); s.cash -= r; s.stats.dayProfit -= r; if (s.lateNow) s.lateNow.refunds += r; emit(s, { type: 'cash', x: g.x, y: g.y, amount: -r });
  }
  function lateMorning(s) {
    s.late = (s.late || []).filter(e => e.day >= s.day);
    const tm = lateOf(s, s.day + 1), td = lateTonight(s);
    if (tm) { const st = lateStatus(s, s.day + 1); bumpBuzz(s, Math.round(LATE[tm.kind].buzz / 2)); emit(s, { type: 'alert', kind: 'late', text: LATE[tm.kind].icon + ' ' + LATE[tm.kind].name + ' tomorrow, open until ' + LATE[tm.kind].until + ': the posters are up all over town. ' + (st.holes ? 'Late crew: ' + st.holes + ' post' + (st.holes > 1 ? 's' : '') + ' still empty.' : 'The late crew is set.') }); }
    if (td) { const st = lateStatus(s, s.day); bumpBuzz(s, LATE[td.kind].buzz); emit(s, { type: 'alert', kind: 'late', text: LATE[td.kind].icon + ' Tonight: ' + LATE[td.kind].name + ' until ' + LATE[td.kind].until + '. ' + (st.holes ? 'Nobody yet for: ' + st.needs.filter(n => !n.ok).map(n => n.role.toLowerCase()).join(', ') + '.' : 'The late crew is set.') }); }
  }
  function lateClose(s) { // closing time after a late night: the report, tired crew, a messy floor
    const e = lateTonight(s); if (!e) return null; const L = LATE[e.kind], N = s.lateNow && s.lateNow.day === s.day ? s.lateNow : { snap: s.stats.dayProfit, served: s.served, refunds: 0 };
    const st = lateStatus(s, s.day), served = s.served - N.served;
    const out = { door: N.door || 0, kind: e.kind, name: L.name, icon: L.icon, until: L.until, income: Math.round((s.stats.dayProfit - N.snap + N.refunds) * 100) / 100, refunds: N.refunds, wages: latePay(s), ad: L.ad, served, holes: st.holes, short: st.needs.filter(n => !n.ok).map(n => n.role), crew: st.needs.filter(n => n.ok).map(n => n.name.split(' ')[0] + ' (' + n.role.toLowerCase() + ')') };
    for (const id of Object.values(e.crew || {})) { const q = s.staff.find(x => x.id === id); if (q) q.tiredLate = L.hours * LATE.tired; }
    const jan = st.needs.some(n => n.type === 'janitor' && n.ok), mess = Math.min(40, Math.round(served * LATE.mess * (jan ? 1 : LATE.messNoJan))), P = PLOTS[s.plot];
    for (let i = 0; i < mess && s.litter.length < 70; i++) s.litter.push({ x: P.x0 + 0.5 + rand(s) * (P.x1 - P.x0 - 1), y: P.y0 + 0.5 + rand(s) * (P.y1 - P.y0 - 1), old: 1 });
    out.mess = mess; return out;
  }
  // the cosmic price (Dec 12 2026): what the player charges on top of a lane game at night, and what the night crowd
  // thinks is fair (more when the place is buzzing and well rated)
  const cosmicPrice = (s) => { const v = s && s.cosmicPrice; return typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, COSMIC.max) : COSMIC.bonus; };
  function setCosmicPrice(s, v) {
    v = Math.round(+v / COSMIC.step) * COSMIC.step; if (!Number.isFinite(v)) return { ok: false, reason: 'Not a price.' };
    s.cosmicPrice = clamp(v, 0, COSMIC.max); return { ok: true, price: s.cosmicPrice };
  }
  const cosmicAt = (s) => clockHM(Math.round(DAY_LENGTH * cosmicFrom(s) * 6 / 5) * 5 / 6); // when cosmic starts, to the nearest 5 minutes ("8:20 PM")
  const cosmicHype = (s) => clamp((0.5 * (s.buzz === undefined ? 70 : s.buzz) + 0.5 * (s.rating || 0) - 40) / 45, 0, 1);
  const cosmicFair = (s) => COSMIC.fair[0] + (COSMIC.fair[1] - COSMIC.fair[0]) * cosmicHype(s);
  // dollars past what this guest thinks is fair for cosmic (0 or less: happy to pay). VIPs never mind.
  const cosmicOver = (s, g) => g.kind === 'vip' ? -9 : cosmicPrice(s) - cosmicFair(s) * (g.trait === 'cheapskate' ? 0.6 : 1) * (g.fairK || 1);
  // how many come at night: a few more under the old +$1, the same up to fair, fewer past it (exactly 1 at +$1)
  const cosmicCrowd = (s) => { const p = cosmicPrice(s); return clamp(p < COSMIC.bonus ? 1 + COSMIC.ease * (COSMIC.bonus - p) : 1 - COSMIC.drop * Math.max(0, p - cosmicFair(s)), 0.3, 1.1); };
  // today's cosmic takings, for the closing report (s.cosm, reset at closing; pure bookkeeping)
  // games: every lane game sold or played at night (a night game sold at the desk counts there, once); take and extra:
  // the money, counted where it is paid (at the lane or at the desk); free: contract, member and won games
  const cosmOf = (s) => s.cosm || (s.cosm = { games: 0, take: 0, extra: 0, free: 0, pricey: 0 });
  function cosmPaid(s, pr, extra) { const C = cosmOf(s); C.take = Math.round((C.take + pr) * 100) / 100; C.extra = Math.round((C.extra + extra) * 100) / 100; }
  function cosmTally(s, g, o, pr, extra) { const C = cosmOf(s); if (g.cosSold && g.prepaid === o.id) { g.cosSold = 0; return; } /* sold at the desk tonight: counted there */ g.cosSold = 0; C.games++; shortGrumble(s, g); if (pr > 0) cosmPaid(s, pr, extra); else if (!(g.prepaid === o.id && !g.member)) C.free++; }
  // a guest paying the cosmic extra past what they think is fair: grumpier, leaves a little sooner, says so (no dice)
  const COSMIC_NO = ['Not paying that for cosmic.', 'Too much for glow pins. Just looking.', 'We will bowl another night.'];
  const COSMIC_GRUMBLE = ['Pricey cosmic...', 'Glow pins are not worth {p} extra.', '{p} more just for the lights?!', 'The disco ball costs HOW much?', 'Cosmic is fun, but {p} extra...'];
  function cosmicGrumble(s, g) {
    const ex = cosmicOver(s, g); if (!(ex > 0)) return;
    g.mood -= COSMIC.mood + 2 * ex; g.stay -= 8; flag(g, 'pricey'); const C = cosmOf(s); C.pricey++;
    const p = cosmicPrice(s); let k = (g.id + C.pricey) % COSMIC_GRUMBLE.length; if (k === C.last) k = (k + 1) % COSMIC_GRUMBLE.length; C.last = k; // never the same line twice in a row
    think(g, COSMIC_GRUMBLE[k].replace('{p}', '$' + (p % 1 ? p.toFixed(2) : p)), 3);
  }
  function cosmicReport(s) {
    const C = s.cosm || {}, p = cosmicPrice(s), f = cosmicFair(s);
    const r = { price: p, fair: Math.round(f * 2) / 2, games: C.games || 0, take: C.take || 0, extra: C.extra || 0, free: C.free || 0, pricey: C.pricey || 0, crowd: cosmicCrowd(s) };
    if (s.cosmicFrom !== undefined) { const F = startFeel(s); Object.assign(r, { start: Math.round(F.min), late: C.late || 0, dark: C.dark || 0, short: C.short || 0, darkOK: Math.ceil(F.darkOK / 10) * 10, owlLate: Math.floor(F.owlLate / 10) * 10 }); } // when it started, and who minded (Dec 12 2026)
    return r;
  }
  function scheduleCoupon(s, day, pct) {
    pct = clamp(Math.round(pct === undefined ? COUPON.pct : pct), 5, 75); day = Math.floor(day);
    if (!(day > s.day)) return { ok: false, reason: 'Pick tomorrow or later, so word gets around.' };
    if (day > s.day + 14) return { ok: false, reason: 'Too far ahead.' };
    s.coupons = (s.coupons || []).filter(c => c.day !== day); s.coupons.push({ day, pct }); s.coupons.sort((a, b) => a.day - b.day);
    emit(s, { type: 'toast', text: '\u{1F39F} Coupon day booked: day ' + day + ', ' + pct + '% off games and shoes.' }); return { ok: true };
  }
  function cancelCoupon(s, day) { const n = (s.coupons || []).length; s.coupons = (s.coupons || []).filter(c => c.day !== day); return { ok: s.coupons.length < n }; }
  // morning warnings: our coupon day tomorrow / today, the rival's coupon day (MegaBowl), loud like trouble
  function couponMorning(s) {
    if (!s.clerkTold && clerkUnlocked(s) && s.objects.some(o => o.type === 'desk') && !s.staff.some(q => q.type === 'clerk')) { s.clerkTold = true; emit(s, { type: 'toast', text: '\u{1F6CE} Coach Spare: Tired of checking every party in? Hire a Desk Clerk (Staff). They run the desk for you, and you can still tap the desk to take a check-in over.' }); } // the desk works both ways (Andy, Dec 7 2026)
    if (s.late) lateMorning(s); // late nights: tomorrow's posters, tonight's crew (Dec 12 2026)
    s.coupons = (s.coupons || []).filter(c => c.day >= s.day);
    const tm = (s.coupons || []).find(c => c.day === s.day + 1), td = couponToday(s);
    if (tm) emit(s, { type: 'alert', kind: 'coupon', text: '\u{1F39F} Coupon day tomorrow (' + tm.pct + '% off): expect a crowd. Stock shoes and balls, and get a clerk on the desk.' });
    if (td) { emit(s, { type: 'alert', kind: 'coupon', text: '\u{1F39F} COUPON DAY! ' + td.pct + '% off games and shoes. Here they come.' }); bumpBuzz(s, 6); }
    if (s.day >= 5 && !s.scenarioNoRival && (s.rivalCoupon || 0) < s.day && rand(s) < 0.16) s.rivalCoupon = s.day + 1;
    if (s.rivalCoupon === s.day + 1) emit(s, { type: 'alert', kind: 'rival', text: '\u{1F574} Chet Megabuck: "MegaBowl coupon day tomorrow. Half price, free fog. Enjoy the quiet, little alley."' });
    if (margeCouponDay(s)) emit(s, { type: 'alert', kind: 'rival', text: '\u{1F45C} Marge\'s Bowling Surplus has a coupon day: "Two balls for the price of one (they were yours anyway)." Fewer guests today.' });
    if (s.rivalCoupon === s.day) emit(s, { type: 'alert', kind: 'rival', text: '\u{1F574} MegaBowl is running a coupon day: fewer guests today. Chet sent a fruit basket. It is mostly lemons.' });
  }
  const rivalCouponMult = (s) => s.rivalCoupon === s.day ? COUPON.rivalCut : 1;
  const fairOf = (g) => (FAIR_PRICE[g.kind] || 1.3) * (g.trait === 'cheapskate' ? 0.8 : 1) * (g.fairK || 1); // g.fairK: MegaBowl's $2 games (starting situations, Dec 11 2026)
  // the venue's price level: average of what things cost against their usual price (1 = usual)
  function priceLevel(s) { let n = 0, t = 0; for (const o of s.objects) { const d = DEFS[o.type]; if (!(d.price > 0) || d.kind === 'restroom') continue; t += priceRatio(o) * (o.type === 'lane' ? 3 : 1); n += o.type === 'lane' ? 3 : 1; } return n ? t / n : 1; }
  const valueMult = (s) => clamp(1 + 0.8 * (1 - priceLevel(s) * couponMult(s)), 0.3, 1.3); // cheap: crowds; dear: a trickle
  function valueRating(s) { const p = priceLevel(s); return { level: Math.round(p * 100), word: p <= 0.85 ? 'Bargain' : p <= 1.15 ? 'Fair' : p <= 1.5 ? 'Pricey' : 'Rip-off', mult: valueMult(s) }; }
  function pickShop(s, g) {
    const pro = (g.visits && g.visits.lane) ? s.objects.find(o => o.type === 'proshop' && proOpen(s, o) && o.price <= g.wallet) : null;
    if (pro) return pro; // bowlers stop at a stocked, staffed Pro Shop first
    const shops = s.objects.filter(o => DEFS[o.type].kind === 'shop' && o.type !== 'proshop' && !o.broken && o.price <= g.wallet);
    return shops.length ? nearestBy(g, shops) : null;
  }

  function stepGuest(s, g, dt) {
    if (g.delay > 0) { g.delay -= dt; return; }
    if (g.away) g.away = false; // back for their booked lane (Dec 8 2026)
    g.age += dt;
    const hungerRate = (g.kind === 'kid' ? 0.8 : 0.55) * (g.trait === 'foodie' ? 1.4 : 1);
    g.hunger = clamp(g.hunger - dt * hungerRate * NEED_RATE, 0, 100);
    g.bladder = clamp(g.bladder - dt * 0.4 * NEED_RATE, 0, 100);
    g.thoughtT -= dt * REAL; if (g.thoughtT <= 0) g.thought = ''; if (g.thLock > 0) g.thLock -= dt * REAL; // bubbles last real seconds
    const funScaled = clamp(g.fun * 1.1 + 15, 0, 100);
    const target = 0.30 * g.hunger + 0.2 * g.bladder + 0.35 * funScaled + 0.15 * envScore(s, g) - (s.blackout > 0 ? 8 : 0) + (g.trait === 'optimist' ? 6 : g.trait === 'grump' ? -6 : 0) - ((s.mods && s.mods.expect) || 0);
    g.mood += (target - g.mood) * Math.min(1, dt * 0.25);
    if (s.cosmicFrom !== undefined) startGuest(s, g); if (s.late && isLate(s)) lateGuest(s, g, dt); // the cosmic start and late nights (Dec 12 2026)
    g.mood = clamp(g.mood, 0, 100);

    if ((g.state === 'walk' || g.state === 'wait') && s.litter.length < 70 && rand(s) < dt * (g.state === 'walk' ? REAL : 1) * (g.kind === 'teen' || g.kind === 'kid' ? 0.024 : 0.012) * (g.trait === 'clumsy' ? 2 : 1) * (g.fast ? 1.5 : 1) * (g.mood < 35 ? 2.5 : 1)) { // unhappy guests make more mess (fix 6)
      let binNear = false;
      for (const o of s.objects) if (o.type === 'bin' && Math.abs(o.x - g.x) + Math.abs(o.y - g.y) < 6) { binNear = true; break; }
      if (!binNear || rand(s) < 0.2) s.litter.push({ x: g.x, y: g.y });
    }

    const cLock = g.contract && !g.exiting;
    const tLock = cLock || g.tourney && s.tourney && s.tourney.state === 'running' && s.tourney.id === g.tourney && g.mood >= 8;
    if (g.group && !g.tourney && g.state !== 'leaving' && g.age < g.stay - 12 && s.guests.some(q => q !== g && q.group === g.group && q.state === 'leaving')) g.stay = g.age + 12;
    const windDown = g.state !== 'deskwait' && s.dayTime > closeAt(s) - (s.late && lateTonight(s) ? LATE.windDown : 8) + (g.id % 6); // the evening winds down: from about 9:10 PM guests start heading home (shop on the way out), not all at once at closing (Dec 8 2026)
    if (!tLock && g.state !== 'leaving' && g.state !== 'using' && !g.exiting && (g.fun >= 92 || g.age > g.stay || g.mood < 8 || windDown)) {
      if (g.state === 'queue') leaveQueue(s, g);
      const happy = g.fun >= 50 && g.mood >= 40;
      const pz = (g.tickets >= PRIZE_MIN && !g.prizedExit) ? pickPrize(s, g) : null; g.prizedExit = true;
      const shop = pz || ((!g.shopped && happy && g.kind !== 'league') ? pickShop(s, g) : null);
      g.shopped = true;
      if (shop) {
        g.exiting = true; g.target = shop.id; think(g, 'Souvenir time!', 3);
        const a = accessOf(shop);
        if (startPath(s, g, a.x, a.y)) g.state = 'walk'; else sendOut(s, g);
      } else {
        think(g, g.fun >= 92 ? 'What a day!' : g.mood < 8 ? 'This place stinks!' : 'Time to go.', 4);
        sendOut(s, g);
      }
    }

    switch (g.state) {
      case 'choose': choose(s, g); break;
      case 'wait': g.timer -= dt; if (g.timer <= 0) g.state = 'choose'; break;
      case 'deskwait': break; // standing in the desk line (patience is the party's: stepDesk)
      case 'walk': {
        walk(g, dt, 2.4 * (g.fast ? 2 : 1));
        if (!g.path.length) {
          const o = s.objects.find(q => q.id === g.target);
          if (!o || o.broken) { think(g, 'Out of order!', 2); g.mood -= 2; g.state = 'choose'; break; }
          if (o.type === 'desk') { deskArrive(s, g, o); break; }
          if (DEFS[o.type].kind !== 'snack' && DEFS[o.type].kind !== 'restroom' && ((o.resv && o.resv !== g.contract) || (g.contract && o.resv !== g.contract))) { think(g, 'Reserved! Of course.', 2); g.state = 'choose'; g.target = null; break; }
          const okL = o.type !== 'lane' || laneOkFor(s, o, g, false), mineL = o.type === 'lane' && g.lbook ? lbById(s, g.lbook) : null, ownL = !!(mineL && lbLive(mineL, s) && mineL.lane === o.id);
          if (!okL && !ownL) { think(g, 'That lane is booked.', 2); g.state = 'choose'; g.target = null; break; } // the lane schedule (Dec 8 2026): someone else has it
          if (okL && (canStart(o, s) || (ownL && !o.anim && !o.users.length)) && !(o.type === 'lane' && matesComing(s, o, g))) beginUse(s, g, o);
          else { o.queue.push(g.id); g.state = 'queue'; g.qT = s.time; g.patience = rr(s, 18, 30) * (o.type === 'lane' && g.laneAssigned === o.id ? 3 : 1); if (ownL) g.patience = Math.max(g.patience, mineL.from - s.dayTime + LB.grace * 2); }
        }
        break;
      }
      case 'queue': {
        g.patience -= dt;
        const o = s.objects.find(q => q.id === g.target);
        if (!o || o.broken) { g.state = 'choose'; break; }
        if (g.patience <= 0) { leaveQueue(s, g); g.mood -= 5; flag(g, 'slow'); think(g, 'Too slow!', 3); g.state = 'choose'; }
        break;
      }
      case 'using': {
        if (!(s.blackout > 0)) g.timer -= dt;
        const o = s.objects.find(q => q.id === g.target);
        if (!o) { g.state = 'choose'; break; }
        if (o.type === 'lane' && o.anim && o.anim.players && (o.anim.players[0].guest === g.id || !o.users.includes(o.anim.players[0].guest))) animLane(s, o, g.useTotal - Math.max(0, g.timer));
        if (g.timer <= 0) endUse(s, g, o);
        break;
      }
      case 'leaving': {
        walk(g, dt, 2.6 * (g.fast ? 2 : 1));
        if (!g.path.length && g.y >= H - 1.5) leaveStore(s, g);
        else if (!g.path.length && !startPath(s, g, ENTRANCE.x, ENTRANCE.y)) { // walled into a pocket by new construction: after a few seconds they are escorted out instead of standing there forever
          g.lostT = (g.lostT || 0) + dt; if (g.lostT > 4) { g.x = ENTRANCE.x + 0.5; g.y = H - 1; think(g, 'A kind employee showed me out.', 2); leaveStore(s, g); }
        }
        break;
      }
    }
  }

  function leaveQueue(s, g) {
    const o = s.objects.find(q => q.id === g.target);
    if (o) o.queue = o.queue.filter(id => id !== g.id);
  }

  function walk(e, dt, speed) { // speed is in tiles per REAL second (dt is sim seconds)
    let move = speed * dt * REAL;
    while (move > 0 && e.path.length) {
      const n = e.path[0];
      const dx = n.x + 0.5 - e.x, dy = n.y + 0.5 - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= move) { e.x = n.x + 0.5; e.y = n.y + 0.5; e.path.shift(); move -= dist; }
      else { e.x += dx / dist * move; e.y += dy / dist * move; move = 0; }
    }
  }

  // Where a lane game is now (el: sim seconds since it started): whose turn, which phase and how far into it (pt 0-1),
  // which roll is on the lane (idx, with sub 0-1 through the ball), and how many of each bowler's rolls are done (P.done,
  // what the scoreboard shows). Sounds and strike notices fire as the balls land. The renderer only reads this.
  function animLane(s, o, el) {
    const a = o.anim; if (!a || !a.plan || !a.plan.length) return;
    const plan = a.plan; let i = Math.min(a.i || 0, plan.length - 1);
    while (i < plan.length - 1 && plan[i][0] <= el) i++;
    a.i = i;
    const [t1, pk, phc, r] = plan[i], t0 = i ? plan[i - 1][0] : 0, P = a.players[pk];
    if (a.guest !== P.guest) { a.guest = P.guest; a.name = P.name; a.rolls = P.rolls; a.total = P.total; a.checked = P.checked || 0; a.streak = P.streak || 0; }
    a.k = pk; a.ph = BOWL_PH[phc]; a.pt = clamp((el - t0) / Math.max(1e-6, t1 - t0), 0, 1); a.idx = r;
    a.sub = a.ph === 'ball' ? a.pt : (a.ph === 'react' || a.ph === 'back' || a.ph === 'beat') ? 1 : 0;
    { let nx = null; for (let j = i + 1; j < plan.length; j++) if (plan[j][1] !== pk) { nx = plan[j][1]; break; } a.next = nx; } // who is up after this turn
    const done = a.ph === 'ball' ? r + (a.pt >= 0.45 ? 1 : 0) : (a.ph === 'react' || a.ph === 'back' || a.ph === 'beat') ? r + 1 : r;
    P.done = Math.max(P.done || 0, done);
    if (a.ph === 'react') { const sp = frameSpans(P.rolls).find(f => r >= f[0] && r < f[1]); a.res = sp ? turnResult(P.rolls, sp[0], sp[1]) : 'meh'; }
    else if (a.ph === 'up') a.res = null;
    // audio cues only (no rules): the ball is released at sub .06 and hits the pins at sub .40 (the renderer's timeline)
    const key = pk * 100 + r;
    if (a.ph === 'ball' && a.sub >= 0.06 && a.rs !== key) { a.rs = key; emit(s, { type: 'sfx', name: 'roll', x: o.x + o.w / 2, y: o.y + o.h / 2, dur: (t1 - t0) * REAL * 0.34 }); }
    if (a.ph === 'ball' && a.sub >= 0.40 && a.pk !== key) {
      a.pk = key; const stand = Bowling.pinsStanding(a.rolls.slice(0, r)), pins = a.rolls[r];
      emit(s, { type: 'sfx', name: 'pins', x: o.x + o.w / 2, y: o.y + 1, pins, stand, strike: pins === 10 && stand === 10, spare: pins === stand && stand < 10 && stand > 0, gutter: pins === 0 });
    }
    for (let j = (a.checked || 0); j < Math.min(done, a.rolls.length); j++) {
      const stand = Bowling.pinsStanding(a.rolls.slice(0, j));
      if (a.rolls[j] === 10 && stand === 10) {
        s.stats.strikes++; a.streak++;
        emit(s, { type: 'sfx', name: 'strike', x: o.x + o.w / 2, y: o.y + o.h / 2, streak: a.streak });
        { const dl = decoOnLane(s, o.id); if (dl) emit(s, { type: 'strikefx', kind: dl.kind, lane: o.id, x: o.x + o.w / 2, y: o.y + 1.5 }); }
        unlock(s, 'FIRST_STRIKE');
        if (a.streak === 3) { unlock(s, 'TURKEY'); pa(s, a.name + ' just bowled a turkey! Three strikes in a row!'); }
        else if (s.stats.strikes === 1) pa(s, 'STRIKE! ' + a.name + ' knocked them all down. Somewhere, a pin is filing a complaint.');
      } else if (a.rolls[j] < stand) a.streak = 0;
      a.checked = j + 1;
    }
    P.streak = a.streak || 0; P.checked = a.checked || 0;
  }
  // Where the bowler stands on the approach, at any turn of the lane (Dec 11 2026, Andy: "putting lanes sideways makes the
  // bowlers look weird"). The lane's art is drawn in its unturned frame (approach at the bottom, pins at the top) and
  // turned; the bowler is drawn upright at the turned spot, seen from behind (pins up the screen), the side (dir 1: pins to
  // the right, -1: to the left) or the front (pins down the screen). up: art pixels (32 a tile) from the approach end to
  // the feet, behind the foul line (36 px); dx: pixels across the lane (a side view stands a little below the middle,
  // past the score plate; a front view stands back so the whole figure is on the lane, which the 3D view's texture
  // needs). Drawing only: the rules never read it. bowlerSpot(o) -> { x, y } in tiles, face (unit step toward the pins),
  // view, dir.
  const BOWLER_AT = [{ dx: 0, up: 11, view: 'back' }, { dx: 13, up: 28, view: 'side', dir: 1 }, { dx: 0, up: 34, view: 'front' }, { dx: -13, up: 28, view: 'side', dir: -1 }];
  function bowlerSpot(o) {
    const r = rotOf(o), w0 = r & 1 ? o.h : o.w, h0 = r & 1 ? o.w : o.h, b = BOWLER_AT[r], f = localPt(o, w0 / 2 + b.dx / 32, h0 - b.up / 32), F = FACING[r];
    return { x: f.x, y: f.y, face: { x: -F.x, y: -F.y }, view: b.view, dir: b.dir || 0, rot: r };
  }
  // whether a guest in a lane game is up on the approach now (drawn in the lane's art) or at the seats / walking between
  // (drawn as a guest): the bowler stands up and walks over in 'up' and walks back in 'back'
  function bowlerOnLane(o, gid) { const a = o && o.anim; return !!(a && a.plan && a.guest === gid && a.ph !== 'up' && a.ph !== 'back' && a.ph !== 'beat'); }

  // ------------------------------------------------------------------ staff
  function stepStaff(s, st, dt) {
    const speed = 3.0 * (0.9 + 0.05 * (st.skill || 1)) * (st.type === 'server' ? 1.15 : 1);
    if (st.off) { st.travT = 0; if (st.path && st.path.length) walk(st, dt, speed); return; } // on a break, off shift or a day off (stepStaffLife)
    if (st.sulkT > 0) { st.sulkT -= dt; return; }
    if (st.type === 'clerk') { // the Desk Clerk takes a desk nobody is behind, walks there, and stands behind it
      if (st.jobs && st.jobs.length) for (const j of st.jobs.slice()) { const why = jobDead(s, j); if (why) { endJob(s, st, j, why); continue; } st.job = j.id; finishJob(s, st); break; } // jobs you gave (a lost child, a guest who wants a manager...): dealt with from the desk, one at a time
      let d = s.objects.find(o => o.id === st.desk && o.type === 'desk');
      if (!d) { st.desk = 0; st.state = 'idle'; const free = s.objects.filter(o => o.type === 'desk' && !s.staff.some(q => q !== st && q.type === 'clerk' && q.desk === o.id)); d = free.sort((a, b) => deskLine(s, b.id).length - deskLine(s, a.id).length || a.id - b.id)[0]; if (!d) return; st.desk = d.id; }
      if (st.state === 'desk') { const bp = rotOf(d) ? localPt(d, (rotOf(d) & 1 ? d.h : d.w) / 2, 0.15) : null; st.x = bp ? bp.x : d.x + d.w / 2; st.y = bp ? bp.y : d.y + 0.15; return; }
      if (st.state !== 'goto') { const a = accessOf(d); if (startPath(s, st, a.x, a.y)) st.state = 'goto'; else { st.state = 'desk'; return; } }
      walk(st, dt, speed); if (!st.path.length) { st.state = 'desk'; const bp = rotOf(d) ? localPt(d, (rotOf(d) & 1 ? d.h : d.w) / 2, 0.15) : null; st.x = bp ? bp.x : d.x + d.w / 2; st.y = bp ? bp.y : d.y + 0.15; }
      return;
    }
    if (st.trait === 'charming') for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - st.x) + Math.abs(g.y - st.y) < 3) g.mood = clamp(g.mood + dt * 1.2, 0, 100);
    if (st.state === 'work') {
      st.timer -= dt;
      if (st.timer <= 0) {
        if (st.job) { finishJob(s, st); st.target = null; st.state = 'idle'; st.litterRef = null; st.path = []; return; } // a job you gave (Dec 9 2026)
        if (st.type === 'handyman') {
          const o = s.objects.find(q => q.id === st.target);
          if (o && !o.closed) { o.cond = Math.min(st.trait === 'sloppy' ? 85 : st.quirk === 'clumsy' ? 80 : 100, maxCond(o)); o.broken = false; o.repairing = false; o.pins = 0; o.neglect = 0; addXp(s, st, 10); }
        } else if (st.type === 'janitor') {
          const rad = 1.2 + 0.25 * (st.skill || 1); const before = s.litter.length;
          s.litter = s.litter.filter(l => l !== st.litterRef && !(Math.abs(l.x - st.x) < rad && Math.abs(l.y - st.y) < rad));
          addXp(s, st, 2 * Math.max(1, before - s.litter.length));
        }
        if (st.type === 'server' && st.order) { // picked it up at the counter: now to the table; or delivered
          const ord = st.order;
          if (st.leg === 'pickup') { const t = s.objects.find(x => x.id === ord.table); if (t && (() => { const ta = accessOf(t); return startPath(s, st, ta.x, ta.y); })()) { st.leg = 'deliver'; st.state = 'goto'; if (!st.path.length) { st.state = 'work'; st.timer = 0.8; } return; } }
          else deliverOrder(s, st, ord);
          st.order = null; st.leg = null;
        }
        st.target = null; st.state = 'idle'; st.litterRef = null;
      }
      return;
    }
    // Staff walk at a real pace now (REAL), so a trip takes a twelfth of the sim time it did. The time saved is added to the
    // job they walked to (travT), so a handyman, janitor or server still gets through the same work in an in-game hour.
    if (st.job) { // on the way to a job you gave: walk there (any worker, a guard too), then do it
      if (st.path && st.path.length) { walk(st, dt, speed); st.travT = (st.travT || 0) + dt * (REAL - 1); if (!st.path.length) { const j = jobsOf(st).find(q => q.id === st.job); st.state = 'work'; st.timer = (j ? jobTime(st, j, s.objects.find(q => q.id === j.target)) : 1) + st.travT; st.travT = 0; } return; }
      { const jj = jobsOf(st).find(q => q.id === st.job) || { k: '' }; st.state = 'work'; st.timer = jobTime(st, jj, s.objects.find(q => q.id === jj.target)); } return;
    }
    if (st.jobs && st.jobs.length && !st.order && startJob(s, st)) return; // jobs you gave come before his own rounds, in your order
    if (st.path && st.path.length && !['mascot', 'security', 'ballrunner', 'shoecleaner', 'rinkguard', 'usher', 'projectionist', 'concession', 'coach', 'bartender'].includes(st.type)) { walk(st, dt, speed); st.travT = (st.travT || 0) + dt * (REAL - 1); if (!st.path.length) { st.state = 'work'; st.timer = workTime(st, st.target ? s.objects.find(q => q.id === st.target) : null) + st.travT; st.travT = 0; } return; }
    if (st.state === 'goto') { st.state = 'work'; st.timer = workTime(st, st.target ? s.objects.find(q => q.id === st.target) : null); return; }

    if (st.type === 'handyman') {
      let best = null, bd = 1e9;
      for (const o of s.objects) {
        if (DEFS[o.type].kind === 'decor' || o.closed) continue;
        const claimed = s.staff.some(q => q !== st && q.type === 'handyman' && q.target === o.id);
        if (claimed) continue;
        const need = o.broken ? 100 : (o.cond < Math.min(55, maxCond(o) - 8) || (o.pins || 0) > 0 ? 100 - o.cond : 0);
        if (!need) continue;
        const a = accessOf(o); const dd = Math.abs(a.x - st.x) + Math.abs(a.y - st.y) - need * (o.broken ? 1.0 : 0.2);
        if (dd < bd) { bd = dd; best = o; }
      }
      if (best) { const a = accessOf(best); st.target = best.id; best.repairing = true; st.state = startPath(s, st, a.x, a.y) ? 'goto' : 'idle'; if (st.state === 'goto' && !st.path.length) { st.state = 'work'; st.timer = workTime(st, best); } }
    } else if (st.type === 'janitor') {
      let best = null, bd = 1e9;
      for (const l of s.litter) {
        if (s.staff.some(q => q !== st && q.type === 'janitor' && q.litterRef === l)) continue;
        const dd = Math.abs(l.x - st.x) + Math.abs(l.y - st.y); if (dd < bd) { bd = dd; best = l; }
      }
      if (best) {
        st.litterRef = best; const tx = clamp(Math.floor(best.x), 0, W - 1), ty = clamp(Math.floor(best.y), 0, H - 1);
        if (grid(s)[ty * W + tx]) { s.litter.splice(s.litter.indexOf(best), 1); st.litterRef = null; return; }
        st.state = startPath(s, st, tx, ty) ? 'goto' : 'idle';
        if (st.state === 'goto' && !st.path.length) { st.state = 'work'; st.timer = 1.5; }
      }
    } else if (st.type === 'server') { // the oldest order first: to its counter, then to its table
      s.orders = (s.orders || []).filter(o2 => s.guests.some(g => g.id === o2.guest && !g.gone && g.state !== 'leaving') && s.time - o2.t < 120);
      const ord = s.orders.find(o2 => !s.staff.some(q => q !== st && q.order === o2));
      if (ord) { const c = s.objects.find(x => x.id === ord.counter); if (c) { const a = accessOf(c); st.order = ord; st.leg = 'pickup'; s.orders.splice(s.orders.indexOf(ord), 1);
        st.state = startPath(s, st, a.x, a.y) ? 'goto' : 'idle'; if (st.state === 'goto' && !st.path.length) { st.state = 'work'; st.timer = 1.2; } if (st.state === 'idle') { st.order = null; } } }
    } else if (st.type === 'usher' || st.type === 'projectionist' || st.type === 'concession') { // the movie theater's crew stand at their posts by its door (Dec 9 2026)
      const th = s.objects.filter(o => o.type === 'theater'); if (!th.length) return; const o = th[st.id % th.length];
      if (st.path && st.path.length) { walk(st, dt, speed); return; }
      const a = accessOf(o), tx = clamp(a.x + (st.type === 'usher' ? -1 : st.type === 'concession' ? 1 : 0), 0, W - 1), ty = a.y;
      if (Math.abs(st.x - tx - 0.5) + Math.abs(st.y - ty - 0.5) > 1.2 && !grid(s)[ty * W + tx]) startPath(s, st, tx, ty);
    } else if (st.type === 'coach' || st.type === 'bartender') { // Dec 10 2026: the Coach at his lesson's lane (else by the lanes), the Bartender behind the Lounge's bar
      if (st.type === 'coach' && st.lesson) { const l = s.objects.find(q => q.id === st.lesson); if (!l || !l.anim || l.broken) { st.lesson = 0; st.lessons = (st.lessons || 0) + 1; addXp(s, st, 6); } }
      const o = st.type === 'bartender' ? s.objects.filter(q => q.type === 'lounge')[st.id % Math.max(1, count(s, 'lounge'))] : st.lesson ? s.objects.find(q => q.id === st.lesson) : s.objects.filter(q => q.type === 'lane')[st.id % Math.max(1, count(s, 'lane'))];
      if (!o) return; if (st.path && st.path.length) { walk(st, dt, speed); return; }
      const a = accessOf(o), tx = clamp(a.x + (st.type === 'coach' ? 1 : 0), 0, W - 1), ty = a.y;
      if (Math.abs(st.x - tx - 0.5) + Math.abs(st.y - ty - 0.5) > 1.2 && !grid(s)[ty * W + tx]) startPath(s, st, tx, ty);
    } else if (st.type === 'rinkguard') { // Dec 9 2026: skates slow laps round the rink's edge (a hash, not the dice)
      const rk = s.objects.filter(o => o.type === 'rink'); if (!rk.length) return;
      if (st.path && st.path.length) { walk(st, dt, 1.2 / 4); return; }
      st.timer -= dt; if (st.timer > 0) return; st.timer = 4;
      const o = rk[st.id % rk.length], k = Math.floor(s.time / 4 + st.id) % 4, a = accessOf(o), spots = [[a.x, a.y], [o.x - 1, o.y + (o.h >> 1)], [o.x + (o.w >> 1), o.y - 1], [o.x + o.w, o.y + (o.h >> 1)]];
      for (let t = 0; t < 4; t++) { const [tx, ty] = spots[(k + t) % 4]; if (tx >= 0 && ty >= 0 && tx < W && ty < H && !grid(s)[ty * W + tx] && startPath(s, st, tx, ty)) break; }
    } else { // mascot, security: patrol
      st.timer -= dt;
      if (st.timer <= 0) {
        st.timer = rr(s, 3, 7);
        for (let tries = 0; tries < 8; tries++) {
          const sp = openSpot(s), tx = Math.floor(sp.x), ty = Math.floor(sp.y);
          if (!grid(s)[ty * W + tx] && startPath(s, st, tx, ty)) break;
        }
      } else if (st.path && st.path.length) walk(st, dt, (st.type === 'security' ? 2.2 : 1.8) / 4); // a patrol strolls (REAL): about 3x the ground an hour it used to cover, not 12x
    }
  }

  // ------------------------------------------------------------------ the Front Desk (fix 5, Andy Dec 7 2026)
  // Every walk-in party (and every booking) checks in at a Front Desk before it bowls: party size, shoe sizes, a lane,
  // payment. Early on the player does it (a check-in card in game.js), later a Desk Clerk does. With no human at the
  // controls (bots, tests, the title demo) the desk checks parties in by itself after DESK.auto seconds.
  const partyKey = (g) => g.group ? 'g' + g.group : 'p' + g.id;
  const deskQ = (s) => (s.desk || (s.desk = { q: [], nextId: 1, done: 0, lost: 0 })).q;
  function deskEntry(s, g) { const k = partyKey(g); return deskQ(s).find(e => e.key === k); }
  function goDesk(s, g) {
    const desks = s.objects.filter(o => o.type === 'desk'); if (!desks.length) return false;
    let e = deskEntry(s, g);
    if (!e) {
      const mates = g.group ? s.guests.filter(q => q.group === g.group && q.checkin === 1 && !q.gone && !q.exiting) : [g];
      const load = (o) => deskQ(s).filter(x => x.desk === o.id).length * 5 + Math.abs(accessOf(o).x - g.x) + Math.abs(accessOf(o).y - g.y);
      const desk = desks.slice().sort((a, b) => load(a) - load(b) || a.id - b.id)[0];
      e = { id: s.desk.nextId++, key: partyKey(g), ids: mates.map(q => q.id), desk: desk.id, state: 'walk', t: s.time, at: 0, waited: 0, work: 0, by: 0, booked: g.contract || 0, kind: mates.length === 1 ? 'solo' : (g.groupKind || 'group') };
      if (g.lbook) e.lbook = g.lbook; // booked by phone: quick, and their lane is waiting (Dec 8 2026)
      deskQ(s).push(e);
    }
    const o = s.objects.find(q => q.id === e.desk); if (!o) return false;
    const a = accessOf(o);
    if (!startPath(s, g, a.x, a.y)) return false;
    g.target = o.id; g.state = 'walk'; if (e.ids[0] === g.id) think(g, e.ids.length > 1 ? 'Party of ' + e.ids.length + ', checking in!' : 'Checking in!', 2);
    return true;
  }
  function deskArrive(s, g, o) {
    g.state = 'deskwait'; g.target = o.id; g.path = [];
    const e = deskEntry(s, g); if (!e) { g.checkin = 0; g.state = 'choose'; return; }
    if (e.state === 'walk') { e.state = 'wait'; e.at = s.time; }
  }
  const deskLine = (s, deskId) => deskQ(s).filter(e => e.desk === deskId && e.state === 'wait').sort((a, b) => (b.booked || b.lbook ? 1 : 0) - (a.booked || a.lbook ? 1 : 0) || a.at - b.at || a.id - b.id); // bookings go to the front (Dec 7 2026: they missed their slot waiting behind walk-ins; Dec 8: phone bookings too)
  const clerkUnlocked = (s) => s.day >= DESK.clerkDay || ((s.stats && s.stats.checkins) || 0) >= DESK.clerkCheckins;
  const deskClerk = (s, deskId) => s.staff.find(q => q.type === 'clerk' && q.desk === deskId && q.state === 'desk');
  function laneNo(s, o) { return s.objects.filter(q => q.type === 'lane').sort((a, b) => a.x - b.x || a.y - b.y).indexOf(o) + 1; }
  // lanes a party could be given, best first (free and in good shape beats busy; Coach Spare suggests the first)
  function laneChoices(s, e) {
    const c = e.booked ? contractById(s, e.booked) : null, deco = decoFor(s, e);
    const lanes = s.objects.filter(o => o.type === 'lane' && !o.broken && (c ? o.resv === c.id : !o.resv) && !(s.tourney && s.tourney.state === 'running' && o.id && false));
    const size = e.ids.filter(id => s.guests.some(q => q.id === id && !q.gone)).length || 1, sched = !c && !(deco && deco.lanes.length);
    const pre = e.lbook ? lbById(s, e.lbook) : null;
    const out = lanes.map(o => {
      const waiting = s.guests.filter(q => q.laneAssigned === o.id && q.checkin === 2 && !q.gone && q.state !== 'using' && q.state !== 'leaving' && !(q.visits && q.visits.lane)).length;
      const busy = !!o.anim || o.users.length > 0;
      // the lane schedule (Dec 8 2026): when this lane is next free for the whole party's game
      const at = !sched ? null : pre && lbLive(pre, s) ? (pre.lane === o.id ? pre.from : null) : laneNextFree(s, o, size, e.key);
      const free = sched ? at !== null && at <= s.dayTime + 0.01 : !busy && !o.queue.length && !waiting;
      const left = o.anim && o.users.length ? Math.max(0, ...o.users.map(id => { const q = s.guests.find(x => x.id === id); return q ? q.timer : 0; })) : 0;
      return { id: o.id, n: laneNo(s, o), free, busy, wait: sched ? (at === null ? 999 : Math.round(Math.max(0, at - s.dayTime) * 10) / 10) : Math.round(left + waiting * 25 + o.queue.length * 20), at, atText: at === null ? 'full tonight' : at <= s.dayTime + 0.01 ? 'free now' : clockHM(at), cond: Math.round(o.cond), deco: !!(deco && deco.lanes.includes(o.id)) };
    });
    out.sort((a, b) => (b.deco - a.deco) || (b.free - a.free) || (a.wait - b.wait) || (b.cond - a.cond) || (a.n - b.n));
    return out;
  }
  function decoFor(s, e) { const m = e.ids.map(id => s.guests.find(q => q.id === id)).find(Boolean); if (!m) return null; return (s.decos || []).find(d => (d.grp && d.grp === m.group) || (d.contract && d.contract === m.contract)) || null; }
  // what the check-in card shows: party, shoes needed vs clean stock, lanes, price, patience
  function deskInfo(s, e) {
    const ms = e.ids.map(id => s.guests.find(q => q.id === id)).filter(Boolean), sh = {}, shoesOn = shoesOnAt(s);
    for (const g of ms) sh[g.shoeB] = (sh[g.shoeB] || 0) + 1;
    const shoes = Object.keys(sh).map(b => ({ b, label: (SHOE_BUCKETS.find(x => x.id === b) || { label: b }).label, need: sh[b], have: shoesOn ? Math.max(0, cleanShoes(s, b)) : sh[b] }));
    const lanes = laneChoices(s, e), price = lanes.length ? (s.objects.find(o => o.id === lanes[0].id) || { price: 0 }).price : 0;
    const len = bookLen(s, ms.length || 1, true), pre = e.lbook ? lbById(s, e.lbook) : null;
    return { id: e.id, size: ms.length, kinds: ms.map(g => g.kind), names: ms.map(g => g.name), shoes, short: shoes.filter(x => x.have < x.need), shoesOn, lanes, suggest: lanes.length && lanes[0].wait < 999 ? lanes[0].id : 0,
      price, total: e.booked ? 0 : price * ms.length, booked: !!e.booked || !!(pre && lbLive(pre, s)), phone: !!(pre && lbLive(pre, s)), waited: Math.round(e.waited), patience: e.booked || e.lbook ? DESK.patience * 2 : DESK.patience, by: e.by, desk: e.desk, hue: ms[0] ? ms[0].hue : 0,
      len, want: ms.length + (ms.length === 1 ? ' person, ' : ' people, ') + lenText(len) }; // "4 people, 2 hours": what the party asks for (Dec 8 2026)
  }
  // the next party waiting for the player (not one a clerk is already serving, unless take = true)
  function deskHead(s, take) {
    for (const o of s.objects) if (o.type === 'desk') { const L = deskLine(s, o.id); if (L.length && (take || !deskClerk(s, o.id))) return L[0]; }
    return null;
  }
  const nearestBucket = (s, b, used) => { const i = SHOE_BUCKETS.findIndex(x => x.id === b); let best = null, bd = 9; SHOE_BUCKETS.forEach((x, j) => { if (cleanShoes(s, x.id) - (used[x.id] || 0) > 0 && Math.abs(j - i) < bd) { bd = Math.abs(j - i); best = x.id; } }); return best; };
  // checkIn(s, entryId, { lane, away }): the check-in itself. lane 0 = no lane (they play the rest of the place).
  function checkIn(s, id, choice) {
    choice = choice || {};
    const Q = deskQ(s), e = Q.find(x => x.id === id); if (!e) return { ok: false, reason: 'That party has gone.' };
    const ms = e.ids.map(i => s.guests.find(q => q.id === i)).filter(g => g && !g.gone);
    Q.splice(Q.indexOf(e), 1);
    const desk = s.objects.find(o => o.id === e.desk) || { x: ENTRANCE.x, y: H - 3, w: 1, h: 1 };
    if (choice.away) { for (const g of ms) { g.checkin = 2; g.mood -= 12; flag(g, 'slow'); think(g, 'Turned away at the desk!', 3); g.exiting = true; sendOut(s, g); } s.rating = clamp(s.rating - 0.6 * earlyRating(s), 0, 100); s.desk.lost++; return { ok: true, away: true }; }
    const info = laneChoices(s, e), deco = decoFor(s, e);
    let lanes = [], bk = null;
    if (e.booked || (deco && deco.lanes.length)) lanes = info.filter(l => l.deco || e.booked).map(l => l.id);
    else if (ms.length && ms.length <= DEFS.lane.cap && choice.lane !== 0 && s.objects.some(o => o.type === 'lane')) { // the lane schedule (Dec 8 2026): a lane for the party's game, now or at the next free time
      bk = deskBook(s, e, ms, choice.lane || undefined);
      if (bk.declined) { // the next free time is too long a wait for them: they go home, no harm done ("we'll come another day")
        for (const g of ms) { g.checkin = 2; g.mood = clamp(g.mood - 6, 0, 100); think(g, 'No lane until ' + clockHM(bk.at) + '? Another day!', 3); g.exiting = true; g.noReview = true; sendOut(s, g); }
        s.desk.done++; emit(s, { type: 'checkin', id: e.id, size: ms.length, lane: 0, declined: true, at: bk.at, by: choice.by || 'you' });
        return { ok: true, declined: true, at: bk.at, lanes: [], paid: 0, swapped: 0, text: bk.text };
      }
      lanes = bk.lanes;
    }
    if (!lanes.length && !bk && choice.lane !== 0) { const pick0 = choice.lane === undefined ? (info[0] ? info[0].id : 0) : choice.lane; if (pick0) lanes = [pick0]; for (const l of info) if (lanes.length < Math.ceil(ms.length / 4) && !lanes.includes(l.id)) lanes.push(l.id); }
    const shoesOn = shoesOnAt(s), used = {}, mem = memberVisit(s, e, ms, lanes); let paid = 0, swapped = 0; // members bowl free (Dec 10 2026)
    const atT = bk && bk.booking ? Math.max(s.dayTime, bk.booking.from) : s.dayTime, nightD = atT >= DAY_LENGTH * cosmicFrom(s), cxd = nightD ? cosmicPrice(s) : 0; // a game that starts once the lights go down is sold at the cosmic price (Dec 12 2026)
    ms.forEach((g, i) => {
      g.checkin = 2; g.state = 'choose'; g.target = null; g.path = [];
      const lane = lanes.length ? s.objects.find(o => o.id === lanes[Math.min(lanes.length - 1, Math.floor(i / 4))]) : null;
      g.laneAssigned = lane ? lane.id : 0;
      if (lane && shoesOn) { // hand out shoes: the right size, or the nearest one there is (a bit unhappy)
        if (cleanShoes(s, g.shoeB) - (used[g.shoeB] || 0) > 0) used[g.shoeB] = (used[g.shoeB] || 0) + 1;
        else { const nb = nearestBucket(s, g.shoeB, used); if (nb) { g.shoeB = nb; used[nb] = (used[nb] || 0) + 1; g.mood -= 4; swapped++; think(g, 'These shoes are not my size...', 3); } }
      }
      const cosNo = lane && nightD && cxd > 0 && !g.contract && !mem && cosmicOver(s, g) > COSMIC.balk; // far past their fair cosmic price: no game tonight (no dice, Dec 12 2026)
      if (cosNo) { g.laneAssigned = 0; flag(g, 'pricey'); g.fl.cosmicNo = 1; g.mood -= 5; s.stats.priceySkips = (s.stats.priceySkips || 0) + 1; const C = cosmOf(s); C.pricey++; think(g, '$' + (cosmicPrice(s) % 1 ? cosmicPrice(s).toFixed(2) : cosmicPrice(s)) + ' extra for cosmic? We will just look around.', 3); }
      else if (lane && !g.contract && g.kind !== 'vip' && priceRatio(lane) * couponMult(s) > fairOf(g) && rand(s) < (priceRatio(lane) * couponMult(s) - fairOf(g)) / (fairOf(g) * 0.6)) { /* past their fair price, more and more say no */ g.laneAssigned = 0; flag(g, 'pricey'); g.mood -= 5; s.stats.priceySkips = (s.stats.priceySkips || 0) + 1; think(g, 'How much?! We will just look around.', 3); }
      else if (lane && mem) { g.member = 1; g.prepaid = lane.id; think(g, 'Member! We bowl free.', 2); }
      else if (lane && !g.contract && g.wallet >= lane.price + cxd) { const lp = Math.round(lane.price * couponMult(s) * 100) / 100 + cxd; g.wallet -= lp; g.spent += lp; s.cash += lp; s.totalEarned += lp; lane.earned += lp; s.stats.dayProfit += lp; tally(s, 'lanes', lp); paid += lp; g.prepaid = lane.id; if (nightD) { cosmPaid(s, lp, cxd); cosmOf(s).games++; g.cosSold = 1; } g.cosPaid = cxd; } // a grumble about the price waits for the game itself (said here, 'Our lane is ready!' would cover it at once)
      else if (lane && !g.contract) g.laneAssigned = 0;
      g.mood = clamp(g.mood + (e.waited < 15 ? 2 : 0), 0, 100);
      if (bk && bk.booking && g.laneAssigned) g.lbook = bk.booking.id;
    });
    const B = bk && bk.booking, wait = B ? Math.max(0, B.from - s.dayTime) : 0;
    if (B && wait >= 1) { const ms2 = ms.filter(g => g.lbook === B.id);
      if (wait > LB.stay && !B.away) sendAway(s, B, ms2); // a long wait: they come back at their time
      else for (const g of ms2) { g.stay = Math.max(g.stay, g.age + (B.to - s.dayTime) + 15); think(g, 'Lane ' + laneNo(s, s.objects.find(o => o.id === B.lane)) + ' at ' + clockHM(B.from) + '!', 3); } } // a short one: they stay and play
    if (paid) emit(s, { type: 'cash', x: desk.x + desk.w / 2, y: desk.y + desk.h, amount: paid });
    emit(s, { type: 'sfx', name: 'coin', x: desk.x + 1, y: desk.y });
    s.desk.done++; s.stats.checkins = (s.stats.checkins || 0) + 1;
    emit(s, { type: 'checkin', id: e.id, size: ms.length, lane: lanes[0] || 0, swapped, by: choice.by || 'you', at: B ? B.from : null, wait, full: !!(bk && bk.full) });
    return { ok: true, lanes, paid, swapped, booking: B ? B.id : 0, at: B ? B.from : null, wait, away: !!(B && B.away), full: !!(bk && bk.full) };
  }
  function deskLeave(s, e) {
    const Q = deskQ(s); Q.splice(Q.indexOf(e), 1); s.desk.lost++;
    for (const q of s.staff) if (q.type === 'clerk' && !q.off && q.stress !== undefined) q.stress = clamp(q.stress + STAFF_LIFE.walkout, 0, 100); // an angry party walking out lands on whoever is at the desk
    for (const id of e.ids) { const g = s.guests.find(q => q.id === id); if (!g || g.gone) continue; g.checkin = 2; g.mood = clamp(g.mood - 18, 0, 100); flag(g, 'slow'); think(g, 'We waited forever at the desk!', 3); g.exiting = true; sendOut(s, g);
      if (g.lbook) { const b = lbById(s, g.lbook); if (b && lbLive(b, s)) { b.state = 'gone'; lbDay(s).gone++; } g.lbook = 0; } } // a phone booking that walked out frees its lane
    s.rating = clamp(s.rating - 1 * earlyRating(s), 0, 100);
    { const dk = s.objects.find(o => o.id === e.desk) || { x: ENTRANCE.x, y: H - 3, w: 1, h: 1 }; trouble(s, 'walkout', 'A party of ' + e.ids.length + ' gave up waiting at the Front Desk and left.', dk.x + dk.w / 2, dk.y + 1); }
  }
  // the first days are for learning the desk (Andy, Dec 7 2026, live play): turned-away and walked-out parties cost
  // no rating on days 1-2 and half on day 3 (default, flagged: PACE.calmDays)
  const earlyRating = (s) => (s.day <= PACE.calmDays ? 0 : s.day === PACE.calmDays + 1 ? 0.5 : 1);
  // closing time: whoever is still in the desk line goes home, no walkout and no rating hit ("came too late")
  function deskClose(s) {
    const Q = deskQ(s); if (!Q.length) return 0; let n = 0;
    for (const e of Q.slice()) { if (e.booked || e.ids.some(id => { const g = s.guests.find(q => q.id === id); return g && (g.tourney || g.contract); })) continue; /* booked groups and tournament bowlers keep their place */ Q.splice(Q.indexOf(e), 1); for (const id of e.ids) { const g = s.guests.find(q => q.id === id); if (!g || g.gone) continue; g.checkin = 2; g.exiting = true; g.closedOut = true; think(g, 'Too late tonight. Next time!', 3); sendOut(s, g); n++; } }
    if (n) emit(s, { type: 'toast', text: '\u{1F319} Closing time: ' + n + ' guest' + (n === 1 ? '' : 's') + ' in the desk line came too late and went home (no harm done).' });
    return n;
  }
  // how often walk-in parties may arrive (Andy, Dec 7 2026, live play: "day 1 has far too many parties to check in
  // by hand"): at most one party per lane every PACE.perLane seconds, faster with each day, buzz, other attractions and
  // each Desk Clerk on duty; no new walk-ins in the last stretch of the night (PACE.lastCall). All (default, flagged).
  function partyGap(s) {
    const lanes = s.objects.filter(o => o.type === 'lane' && !o.closed && !o.broken).length, other = s.objects.filter(o => DEFS[o.type].kind === 'attraction' && o.type !== 'lane' && !o.closed).length;
    const ramp = Math.max(PACE.floor, 1 - (s.day - 1) * PACE.ramp) * (1.25 - (s.buzz === undefined ? 50 : s.buzz) / 200);
    const clerks = s.staff.filter(q => q.type === 'clerk' && !q.off).length;
    return PACE.perLane * ramp / Math.max(1, lanes + other * PACE.other) / (1 + clerks * PACE.clerk) * (s.day === 1 ? PACE.day1 : 1) / (s.sit ? sitSpawn(s) : 1); // a situation's crowd (quiet prep days, a packed favourite, the night owl's rush)
  }
  function stepDesk(s, dt) {
    const Q = deskQ(s); if (!Q.length) return;
    for (const e of Q.slice()) {
      e.ids = e.ids.filter(id => s.guests.some(q => q.id === id && !q.gone && q.state !== 'leaving'));
      if (!e.ids.length) { Q.splice(Q.indexOf(e), 1); continue; }
      if (!s.objects.some(o => o.id === e.desk)) { Q.splice(Q.indexOf(e), 1); for (const id of e.ids) { const g = s.guests.find(q => q.id === id); if (g) { g.checkin = 2; g.state = 'choose'; } } continue; }
      if (e.state === 'walk' && s.time - e.t > 45) { e.state = 'wait'; e.at = s.time; }
    }
    for (const o of s.objects) {
      if (o.type !== 'desk') continue;
      const L = deskLine(s, o.id); if (!L.length) continue;
      const head = L[0], clerk = deskClerk(s, o.id), fast = head.booked || head.lbook, need = fast ? DESK.booked * DESK.clerk : DESK.clerk;
      if (clerk) { head.by = clerk.id; head.work += dt * speedOf(clerk); if (head.work >= need) { checkIn(s, head.id, { by: clerk.name }); addXp(s, clerk, 3); } }
      else if (!s.humanDesk) { head.by = -1; head.work += dt; if (head.work >= (fast ? DESK.auto / 2 : DESK.auto)) checkIn(s, head.id, { by: 'auto' }); }
      for (const e of L) if (!(clerk && e === head)) { e.waited += dt; if (e.waited > (e.booked || e.lbook ? DESK.patience * 2 : DESK.patience)) deskLeave(s, e); }
    }
  }
  // a free Front Desk near the door for new games (and old saves): the venue always has one
  function ensureDesk(s) {
    if (s.objects.some(o => o.type === 'desk')) return null;
    const p = PLOTS[s.plot], d = DEFS.desk, xs = [ENTRANCE.x - 1];
    for (let dx = 0; dx < 14; dx++) { xs.push(ENTRANCE.x - 4 - dx); xs.push(ENTRANCE.x + ENTRANCE.w + 1 + dx); }
    for (let y = p.y1 - 2; y >= p.y0; y--) for (const x of xs) { // facing the door first, so the line forms in the lobby
      if (x < p.x0 || x + d.w > p.x1) continue;
      if (canPlace(s, 'desk', x, y, { free: true }).ok) {
        const o = { id: s.nextId++, type: 'desk', x, y, w: d.w, h: d.h, price: 0, cond: 100, broken: false, paid: 0, users: [], queue: [], uses: 0, earned: 0, anim: null, lastScore: null, repairing: false };
        s.objects.push(o); s._grid = null; return o;
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ lane reservations (Andy, Dec 8 2026)
  // "instead of just saying later because we're full, developing a scheduling system for the lanes too, so guests come in
  // and reserve a lane for X hours. If I have the lanes and the time slot, then they can bowl, otherwise I find the next
  // time available." Every party that bowls books a lane for the length of its game (about an hour for 2, two for 4).
  // The desk books it at check-in: a free lane now, or else the next free time; the party books that and waits (a short
  // wait: they play the arcade or eat), or comes back at its time (a long wait), or goes home. The phone books ahead.
  // Bookings, booked events (contracts, planned onto lanes in the morning) and a running tournament share one timeline
  // (laneTimeline): no two parties ever have the same lane at the same time. A booking runs no later than closing, and
  // none starts after last lane call.
  //   s.lbook = { list: [booking], next, day: { booked, ahead, back, declined, full, phone, gone, moved } }
  //   booking = { id, lane, day, from, to, n, src: 'desk' | 'phone', key, name, hue, state: 'wait' | 'on' | 'done' |
  //   'gone', stuck (when its lane broke under it), by }
  // Times are sim seconds of the day (dayTime: 0 = 10 AM, 120 = 10 PM, 10 an hour). Every number is (default, flagged).
  const LB = {
    step: 2.5,                      // bookings start on the quarter hour (a free lane right now: at once)
    buffer: 1.1,                    // a booking is the game's length plus 10%, rounded up to the quarter hour
    stay: 15,                       // a wait up to an hour and a half: the party stays and plays; longer: it comes back at its time
    accept: [[5, 0.97], [10, 0.9], [20, 0.75], [35, 0.5], [999, 0.25]], // how many take the next free time, by the wait (sim s)
    grace: 8,                       // a party due on a lane that broke waits this long for a move, then goes home
    lead: 1.5,                      // a party that went away comes back this long before its time
    phone: 0.012, phoneFrom: 1,     // phone bookings: calls a second (x lanes^0.6, buzz, value), from day 1
    phoneAhead: [6, 40],            // how far ahead a caller wants to bowl
    lastStart: 2,                   // the last booking starts this long before last lane call, so the party is on its lane in time
  };
  const lbLast = (s) => (s ? closeAt(s) : DAY_LENGTH) - LAST_GAME - LB.lastStart; // a late night (Dec 12 2026) books later // the latest a booking may start (about 8:50 PM)
  const lbS = (s) => s.lbook || (s.lbook = { list: [], next: 1, day: {} });
  const lbDay = (s) => { const B = lbS(s); if (!B.day || B.day.d !== s.day) { if (B.day && B.day.d === s.day - 1) B.prev = B.day; B.day = { d: s.day, booked: 0, ahead: 0, back: 0, declined: 0, full: 0, phone: 0, gone: 0, moved: 0 }; } return B.day; };
  // the lane booking numbers of a given day (today, or yesterday for the closing report shown just after midnight)
  const lbStats = (s, d) => { const B = lbS(s); if (d === undefined || d === s.day) return lbDay(s); lbDay(s); return B.prev && B.prev.d === d ? B.prev : { d, booked: 0, ahead: 0, back: 0, declined: 0, full: 0, phone: 0, gone: 0, moved: 0 }; };
  const lanesSorted = (s) => s.objects.filter(q => q.type === 'lane').sort((a, b) => a.x - b.x || a.y - b.y);
  // a lane's balls come back on their own (a Ball Return or a Runner covers it: startLaneGame's rule)
  const laneFast = (s, o) => { const L = lanesSorted(s); return L.indexOf(o) < Math.round(lanesCovered(s) * L.length); };
  // how long a game takes (sim s) for n bowlers, from the bowling rhythm (BOWL): about 4.5 s a bowler at the watchable pace
  function estGame(s, n, fast) {
    const w = fast === false ? BOWL.wait : 0, turn = BOWL.up + BOWL.pick + w + BOWL.aim + BOWL.ball + BOWL.react + BOWL.back + BOWL.beat, second = BOWL.fetch + w + BOWL.ball;
    return Math.max(1, n) * (10 * turn + 7.5 * second) * bowlTempo(s) / REAL;
  }
  const bookLen = (s, n, fast) => Math.ceil(estGame(s, n, fast) * LB.buffer / LB.step - 1e-9) * LB.step;
  // "4 people, about 2 hours": the length the desk asks for, in words
  function lenText(sec) { const h = Math.round(sec / 5) / 2; return h <= 0.5 ? 'half an hour' : h === 1 ? 'an hour' : (h % 1 ? Math.floor(h) + ' and a half hours' : h + ' hours'); }
  // the clock with minutes: 10:00 AM to 10:00 PM over the 120 s day
  function clockHM(t) { const m = Math.round(clamp(t, 0, DAY_LENGTH * 4 / 3) * 6), /* a late night runs to 2 AM */ h = 10 + Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 || h >= 24 ? ' AM' : ' PM'); }
  const lbById = (s, id) => lbS(s).list.find(b => b.id === id) || null;
  const lbLive = (b, s) => b.day === s.day && (b.state === 'wait' || b.state === 'on');
  const partyOf = (s, b) => s.guests.filter(g => g.lbook === b.id && !g.gone);
  // when the game now on lane o ends (dayTime), counting parties already walking to it or waiting in its line
  function laneBusyTo(s, o, key) {
    let t = s.dayTime;
    for (const id of o.users) { const q = s.guests.find(x => x.id === id); if (q && (!key || partyKey(q) !== key)) t = Math.max(t, s.dayTime + Math.max(0, q.timer)); }
    if (o.anim && !o.users.length) t = Math.max(t, s.dayTime + 0.5);
    const walkers = s.guests.filter(q => q.target === o.id && (q.state === 'walk' || q.state === 'queue') && !q.tourney && !q.contract && (!key || partyKey(q) !== key) && !(q.lbook && lbLive(lbById(s, q.lbook) || {}, s)));
    if (walkers.length) t = Math.max(t, s.dayTime + estGame(s, Math.min(DEFS.lane.cap, walkers.length), laneFast(s, o)));
    return t;
  }
  // today's booked events and the lanes they hold (or will hold: planned in the morning, reserve() takes those first)
  function ctrLanes(s, c) {
    const need = (c.reqs.find(r => r.k === 'obj' && r.type === 'lane') || { n: 0 }).n; if (!need) return [];
    const ok = (id) => s.objects.some(o => o.id === id && o.type === 'lane' && !o.closed);
    if (c.lanes && c.lanes.length >= need && c.lanes.every(ok)) return c.lanes;
    const sl = CSLOTS[c.slot], taken = new Set(); // lanes another event that day already holds or planned (no planning of the others from here: they plan themselves, in order)
    for (const c2 of s.contracts.booked) { if (c2 === c || c2.day !== s.day || c2.phase === 'done') continue; const s2 = CSLOTS[c2.slot]; if (!(s2.start - CPREP < sl.end + 2 && sl.start - CPREP < s2.end + 2)) continue;
      for (const o of s.objects) if (o.type === 'lane' && o.resv === c2.id) taken.add(o.id); for (const id of (c2.lanes || [])) taken.add(id); }
    const clash = (o) => lbS(s).list.filter(b => b.lane === o.id && lbLive(b, s) && b.from < sl.end && sl.start - CPREP < b.to).length;
    c.lanes = lanesSorted(s).filter(o => !o.closed && !taken.has(o.id)).sort((a, b) => (a.broken ? 1 : 0) - (b.broken ? 1 : 0) || clash(a) - clash(b) || laneNo(s, b) - laneNo(s, a)).slice(0, need).map(o => o.id);
    return c.lanes;
  }
  function ctrWindows(s, except) {
    const out = []; if (!s.contracts) return out;
    for (const c of s.contracts.booked) { if (c === except || c.phase === 'done') continue; const sl = CSLOTS[c.slot];
      const held = s.objects.filter(o => o.type === 'lane' && o.resv === c.id).map(o => o.id);
      if (c.day !== s.day) { if (held.length && c.day < s.day) out.push({ c, lanes: held, from: s.dayTime - 1, to: s.dayTime + Math.max(2, ((c.endAt || s.time) - s.time) + 1) }); continue; } // an evening event still ending after midnight holds its lanes a little longer
      const plan = c.phase === 'booked' || c.phase === 'prep' ? ctrLanes(s, c) : [], lanes = held.concat(plan.filter(id => !held.includes(id)));
      out.push({ c, lanes, from: sl.start - CPREP, to: c.phase === 'ending' ? Math.max(s.dayTime + 2, sl.end, s.dayTime + ((c.endAt || s.time) - s.time) + 1) : sl.end + 2 }); } // ending: its guests are on their way out (up to c.endAt)
    return out;
  }
  // a running tournament holds every lane until its bowlers are done (an estimate: the games still to play, spread over the lanes)
  function tourneyWindow(s) {
    const t = s.tourney; if (!t || t.state !== 'running') return null;
    let left = 0; for (const id of t.members) if (s.guests.some(q => q.id === id)) left += Math.max(0, t.games - ((t.scores[id] || []).length));
    const lanes = Math.max(1, Math.min(4, s.objects.filter(o => o.type === 'lane' && !o.broken).length));
    return { from: s.dayTime - 1, to: Math.min(closeAt(s), s.dayTime + Math.max(3, left * estGame(s, 1) / lanes)) };
  }
  // is lane o free for a party from..to? opt: { skip: a booking that does not count (its own), key: a party whose own walking
  // and playing does not count, live: false to ignore what is on the lane right now (the moment a game starts) }
  function laneFree(s, o, from, to, opt) {
    opt = opt || {};
    if (!o || o.type !== 'lane' || o.broken || o.closed) return false;
    if (from > lbLast(s) + 1e-6) return false; // the closing cut-off: no booking starts after it
    if (opt.live !== false && from < laneBusyTo(s, o, opt.key) - 1e-6) return false;
    if (o.resv && from < s.dayTime + 1) return false;
    for (const b of lbS(s).list) if (b.id !== opt.skip && b.lane === o.id && lbLive(b, s) && b.key !== opt.key && b.from < to - 1e-6 && from < b.to - 1e-6) return false;
    for (const w of ctrWindows(s)) if (w.lanes.includes(o.id) && w.from < to - 1e-6 && from < w.to - 1e-6) return false;
    const T = tourneyWindow(s); if (T && T.from < to && from < T.to) return false;
    return true;
  }
  // the first lane free for n bowlers from now on (prefer one lane: opt.lane), or null when nothing is free before last call
  function findLaneSlot(s, n, opt) {
    opt = opt || {}; const now = s.dayTime, lanes = lanesSorted(s).filter(o => !o.broken && !o.closed);
    if (!lanes.length) return null;
    const order = opt.lane ? lanes.filter(o => o.id === opt.lane).concat(lanes.filter(o => o.id !== opt.lane)) : lanes;
    const at = (t) => { for (const o of order) { const len = opt.len || bookLen(s, n, laneFast(s, o)); if (laneFree(s, o, t, Math.min(closeAt(s), t + len), opt)) return { lane: o.id, from: t, to: Math.min(closeAt(s), t + len), len }; } return null; };
    const r0 = at(now); if (r0) return r0;
    const times = new Set();
    for (const o of lanes) times.add(Math.round(laneBusyTo(s, o, opt.key) * 100) / 100);
    for (const b of lbS(s).list) if (lbLive(b, s)) times.add(b.to);
    for (const w of ctrWindows(s)) times.add(w.to);
    { const T = tourneyWindow(s); if (T) times.add(T.to); }
    for (let t = Math.ceil((now + 0.01) / LB.step) * LB.step; t <= lbLast(s); t += LB.step) times.add(t);
    for (const t of [...times].filter(t => t > now && t <= lbLast(s)).sort((a, b) => a - b)) { const r = at(t); if (r) return r; }
    return null;
  }
  // the next time lane o itself is free for n bowlers (the check-in card's lane buttons): dayTime, or null
  function laneNextFree(s, o, n, key) {
    if (!o || o.broken || o.closed) return null; const len = bookLen(s, n, laneFast(s, o));
    const times = [s.dayTime, laneBusyTo(s, o, key)]; for (const b of lbS(s).list) if (lbLive(b, s) && b.lane === o.id) times.push(b.to);
    for (const w of ctrWindows(s)) if (w.lanes.includes(o.id)) times.push(w.to);
    for (const t of times.filter(t => t >= s.dayTime - 1e-9).sort((a, b) => a - b)) if (laneFree(s, o, t, Math.min(closeAt(s), t + len), { key })) return t;
    return null;
  }
  function makeBooking(s, lane, from, to, n, src, key, name, hue) {
    const B = lbS(s), b = { id: B.next++, lane, day: s.day, from: Math.round(from * 100) / 100, to: Math.round(to * 100) / 100, n, src, key, name, hue: hue || 0, state: 'wait', made: Math.round(s.dayTime * 100) / 100 };
    B.list.push(b); const D = lbDay(s); D.booked++; if (from - s.dayTime >= 1) D.ahead++; if (src === 'phone') D.phone++;
    return b;
  }
  // a party that will come back at its time: out of the building until then (the same guests walk back in; g.delay)
  function sendAway(s, b, ms) {
    const back = Math.max(0.5, b.from - s.dayTime - LB.lead);
    for (const g of ms) { leaveQueue(s, g); g.state = 'choose'; g.target = null; g.path = []; g.x = ENTRANCE.x + (g.id % 2) * 0.8; g.y = ENTRANCE.y; g.delay = back; g.away = true; g.stay = Math.max(g.stay, g.age + (b.to - b.from) + LB.lead + 20); think(g, 'Back at ' + clockHM(b.from) + '!', 3); }
    b.away = 1; lbDay(s).back++;
  }
  // the desk books a lane for a party at check-in. Returns { lanes, booking, wait, declined, full, text }
  function deskBook(s, e, ms, want) {
    const key = e.key, n = ms.length, nm = ms.length === 1 ? ms[0].name.split(' ')[0] : 'Party of ' + n, hue = ms[0] ? ms[0].hue : 0;
    const pre = ms.map(g => g.lbook && lbById(s, g.lbook)).find(b => b && lbLive(b, s));
    if (pre) return { lanes: [pre.lane], booking: pre, wait: Math.max(0, pre.from - s.dayTime) };
    const slot = findLaneSlot(s, n, { lane: want, key });
    if (!slot) { lbDay(s).full++; return { lanes: [], full: true, text: 'No lane free before last call' }; }
    const wait = slot.from - s.dayTime;
    if (wait >= 1 && !ms.some(g => g.kind === 'vip')) { // the next free time: they book it, or go home
      let p = LB.accept[LB.accept.length - 1][1]; for (const [w, q] of LB.accept) if (wait <= w) { p = q; break; }
      if (rand(s) >= p) { lbDay(s).declined++; return { lanes: [], declined: true, wait, at: slot.from, text: 'Next lane free at ' + clockHM(slot.from) }; }
    }
    const b = makeBooking(s, slot.lane, slot.from, slot.to, n, 'desk', key, nm, hue);
    return { lanes: [slot.lane], booking: b, wait };
  }
  // the player (or the desk) moves a booking to another lane or time. Party already bowling: it cannot move.
  function moveBooking(s, id, laneId, from) {
    const b = lbById(s, id); if (!b || !lbLive(b, s)) return { ok: false, reason: 'That booking is over.' };
    if (b.state === 'on') return { ok: false, reason: 'They are bowling now.' };
    const o = s.objects.find(q => q.id === laneId && q.type === 'lane'); if (!o) return { ok: false, reason: 'Pick a lane.' };
    if (o.broken || o.closed) return { ok: false, reason: 'Lane ' + laneNo(s, o) + ' is out of order.' };
    from = from === undefined || from === null ? b.from : +from;
    const len = b.len || (b.to - b.from), want = from <= s.dayTime + 0.5 ? s.dayTime : from;
    // on the quarter hour where it fits (the nearest, else the next), else at the exact time asked (a lane that frees at 3:42)
    const tries = want === s.dayTime ? [want] : [Math.round(want / LB.step) * LB.step, Math.ceil(want / LB.step - 1e-9) * LB.step, Math.round(want * 100) / 100].filter(t => t >= s.dayTime);
    from = tries.find(t => t <= lbLast(s) && laneFree(s, o, t, Math.min(closeAt(s), t + len), { skip: b.id, key: b.key }));
    if (from === undefined) return { ok: false, reason: want > lbLast(s) ? 'Too late: the last booking starts at ' + clockHM(lbLast(s)) + '.' : 'Lane ' + laneNo(s, o) + ' is taken then.' };
    const to = Math.min(closeAt(s), from + len);
    const old = b.lane; b.len = len; b.lane = o.id; b.from = Math.round(from * 100) / 100; b.to = Math.round(to * 100) / 100; b.stuck = 0; lbDay(s).moved++;
    for (const g of partyOf(s, b)) {
      if (g.laneAssigned === old) g.laneAssigned = o.id; if (g.prepaid === old) g.prepaid = o.id;
      if (g.state === 'queue' || (g.state === 'walk' && g.target === old)) { leaveQueue(s, g); g.state = 'choose'; g.target = null; g.path = []; }
      if (g.away && g.delay > 0) g.delay = Math.max(0.5, b.from - s.dayTime - LB.lead);
    }
    return { ok: true, lane: o.id, from: b.from };
  }
  // where a booking stuck on a broken lane could go now (the desk's one-tap fix): { lane, from } or null
  function bookingFix(s, b) { const r = findLaneSlot(s, b.n, { key: b.key, len: b.len || (b.to - b.from) }); return r ? { lane: r.lane, from: r.from } : null; }
  // bookings due now (or soon) whose lane is broken, closed or taken: a party waiting on a lane it cannot use
  function stuckBookings(s) {
    const out = [];
    for (const b of lbS(s).list) { if (!lbLive(b, s) || b.state !== 'wait' || b.from > s.dayTime + 3) continue; const o = s.objects.find(q => q.id === b.lane);
      if (!o || o.broken || o.closed || (o.resv && !s.guests.some(g => g.lbook === b.id && g.contract))) out.push(b); }
    return out;
  }
  // who keeps the lane schedule tidy without you: a Desk Clerk on duty or a Scheduler (and the desk itself when nobody
  // plays it: bots, tests, the title demo)
  const laneKeeper = (s) => !s.humanDesk || s.staff.some(q => q.type === 'scheduler') || s.staff.some(q => q.type === 'clerk' && !q.off);
  // can guest g start (or head for) a game on lane o now? The lane schedule's rule.
  function laneOkFor(s, o, g, live) {
    if (o.type !== 'lane' || g.tourney || g.contract) return true;
    const mine = g.lbook ? lbById(s, g.lbook) : null;
    if (mine && lbLive(mine, s)) return mine.lane === o.id && s.dayTime >= mine.from - LB.lead; // our booking: that lane, at our time
    const key = partyKey(g), n = Math.max(1, Math.min(DEFS.lane.cap, g.group ? s.guests.filter(q => q.group === g.group && !q.gone && !q.exiting).length : 1));
    return laneFree(s, o, s.dayTime, Math.min(closeAt(s), s.dayTime + estGame(s, n, laneFast(s, o))), { key, live });
  }
  // once a second: bookings start, end, move off broken lanes, or are given up; the phone rings
  function stepLaneBook(s) {
    const B = lbS(s), now = s.dayTime;
    for (const b of B.list) {
      if (!lbLive(b, s)) continue;
      const ms = partyOf(s, b);
      if (!ms.length) { b.state = 'gone'; lbDay(s).gone++; continue; }
      if (b.state === 'on') { if (now > b.to + 6 && !ms.some(g => g.state === 'using' && g.target === b.lane)) { b.state = 'done'; for (const g of ms) g.lbook = 0; } continue; }
      if (stuckBookings(s).includes(b)) {
        const fix = laneKeeper(s) ? bookingFix(s, b) : null;
        if (fix && moveBooking(s, b.id, fix.lane, fix.from).ok) { b.by = 'desk'; continue; }
        if (!b.stuck) b.stuck = Math.max(now, b.from);
        if (now - b.stuck > LB.grace && now >= b.from) { // they waited for a lane that never came: they go home
          b.state = 'gone'; lbDay(s).gone++;
          for (const g of ms) { g.lbook = 0; g.laneAssigned = 0; g.mood = clamp(g.mood - 15, 0, 100); flag(g, 'broke'); think(g, 'Our lane is broken. We are going home.', 3); g.exiting = true; if (g.state !== 'using' && g.delay <= 0) { leaveQueue(s, g); sendOut(s, g); } }
          s.rating = clamp(s.rating - 1 * earlyRating(s), 0, 100);
          const o = s.objects.find(q => q.id === b.lane) || { x: ENTRANCE.x, y: H - 3, w: 1, h: 1 }; trouble(s, 'walkout', b.name + ' gave up on their booking: lane ' + (laneNo(s, o) || '?') + ' was out of order.', o.x + o.w / 2, o.y + o.h / 2);
        }
        continue;
      }
      b.stuck = 0;
      if (now > b.from + LB.grace * 2 && ms.every(g => g.delay > 0 || g.exiting)) { b.state = 'gone'; lbDay(s).gone++; for (const g of ms) g.lbook = 0; } // a no-show
    }
    if (B.list.length > 60) B.list = B.list.filter(b => lbLive(b, s) || b.day === s.day).slice(-60);
    phoneCall(s);
  }
  // the phone rings: a party wants a lane later today. Booked if a lane is free then (or the next free time, if they
  // take it). They walk in at their time, check in at the desk (quickly: they are booked) and bowl.
  function phoneCall(s) {
    const lanes = s.objects.filter(o => o.type === 'lane' && !o.broken && !o.closed).length;
    if (!lanes || s.day < LB.phoneFrom || !s.objects.some(o => o.type === 'desk') || adClosed(s) || s.dayTime > lbLast(s) - LB.phoneAhead[0]) return null;
    if (rand(s) >= LB.phone * Math.pow(lanes, 0.6) * buzzMult(s) * valueMult(s) * rivalCouponMult(s)) return null;
    const n0 = partySize(s), n = room(s, Math.max(2, n0)); if (n < 2) return null;
    let want = Math.min(Math.floor(lbLast(s) / LB.step) * LB.step, Math.ceil((s.dayTime + rr(s, LB.phoneAhead[0], LB.phoneAhead[1])) / LB.step) * LB.step); if (s.sit && s.sit.opens) want = Math.max(want, Math.ceil(DAY_LENGTH * s.sit.opens / LB.step) * LB.step); /* the night owl opens at 4 PM (Dec 11 2026) */
    const grp = s.groupId++, hue = Math.floor(rand(s) * 12) * 30, kid = kidRate(s), r = rand(s);
    const type = r < 0.4 + kid * 0.5 ? 'family' : r < 0.75 ? 'friends' : 'pals', key = 'g' + grp;
    // the lane at the time they asked for, or the next free one after it
    let slot = null; for (const o of lanesSorted(s)) { const len = bookLen(s, n, laneFast(s, o)); if (laneFree(s, o, want, Math.min(closeAt(s), want + len), { key })) { slot = { lane: o.id, from: want, to: Math.min(closeAt(s), want + len) }; break; } }
    if (!slot) { const r2 = findLaneSlot(s, n, { key }); if (r2 && r2.from > want) slot = r2; }
    if (!slot || (slot.from > want + 2 && rand(s) > 0.5)) { lbDay(s).declined++; return null; }
    const names = { family: 'The ' + pick(s, NAMES_B) + ' family', friends: pick(s, NAMES_A) + ' and friends', pals: pick(s, NAMES_A) + "'s group" };
    const b = makeBooking(s, slot.lane, slot.from, slot.to, n, 'phone', key, names[type], hue);
    for (let i = 0; i < n; i++) { const k = type === 'family' ? (i < 2 ? 'normal' : 'kid') : type === 'friends' ? 'teen' : 'normal';
      const g = spawnGuest(s, k, Math.max(0.5, slot.from - s.dayTime - LB.lead) + i * 0.4, grp); g.groupKind = type === 'pals' ? 'friends' : type; g.hue = (hue + [0, 40, 320, 80][i % 4]) % 360; g.pSize = n; g.lbook = b.id; g.away = true; g.stay = Math.max(g.stay, (slot.to - slot.from) + LB.lead + 25); }
    if (n >= 3) s.stats.groups++;
    emit(s, { type: 'phonebook', id: b.id, lane: slot.lane, from: slot.from, n, name: b.name });
    return b;
  }
  // the lane timeline (Andy: "a lane timeline view: lanes as rows, hours from open to close as columns, booked blocks
  // coloured by party type, and now as a line"). Pure data for the UI and the tests.
  function laneTimeline(s) {
    const rows = lanesSorted(s).map(o => ({ id: o.id, n: laneNo(s, o), broken: !!o.broken, closed: !!o.closed, blocks: [] })), row = (id) => rows.find(r => r.id === id);
    const stuck = new Set(stuckBookings(s).map(b => b.id));
    for (const b of lbS(s).list) { if (b.day !== s.day || b.state === 'gone') continue; const r = row(b.lane); if (!r) continue;
      r.blocks.push({ id: b.id, kind: b.src === 'phone' ? 'phone' : 'walkin', from: b.from, to: b.state === 'done' ? Math.min(b.to, Math.max(b.from + 0.5, b.end || b.to)) : b.to, label: b.name, n: b.n, state: b.state, stuck: stuck.has(b.id), away: !!b.away, hue: b.hue, movable: b.state === 'wait' }); }
    for (const w of ctrWindows(s)) { const T = CTYPES[w.c.type] || {}; for (const id of w.lanes) { const r = row(id); if (r) r.blocks.push({ id: 'c' + w.c.id, kind: w.c.type, from: w.from + CPREP, to: CSLOTS[w.c.slot].end, prep: w.from, label: (T.icon || '') + ' ' + (T.name || 'Booking') + ': ' + w.c.client, n: w.c.n, state: w.c.phase, movable: false }); } }
    { const T = tourneyWindow(s); if (T) for (const r of rows) r.blocks.push({ id: 't', kind: 'tourney', from: Math.max(0, T.from), to: T.to, label: '\u{1F3C6} Tournament', state: 'on', movable: false }); }
    for (const o of s.objects) { if (o.type !== 'lane' || !o.anim || !o.users.length) continue; const r = row(o.id); if (!r) continue;
      const p = o.anim.players && o.anim.players.map(P => s.guests.find(g => g.id === P.guest)).find(Boolean); if (p && (p.lbook || p.contract || p.tourney)) continue;
      const left = laneBusyTo(s, o) - s.dayTime, el = o.anim.T ? Math.max(0, o.anim.T - left) : 0; r.blocks.push({ id: 'g' + o.id, kind: 'live', from: s.dayTime - el, to: s.dayTime + left, label: p ? (p.group ? 'Party of ' + o.anim.players.length : p.name.split(' ')[0]) : 'Game', n: o.anim.players ? o.anim.players.length : 1, state: 'on', movable: false }); }
    for (const r of rows) r.blocks.sort((a, b) => a.from - b.from);
    return { day: s.day, now: s.dayTime, close: closeAt(s), lastCall: closeAt(s) - LAST_GAME, lastStart: lbLast(s), step: LB.step, rows, stats: Object.assign({}, lbDay(s)) };
  }
  // closing time: today's bookings are over
  function lbClose(s) { const B = lbS(s); for (const b of B.list) if (b.day <= s.day && lbLive(b, s)) b.state = b.state === 'on' ? 'done' : 'gone'; B.list = B.list.filter(b => b.day > s.day); for (const g of s.guests) { g.lbook = 0; g.away = false; } }

  // ------------------------------------------------------------------ decline and chaos (fix 6)
  // Buzz: how fresh the place feels. It drops every day nothing new happens; events, new attractions, theme nights and
  // promotions lift it. Guest arrivals follow buzz. Each attraction also has its own novelty (o.nov).
  const buzzMult = (s) => 0.55 + 0.6 * clamp(s.buzz === undefined ? 75 : s.buzz, 0, 100) / 100;
  function bumpBuzz(s, n, why) { s.buzz = clamp((s.buzz === undefined ? DECLINE.buzzStart : s.buzz) + n, 0, 100); s.lastNew = s.day; if (why && n >= 8) emit(s, { type: 'buzz', n, why }); }
  const maxCond = (o) => Math.round(100 - Math.min(DECLINE.ageMaxLoss, (o.age || 0) * 1.5));
  const promoStatus = (s, id) => { const P = PROMOS[id]; if (!P) return { ok: false, reason: 'Unknown.' }; const last = (s.promoDay || {})[id]; if (last !== undefined && s.day - last < P.cool) return { ok: false, reason: 'Again in ' + (P.cool - (s.day - last)) + ' day(s).' }; if (s.cash < P.cost) return { ok: false, reason: 'Need $' + P.cost + '.' }; return { ok: true, reason: '' }; };
  function runPromo(s, id) {
    const st = promoStatus(s, id); if (!st.ok) return st; const P = PROMOS[id];
    s.cash -= P.cost; s.stats.dayProfit -= P.cost; (s.promoDay = s.promoDay || {})[id] = s.day; bumpBuzz(s, P.buzz, P.name);
    if (id === 'theme') { for (const o of s.objects) if (DEFS[o.type].kind === 'attraction') o.nov = 100; const lanes = s.objects.filter(o => o.type === 'lane').map(o => o.id); decorate(s, 'theme' + s.day, 'theme', lanes, { until: s.time + DAY_LENGTH * 0.8 }); chaos(s, 'Theme night! Glow bowling under the black lights. Buzz is up.'); }
    else pa(s, 'Flyers are out all over town. Expect new faces.');
    return { ok: true };
  }
  // renew: replace or upgrade old equipment (age back to 0, full shape, feels new). Repairs alone cannot do this.
  const renewCost = (o) => Math.round(DEFS[o.type].cost * 0.4 / 5) * 5;
  function renew(s, id) {
    const o = s.objects.find(q => q.id === id); if (!o || DEFS[o.type].kind === 'decor' || o.type === 'desk') return { ok: false };
    const c = renewCost(o); if (s.cash < c) return { ok: false, reason: 'Need $' + c + '.' };
    s.cash -= c; s.stats.dayProfit -= c; o.age = 0; o.cond = 100; o.broken = false; o.closed = false; o.neglect = 0; o.nov = 100; o.pins = 0; o.repairing = false; bumpBuzz(s, 3); if (o.derelict) delete o.derelict; if (o.flood) delete o.flood; if (s.sit) s.sit.renewed = (s.sit.renewed || 0) + 1;
    emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h / 2, amount: -c }); emit(s, { type: 'sfx', name: 'build' }); return { ok: true };
  }
  // restore: an attraction that shut from neglect stays shut until the player pays to reopen it
  const restoreCost = (o) => Math.round(DEFS[o.type].cost * 0.25 / 5) * 5;
  function restore(s, id) {
    const o = s.objects.find(q => q.id === id); if (!o || !o.closed) return { ok: false, reason: 'It is open.' };
    const c = restoreCost(o); if (s.cash < c) return { ok: false, reason: 'Need $' + c + '.' };
    s.cash -= c; s.stats.dayProfit -= c; o.closed = false; o.broken = false; o.cond = maxCond(o); o.neglect = 0; o.pins = 0; o.nov = Math.max(o.nov || 0, 60); o.repairing = false;
    emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h / 2, amount: -c });
    if (o.flood) { delete o.flood; const S = s.sit; if (S && S.claim) { const n = S.ids.length, part = S.ids.filter(q => s.objects.some(x => x.id === q && x.flood)).length ? Math.round(S.claim / n) : S.claim - S.paidOut; S.paidOut += part; s.cash += part; s.stats.dayProfit += part; s.totalEarned += part; tally(s, 'other', part); emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y, amount: part }); emit(s, { type: 'sit', stage: 'insure', amount: part, total: S.paidOut, claim: S.claim }); } } pa(s, 'The ' + DEFS[o.type].name + ' is open again!'); return { ok: true }; // the storm's insurance pays a share for each reopened machine (Dec 11 2026)
  }
  function setPolicy(s, key, on) { s.policy = s.policy || {}; if (key === 'deposit') s.policy.deposit = !!on; return { ok: true }; }
  // how much mischief is in the air: unhappy guests and a messy floor make more, staff and cameras watching make less
  function mischief(s) {
    const gs = s.guests.filter(g => g.delay <= 0); if (!gs.length) return 0;
    const unhappy = gs.filter(g => g.mood < 35).length / gs.length;
    const sec = s.staff.filter(q => q.type === 'security' && !q.off).length, cams = Math.min(3, count(s, 'camera')), others = s.staff.filter(q => q.type !== 'security' && !q.off).length; // only staff on the floor watch
    const watch = 1 / (1 + 0.9 * sec + 0.35 * cams + 0.12 * others);
    return (1 + unhappy * 2.5) * (1 + Math.min(1.2, s.litter.length / 25)) * watch;
  }
  // trouble(s, kind, text, x, y): a visible incident: the UI shows a toast with "Show me", a little scene on the spot,
  // a sound, and keeps it in the "Trouble today" list (s.trouble).
  function trouble(s, kind, text, x, y, who, extra) {
    const t = { day: s.day, t: Math.round(s.time), kind, text, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; if (who) t.who = who; if (extra) Object.assign(t, extra);
    s.trouble = s.trouble || []; s.trouble.unshift(t); if (s.trouble.length > 30) s.trouble.length = 30;
    emit(s, Object.assign({ type: 'trouble' }, t));
  }
  function steal(s, what, o) {
    s.stolen = s.stolen || { balls: 0, shoes: 0, pins: 0, today: 0 };
    s.stolen[what]++; s.stolen.today++;
    if (what === 'balls') { const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); if (!ws.length) return; const w = pick(s, ws); s.inv.balls[w]--; s.stolen.w = s.stolen.w || {}; s.stolen.w[w] = (s.stolen.w[w] || 0) + 1; }
    if (what === 'pins' && o) { o.pins = (o.pins || 0) + 1; o.cond = clamp(o.cond - 6, 0, 100); }
    const at = o ? { x: o.x + o.w / 2, y: o.y + o.h - 1 } : { x: ENTRANCE.x, y: H - 3 };
    emit(s, { type: 'theft', what, x: at.x, y: at.y });
    trouble(s, 'theft', what === 'balls' ? 'A guest walked off with a bowling ball!' : what === 'pins' ? 'Pins went missing from ' + (o ? 'lane ' + laneNo(s, o) : 'a lane') + '!' : 'Rental shoes did not come back.', at.x, at.y);
    if (s.stolen.today === 3) pa(s, 'Things keep walking out the door: balls, pins and rental shoes. Somebody should be watching.');
  }
  // Marge (Andy's brother named her, Dec 7 2026): a recurring regular who keeps trying to walk off with bowling balls in
  // her big handbag. She drops in every few days from day 3. Security or a camera may catch her: she is walked out and
  // banned for a few days, then comes back in a new disguise. Not caught, she gets a little bolder (more balls next time).
  // Harmless otherwise: no mess, no effect on the rating. Her visits are timed from a hash of the seed and day, so she
  // does not shift the game's own dice until she walks in. s.marge: { next, banned, bold, stolen, caught, visits, look }
  const MARGE = { first: 3, gap: [2, 4], ban: [3, 4], looks: ['Big Handbag', 'Wig and Pearls', 'Fake Moustache', 'Tennis Visor', 'Trench Coat'] };
  function mhash(s, k) { let a = (Math.imul((s.seed | 0) ^ 0x5bd1e995, 31) + Math.imul(s.day, 0x9e3779b1) + k * 0x85ebca6b) | 0; a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
  function margeS(s) { if (!s.marge) s.marge = { next: MARGE.first + Math.floor(mhash(s, 1) * 3), banned: 0, bold: 0, stolen: 0, caught: 0, visits: 0, look: 0, today: 0 }; return s.marge; }
  function stepMarge(s) {
    if (s.mods && s.mods.noEvents) return;
    const M = margeS(s), g = s.guests.find(q => q.marge && !q.gone);
    if ((M.crew && M.crew.length) || M.rehireDay) stepCrew(s, M);
    if (!g) {
      if (s.day < M.next || s.day <= M.banned || M.today === s.day || s.dayTime < DAY_LENGTH * 0.2 || s.dayTime > DAY_LENGTH * 0.7) return;
      if (!count(s, 'lane') || ballsOwned(s) < 2 || s.guests.length >= guestCap(s)) return;
      const m = spawnGuest(s, 'normal', 0);
      m.marge = true; m.name = 'Marge'; m.hue = [300, 20, 200, 90, 30][M.look % 5]; m.look = M.look; m.wallet += 20; m.trait = null; m.stay = Math.max(m.stay, 200);
      m.margeAt = s.time + 18 + mhash(s, 2) * 20; M.today = s.day; M.visits++; M.next = s.day + MARGE.gap[0] + Math.floor(mhash(s, 3) * (MARGE.gap[1] - MARGE.gap[0] + 1));
      think(m, M.visits === 1 ? 'Just browsing. Nice balls you have here.' : 'Never seen me before. Nope.', 3);
      if (M.visits === 1) pa(s, 'A lady with a very large handbag just walked in. She says her name is Marge.'); else if (M.look) pa(s, 'A "new" guest in a ' + MARGE.looks[M.look % MARGE.looks.length].toLowerCase() + ' just walked in. It is Marge. It is always Marge.');
      return;
    }
    if (g.margeDone || g.state === 'using' || g.state === 'queue' || (s.time < (g.margeAt || 0) && g.state !== 'leaving')) return; // she tries it on her way out at the latest (never mid-game or in a line)
    g.margeDone = true;
    const sec = s.staff.filter(q => q.type === 'security').length, cams = Math.min(3, count(s, 'camera'));
    const pCatch = (sec || cams) ? clamp(0.1 + 0.35 * sec + 0.18 * cams - 0.05 * M.bold, 0.1, 0.9) : 0;
    const at = { x: g.x, y: g.y };
    if (rand(s) < pCatch) {
      M.caught++; M.delay = (M.delay || 0) + EMPIRE.catchDelay; const ban = MARGE.ban[0] + Math.floor(mhash(s, 4) * (MARGE.ban[1] - MARGE.ban[0] + 1)); M.banned = s.day + ban; M.look++; M.bold = Math.max(0, M.bold - 1);
      think(g, 'I was only admiring it!', 3); g.exiting = true; sendOut(s, g);
      trouble(s, 'marge', 'Marge is at it again! \u{1F3B3}\u{1F45C} ' + (sec ? 'Security' : 'The camera') + ' caught her with a ball in her handbag. She is banned for ' + ban + ' days. She will be back, probably in a disguise.', at.x, at.y, 'marge');
      return;
    }
    const lockers = count(s, 'locker') > 0, want = lockers ? 1 : Math.min(3, 1 + Math.floor(M.bold / 2));
    const ps = s.objects.find(o => o.type === 'proshop'), P = proS(s), fromShop = ps ? Math.min(P.stock, Math.ceil(want / 2)) : 0; // the Pro Shop shelves are fair game too
    if (fromShop) { P.stock -= fromShop; P.robbed = (P.robbed || 0) + fromShop; M.stolen += fromShop; }
    const n = Math.min(Math.max(0, ballsOwned(s) - 1), want - fromShop);
    if (!n && !fromShop) return;
    s.stolen = s.stolen || { balls: 0, shoes: 0, pins: 0, today: 0 };
    for (let i = 0; i < n; i++) { const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); if (!ws.length) break; const w = pick(s, ws); s.inv.balls[w]--; s.stolen.w = s.stolen.w || {}; s.stolen.w[w] = (s.stolen.w[w] || 0) + 1; s.stolen.balls++; s.stolen.today++; M.stolen++; }
    M.bold++; think(g, 'Bye now! Lovely place!', 3); g.exiting = true; sendOut(s, g);
    emit(s, { type: 'theft', what: 'balls', x: at.x, y: at.y, who: 'marge' });
    const what = [n ? (n === 1 ? 'a bowling ball' : n + ' bowling balls') : '', fromShop ? fromShop + ' thing' + (fromShop > 1 ? 's' : '') + ' off the Pro Shop shelves' : ''].filter(Boolean).join(' and ');
    trouble(s, 'theft', 'Marge is at it again! \u{1F3B3}\u{1F45C} She waddled out with ' + what + ' in her handbag.' + (sec || cams ? '' : ' Nobody was watching.'), at.x, at.y, 'marge');
    margeGrow(s);
  }
  // ---- Marge's empire (Andy, Dec 7 2026: "she starts selling out of her car, then a food truck, then a shop... a surplus
  // bowling store next door that cuts into our profits"). Driven by the balls she has stolen. FLAG: EMPIRE.
  //   stage 1 the car (10 balls): sells from her trunk in the parking lot, a bite of rental and shop takings
  //   stage 2 the food truck (25): "Marge's Snacks & Spares", a bigger bite, and some of the food takings
  //   stage 3 the shop (50): "Marge's Bowling Surplus" next door, the biggest bite, and her own coupon days
  // The bite is a share of the takings in that line (cut[kind][stage]); a stocked, staffed, fairly priced Pro Shop pulls
  // customers back (up to 70% of the bite). Her stage never goes backward; catching her (+3) and reporting her (+5) push
  // the next stage further off, and a report shuts her current stage for a few days.
  const EMPIRE = { at: [10, 25, 50], cut: { rental: [0, 0.05, 0.10, 0.15], shop: [0, 0.05, 0.10, 0.15], food: [0, 0, 0.05, 0.08] }, catchDelay: 3, reportDelay: 5, reportCost: 150, reportDays: 3, couponEvery: 5, couponCut: 0.88,
    names: ['', "Marge's Trunk Sale", "Marge's Snacks & Spares", "Marge's Bowling Surplus"],
    spot: [null, { x: 30, y: 29.4, w: 3, h: 1.8 }, { x: 30, y: 29.2, w: 4.6, h: 2.2 }, { x: 36.5, y: 28.9, w: 8.5, h: 3 }] }; // drawn just outside the lot, by the door
  const PROSHOP = { item: 8, lot: 10, cap: 40, items: ['ball', 'shoes', 'gloves', 'bag'] };
  function proS(s) { if (!s.proshop) s.proshop = { stock: 0, sold: 0, earned: 0, robbed: 0, items: { ball: 0, shoes: 0, gloves: 0, bag: 0 } }; return s.proshop; }
  const proStaffed = (s) => s.staff.some(q => (q.type === 'clerk' || q.type === 'server') && !q.off);
  const proOpen = (s, o) => !o.broken && proS(s).stock > 0 && proStaffed(s);
  function buyProStock(s, n) {
    const P = proS(s); n = Math.max(1, Math.floor(+n || PROSHOP.lot)); n = Math.min(n, PROSHOP.cap - P.stock);
    if (!count(s, 'proshop')) return { ok: false, reason: 'Build a Pro Shop first.' };
    if (n <= 0) return { ok: false, reason: 'The shelves are full.' };
    const c = n * PROSHOP.item; if (s.cash < c) return { ok: false, reason: 'Need $' + c + '.' };
    s.cash -= c; s.stats.dayProfit -= c; P.stock += n; return { ok: true, n, cost: c };
  }
  function proSell(s, g) { const P = proS(s); if (P.stock <= 0) return; P.stock--; P.sold++; const it = PROSHOP.items[g.id % 4]; P.items[it] = (P.items[it] || 0) + 1; think(g, 'New ' + (it === 'ball' ? 'bowling ball' : it) + '!', 3); }
  // how many of Marge's customers the Pro Shop wins back (0 to 0.7): open, stocked, and priced at or under the usual
  function proPull(s) {
    const o = s.objects.find(q => q.type === 'proshop'); if (!o || !proOpen(s, o)) return 0;
    const r = o.price / DEFS.proshop.price, base = r <= 0.9 ? 0.7 : r <= 1.1 ? 0.5 : r <= 1.3 ? 0.3 : 0.1;
    return base * Math.min(1, proS(s).stock / PROSHOP.lot);
  }
  const margeShut = (s) => !!(s.marge && s.marge.shutUntil >= s.day);
  function margeCut(s, kind) { const M = s.marge; if (!M || !M.stage || margeShut(s)) return 0; return (EMPIRE.cut[kind] || [])[M.stage] * (1 - proPull(s)); }
  function margeTake(s, kind, amount) { const c = margeCut(s, kind); if (!(c > 0) || !(amount > 0)) return 0; const t = Math.round(amount * c * 100) / 100; s.marge.earned = Math.round(((s.marge.earned || 0) + t) * 100) / 100; s.marge.today = s.marge.today; return t; }
  function margeGrow(s) {
    const M = margeS(s); M.delay = M.delay || 0; M.log = M.log || [];
    while ((M.stage || 0) < 3 && M.stolen >= EMPIRE.at[M.stage || 0] + M.delay) {
      M.stage = (M.stage || 0) + 1; M.log.push({ day: s.day, stage: M.stage, stolen: M.stolen }); crewHire(s, M);
      const sp = EMPIRE.spot[M.stage], txt = ['', 'Marge is selling YOUR bowling balls out of her car trunk in the parking lot! A few guests buy from her instead of renting.', 'Marge upgraded to a food truck: "Marge\'s Snacks & Spares". She sells balls, shoes AND pretzels now.', 'Marge opened "Marge\'s Bowling Surplus" right next door. It cuts into your shop and rental takings, and she runs her own coupon days.'][M.stage];
      trouble(s, 'marge', '\u{1F45C} ' + txt, sp.x + sp.w / 2, sp.y + sp.h / 2, 'marge');
      pa(s, ['', 'Coach Spare: Marge has a car full of our balls. Catch her, report her, or open a Pro Shop and undercut her.', 'Coach Spare: a FOOD TRUCK now? Report her to the council, and keep the Pro Shop stocked and fair.', 'Coach Spare: Marge has a whole store. A stocked, fairly priced Pro Shop wins customers back. Reporting her shuts it for a few days.'][M.stage]);
    }
  }
  // ---- Marge's crew (Andy: "Marge should be able to hire 'employees' as she grows"). FLAG: CREW.size by stage (none at
  // the car, 1 at the food truck, 3 at the shop). Each one is an extra thief with a look of their own, visits every few
  // days, steals one ball for her (which grows her business), and staffs her stand. Security and cameras catch them like
  // Marge; a caught one is banned for a few days, and one caught CREW.quitAfter times quits and she has to hire again.
  const CREW = { size: [0, 0, 1, 3], quitAfter: 2, rehire: 2, gap: [2, 4], ban: 3,
    pool: [{ name: 'Dwayne', rel: 'nephew', look: 'hoodie', hue: 140 }, { name: 'Bev', rel: '"cousin"', look: 'tracksuit', hue: 330 }, { name: 'Gordo', rel: 'brother-in-law', look: 'fanny pack', hue: 45 },
      { name: 'Tiffani', rel: 'niece', look: 'roller skates', hue: 280 }, { name: 'Lou-Ann', rel: 'bridge partner', look: 'tennis visor', hue: 180 }, { name: 'Earl', rel: 'mailman (allegedly)', look: 'big sunglasses', hue: 0 }] };
  function crewHire(s, M) {
    M.crew = M.crew || []; M.hired = M.hired || 0;
    const want = CREW.size[M.stage || 0] || 0;
    while (M.crew.length < want && !(M.rehireDay > s.day)) {
      const P = CREW.pool[M.hired % CREW.pool.length], c = { id: M.hired + 1, name: P.name, rel: P.rel, look: P.look, hue: P.hue, caught: 0, stolen: 0, banned: 0, joined: s.day, next: s.day + 1 + (M.hired % 2) };
      M.hired++; M.crew.push(c); (M.log = M.log || []).push({ day: s.day, stage: M.stage, hire: c.name });
      pa(s, 'Marge hired her ' + c.rel + ' ' + c.name + ' (' + c.look + '). The family business is growing. Watch your racks.');
    }
  }
  const crewLabel = (c) => "Marge's " + c.rel + ' ' + c.name;
  function stepCrew(s, M) {
    if (M.rehireDay && s.day >= M.rehireDay) { M.rehireDay = 0; crewHire(s, M); }
    for (const c of M.crew.slice()) {
      const g = s.guests.find(q => q.crewOf === c.id && !q.gone);
      if (!g) {
        if (s.day < c.next || s.day <= c.banned || c.today === s.day || s.dayTime < DAY_LENGTH * 0.25 || s.dayTime > DAY_LENGTH * 0.75) continue;
        if (!count(s, 'lane') || ballsOwned(s) < 2 || s.guests.length >= guestCap(s)) continue;
        const m = spawnGuest(s, 'teen', 0); m.crewOf = c.id; m.name = crewLabel(c); m.crewLook = c.look; m.hue = c.hue; m.trait = null; m.stay = Math.max(m.stay, 180);
        m.margeAt = s.time + 15 + mhash(s, 20 + c.id) * 20; c.today = s.day; c.next = s.day + CREW.gap[0] + Math.floor(mhash(s, 30 + c.id) * (CREW.gap[1] - CREW.gap[0] + 1));
        think(m, 'Just a regular guest. Nothing to see.', 3);
        continue;
      }
      if (g.margeDone || g.state === 'using' || g.state === 'queue' || (s.time < (g.margeAt || 0) && g.state !== 'leaving')) continue;
      g.margeDone = true;
      const sec = s.staff.filter(q => q.type === 'security').length, cams = Math.min(3, count(s, 'camera'));
      const pCatch = (sec || cams) ? clamp(0.15 + 0.35 * sec + 0.18 * cams, 0.15, 0.9) : 0, at = { x: g.x, y: g.y };
      g.exiting = true; sendOut(s, g);
      if (rand(s) < pCatch) {
        c.caught++; c.banned = s.day + CREW.ban; M.delay = (M.delay || 0) + 1; think(g, 'Aunt Marge said it was fine!', 3);
        let quit = '';
        if (c.caught >= CREW.quitAfter) { M.crew = M.crew.filter(x => x !== c); M.lost = (M.lost || 0) + 1; M.rehireDay = s.day + CREW.rehire; M.formerCrew = (M.formerCrew || []).concat([{ name: c.name, rel: c.rel, caught: c.caught, stolen: c.stolen }]).slice(-6); quit = ' ' + c.name + ' has quit the family business. Marge is hiring.'; }
        trouble(s, 'marge', crewLabel(c) + ' got caught with a ball down a ' + c.look + '. Banned for ' + CREW.ban + ' days.' + quit, at.x, at.y, 'crew');
        continue;
      }
      const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); if (!ws.length || ballsOwned(s) < 2) continue;
      const w = pick(s, ws); s.inv.balls[w]--; s.stolen = s.stolen || { balls: 0, shoes: 0, pins: 0, today: 0 }; s.stolen.balls++; s.stolen.today++; s.stolen.w = s.stolen.w || {}; s.stolen.w[w] = (s.stolen.w[w] || 0) + 1;
      c.stolen++; M.stolen++; think(g, 'For Aunt Marge!', 3);
      emit(s, { type: 'theft', what: 'balls', x: at.x, y: at.y, who: 'crew' });
      trouble(s, 'theft', crewLabel(c) + ' grabbed a ' + w + '-pounder! \u{1F3B3}\u{1F45C}', at.x, at.y, 'crew');
      margeGrow(s);
    }
  }
  // report her to the town: shuts her current stage for a few days (no bite, no coupon days) and pushes the next stage off
  function reportMarge(s) {
    const M = margeS(s); if (!M.stage) return { ok: false, reason: 'Marge has nothing to report yet.' };
    if (margeShut(s)) return { ok: false, reason: 'Already shut until day ' + M.shutUntil + '.' };
    if (s.cash < EMPIRE.reportCost) return { ok: false, reason: 'Need $' + EMPIRE.reportCost + '.' };
    s.cash -= EMPIRE.reportCost; s.stats.dayProfit -= EMPIRE.reportCost; M.shutUntil = s.day + EMPIRE.reportDays - 1; M.delay = (M.delay || 0) + EMPIRE.reportDelay; M.reports = (M.reports || 0) + 1;
    (M.log = M.log || []).push({ day: s.day, stage: M.stage, report: true });
    const sp = EMPIRE.spot[M.stage]; trouble(s, 'marge', '\u{1F45C} You reported ' + EMPIRE.names[M.stage] + '. The council shut it until day ' + M.shutUntil + '. Marge is furious, in a polite way.', sp.x + sp.w / 2, sp.y + sp.h / 2, 'marge');
    return { ok: true };
  }
  // her shop runs its own coupon days (fewer guests for you), every few days, unless shut
  const margeCouponDay = (s) => !!(s.marge && s.marge.stage >= 3 && !margeShut(s) && (s.day - (s.marge.log || []).filter(l => l.stage === 3 && !l.report).map(l => l.day)[0]) % EMPIRE.couponEvery === EMPIRE.couponEvery - 1);
  const margeCouponMult = (s) => margeCouponDay(s) ? EMPIRE.couponCut : 1;
  // ---- guest problems that wait for the player (Andy, Dec 7 2026: "more to do than watch people bowl"). Each one sits
  // on the spot with a timer until it is handled; at half time it gets worse; ignored, it costs something you can see.
  // Choices are data (PROBLEMS), effects are in probEffect. The examples and numbers are (default, flagged).
  const PROBLEMS = {
    lostchild: { name: 'Lost child', icon: '\u{1F9D2}', time: 45, post: 'clerk', auto: 'announce', where: 'desk',
      ask: 'A lost child is crying at the Front Desk. The parents are somewhere in the building.', worse: 'The lost child is still at the desk. Other guests have noticed.',
      choices: [{ k: 'announce', label: 'Announce it on the PA', note: 'Free and quick. A little noisy for everyone.' }, { k: 'search', label: 'Send staff to search', note: 'A worker leaves their post for 12 s. The family will love you.', need: 'staff' }],
      ignored: 'Nobody helped the lost child. The parents left a 1-star review and the whole floor noticed.' },
    manager: { name: 'Wants a manager', icon: '\u{1F4E2}', time: 40, post: 'clerk', auto: 'refund', where: 'desk',
      ask: '{who} is at the desk demanding to speak to the manager. That is you.', worse: '{who} is getting louder. People are filming.',
      choices: [{ k: 'refund', label: 'Refund the game', cost: 25, note: '$25. Calms them down.' }, { k: 'free', label: 'Offer a free game', cost: 12, note: '$12. Usually wins them over.' }, { k: 'firm', label: 'Stand firm', note: 'Free. Some guests respect it, Barb never does.' }],
      ignored: '{who} gave up on finding a manager and told everyone why. Rating down.' },
    dispute: { name: 'Lane dispute', icon: '\u{1F94A}', time: 35, post: 'clerk', auto: 'first', where: 'lane',
      ask: 'Two parties both say lane {lane} is theirs: {a} and {b}.', worse: 'The argument on lane {lane} is spreading to the next lanes.',
      choices: [{ k: 'first', label: 'Give it to {a}', note: 'Free. {b} go home grumpy.' }, { k: 'second', label: 'Give it to {b}', note: 'Free. {a} go home grumpy.' }, { k: 'comp', label: 'Lane to {a}, a free game for {b}', cost: 16, note: '$16. Everyone is happy.' }],
      ignored: 'The lane {lane} fight got loud: both parties stormed out. Rating down.' },
    spill: { name: 'Spilled drink', icon: '\u{1F964}', time: 35, post: 'janitor', auto: 'janitor', where: 'lane',
      ask: 'A drink spilled on the approach of lane {lane}. Someone could slip.', worse: 'People keep stepping over the spill on lane {lane}.',
      choices: [{ k: 'janitor', label: 'Call a janitor', note: 'Free with a janitor on the floor, $40 for a cleaning crew otherwise.' }, { k: 'close', label: 'Close the lane until it dries', cost: 24, note: 'About $24 in lost games. Nobody slips.' }],
      ignored: 'A bowler slipped on the spill on lane {lane}. An injury claim ($150) and a 1-star review.' },
    cake: { name: 'Party running late', icon: '\u{1F382}', time: 40, post: 'server', auto: 'rush', where: 'lane',
      ask: 'The birthday party on lane {lane} has no cake yet and their time is nearly up.', worse: 'The birthday kid on lane {lane} is starting to cry.',
      choices: [{ k: 'extend', label: 'Extend their lane time', cost: 16, note: '$16 in lost walk-ins. The party carries on.' }, { k: 'rush', label: 'Rush a cake over', cost: 45, note: '$45. Candles, singing, a great review.' }],
      ignored: 'The birthday party on lane {lane} went home without cake. A sad review.' },
    suspicious: { name: 'Suspicious guest', icon: '\u{1F576}', time: 35, post: 'security', auto: 'security', where: 'rack',
      ask: '{who} is hanging around the ball racks with a very big bag.', worse: '{who} keeps looking at the 12-pounders.',
      choices: [{ k: 'watch', label: 'Keep an eye on them', note: 'Free. They might still try.' }, { k: 'confront', label: 'Ask what is in the bag', note: 'Free. Awkward if they are innocent.' }, { k: 'security', label: 'Call security', note: 'Needs a guard on the floor. Safe either way.', need: 'security' }],
      ignored: 'Nobody watched the ball racks.' },
    stuck: { name: 'Stuck!', icon: '\u{1F9F8}', time: 40, post: 'handyman', auto: 'fix', where: 'claw',
      ask: '{stuck}', worse: 'A crowd is gathering. Someone is selling popcorn.',
      choices: [{ k: 'fix', label: '{fix}', note: 'Free with a handyman on the floor, $40 otherwise.' }, { k: 'photo', label: '{photo}', note: '{photonote}' }],
      ignored: '{ignored}' },
    vip: { name: 'VIP walk-in', icon: '\u{1F31F}', time: 30, post: 'clerk', auto: 'wait', where: 'desk',
      ask: '{who} just walked in unannounced and wants a lane now.', worse: '{who} is checking the time. Loudly.',
      choices: [{ k: 'clear', label: 'Clear a lane (bump a party)', note: 'The bumped party is upset; the VIP pays $80 and posts about you.' }, { k: 'wait', label: 'Ask them to wait', note: 'Free. They might wait, they might walk.' }],
      ignored: '{who} left without bowling and told their followers. Buzz and rating down.' },
  };
  // the movie theater's problems (Dec 9 2026): only once a theater is showing films; the Usher or Projectionist is the post
  Object.assign(PROBLEMS, {
    talker: { name: 'Talking in the film', icon: '\u{1F5E3}\u{FE0F}', time: 30, post: 'usher', auto: 'usher', where: 'theater',
      ask: 'Someone in the theater is talking all through {film}. The row behind is glaring.', worse: 'The talker is now explaining the plot. Loudly. People are leaving.',
      choices: [{ k: 'usher', label: 'Send the usher', note: 'A polite word with a torch.', need: 'usher' }, { k: 'shush', label: 'Shush them yourself', note: 'Free. It works, mostly.' }],
      ignored: 'The talker talked through the whole film. The audience walked out grumbling.' },
    phoneglow: { name: 'Phone glow', icon: '\u{1F4F1}', time: 30, post: 'usher', auto: 'usher', where: 'theater',
      ask: 'A phone is glowing like a lighthouse in row C during {film}.', worse: 'Now it is a video call. On speaker.',
      choices: [{ k: 'usher', label: 'Send the usher', note: 'Phones away, please.', need: 'usher' }, { k: 'shush', label: 'Ask them yourself', note: 'Free.' }],
      ignored: 'The phone glowed through the whole film. Several 2-star reviews mention "the lighthouse".' },
    popspill: { name: 'Spilled popcorn', icon: '\u{1F37F}', time: 35, post: 'usher', auto: 'usher', where: 'theater',
      ask: 'A whole bucket of popcorn went down the aisle in the theater.', worse: 'People are crunching their way to their seats.',
      choices: [{ k: 'usher', label: 'The usher sweeps it', note: 'Quick and quiet.', need: 'usher' }, { k: 'mop', label: 'Get it cleaned', cost: 20, note: '$20 for a cleaner.' }],
      ignored: 'The popcorn stayed. The theater floor is now officially sticky.' },
    darkkid: { name: 'Lost kid in the dark', icon: '\u{1F9D2}', time: 35, post: 'usher', auto: 'usher', where: 'theater',
      ask: 'A little one went to the restroom and cannot find their seat in the dark.', worse: 'The kid is crying in the aisle during the quiet part.',
      choices: [{ k: 'usher', label: 'The usher walks them back', note: 'With a torch and a smile.', need: 'usher' }, { k: 'lights', label: 'Raise the lights', note: 'Free. The audience groans.' }],
      ignored: 'Nobody helped the kid in the dark. The parents told everyone.' },
    filmstop: { name: 'The film stopped!', icon: '\u{1F39E}\u{FE0F}', time: 30, post: 'projectionist', auto: 'restart', where: 'theater',
      ask: 'The film stopped halfway through {film}. The audience is booing.', worse: 'People are asking for their money back.',
      choices: [{ k: 'restart', label: 'Restart the film', note: 'Free with a Projectionist on, $30 for a technician otherwise.' }, { k: 'refund', label: 'Refund the tickets', note: 'Everyone gets their money back. They leave happy-ish.' }],
      ignored: 'The film never came back. Everyone wanted a refund, and got one.' },
    addon: { name: 'Party add-on not ready', icon: '\u{1F39F}\u{FE0F}', time: 30, post: 'handyman', auto: 'repair', where: 'addon',
      ask: '{party} booked the {thing} and it is {state}!', worse: '{party} are standing around the {thing}, waiting.',
      choices: [{ k: 'repair', label: 'Fix it now', cost: 75, note: '$75: it is theirs for the rest of the party.' }, { k: 'drop', label: 'Drop it and refund', note: 'They get their add-on money back. A little disappointed.' }],
      ignored: '{party} never got the {thing} they paid for. It will show in their grade.' },
  });
  const PROB_IDS = Object.keys(PROBLEMS);
  const VIPS = ['Rocco "The Rocket" Diaz (pro bowler)', 'Mayor Pat Gutierrez', 'DJ Lightning', 'Coach Brenda of the Strikers', 'Sir Pinsworth (local TV)'];
  const PARTIES = ['the Hendersons', 'the Tuesday League', 'the Okafor family', 'Team Gutterballs', 'the Pizza Shop crew', 'the Lopez twins'];
  const probS = (s) => s.problems || (s.problems = []);
  const fill = (p, t) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (p.v && p.v[k] !== undefined ? p.v[k] : m));
  function probCap(s) { return s.guests.length >= PROB.busyAt ? PROB.maxBusy : PROB.max; }
  function margeAround(s) { const M = s.marge; return !!(M && s.day >= MARGE.first && !(s.day <= (M.banned || 0))); }
  function spawnProblem(s, kind) {
    const lanes = s.objects.filter(o => o.type === 'lane' && !o.closed), desk = s.objects.find(o => o.type === 'desk');
    const ok = { lostchild: !!desk, manager: !!desk, dispute: lanes.length >= 2, spill: lanes.length >= 1, cake: lanes.length >= 1, suspicious: lanes.length >= 1, stuck: !!desk || count(s, 'claw') > 0, vip: !!desk && lanes.length >= 2 && s.day >= 3 };
    if (count(s, 'theater')) { const sh = s.guests.some(g => g.show && g.state === 'using'); ok.talker = ok.phoneglow = ok.popspill = ok.darkkid = sh; ok.filmstop = kind === 'filmstop'; }
    if (kind === 'addon' && s._fzAddon) ok.addon = true; // a party's add-on broken or missing at party time (Dec 9 2026) // the movie theater (Dec 9 2026)
    const active = new Set(probS(s).map(p => p.kind));
    const ids = kind ? [kind] : PROB_IDS.filter(k => ok[k] && !active.has(k)); if (!ids.length || (kind && !ok[kind])) return null;
    const k = kind || pick(s, ids), D = PROBLEMS[k], v = {};
    let at = desk ? accessOf(desk) : { x: ENTRANCE.x, y: H - 3 }, lane = null;
    if (D.where === 'lane' || D.where === 'rack') { lane = pick(s, lanes); v.lane = laneNo(s, lane); at = D.where === 'lane' ? { x: lane.x + lane.w / 2, y: lane.y + lane.h - 1 } : (() => { const r = s.objects.find(o => o.type === 'ballrack') || lane; return { x: r.x + r.w / 2, y: r.y + r.h }; })(); }
    if (k === 'manager') { const b = s.guests.find(g => g.reg === 'barb' && g.delay <= 0); v.who = b ? 'Barb Demands-A-Manager' : 'An angry guest'; v.barb = b ? 1 : 0; }
    if (k === 'dispute') { const i = Math.floor(rand(s) * PARTIES.length); v.a = PARTIES[i]; v.b = PARTIES[(i + 1 + Math.floor(rand(s) * (PARTIES.length - 1))) % PARTIES.length]; }
    if (k === 'suspicious') { const m = margeAround(s); v.who = m ? 'Marge (in a ' + MARGE.looks[(s.marge.look || 0) % 5].toLowerCase() + ')' : 'A guest'; v.guilty = m || rand(s) < 0.5 ? 1 : 0; v.marge = m ? 1 : 0; }
    if (k === 'vip') v.who = pick(s, VIPS);
    if (D.where === 'addon' && s._fzAddon) { const c = contractById(s, s._fzAddon.c), o = s.objects.find(q => q.type === s._fzAddon.type); v.c = s._fzAddon.c; v.type = s._fzAddon.type; v.thing = ADDON[v.type].name.toLowerCase(); v.party = c ? c.client : 'The party'; v.state = !o ? 'not built' : o.closed ? 'closed' : 'broken'; v.obj = o ? o.id : 0; if (o) at = { x: o.x + o.w / 2, y: o.y + o.h }; }
    if (D.where === 'theater') { const th = s.objects.find(o => o.id === s._fzWhere) || s.objects.find(o => o.type === 'theater'); if (th) { at = accessOf(th); at = { x: at.x + 0.5, y: at.y }; v.th = th.id; const g = s.guests.find(q => q.show && q.target === th.id && q.state === 'using'); v.film = g && FILM[g.film] ? '"' + FILM[g.film].title + '"' : 'the film'; } }
    if (k === 'stuck') { const claw = s.objects.find(o => o.type === 'claw'); v.claw = claw ? 1 : 0;
      if (claw) { at = { x: claw.x + 0.5, y: claw.y + 1 }; Object.assign(v, { stuck: 'A kid climbed into the claw machine after a plush and is stuck inside.', fix: 'Get him out', photo: 'Take a photo for the wall first', photonote: 'Free. Buzz up, but the parents are not amused (rating down).', ignored: 'The kid was stuck in the claw machine for ages. The parents want $100 for the trauma.' }); }
      else Object.assign(v, { stuck: 'The shoe dispenser at the desk jammed with three pairs inside.', fix: 'Fix the dispenser', photo: 'Put up an "Out of order" sign', photonote: 'Free. Grumbling at check-in (rating down a little).', ignored: 'The jammed shoe dispenser made every check-in slow. Rating down.' }); }
    s.probId = (s.probId || 0) + 1;
    const p = { id: s.probId, kind: k, x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10, t0: Math.round(s.time * 100) / 100, due: Math.round((s.time + D.time) * 100) / 100, worse: false, lane: lane ? lane.id : 0, v, day: s.day };
    probS(s).push(p); s.probT = s.time; s.stats.problems = (s.stats.problems || 0) + 1;
    if (s.standing && standingFor(s, p)) { handleProblem(s, p.id, standingFor(s, p), 'order'); return p; } // a standing order deals with it: no interruption
    trouble(s, 'problem', D.icon + ' ' + fill(p, D.ask), p.x, p.y, 'problem', { pid: p.id, wait: D.time });
    return p;
  }
  // Standing orders (Dec 7 2026, Andy: "only make decisions when they have to happen"): a routine problem is answered the
  // same way every time, set once ("Always do this" on the card, or Settings). s.standing[kind] = { k: choice, max: $ }.
  // The order only acts when its choice is possible right now and costs no more than max; otherwise the problem waits for
  // the player as usual. Saved with the game; absent = no orders (every old save and every golden replay).
  function setStanding(s, kind, k, max) {
    if (!PROBLEMS[kind]) return { ok: false, reason: 'Unknown problem.' };
    if (!k) { if (s.standing) { delete s.standing[kind]; if (!Object.keys(s.standing).length) delete s.standing; } return { ok: true }; }
    const c = PROBLEMS[kind].choices.find(x => x.k === k); if (!c) return { ok: false, reason: 'Pick one of the choices.' };
    const m = max === undefined || max === null ? Math.max(c.cost || 0, (k === 'janitor' || k === 'fix') ? 40 : 0) : Math.max(0, Math.round(+max) || 0);
    s.standing = s.standing || {}; s.standing[kind] = { k, max: m }; return { ok: true };
  }
  // ---- Tap to fix (Andy, Dec 7 2026: "click on a game object and fix it without opening a card"). One tap on the thing
  // itself does the obvious fix; a long-press (right-click) offers the other sensible answers right at the object
  // (tapOptions). The UI and the scripted player (AutoPlay 'tap') both come through here. Every result says what happened
  // and what it cost, for the little floating text over the object: { ok, text, cost, x, y }.
  //   target: { kind: 'problem' | 'obj' | 'staff' | 'guest' | 'litter', id, x, y }   opt: a choice key, or for the desk
  //   { lane, entry } / 'away'; 'pay' (repair now, $75) or 'send' (send the handyman) for a broken attraction.
  const TAP_PICK = { lostchild: ['announce', 'search'], manager: ['free', 'refund', 'firm'], dispute: ['comp', 'first'], spill: ['janitor', 'close'], cake: ['rush', 'extend'], suspicious: ['security', 'watch'], stuck: ['fix', 'photo'], vip: ['clear', 'wait'], addon: ['repair', 'drop'], talker: ['usher', 'shush'], phoneglow: ['usher', 'shush'], popspill: ['usher', 'mop'], darkkid: ['usher', 'lights'], filmstop: ['restart', 'refund'] };
  const freeHand = (s, type) => dutyStaff(s, type).filter(q => !q.target && !(q.path && q.path.length) && q.state !== 'work').sort((a, b) => b.skill - a.skill || a.id - b.id)[0] || dutyStaff(s, type).sort((a, b) => b.skill - a.skill || a.id - b.id)[0] || null;
  const needsFix = (o) => !!o && DEFS[o.type].kind !== 'decor' && DEFS[o.type].kind !== 'desk' && (o.closed || o.broken || (DEFS[o.type].kind === 'attraction' && o.cond < 55) || (o.pins || 0) > 0);
  function tapOptions(s, t) {
    if (!t) return { def: null, list: [] };
    if (t.kind === 'problem') { const p = probS(s).find(q => q.id === t.id); if (!p) return { def: null, list: [] };
      const ch = probChoices(s, p), pick = (TAP_PICK[p.kind] || []).map(k => ch.find(c => c.k === k && c.ok)).find(Boolean) || ch.find(c => c.ok);
      return { def: pick ? pick.k : null, list: ch.map(c => ({ k: c.k, label: c.label, cost: c.cost, ok: c.ok, why: c.why })), standing: (s.standing || {})[p.kind] || null, kind: p.kind }; }
    if (t.kind === 'obj') { const o = s.objects.find(q => q.id === t.id); if (!o) return { def: null, list: [] };
      if (o.type === 'desk') { const e = deskHead(s, false) || deskLine(s, o.id)[0]; if (!e) return { def: null, list: [] }; const inf = deskInfo(s, e);
        return { def: { lane: inf.suggest || 0, entry: e.id }, list: inf.lanes.slice(0, 3).map((l, i) => ({ k: { lane: l.id, entry: e.id }, label: 'Lane ' + l.n + (i === 0 && l.wait < 999 ? ' ★' : '') + (l.free ? '' : l.atText ? ' at ' + l.atText : ' (~' + l.wait + ' s)'), ok: l.wait < 999 }))
          .concat([{ k: { lane: 0, entry: e.id }, label: 'No lane', ok: true }, { k: { away: true, entry: e.id }, label: 'Turn away', ok: true }]) }; }
      const ask = (s.decos || []).find(d => d.ask && !d.ask.done && !d.ask.missed && d.lanes.includes(o.id));
      if (ask) return { def: 'ask', list: [{ k: 'ask', label: ask.ask.label, cost: ask.ask.cost, ok: s.cash >= ask.ask.cost }] };
      if (!needsFix(o)) return { def: null, list: [] };
      if (o.closed) return { def: 'restore', list: [{ k: 'restore', label: 'Restore it', cost: restoreCost(o), ok: s.cash >= restoreCost(o) }] };
      const h = freeHand(s, 'handyman'), busy = s.staff.some(q => q.type === 'handyman' && q.target === o.id);
      const list = [{ k: 'pay', label: o.derelict ? 'Repair it now (boarded up)' : 'Repair it now', cost: repCost(o), ok: s.cash >= repCost(o) }]; if (h && !busy) list.unshift({ k: 'send', label: 'Send ' + h.name.split(' ')[0] + ' (handyman)', cost: 0, ok: true });
      return { def: busy && !o.broken ? null : (h && !busy ? 'send' : 'pay'), list }; }
    if (t.kind === 'staff') { const q = s.staff.find(x => x.id === t.id); if (!q) return { def: null, list: [] };
      const r = (s.requests || []).find(x => x.staff === q.id);
      if (r) return { def: 'yes', list: [{ k: 'yes', label: 'Yes to "' + r.text + '"', ok: true }, { k: 'no', label: 'No', ok: true }] };
      if (!OFFICE[q.type] && !q.off && (q.warned || (q.stress || 0) >= 55)) return { def: 'break', list: [{ k: 'break', label: 'Send on a break', ok: true }, { k: 'home', label: 'Send home early', ok: true }] };
      return { def: null, list: [] }; }
    if (t.kind === 'guest') { const g = s.guests.find(x => x.id === t.id); if (!g || g.delay > 0 || g.mood >= 35) return { def: null, list: [] };
      return { def: 'treat', list: [{ k: 'treat', label: 'A free soda', cost: 3, ok: s.cash >= 3 }] }; }
    if (t.kind === 'litter') { const j = freeHand(s, 'janitor'); return { def: j ? 'send' : 'pay', list: (j ? [{ k: 'send', label: 'Send ' + j.name.split(' ')[0] + ' (janitor)', cost: 0, ok: true }] : []).concat([{ k: 'pay', label: 'Clean it up', cost: 10, ok: s.cash >= 10 }]) }; }
    return { def: null, list: [] };
  }
  function tap(s, t, opt) {
    const O = tapOptions(s, t), k = opt === undefined || opt === null ? O.def : opt; if (k === null || k === undefined) return { ok: false, nothing: true, reason: 'Nothing to fix here.' };
    const cash0 = s.cash, res = (r, text, x, y) => Object.assign({ x, y }, r, r.ok ? { text: text || r.text || 'Done', cost: Math.max(0, Math.round(cash0 - s.cash)) } : {});
    if (t.kind === 'problem') { const p = probS(s).find(q => q.id === t.id); const r = handleProblem(s, t.id, k, 'player'); return res(r, r.text, p && p.x, p && p.y); }
    if (t.kind === 'obj') { const o = s.objects.find(q => q.id === t.id); if (!o) return { ok: false, reason: 'It is gone.' }; const fx = o.x + o.w / 2, fy = o.y + o.h / 2;
      if (o.type === 'desk') { const e = k.entry || (deskHead(s, false) || {}).id; const r = checkIn(s, e, k.away ? { away: true } : { lane: k.lane }); const ln = r.lanes && r.lanes[0] ? laneNo(s, s.objects.find(q => q.id === r.lanes[0])) : 0;
        return res(r, k.away ? 'Turned away' : r.declined ? 'Next lane at ' + clockHM(r.at) + ': they went home' : r.ok ? 'Checked in' + (ln ? ': lane ' + ln + (r.wait >= 1 ? ' at ' + clockHM(r.at) + (r.away ? ' (back then)' : '') : '') : r.full ? ': lanes full tonight' : ', no lane') : '', fx, o.y); }
      if (k === 'ask') { const d = (s.decos || []).find(x => x.ask && !x.ask.done && x.lanes.includes(o.id)); const r = d ? answerAsk(s, d.id) : { ok: false, reason: 'Nothing to answer.' }; return res(r, d ? 'Done: ' + d.ask.label.toLowerCase() : '', fx, fy); }
      if (k === 'restore') return res(restore(s, o.id), 'Open again', fx, fy);
      if (k === 'send') { const h = freeHand(s, 'handyman'); if (!h) return { ok: false, reason: 'No handyman on the floor.' };
        dropWork(s, h); const a = accessOf(o); h.target = o.id; o.repairing = true; h.state = startPath(s, h, a.x, a.y) ? 'goto' : 'idle'; if (h.state === 'goto' && !h.path.length) { h.state = 'work'; h.timer = workTime(h, o); }
        return res({ ok: true }, h.name.split(' ')[0] + ' is on the way', fx, fy); }
      return res(repairManual(s, o.id), 'Repaired', fx, fy); }
    if (t.kind === 'staff') { const q = s.staff.find(x => x.id === t.id); if (!q) return { ok: false, reason: 'Not here.' }; const r = (s.requests || []).find(x => x.staff === q.id);
      if ((k === 'yes' || k === 'no') && r) return res(answerRequest(s, r.id, k === 'yes'), k === 'yes' ? 'Said yes' : 'Said no', q.x, q.y);
      return res(k === 'home' ? sendHome(s, q.id) : sendBreak(s, q.id), k === 'home' ? q.name.split(' ')[0] + ' went home early' : q.name.split(' ')[0] + ' is on a break', q.x, q.y); }
    if (t.kind === 'guest') { const g = s.guests.find(x => x.id === t.id); if (!g) return { ok: false, reason: 'They left.' }; if (s.cash < 3) return { ok: false, reason: 'Need $3.' };
      s.cash -= 3; s.stats.dayProfit -= 3; g.mood = clamp(g.mood + 20, 0, 100); think(g, 'Free soda? Thanks!', 3); return res({ ok: true }, 'Free soda', g.x, g.y); }
    if (t.kind === 'litter') { const x = t.x, y = t.y;
      if (k === 'send') { const j = freeHand(s, 'janitor'); if (!j) return { ok: false, reason: 'No janitor on the floor.' }; dropWork(s, j); j.state = startPath(s, j, clamp(Math.round(x), 0, W - 1), clamp(Math.round(y), 0, H - 1)) ? 'goto' : 'idle'; return res({ ok: true }, j.name.split(' ')[0] + ' is on the way', x, y); }
      if (s.cash < 10) return { ok: false, reason: 'Need $10.' };
      s.cash -= 10; s.stats.dayProfit -= 10; s.litter = s.litter.filter(l => !(Math.abs(l.x - x) < 1.6 && Math.abs(l.y - y) < 1.6)); return res({ ok: true }, 'Cleaned up', x, y); }
    return { ok: false, reason: 'Nothing to fix here.' };
  }
  function standingFor(s, p) {
    const o = s.standing && s.standing[p.kind]; if (!o) return null;
    const c = probChoices(s, p).find(x => x.k === o.k); if (!c || !c.ok || c.cost > (o.max || 0)) return null;
    return o.k;
  }
  // the choices as the player sees them now (some depend on who is on the floor)
  function probChoices(s, p) {
    const D = PROBLEMS[p.kind]; if (!D) return [];
    const onFloor = (t) => s.staff.some(q => q.type === t && !q.off);
    return D.choices.map(c => {
      let cost = c.cost || 0, ok = true, why = '';
      if (c.k === 'janitor' && !onFloor('janitor')) cost = 40;
      if (c.k === 'fix' && !onFloor('handyman')) cost = p.v.claw ? 40 : 30;
      if (c.need === 'staff' && !s.staff.some(q => !q.off && !OFFICE[q.type])) { ok = false; why = 'Nobody is on the floor.'; }
      if (c.need === 'security' && !onFloor('security')) { ok = false; why = 'No guard on the floor.'; }
      if (c.need && c.need !== 'staff' && c.need !== 'security' && STAFF_DEFS[c.need] && !onFloor(c.need)) { ok = false; why = 'No ' + STAFF_DEFS[c.need].name + ' on the floor.'; }
      if (c.k === 'restart' && !onFloor('projectionist')) cost = 30;
      if (p.kind === 'addon' && c.k === 'repair') { const o = s.objects.find(q => q.id === p.v.obj); if (!o) { ok = false; why = 'It is not built.'; } else if (o.closed) cost = restoreCost(o); }
      if (c.k === 'refund' && p.kind === 'filmstop') { const th = s.objects.find(o => o.id === p.v.th); cost = th ? s.guests.filter(g => g.show && g.target === th.id && g.state === 'using').length * th.price : 0; }
      if (s.cash < cost) { ok = false; why = 'Need $' + cost + '.'; }
      return { k: c.k, label: fill(p, c.label), note: fill(p, c.note).replace('$40 otherwise', (p.v.claw ? '$40' : '$30') + ' otherwise'), cost, ok, why };
    });
  }
  function review(s, name, stars, text) { const R = s.reviews || (s.reviews = []); R.unshift({ day: s.day, name, stars, text, reg: null, trait: null }); if (R.length > 40) R.length = 40; emit(s, { type: 'review', stars, name, text }); }
  function near(s, x, y, r, dm) { for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - x) + Math.abs(g.y - y) < r) g.mood = clamp(g.mood + dm, 0, 100); }
  const rate = (s, n) => { s.rating = clamp(s.rating + n, 0, 100); };
  const pay = (s, n, x, y) => { if (!n) return; s.cash -= n; s.stats.dayProfit -= n; emit(s, { type: 'cash', x, y, amount: -n }); };
  const earn = (s, n, x, y) => { s.cash += n; s.totalEarned += n; s.stats.dayProfit += n; tally(s, 'other', n); emit(s, { type: 'cash', x, y, amount: n }); };
  // handle a waiting problem with a choice. by: 'player' (full effect and, if it has not got worse yet, a bonus) or
  // 'staff' (the post handles it late, with no bonus)
  function handleProblem(s, id, k, by) {
    const P = probS(s), i = P.findIndex(q => q.id === id); if (i < 0) return { ok: false, reason: 'That has already been dealt with.' };
    const p = P[i], ch = probChoices(s, p).find(c => c.k === k); if (!ch) return { ok: false, reason: 'Pick one of the choices.' };
    if (!ch.ok && by !== 'staff') return { ok: false, reason: ch.why };
    P.splice(i, 1); by = by || 'player';
    const v = p.v, me = by === 'player' || by === 'order' || by === 'job', bonus = me && !p.worse, x = p.x, y = p.y, lane = s.objects.find(o => o.id === p.lane);
    if (ch.cost) pay(s, ch.cost, x, y);
    let say = '';
    switch (p.kind + ':' + k) {
      case 'lostchild:announce': near(s, x, y, 60, -2); if (me) rate(s, 1); if (bonus) review(s, 'A grateful parent', 5, 'Our little one wandered off and the desk had us back together in a minute.'); say = 'The parents heard the announcement and came running.'; break;
      case 'lostchild:search': { const q = s.staff.filter(z => !z.off && !OFFICE[z.type]).sort((a, b) => (a.type === 'clerk') - (b.type === 'clerk') || a.id - b.id)[0]; if (q) { dropWork(s, q); q.sulkT = 12; } rate(s, me ? 2 : 0); if (bonus) review(s, 'A grateful parent', 5, 'A staff member searched the whole place with us. Heroes.'); say = (q ? q.name.split(' ')[0] : 'Staff') + ' found the parents by the arcade.'; break; }
      case 'manager:refund': if (me) rate(s, 1); say = v.who + ' took the refund and calmed down.'; break;
      case 'manager:free': rate(s, me ? 2 : 1); if (bonus) review(s, v.barb ? 'Barb Demands-A-Manager' : 'A guest', v.barb ? 4 : 5, v.barb ? 'The manager offered a free game. Adequate.' : 'Had a bad day, the manager fixed it with a free game. Class.'); say = v.who + ' bowled a free game and left smiling.'; break;
      case 'manager:firm': if (v.barb || rand(s) < 0.5) { rate(s, v.barb ? -3 : -1); review(s, v.who === 'An angry guest' ? 'An angry guest' : v.who, 1, 'The manager would not budge. Never again.'); say = v.who + ' stormed off.'; } else say = v.who + ' grumbled, then went back to bowling.'; break;
      case 'dispute:first': case 'dispute:second': rate(s, -1); near(s, x, y, 5, -15); say = (k === 'first' ? v.a : v.b) + ' got lane ' + v.lane + '; ' + (k === 'first' ? v.b : v.a) + ' went home grumpy.'; break;
      case 'dispute:comp': if (me) rate(s, 1); if (bonus) review(s, v.b, 5, 'Lost our lane in a mix-up and they gave us a free game. Fair play.'); say = 'Both parties are happy.'; break;
      case 'spill:janitor': { const j = s.staff.find(q => q.type === 'janitor' && !q.off); if (j) { dropWork(s, j); startPath(s, j, Math.round(x), Math.round(y)); } if (me) rate(s, 1); say = j ? j.name.split(' ')[0] + ' mopped up the spill.' : 'A cleaning crew mopped up the spill ($40).'; break; }
      case 'spill:close': say = 'Lane ' + v.lane + ' is closed until the floor dries.'; if (lane) { lane.neglect = lane.neglect || 0; } break;
      case 'cake:extend': if (me) rate(s, 1); near(s, x, y, 5, 10); say = 'The party has extra time on lane ' + v.lane + '.'; break;
      case 'cake:rush': rate(s, me ? 2 : 1); near(s, x, y, 5, 20); if (bonus) review(s, 'A birthday mum', 5, 'They rushed a cake over and the whole alley sang. Best birthday ever.'); say = 'Cake! The whole lane sang.'; break;
      case 'suspicious:watch': if (v.guilty && rand(s) < 0.5) { theftBy(s, v, lane); say = v.who + ' slipped out with a ball anyway.'; } else say = v.who + ' noticed you watching and gave up.'; break;
      case 'suspicious:confront': if (v.guilty) { caught(s, v); say = 'A 12-pounder was in the bag. ' + v.who + ' was walked out.'; } else { rate(s, -2); review(s, 'An innocent guest', 1, 'Accused of stealing a ball. It was my lunch.'); say = 'It was their lunch. Awkward.'; } break;
      case 'suspicious:security': if (v.guilty) { caught(s, v); if (me) rate(s, 1); say = 'Security found a ball in the bag. ' + v.who + ' was walked out.'; } else say = 'Security checked politely: just a lunch box.'; { const g = s.staff.find(q => q.type === 'security' && !q.off); if (g) addXp(s, g, 10); } break;
      case 'stuck:fix': { const h = s.staff.find(q => q.type === 'handyman' && !q.off); if (h) { dropWork(s, h); startPath(s, h, Math.round(x), Math.round(y)); } if (me) rate(s, 1); if (v.claw) bumpBuzz(s, 2); say = v.claw ? 'The kid is out, holding the plush. Everyone cheered.' : 'The shoe dispenser works again.'; break; }
      case 'stuck:photo': if (v.claw) { bumpBuzz(s, 6); rate(s, -2); say = 'The photo is on the wall. The kid is out. The parents are not laughing.'; } else { rate(s, -1); say = 'The sign is up. Check-ins are a little slower.'; } break;
      case 'vip:clear': { rate(s, -1); near(s, x, y, 8, -10); earn(s, 80, x, y); bumpBuzz(s, 6); if (me) review(s, v.who, 5, 'Walked into Pinwheel and they had a lane for me in a minute. Five stars.'); say = v.who + ' got a lane. The bumped party was not pleased.'; break; }
      case 'addon:repair': { const o = s.objects.find(q => q.id === v.obj), c = contractById(s, v.c); if (o) { if (o.closed) { o.closed = false; o.age = 0; } o.broken = false; o.cond = Math.max(o.cond, maxCond(o)); o.neglect = 0; if (c) o.resv = c.id; } if (c) c.addonMiss = (c.addonMiss || []).filter(t => t !== v.type); if (me) rate(s, 1); say = 'The ' + v.thing + ' is ready for ' + v.party + '.'; break; }
      case 'addon:drop': { const c = contractById(s, v.c); if (c) { const r = c.reqs.find(x => x.k === 'addon' && x.type === v.type); if (r) { c.pay -= r.pay || 0; } c.addonDrop = (c.addonDrop || []).concat([v.type]); } say = v.party + ' got their add-on money back.'; break; }
      case 'talker:usher': case 'phoneglow:usher': case 'popspill:usher': case 'darkkid:usher': { const u = s.staff.find(q => q.type === 'usher' && !q.off); if (u) addXp(s, u, 4); theaterMood(s, p, 3); if (p.kind === 'popspill') { const th = s.objects.find(o => o.id === v.th); if (th) th.mess = Math.max(0, (th.mess || 0) - 4); } if (me) rate(s, 1); say = 'The usher sorted it out quietly.'; break; }
      case 'talker:shush': case 'phoneglow:shush': theaterMood(s, p, 1); say = 'A firm "shhh". The film goes on.'; break;
      case 'popspill:mop': { const th = s.objects.find(o => o.id === v.th); if (th) th.mess = Math.max(0, (th.mess || 0) - 4); say = 'The aisle is clean again.'; break; }
      case 'darkkid:lights': theaterMood(s, p, -2); say = 'Lights up, kid found, audience groaning.'; break;
      case 'filmstop:restart': theaterMood(s, p, 2); if (me) rate(s, 1); say = 'The film is rolling again. Applause!'; break;
      case 'filmstop:refund': theaterMood(s, p, 4); say = 'Everyone got their money back and stayed for the rest.'; break;
      case 'vip:wait': if (rand(s) < 0.5) { rate(s, -1); say = v.who + ' did not wait.'; } else { earn(s, 40, x, y); say = v.who + ' waited for a lane and paid $40.'; } break;
    }
    s.stats.probDone = (s.stats.probDone || 0) + 1; if (!me) s.stats.probStaff = (s.stats.probStaff || 0) + 1;
    emit(s, { type: 'problem-done', id: p.id, kind: p.kind, by, text: say });
    emit(s, { type: 'toast', order: by === 'order', text: (by === 'order' ? 'Standing order: ' : me ? '' : 'Staff dealt with it: ') + say + (bonus && ['announce', 'search', 'free', 'comp', 'rush', 'clear'].includes(k) ? ' (a good review)' : '') });
    return { ok: true, text: say };
  }
  function theaterMood(s, p, dm) { for (const g of s.guests) if (g.show && g.state === 'using' && g.target === p.v.th) g.mood = clamp(g.mood + dm, 0, 100); }
  function theftBy(s, v, lane) { steal(s, 'balls', lane); if (v.marge && s.marge) { s.marge.stolen = (s.marge.stolen || 0) + 1; margeGrow(s); } }
  function caught(s, v) {
    s.stats.caught = (s.stats.caught || 0) + 1;
    if (v.marge && s.marge) { const M = s.marge; M.caught = (M.caught || 0) + 1; M.delay = (M.delay || 0) + EMPIRE.catchDelay; M.banned = s.day + MARGE.ban[0]; M.look = (M.look || 0) + 1; }
  }
  // ignored until the timer ran out: the consequence, loud and on the spot
  function ignoreProblem(s, p) {
    const P = probS(s), i = P.indexOf(p); if (i >= 0) P.splice(i, 1); const v = p.v, D = PROBLEMS[p.kind], x = p.x, y = p.y, lane = s.objects.find(o => o.id === p.lane);
    switch (p.kind) {
      case 'lostchild': rate(s, -4); near(s, x, y, 10, -15); review(s, 'A frightened parent', 1, 'Lost our kid for twenty minutes. Nobody at the desk lifted a finger.'); break;
      case 'manager': rate(s, -5); near(s, x, y, 8, -10); review(s, v.who, 1, 'Asked for a manager. There was no manager. There was only a pretzel.'); break;
      case 'dispute': rate(s, -4); near(s, x, y, 7, -15); break;
      case 'spill': pay(s, 150, x, y); rate(s, -5); review(s, 'A bowler with a sore hip', 1, 'Slipped on a spill on lane ' + v.lane + '. My lawyer will be in touch.'); break;
      case 'cake': rate(s, -3); near(s, x, y, 5, -25); review(s, 'A birthday mum', 1, 'No cake. On a birthday. At a birthday party.'); break;
      case 'suspicious': if (v.guilty) theftBy(s, v, lane); break;
      case 'stuck': if (v.claw) pay(s, 100, x, y); rate(s, -3); break;
      case 'addon': rate(s, -1); break;
      case 'talker': case 'phoneglow': theaterMood(s, p, -6); rate(s, -2); review(s, 'A cinema-goer', 2, p.kind === 'talker' ? 'Someone narrated the whole film. Nobody stopped them.' : 'A phone glowed through the whole film like a tiny sun.'); break;
      case 'popspill': { const th = s.objects.find(o => o.id === v.th); if (th) th.mess = (th.mess || 0) + 5; rate(s, -1); break; }
      case 'darkkid': rate(s, -4); review(s, 'A worried parent', 1, 'Our kid was lost in the dark theater and nobody helped.'); break;
      case 'filmstop': { const th = s.objects.find(o => o.id === v.th); const n = th ? s.guests.filter(g => g.show && g.target === th.id && g.state === 'using').length : 0; if (th) pay(s, n * th.price, x, y); theaterMood(s, p, -6); rate(s, -3); review(s, 'A film fan', 1, 'The film stopped and never came back. Refund, please. (They did.)'); break; }
      case 'vip': rate(s, -3); bumpBuzz(s, -4); review(s, v.who, 1, 'Walked in, waited, walked out. Not a VIP kind of place.'); break;
    }
    s.stats.probIgnored = (s.stats.probIgnored || 0) + 1;
    trouble(s, 'ignored', D.icon + ' ' + fill(p, D.ignored) + (p.kind === 'suspicious' && !v.guilty ? ' (This time it was only a lunch box.)' : ''), x, y, 'problem', { pid: p.id });
  }
  // once a second: a new problem now and then (more with buzz and a crowd), worse at half time, staff step in late, time runs out
  function stepProblems(s) {
    const P = probS(s), gn = s.guests.filter(g => g.delay <= 0).length;
    if (s.day >= PROB.firstDay && gn >= PROB.minGuests && P.length < probCap(s) && !(s.mods && (s.mods.noEvents || s.mods.noProblems)) && s.time - (s.probT || -99) > PROB.gap && s.dayTime < DAY_LENGTH * 0.92
      && mhash(s, 7001 + Math.floor(s.time)) < PROB.rate * (0.4 + (s.buzz === undefined ? 50 : s.buzz) / 100) * (1 + gn / 30)) spawnProblem(s); // the roll does not draw from the game's own dice (the rest of the game plays as before until a problem turns up)
    for (const p of P.slice()) {
      const D = PROBLEMS[p.kind], f = (s.time - p.t0) / Math.max(1, p.due - p.t0);
      if (s.standing && standingFor(s, p)) { handleProblem(s, p.id, standingFor(s, p), 'order'); continue; } // set after it turned up, or the till can pay now
      if (f >= 0.5 && !p.worse) { p.worse = true; trouble(s, 'worse', D.icon + ' ' + fill(p, D.worse), p.x, p.y, 'problem', { pid: p.id }); }
      if (f >= PROB.autoAt && !p.tried) {
        const st = s.staff.filter(q => q.type === D.post && !q.off && (q.skill || 1) >= PROB.autoSkill).sort((a, b) => b.skill - a.skill)[0];
        if (st) { p.tried = true; addXp(s, st, 8); handleProblem(s, p.id, D.auto, 'staff'); continue; }
      }
      if (s.time >= p.due) ignoreProblem(s, p);
    }
  }
  function stepDecline(s) { // once a second
    stepMarge(s); stepProblems(s);
    const m = mischief(s), gn = s.guests.length;
    if (gn && rand(s) < DECLINE.theft / 60 * gn * m * 1.0) {
      const lanes = s.objects.filter(o => o.type === 'lane' && !o.closed);
      const r = rand(s), lockers = count(s, 'locker') > 0;
      if (r < 0.45 && !(lockers && rand(s) < 0.75)) steal(s, 'balls', lanes.length ? pick(s, lanes) : null);
      else if (r >= 0.45 && lanes.length) steal(s, 'pins', pick(s, lanes));
    }
    for (const o of s.objects) {
      const d = DEFS[o.type]; if (d.kind === 'decor' || d.kind === 'desk' || o.closed) continue;
      let dirty = 0; for (const l of s.litter) if (Math.abs(l.x - (o.x + o.w / 2)) < o.w / 2 + 2 && Math.abs(l.y - (o.y + o.h)) < 2.5) dirty++;
      const bad = o.broken || o.cond < 15 || dirty >= 10 || (o.pins || 0) >= 6;
      o.neglect = bad ? (o.neglect || 0) + 1 : Math.max(0, (o.neglect || 0) - 0.5);
      if (o.neglect >= DECLINE.neglect && d.kind !== 'party') {
        o.closed = true; o.broken = true; o.repairing = false;
        for (const gid of o.users.concat(o.queue)) { const g = s.guests.find(q => q.id === gid); if (g) { g.state = 'choose'; g.target = null; g.path = []; } }
        o.users = []; o.queue = []; o.anim = null; s.stats.closed = (s.stats.closed || 0) + 1;
        trouble(s, 'closed', 'The ' + d.name + ' shut down from neglect.', o.x + o.w / 2, o.y + o.h / 2);
        { const t = 'The ' + d.name + ' has been left too long and is CLOSED until you restore it ($' + restoreCost(o) + ').'; pa(s, t); emit(s, { type: 'sfx', name: 'chaos' }); }
      }
    }
    // the mess stays on the owned floor
    const p = PLOTS[s.plot]; for (const l of s.litter) { l.x = clamp(l.x, p.x0 + 0.3, p.x1 - 0.3); l.y = clamp(l.y, p.y0 + 0.3, H - 1.5); }
    // event decorations come down when the event is over
    stepDecos(s);
  }
  function declineDay(s) { // at closing time
    const stale = Math.max(0, s.day - (s.lastNew || 1) - 1);
    s.buzz = clamp((s.buzz === undefined ? DECLINE.buzzStart : s.buzz) - DECLINE.buzzDay * (1 + 0.25 * Math.min(4, stale)), 5, 100);
    for (const o of s.objects) { const d = DEFS[o.type]; if (d.kind === 'decor' || d.kind === 'desk') continue; o.age = (o.age || 0) + 1; if (d.kind === 'attraction') o.nov = clamp((o.nov === undefined ? 100 : o.nov) - DECLINE.novDay, 20, 100); if (o.cond > maxCond(o)) o.cond = maxCond(o); }
    s.stolen = s.stolen || { balls: 0, shoes: 0, pins: 0, today: 0 };
    s.lastTheft = s.stolen.today; s.stolen.today = 0;
    for (const w of BALL_WEIGHTS) { const r = ((s.data || {}).balls || {})[w]; if (r) { r.missPrev = r.missDay || 0; r.missDay = 0; r.wantPrev = r.wantDay || 0; r.wantDay = 0; } }
    s.troubleDay = s.day + 1; s.trouble = (s.trouble || []).filter(t => t.day >= s.day); // the "Trouble today" list starts fresh each morning (yesterday's stays one more day)
  }

  // ------------------------------------------------------------------ events change the place (fix 3)
  // A decoration set is plain data in s.decos: { id, src, kind, lanes, t0, until, grp, contract, table, ask, teams }.
  // game.js and view3d.js draw it (balloons, banners, bumpers, cake table, trophies, crowd); it is removed when the event ends.
  const DECO_KINDS = {
    birthday:  { name: 'Birthday Party', bumpers: true, table: true, ask: { label: 'Order the cake and party table', cost: 40, tip: 'Kids get cake at their lanes (happier, bigger tip). Skip it and they notice.' } },
    league:    { name: 'League Night', teams: true, trophy: true, ask: { label: 'Oil the league lanes', cost: 25, perLane: true, tip: 'League bowlers care about lane condition: oiled lanes, better scores, happier league.' } },
    tournament:{ name: 'Tournament', teams: false, trophy: true, ask: { label: 'Oil the tournament lanes', cost: 25, perLane: true, tip: 'Fresh oil for the big games.' } },
    corporate: { name: 'Corporate Outing', ask: { label: 'Book the caterer', cost: 60, tip: 'Platters at the lanes: the team is happier and the grade goes up.' } },
    school:    { name: 'School Field Trip', bumpers: true, ask: { label: 'Hand out snack packs', cost: 40, tip: 'Thirty hungry kids, fed. Fewer meltdowns.' } },
    wedding:   { name: 'Wedding Reception', table: true, ask: { label: 'Flowers and fairy lights', cost: 80, tip: 'The couple will remember it.' } },
    reserve:   { name: 'Reserved', ask: null },
    final:     { name: 'The Final', trophy: true, ask: { label: 'Channel 6: TV lights and fresh oil', cost: 40, perLane: true, tip: 'The final goes out on TV: lanes in top shape and a buzz boost.' } },
    skate:     { name: 'Skate Night', table: true, ask: { label: 'A disco ball and an 80s playlist', cost: 90, tip: 'The class of 1987 will skate to it. Slowly.' } },
    theme:     { name: 'Theme Night', ask: null },
  };
  const CDECO = { opening: 'corporate', tourbus: 'corporate', birthday: 'birthday', playdate: 'birthday', league: 'league', corporate: 'corporate', fieldtrip: 'school', wedding: 'wedding', reserve: 'reserve', teen: 'theme', superparty: 'birthday', bqual: 'tournament', bsemi: 'tournament', bfinal: 'final', tasting: 'corporate', reunion: 'skate', teambuild: 'corporate', poolweek: 'league', skatefund: 'skate', golftourney: 'tournament', drivecharity: 'corporate', premiere: 'corporate', schoolday: 'school' };
  const BRIGHT = [0, 45, 120, 190, 280, 320];
  function decorate(s, src, kind, laneIds, opt) {
    s.decos = s.decos || []; let d = s.decos.find(x => x.src === src); if (d) return d;
    opt = opt || {}; const K = DECO_KINDS[kind] || {};
    d = { id: s.decoId = (s.decoId || 1) + 1, src, kind, lanes: laneIds.slice(0, 6), t0: s.time, until: opt.until || s.time + 160, grp: opt.grp || 0, contract: opt.contract || 0, client: opt.client || '', teams: K.teams ? [0, 0] : null, ask: null, table: null };
    if (K.ask && opt.ask !== false) { const cost = K.ask.perLane ? K.ask.cost * Math.max(1, d.lanes.length) : K.ask.cost; d.ask = { label: K.ask.label, cost, tip: K.ask.tip, done: false, missed: false, due: s.time + 40 }; }
    if (K.table) { const l = s.objects.find(o => o.id === d.lanes[0]); if (l) { const g = grid(s), spots = [[l.x - 2, l.y + l.h - 2], [l.x + l.w, l.y + l.h - 2], [l.x - 2, l.y + l.h], [l.x + l.w, l.y + l.h]]; for (const [x, y] of spots) if (x >= 0 && y >= 0 && x + 1 < W && y < H && walkable(s, x, y) && walkable(s, x + 1, y) && !g[y * W + x] && !g[y * W + x + 1]) { d.table = { x, y }; break; } } }
    s.decos.push(d); emit(s, { type: 'deco', on: true, kind, id: d.id });
    return d;
  }
  function undecorate(s, src) { if (!s.decos) return; const d = s.decos.find(x => x.src === src); if (!d) return; s.decos = s.decos.filter(x => x !== d); emit(s, { type: 'deco', on: false, kind: d.kind, id: d.id }); }
  const decoOnLane = (s, id) => (s.decos || []).find(d => d.lanes.includes(id));
  // Dec 10 2026 (Andy: "we had a birthday party and the cake is never going away"). A decoration only stays up while its
  // event is on: at closing everything comes down with the guests, unless it belongs to a booking still in prep or under
  // way (none runs past closing today, so this is a guard), and a save loads without yesterday's or an ended booking's.
  const decoLive = (s, d) => { const c = d.contract && ((s.contracts && s.contracts.booked) || []).find(q => q.id === d.contract); return !!c && (c.phase === 'prep' || c.phase === 'active'); };
  function decosAtClose(s) { for (const d of (s.decos || []).slice()) if (!decoLive(s, d)) undecorate(s, d.src); }
  function decosOnLoad(s) {
    const open = s.time - s.dayTime - 0.5, booked = new Set(((s.contracts && s.contracts.booked) || []).map(c => c.id));
    s.decos = s.decos.filter(d => d && typeof d === 'object' && Array.isArray(d.lanes) && Number.isFinite(d.t0) && Number.isFinite(d.until) && (d.t0 >= open || decoLive(s, d)) && (!d.contract || booked.has(d.contract)));
  }
  // the Party Room's cake is out only while a party is on: kids in the room, or a party on its way to it
  const partyCake = (s, o) => !!o && o.type === 'party' && (o.users.length > 0 || s.guests.some(g => g.partyRoom === o.id && !g.gone));
  const decoGuests = (s, d) => s.guests.filter(g => !g.gone && ((d.grp && g.group === d.grp) || (d.contract && g.contract === d.contract)));
  function answerAsk(s, decoId) {
    const d = (s.decos || []).find(x => x.id === decoId); if (!d || !d.ask) return { ok: false, reason: 'Nothing to answer.' };
    if (d.ask.done) return { ok: false, reason: 'Already done.' };
    if (s.cash < d.ask.cost) return { ok: false, reason: 'Need $' + d.ask.cost + '.' };
    s.cash -= d.ask.cost; s.stats.dayProfit -= d.ask.cost; d.ask.done = true;
    for (const g of decoGuests(s, d)) { g.mood = clamp(g.mood + 10, 0, 100); g.fun = clamp(g.fun + 6, 0, 100); }
    if (d.kind === 'final') bumpBuzz(s, 10, 'The final on TV');
    if (d.kind === 'league' || d.kind === 'tournament' || d.kind === 'final') for (const id of d.lanes) { const o = s.objects.find(q => q.id === id); if (o && !o.broken) o.cond = Math.max(o.cond, maxCond(o)); }
    if (d.kind === 'birthday') { d.cake = true; s.stats.cakes = (s.stats.cakes || 0) + 1; }
    emit(s, { type: 'sfx', name: 'star' }); emit(s, { type: 'cash', x: ENTRANCE.x, y: H - 3, amount: -d.ask.cost });
    return { ok: true };
  }
  function stepDecos(s) {
    if (!s.decos || !s.decos.length) return;
    for (const d of s.decos.slice()) {
      if (d.ask && !d.ask.done && !d.ask.missed && s.time >= d.ask.due) { d.ask.missed = true; for (const g of decoGuests(s, d)) { g.mood = clamp(g.mood - 6, 0, 100); } if (d.kind === 'birthday') pa(s, 'A small voice asks where the cake is. Nobody has an answer.'); }
      const gone = (d.grp || d.contract) && s.time - d.t0 > 20 && !decoGuests(s, d).length;
      if (s.time >= d.until || gone || d.lanes.every(id => !s.objects.some(o => o.id === id))) undecorate(s, d.src);
    }
  }
  function dressGuests(s, d, list) { // birthday kids in bright colours with party hats; league teams in matching shirts
    list.forEach((g, i) => {
      if (d.kind === 'birthday' || d.kind === 'school') { if (g.kind === 'kid') { g.hue = BRIGHT[i % BRIGHT.length]; g.hat = 'party'; } }
      else if (d.kind === 'league') { g.team = i % 2; g.hue = g.team ? 0 : 215; }
      else if (d.kind === 'wedding') { if (i < 2) g.hat = 'veil'; }
    });
  }
  // free play: a rotating goal every couple of days (FLAG: ROTATING_GOALS)
  const ROTATING_GOALS = [
    { id: 'cake', label: 'Host a birthday party and order the cake', target: 1, days: 3, stat: s => (s.stats.cakes || 0) },
    { id: 'buzz', label: 'Close 3 days in a row with buzz above 60', target: 3, days: 4, stat: s => (s.buzzRun || 0), abs: true },
    { id: 'tidy', label: 'Close a day with nothing broken or closed', target: 1, days: 2, stat: s => (s.tidyDays || 0) },
    { id: 'checkins', label: 'Check in 30 parties at the desk', target: 30, days: 2, stat: s => (s.stats.checkins || 0) }, // Dec 8 2026: was 20 and 25; lanes host about 2.5x the games a day now
    { id: 'strikes', label: 'Your bowlers roll 60 strikes', target: 60, days: 2, stat: s => s.stats.strikes },
    { id: 'nothief', label: 'Close a day with nothing stolen', target: 1, days: 2, stat: s => (s.cleanDays || 0) },
  ];
  function rgoalProgress(s) {
    const r = s.rgoal; if (!r) return null; const G = ROTATING_GOALS.find(x => x.id === r.id); if (!G) return null;
    const v = G.abs ? G.stat(s) : G.stat(s) - r.base; return { id: r.id, label: G.label, target: G.target, value: Math.max(0, Math.min(G.target, v)), done: !!r.done, until: r.until, reward: r.reward };
  }
  function stepRgoal(s, morning) {
    if (s.scenario || (s.mods && s.mods.noGoals)) return;
    const r = s.rgoal;
    if (r && !r.done) { const p = rgoalProgress(s); if (p && p.value >= p.target) { r.done = true; s.rgoalsDone = (s.rgoalsDone || 0) + 1; s.cash += r.reward; s.totalEarned += r.reward; s.stats.dayProfit += r.reward; tally(s, 'other', r.reward); bumpBuzz(s, 8, 'Goal met'); emit(s, { type: 'toast', text: '\u{1F3AF} Goal met: ' + p.label + '! +$' + r.reward + ' and buzz +8.' }); emit(s, { type: 'sfx', name: 'star' }); } }
    if (!morning) return;
    if (!r || r.done || s.day > r.until) {
      if (r && !r.done) { emit(s, { type: 'toast', text: '\u{1F3AF} Missed goal: ' + (ROTATING_GOALS.find(x => x.id === r.id) || {}).label + '. Here is a new one.' }); emit(s, { type: 'alert', kind: 'rival', text: '\u{1F574} Chet Megabuck: "Missed another one? I will send flowers. Plastic ones. They last longer than your goals."' }); }
      const pool = ROTATING_GOALS.filter(G => !r || G.id !== r.id), G = pool[Math.floor(rand(s) * pool.length) % pool.length];
      s.rgoal = { id: G.id, base: G.abs ? 0 : G.stat(s), until: s.day + G.days - 1, reward: 250 + 50 * Math.min(10, s.day), done: false };
      if (G.abs) s.buzzRun = 0;
      emit(s, { type: 'toast', text: '\u{1F3AF} New goal: ' + G.label + ' (by day ' + s.rgoal.until + ', pays $' + s.rgoal.reward + ').' });
    }
  }

  // ------------------------------------------------------------------ chaos
  function openSpot(s) { // a random walkable tile on the owned floor
    const p = PLOTS[s.plot];
    for (let i = 0; i < 20; i++) { const x = Math.floor(rr(s, p.x0, p.x1)), y = Math.floor(rr(s, p.y0, p.y1)); if (!grid(s)[y * W + x]) return { x: x + 0.5, y: y + 0.5 }; }
    return { x: ENTRANCE.x + 0.5, y: H - 3 };
  }
  const GROUP_NAMES = { family: 'A family', couple: 'A couple', friends: 'A group of friends' };
  function spawnFamily(s) {
    const type = pick(s, ['family', 'family', 'couple', 'friends']), grp = s.groupId++;
    const kinds = type === 'family' ? ['normal', 'normal', 'kid', 'kid'].slice(0, 3 + (rand(s) < 0.4 ? 1 : 0)) : type === 'couple' ? ['normal', 'normal'] : ['teen', 'teen', 'teen'];
    kinds.forEach((k, i) => { const g = spawnGuest(s, k, i * 0.7, grp); g.groupKind = type; });
    s.stats.groups++;
    return kinds.length;
  }
  const attractions = (s) => s.objects.filter(o => DEFS[o.type].kind === 'attraction');
  const room = (s, n) => Math.max(0, Math.min(n, guestCap(s) - s.guests.length));

  const EVENTS = [
    { id: 'party', w: 4, minDay: 2, ok: s => attractions(s).length >= 2 && room(s, 5) >= 5, run(s) {
      const n = room(s, Math.floor(rr(s, 5, 9))), grp = s.groupId++, has = count(s, 'party') > 0;
      const prepaid = n * (has ? 65 : 35);
      s.cash += prepaid; s.totalEarned += prepaid; s.stats.dayProfit += prepaid; tally(s, 'bookings', prepaid);
      const proom = s.objects.find(o => o.type === 'party' && !o.broken && !o.resv);
      for (let i = 0; i < n; i++) { const g = spawnGuest(s, 'kid', i * 0.8, grp); if (proom) { g.partyRoom = proom.id; g.mood += 12; } }
      { const bl = s.objects.filter(o => o.type === 'lane' && !o.broken && !o.resv).sort((a, b) => (!!a.anim - !!b.anim) || b.cond - a.cond).slice(0, Math.min(2, Math.ceil(n / 4))).map(o => o.id);
        if (bl.length) { const d = decorate(s, 'party' + grp, 'birthday', bl, { until: s.time + 170, grp }); dressGuests(s, d, s.guests.filter(g => g.group === grp)); } bumpBuzz(s, 5); }
      unlock(s, 'PARTY_ANIMAL'); s.stats.parties++;
      chaos(s, 'Birthday party! ' + n + ' sugar-powered kids just arrived' + (has ? ' Heading to the party room for cake!' : ' Build a Party Room to corral them.') + '. Prepaid $' + prepaid + '.');
    } },
    { id: 'league', w: 3, minDay: 3, ok: s => count(s, 'lane') >= 2 && room(s, 6) >= 6, run(s) {
      const n = room(s, 6), grp = s.groupId++;
      for (let i = 0; i < n; i++) spawnGuest(s, 'league', i * 1.2, grp);
      { const ll = s.objects.filter(o => o.type === 'lane' && !o.broken && !o.resv).sort((a, b) => b.cond - a.cond).slice(0, 2).map(o => o.id);
        if (ll.length) { const d = decorate(s, 'league' + grp, 'league', ll, { until: s.time + 200, grp }); dressGuests(s, d, s.guests.filter(g => g.group === grp)); } bumpBuzz(s, 5); }
      unlock(s, 'LEAGUE_NIGHT');
      chaos(s, 'League night! ' + n + ' serious bowlers want lanes and nothing else. Keep them rolling.');
    } },
    { id: 'spill', w: 5, minDay: 2, ok: s => s.guests.length >= 4, run(s) {
      const near = s.objects.find(o => ['snack', 'pizza', 'soda'].includes(o.type)); const c = near ? { x: near.x + near.w / 2, y: near.y + near.h + 1.5 } : openSpot(s);
      for (let i = 0; i < 4; i++) s.litter.push({ x: clamp(c.x + rr(s, -1.5, 1.5), 1, W - 1), y: clamp(c.y + rr(s, -1, 1), 1, H - 1), big: true });
      for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - c.x) + Math.abs(g.y - c.y) < 4) { g.mood -= 10; think(g, 'Whoa! Slipped!', 3); }
      chaos(s, 'Spill on aisle... everywhere! Someone dropped a tray of nacho cheese.'); trouble(s, 'spill', 'Nacho cheese spill! Slippery floor.', c.x, c.y);
    } },
    { id: 'foodfight', w: 3, minDay: 3, ok: s => s.guests.length >= 8 && s.objects.some(o => DEFS[o.type].kind === 'snack'), run(s) {
      if (secStops(s)) { s.stats.stopped++; unlock(s, 'SECURITY_WORKS'); chaos(s, 'Security spotted a food fight brewing and broke it up. Pretzel crisis averted.'); return; }
      const f = pick(s, s.objects.filter(o => DEFS[o.type].kind === 'snack')); const cx = f.x + f.w / 2, cy = f.y + f.h;
      for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - cx) + Math.abs(g.y - cy) < 9) { g.mood -= 12; think(g, 'FOOD FIGHT!', 3); }
      for (let i = 0; i < 8; i++) s.litter.push({ x: clamp(cx + rr(s, -3, 3), 1, W - 1), y: clamp(cy + rr(s, -1, 3), 1, H - 1), big: true });
      f.cond = clamp(f.cond - 25, 0, 100);
      chaos(s, 'FOOD FIGHT at the ' + DEFS[f.type].name + '! Pretzels are airborne. Hire security to prevent this.'); trouble(s, 'fight', 'Food fight at the ' + DEFS[f.type].name + '!', cx, cy);
    } },
    { id: 'vandal', w: 3, minDay: 3, ok: s => attractions(s).length >= 2, run(s) {
      if (secStops(s)) { s.stats.stopped++; unlock(s, 'SECURITY_WORKS'); chaos(s, 'Security escorted some rowdy teens out before they touched anything.'); return; }
      const o = pick(s, attractions(s)); o.cond = clamp(o.cond - 45, 5, 100);
      for (let i = 0; i < 3; i++) s.litter.push({ x: clamp(o.x + rr(s, 0, o.w), 1, W - 1), y: clamp(o.y + o.h + rr(s, 0, 1.5), 1, H - 1) });
      chaos(s, 'Vandals! Somebody got creative with the ' + DEFS[o.type].name + '. Security would have helped.'); trouble(s, 'vandal', 'Vandals hit the ' + DEFS[o.type].name + '!', o.x + o.w / 2, o.y + o.h / 2);
    } },
    { id: 'blackout', w: 2, minDay: 4, ok: s => s.blackout <= 0 && s.guests.length >= 6, run(s) {
      s.blackout = 14; unlock(s, 'BLACKOUT');
      chaos(s, 'POWER OUTAGE! Everything stops for a moment. Please enjoy the darkness.');
    } },
    { id: 'pigeon', w: 4, minDay: 2, ok: s => !s.pigeon, run(s) {
      s.pigeon = { x: ENTRANCE.x + 0.5, y: H - 3, tx: ENTRANCE.x + 0.5, ty: H - 6, t: 26, drop: 1.5 };
      chaos(s, 'A pigeon has entered the building. It has no ticket and no shame.');
    } },
    { id: 'inspector', w: 2, minDay: 4, ok: () => true, run(s) {
      let score = 100 - s.litter.length * 5 - s.objects.filter(o => o.broken).length * 12;
      if (!count(s, 'restroom')) score -= 35; if (!count(s, 'bin')) score -= 8;
      if (score >= 70) { s.cash += 400; s.totalEarned += 400; tally(s, 'other', 400); s.rating = clamp(s.rating + 4, 0, 100); unlock(s, 'CLEAN_BILL'); chaos(s, 'Health inspector: PASSED (' + Math.max(0, Math.round(score)) + '/100). Reward $400 and a rating boost!'); }
      else if (score >= 40) chaos(s, 'Health inspector: meh (' + Math.round(score) + '/100). No fine, but they wrote a lot of notes.');
      else { s.cash -= 300; s.rating = clamp(s.rating - 4, 0, 100); chaos(s, 'Health inspector: FAILED (' + Math.max(0, Math.round(score)) + '/100). $300 fine. Clean up and fix things!'); }
    } },
    { id: 'vip', w: 2, minDay: 3, ok: s => attractions(s).length >= 3 && room(s, 1) >= 1, run(s) {
      spawnGuest(s, 'vip'); chaos(s, 'A VIP just walked in with a very large wallet. Make sure they have a great time.');
    } },
    { id: 'jam', w: 4, minDay: 2, ok: s => s.objects.some(o => o.type === 'lane' && !o.broken), run(s) {
      const o = pick(s, s.objects.filter(q => q.type === 'lane' && !q.broken));
      breakDown(s, o, 'Pin jam! The pinsetter has swallowed a pin, a sock and possibly a hamster. Lane out of order.'); s.stats.events++; emit(s, { type: 'toast', text: 'Pin jam on a lane!' });
    } },
    { id: 'rain', w: 3, minDay: 2, ok: s => s.rain <= 0, run(s) {
      s.rain = 50; chaos(s, 'Rainy day! Everyone wants indoor fun. Expect a rush.');
    } },
    { id: 'hug', w: 2, minDay: 2, ok: s => hasStaff(s, 'mascot') && s.guests.length >= 4, run(s) {
      const m = s.staff.find(q => q.type === 'mascot');
      for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - m.x) + Math.abs(g.y - m.y) < 10) { g.mood = clamp(g.mood + 12, 0, 100); g.fun = clamp(g.fun + 6, 0, 100); think(g, 'Sir Strikealot!', 3); }
      emit(s, { type: 'confetti' }); chaos(s, 'Sir Strikealot is giving out hugs! Nearby guests are thrilled.');
    } },
    // Dec 2026: later-star events (a skate party, an Escape Room record, a tour bus) so the big centers keep surprising
    { id: 'skateparty', w: 3, minDay: 3, ok: s => s.objects.some(o => o.type === 'rink' && !o.broken) && room(s, 8) >= 8, run(s) {
      const n = room(s, Math.floor(rr(s, 8, 12))), grp = s.groupId++, pay = n * 18; s.stats.groups++;
      s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) { const g = spawnGuest(s, rand(s) < 0.6 ? 'teen' : 'kid', i * 0.7, grp); g.mood += 6; }
      chaos(s, 'Skate party! ' + n + ' skaters rolled in for the Roller Rink. Prepaid $' + pay + '. Mind the wobbly one.');
    } },
    { id: 'escaperecord', w: 2, minDay: 3, ok: s => s.objects.some(o => o.type === 'escape' && !o.broken && o.users.length >= 2), run(s) {
      s.stats.records = (s.stats.records || 0) + 1; s.rating = clamp(s.rating + 2, 0, 100); s.boostT = Math.max(s.boostT || 0, 60); s.boostMult = Math.max(s.boostMult || 1, 1.25);
      chaos(s, 'Escape Room record! A group cracked every clue in record time. Word is spreading: rating up and more guests on the way.');
    } },
    { id: 'bustour', w: 2, minDay: 5, ok: s => s.stars >= 4 && room(s, 10) >= 10, run(s) {
      const n = room(s, Math.floor(rr(s, 10, 15))), grp = s.groupId++; s.stats.groups++;
      for (let i = 0; i < n; i++) { const g = spawnGuest(s, 'normal', i * 0.5, grp); g.wallet += 40; g.tourist = true; }
      chaos(s, 'A tour bus pulled up! ' + n + ' tourists with fat wallets and short attention spans. Show them a good time.');
    } },
    { id: 'fieldtrip', w: 3, minDay: 4, ok: s => attractions(s).length >= 3 && room(s, 8) >= 8, run(s) {
      const n = room(s, 12), grp = s.groupId++, pay = n * 10;
      s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) spawnGuest(s, 'kid', i * 0.6, grp);
      chaos(s, 'School field trip! ' + n + ' kids with tiny budgets and endless energy. Prepaid $' + pay + '.');
    } },
  ];

  const season = (s) => seasonOf(s).id;
  EVENTS.push(
    { id: 'celebrity', w: 2, minDay: 5, ok: s => attractions(s).length >= 3 && room(s, 10) >= 10, run(s) {
      const n = room(s, 12), grp = s.groupId++; for (let i = 0; i < n; i++) { const g = spawnGuest(s, 'normal', i * 0.5, grp); g.mood += 10; }
      s.rating = clamp(s.rating + 2, 0, 100); unlock(s, 'CELEBRITY'); chaos(s, 'A local celebrity is bowling here today! ' + n + ' fans followed them in.');
    } },
    { id: 'rogue', w: 2, minDay: 4, ok: s => hasStaff(s, 'mascot') && s.rogueT <= 0, run(s) {
      s.rogueT = 20; chaos(s, 'Sir Strikealot has gone rogue! He is hugging guests who did not ask for it.');
    } },
    { id: 'leak', w: 2, minDay: 3, ok: s => s.objects.some(o => ['restroom', 'snack'].includes(o.type) && !o.broken), run(s) {
      const o = pick(s, s.objects.filter(q => ['restroom', 'snack'].includes(q.type) && !q.broken));
      for (let i = 0; i < 5; i++) s.litter.push({ x: clamp(o.x + rr(s, -1, o.w + 1), 1, W - 1), y: clamp(o.y + o.h + rr(s, 0, 2), 1, H - 1), big: true });
      breakDown(s, o, 'A pipe burst behind the ' + DEFS[o.type].name + '. Please enjoy the indoor water feature.'); emit(s, { type: 'toast', text: 'Burst pipe!' }); s.stats.events++;
    } },
    { id: 'rival', w: 2, minDay: 6, ok: s => s.rivalT <= 0, run(s) {
      if (s.rating >= 75) { s.rating = clamp(s.rating + 2, 0, 100); chaos(s, 'A rival alley opened nearby, but your reputation is rock solid. Regulars stayed loyal.'); }
      else { s.rivalT = 50; chaos(s, 'A rival alley opened down the road with a huge sign. Fewer guests will come for a while. Raise your rating!'); emit(s, { type: 'alert', kind: 'rival', text: '\u{1F574} Chet Megabuck: "Your customers say our fog machine is very convincing. Bye now."' }); }
    } },
    { id: 'news', w: 2, minDay: 5, ok: s => s.guests.length >= 5, run(s) {
      if (s.rating >= 62) { s.rating = clamp(s.rating + 4, 0, 100); s.boostT = 80; s.boostMult = 1.5; chaos(s, 'Local news ran a glowing story about your fun center! Expect crowds.'); }
      else { s.rating = clamp(s.rating - 3, 0, 100); chaos(s, 'Local news ran a story called "Is This The Worst Alley In Town?" Ouch.'); }
    } },
    { id: 'fire', w: 1, minDay: 6, ok: s => s.guests.length >= 10, run(s) { s.alarmT = s.time; // for "on fire" (clarity.js onFire)
      const calm = secStops(s); let n = 0;
      for (const g of s.guests) if (g.delay <= 0 && g.state !== 'leaving' && !g.exiting && (!calm || rand(s) < 0.3)) { if (g.state === 'queue') { const o = s.objects.find(q => q.id === g.target); if (o) o.queue = o.queue.filter(id => id !== g.id); } if (g.state === 'using') { const o = s.objects.find(q => q.id === g.target); if (o) { o.users = o.users.filter(id => id !== g.id); o.anim = null; } } g.exiting = true; sendOut(s, g); think(g, 'Fire alarm!', 3); n++; }
      chaos(s, calm ? 'A fire alarm went off. Security calmed the crowd; only ' + n + ' guests left.' : 'FIRE ALARM! ' + n + ' guests evacuated. (It was a burnt pretzel.)');
    } },
    { id: 'friday', w: 3, minDay: 3, ok: s => s.boostT <= 0, run(s) {
      s.boostT = 70; s.boostMult = 1.6; chaos(s, 'Friday night rush! Everyone is off work and wants to bowl.');
    } },
    { id: 'costume', w: 5, minDay: 1, season: 'fall', ok: s => attractions(s).length >= 2 && room(s, 6) >= 6, run(s) {
      const n = room(s, 8), grp = s.groupId++, pay = n * 15; s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) { const g = spawnGuest(s, 'kid', i * 0.6, grp); g.mood += 8; }
      chaos(s, 'Halloween costume contest! ' + n + ' tiny monsters arrived. Entry fees: $' + pay + '.');
    } },
    { id: 'holiday', w: 5, minDay: 1, season: 'winter', ok: s => attractions(s).length >= 2 && room(s, 8) >= 8, run(s) {
      const n = room(s, 10), grp = s.groupId++, pay = n * 25; s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) spawnGuest(s, i % 3 === 0 ? 'kid' : 'normal', i * 0.6, grp);
      chaos(s, 'Company holiday party! ' + n + ' coworkers on a team-building outing. Prepaid $' + pay + '.');
    } },
    { id: 'camp', w: 5, minDay: 1, season: 'summer', ok: s => attractions(s).length >= 3 && room(s, 10) >= 10, run(s) {
      const n = room(s, 14), grp = s.groupId++, pay = n * 12; s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) spawnGuest(s, 'kid', i * 0.5, grp);
      chaos(s, 'Summer camp outing! ' + n + ' campers arrived by bus. Prepaid $' + pay + '.');
    } }
  );
  // ------------------------------------------------------------------ tickets & prizes
  const prz = (s, id) => { const P = s.prizes || (s.prizes = {}); return P[id] || (P[id] = { stock: 0, given: 0, miss: 0 }); };
  const prizeStockTotal = (s) => PRIZE_IDS.reduce((a, id) => a + prz(s, id).stock, 0);
  const prizesGiven = (s) => PRIZE_IDS.reduce((a, id) => a + prz(s, id).given, 0);
  function buyPrize(s, id, n) {
    n = Math.floor(+n) || PRIZE_LOT; const p = PRIZES[id]; if (!p) return { ok: false, reason: 'Unknown prize.' };
    if (!count(s, 'prizecounter')) return { ok: false, reason: 'Build a Prize Counter first.' };
    const r = prz(s, id); n = Math.min(n, PRIZE_CAP - r.stock); if (n <= 0) return { ok: false, reason: 'Shelf is full.' };
    const c = Math.round(p.cost * n * 100) / 100; if (s.cash < c) return { ok: false, reason: 'Not enough cash.' };
    s.cash -= c; s.stats.dayProfit -= c; r.stock += n; return { ok: true, n, cost: c };
  }
  function pickPrize(s, g) {
    if (!PRIZE_IDS.some(id => PRIZES[id].tickets <= g.tickets && prz(s, id).stock > 0)) {
      // nothing affordable in stock: still worth a (sad) trip if tickets are decent, once
      if (g.tickets < 60 || g.pzMissed) return null;
    }
    const list = s.objects.filter(o => o.type === 'prizecounter' && !o.broken);
    return list.length ? nearestBy(g, list) : null;
  }
  function redeemPrize(s, g) {
    g.pzSeen = g.tickets; const opts = PRIZE_IDS.filter(id => PRIZES[id].tickets <= g.tickets && prz(s, id).stock > 0);
    const wantId = PRIZE_IDS.filter(id => PRIZES[id].tickets <= g.tickets).sort((x, y) => PRIZES[y].tickets - PRIZES[x].tickets)[0];
    if (wantId && prz(s, wantId).stock <= 0) prz(s, wantId).miss++; // demand you could not serve
    if (!opts.length) {
      g.mood -= 8; g.pzMissed = true; flag(g, 'noprize'); think(g, 'No prizes?! ' + g.tickets + ' tickets!', 3); return;
    }
    // guests splurge on the best thing they can afford; cheapskates pick the cheapest
    opts.sort((a, b) => PRIZES[a].tickets - PRIZES[b].tickets);
    const id = g.trait === 'cheapskate' ? opts[0] : opts[opts.length - 1], p = PRIZES[id], r = prz(s, id);
    adsEvent(s, 'prize'); r.stock--; r.given++; g.tickets -= p.tickets; g.mood = clamp(g.mood + 10, 0, 100); g.fun = clamp(g.fun + 8, 0, 100);
    flag(g, 'prize'); g.prizeName = p.name; think(g, 'Got a ' + p.name + '!', 3);
    { const pc = s.objects.find(q => q.type === 'prizecounter'); if (pc) emit(s, { type: 'sfx', name: 'prize', x: pc.x + pc.w / 2, y: pc.y + 0.5 }); }
    if (prizesGiven(s) >= 25) unlock(s, 'PRIZE_WINNER');
    if (id === 'plush') pa(s, g.name + ' just traded ' + p.tickets + ' tickets for a Giant Plush Pin. They are now the proudest person in the building.');
    g.pzSeen = g.tickets;
  }
  function starterPrizes(s) {
    if (s.prizeStarter) return; s.prizeStarter = true;
    prz(s, 'spider').stock += 10; prz(s, 'glow').stock += 10; prz(s, 'ball').stock += 10; prz(s, 'teddy').stock += 4;
  }

  // ------------------------------------------------------------------ regulars
  const regOf = (s) => s.regs || (s.regs = {});
  const REG_OK = {
    lenny: s => count(s, 'lane') >= 2, wanda: s => count(s, 'claw') > 0, fern: s => s.objects.some(o => DEFS[o.type].kind === 'snack'),
    pia: s => s.day >= 5, hank: s => count(s, 'lane') >= 1, gus: s => shoesOn(s), tess: s => ballsOwned(s) > 1, moe: s => count(s, 'lane') >= 1, gutters: s => count(s, 'lane') >= 1,
  };
  function spawnRegular(s) {
    if (s.guests.length >= guestCap(s) - 1) return false;
    const live = new Set(s.guests.filter(q => q.reg).map(q => q.reg));
    const ids = Object.keys(REGULARS).filter(id => !live.has(id) && (!REG_OK[id] || REG_OK[id](s)));
    if (!ids.length) return false;
    const id = pick(s, ids), R = REGULARS[id], rec = regOf(s)[id] || (regOf(s)[id] = { visits: 0, best: 0, happy: 0, loyal: false, last: 0, spent: 0 });
    const g = spawnGuest(s, id === 'lenny' ? 'league' : 'normal', 0);
    g.reg = id; g.regular = true; g.name = R.name; g.wallet += 40; g.stay = Math.max(g.stay, 220);
    if (id === 'gutters') g.skill = 0.02; if (id === 'dot') { g.skill = 0.75; g.wallet += 60; } if (id === 'sal') g.fast = true; if (id === 'gus') g.shoeB = 's12';
    if (id === 'barb') g.mood -= 10; if (rec.loyal) g.mood += 10;
    rec.visits++; rec.last = s.day;
    if (rec.visits === 1) { emit(s, { type: 'toast', text: 'A regular! ' + R.name + ' walked in.' }); pa(s, R.name + ' has arrived. "' + R.quote + '"'); }
    else if (rand(s) < 0.4) pa(s, R.name + ' is back. "' + R.quote + '"');
    if (Object.keys(regOf(s)).length >= Object.keys(REGULARS).length) unlock(s, 'ALL_REGULARS');
    return true;
  }
  function regularLeave(s, g, sat) {
    const id = g.reg; if (!id) return; const rec = regOf(s)[id]; if (!rec) return;
    rec.best = Math.max(rec.best, g.best || 0); rec.spent += g.spent || 0;
    const happy = sat >= 65; if (happy) rec.happy++;
    if (id === 'dot' && sat >= 50) { s.cash += 40; s.totalEarned += 40; s.stats.dayProfit += 40; tally(s, 'other', 40); chaos(s, 'Grandma Dot tipped $40 and told everyone you were "a nice young manager".'); }
    if (id === 'tess' && !secStops(s)) { const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); if (ws.length && ballsOwned(s) > 1) { const w = pick(s, ws); s.inv.balls[w]--; chaos(s, 'Tess left with one more ball than she arrived with. One ' + w + ' lb ball is missing.'); } }
    else if (id === 'tess') pa(s, 'Security stopped Tess at the door. Her bag clanked. She said it was "bowling-adjacent".');
    if (id === 'pia') { if (rand(s) < 0.5) { s.cash += 25; s.totalEarned += 25; tally(s, 'other', 25); pa(s, 'Pia from Accounting found $25 behind the till. "Rounding," she said.'); } else { s.cash -= 15; pa(s, 'Pia audited your receipts and billed you $15 for the inconvenience of being right.'); } }
    if (id === 'barb') { if (sat >= 75) { s.rating = clamp(s.rating + 4, 0, 100); chaos(s, 'Barb said the word "adequate." Staff are weeping. Rating up!'); } else { s.rating = clamp(s.rating - 2, 0, 100); pa(s, 'Barb has asked for a manager. We are all the manager.'); } }
    if (id === 'fern') { const variety = MENU_IDS.filter(m => s.menu[m]).length; s.rating = clamp(s.rating + (variety >= 4 ? 2 : -2), 0, 100); pa(s, variety >= 4 ? 'Fern the Food Critic posted a glowing 900-word review of the menu.' : 'Fern the Food Critic found the menu "a cry for help". Add more variety!'); }
    if (id === 'gus' && rand(s) < 0.6) pa(s, 'Gus Two-Shoes reports that size 12 is "technically a suggestion". Stock more big shoes.');
    if (id === 'sal') pa(s, 'Sal the Sprinter has left the building at 40 mph.');
    if (id === 'lenny') pa(s, 'LENNY IS LEAVING. THE WALLS ARE RELIEVED.');
    if (rec.loyal && happy) { s.cash += 15; s.totalEarned += 15; s.stats.dayProfit += 15; tally(s, 'other', 15); }
    if (!rec.loyal && rec.happy >= 5) { rec.loyal = true; unlock(s, 'LOYAL_REGULAR'); chaos(s, REGULARS[id].name + ' is now a Loyal Regular! They will always come back in a good mood.'); }
  }

  // ------------------------------------------------------------------ reviews
  REVIEW_FLAG.prize = ['Traded my tickets for a prize. Best currency ever invented.', 'The prize counter is the real attraction. I said it.'];
  REVIEW_FLAG.noprize = ['Saved up ALL those tickets and the prize counter was empty. Betrayal.', 'Tickets: many. Prizes: none. Sad.'];
  const NEG_FLAGS = ['noball', 'noshoes', 'slow', 'broke', 'nomenu', 'noprize', 'hungry', 'bladder', 'gutter', 'pricey', 'deadend', 'fell', 'filmbad', 'messy', 'nopop'], POS_FLAGS = ['favhit', 'ace', 'partied', 'shop', 'prize', 'served', 'bargain', 'lasergood', 'golfgood', 'filmgood', 'compwin'];
  function maybeReview(s, g, sat) {
    const sure = g.regular || g.kind === 'vip';
    if (!sure && (g.delay > 0 || rand(s) > 0.3)) return;
    const stars = sat >= 85 ? 5 : sat >= 70 ? 4 : sat >= 50 ? 3 : sat >= 30 ? 2 : 1;
    if (stars === 1) adsEvent(s, 'review1');
    let text;
    if (g.reg && REGULAR_REVIEWS[g.reg]) text = pick(s, REGULAR_REVIEWS[g.reg]);
    else {
      const fl = Object.keys(g.fl || {}); const pool = fl.filter(k => (stars <= 2 ? NEG_FLAGS : stars >= 4 ? POS_FLAGS : NEG_FLAGS.concat(POS_FLAGS)).includes(k) && REVIEW_FLAG[k]);
      text = pick(s, REVIEW_LEAD[stars]);
      if (pool.length) text += ' ' + pick(s, REVIEW_FLAG[pool[Math.floor(rand(s) * pool.length)]]);
      if (g.trait && rand(s) < 0.4) text += ' ' + REVIEW_TRAIT[g.trait];
    }
    const R = s.reviews || (s.reviews = []);
    R.unshift({ day: s.day, name: g.name, stars, text, reg: g.reg || null, trait: g.trait || null }); if (R.length > 40) R.length = 40;
    emit(s, { type: 'review', stars, name: g.name, text });
    if ((stars === 1 || stars === 5) && rand(s) < 0.35) pa(s, 'New ' + stars + '-star review from ' + g.name + ': "' + text + '"');
  }

  // ------------------------------------------------------------------ contextual PA
  function contextPA(s) {
    const L = [], lanes = s.objects.filter(o => o.type === 'lane');
    const broken = s.objects.filter(o => o.broken);
    if (broken.length) L.push('Attention: the ' + DEFS[broken[0].type].name + ' is out of order. It says it needs "a moment". It always says that.');
    if (s.litter.length > 12) L.push('The floor would like to remind you that it is not a trash can. It is a floor.');
    const q = s.objects.reduce((a, o) => a + o.queue.length, 0);
    if (q >= 8) L.push('Please enjoy the queue. The queue is part of the experience. The queue has been here longer than you.');
    if (lanes.length && ballsOwned(s) - s.guests.filter(x => x.state === 'using' && x.ballOut).length <= 0) L.push('We are out of bowling balls. Please bowl with your hands. Not recommended.');
    let dirty = 0; for (const b of SHOE_BUCKETS) dirty += dirtyOf(s, b.id);
    if (dirty >= 4) L.push('The rental shoes would like to be washed. They have been asking politely.');
    if (count(s, 'prizecounter') && prizeStockTotal(s) === 0) L.push('The Prize Counter is empty. A single tear runs down the plush pin.');
    if (s.discoT > 0) L.push('The disco ball is a legal employee as of this announcement.');
    if (s.cash < 200) L.push('Management reminds you that every dollar spent here keeps the lights on. Mostly the lights.');
    if (s.guests.length >= 20) L.push('We are at capacity. The building is smiling nervously.');
    const rg = s.guests.find(x => x.reg); if (rg) L.push(REGULARS[rg.reg].name + ' is in the building. "' + REGULARS[rg.reg].quote + '"');
    const rv = (s.reviews || [])[0]; if (rv && rv.stars <= 2) L.push('Latest review: "' + rv.text + '" Management has read it and is fine.'); else if (rv && rv.stars === 5) L.push('Latest review: "' + rv.text + '" We have read it. We are glowing.');
    if (s.pigeon) L.push('The pigeon has been spotted. The pigeon is aware.');
    return L.length ? pick(s, L) : null;
  }

  // ------------------------------------------------------------------ more chaos
  EVENTS.push(
    { id: 'bear', w: 2, minDay: 3, ok: s => count(s, 'claw') > 0 && s.guests.length >= 4, run(s) {
      const c = s.objects.find(o => o.type === 'claw'); const cx = c.x + c.w / 2, cy = c.y + c.h; c.cond = clamp(c.cond - 20, 0, 100); unlock(s, 'BEAR_ESCAPE');
      if (hasStaff(s, 'mascot')) { for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - cx) + Math.abs(g.y - cy) < 10) g.mood = clamp(g.mood + 6, 0, 100); chaos(s, 'A claw-machine bear escaped! Sir Strikealot wrestled it to the ground. Best show in town.'); }
      else if (secStops(s)) chaos(s, 'A claw-machine bear escaped. Security tackled it gently. It is now in the lost and found, vibing.');
      else { for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - cx) + Math.abs(g.y - cy) < 10) { g.mood -= 10; think(g, 'THE BEAR!', 3); } chaos(s, 'THE BEAR IS LOOSE! A claw-machine plush is sprinting for the exit. Nobody can stop it.'); }
    } },
    { id: 'wedding', w: 2, minDay: 4, ok: s => attractions(s).length >= 2 && room(s, 8) >= 8, run(s) {
      const n = room(s, 9), grp = s.groupId++, pay = n * 30; s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'bookings', pay);
      for (let i = 0; i < n; i++) { const g = spawnGuest(s, i % 4 === 0 ? 'kid' : 'normal', i * 0.5, grp); g.mood += 12; }
      chaos(s, 'A wedding reception is bowling here! ' + n + ' guests in formal wear and rental shoes. Prepaid $' + pay + '. The best man is losing to the flower girl.');
    } },
    { id: 'ballescape', w: 2, minDay: 3, ok: s => ballsOwned(s) > Math.max(2, count(s, 'lane')), run(s) {
      const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); const w = pick(s, ws); s.inv.balls[w]--;
      chaos(s, 'A ' + w + ' lb bowling ball rolled out the front door and down the street. Last seen heading for the highway. Replace it from Data.');
    } },
    { id: 'ghost', w: 2, minDay: 3, ok: s => s.objects.some(o => o.type === 'lane' && !o.broken && !(o.ghostT > 0)), run(s) {
      const o = pick(s, s.objects.filter(q => q.type === 'lane' && !q.broken)); o.ghostT = 45;
      chaos(s, 'A lane is haunted! Pins reset themselves and something keeps whispering "spare". Guests are unsettled... and weirdly entertained.');
    } },
    { id: 'wizard', w: 2, minDay: 4, ok: s => s.objects.some(o => o.type === 'lane' && !o.broken && !(o.wizardT > 0)), run(s) {
      const o = pick(s, s.objects.filter(q => q.type === 'lane' && !q.broken)); o.wizardT = 35; unlock(s, 'WIZARD_LANE');
      chaos(s, 'WIZARD MODE! A lane is bowling nothing but perfect games for a while. Nobody knows why. Nobody is complaining.');
    } },
    { id: 'disco', w: 2, minDay: 3, ok: s => s.guests.length >= 6 && !(s.discoT > 0), run(s) {
      s.discoT = 35; chaos(s, 'DISCO FEVER! The lights came on by themselves and everyone is dancing. Mood is soaring.');
    } },
    { id: 'pretzelrecall', w: 2, minDay: 3, ok: s => s.menu.pretzel && count(s, 'snack') > 0 && s.cash >= 100, run(s) {
      const pay = 40; s.cash -= pay; s.stats.dayProfit -= pay;
      for (const g of s.guests) if (g.delay <= 0) g.mood -= 2;
      chaos(s, 'PRETZEL RECALL! Some pretzels contained "unexpected pretzel". You refunded $' + pay + ' and apologized to a tray.');
    } },
    { id: 'raccoon', w: 2, minDay: 3, ok: s => s.objects.some(o => DEFS[o.type].kind === 'snack' && !o.broken), run(s) {
      const o = pick(s, s.objects.filter(q => DEFS[q.type].kind === 'snack' && !q.broken));
      for (let i = 0; i < 5; i++) s.litter.push({ x: clamp(o.x + rr(s, -1, o.w + 1), 1, W - 1), y: clamp(o.y + o.h + rr(s, 0, 2), 1, H - 1), big: i < 2 });
      o.cond = clamp(o.cond - 25, 0, 100); chaos(s, 'A raccoon has moved into the ' + DEFS[o.type].name + '. He has a tiny apron. Nobody knows how.');
    } },
    { id: 'tax', w: 1, minDay: 6, ok: s => s.cash > 800, run(s) {
      const t = clamp(Math.round(s.cash * 0.04), 30, 300); s.cash -= t; s.stats.dayProfit -= t;
      chaos(s, 'Surprise audit! A man in a gray tie confiscated $' + t + ' for "vibes irregularities". Pia from Accounting would have caught it.');
    } },
    { id: 'pizzamixup', w: 2, minDay: 3, ok: s => count(s, 'pizza') > 0 && s.cash >= 100 && s.guests.length >= 5, run(s) {
      s.cash -= 60; s.stats.dayProfit -= 60;
      for (const g of s.guests) if (g.delay <= 0) { g.hunger = clamp(g.hunger + 40, 0, 100); g.mood = clamp(g.mood + 5, 0, 100); }
      chaos(s, 'Someone ordered 400 pizzas by accident. $60 later, every guest is full and weirdly grateful.');
    } },
    { id: 'karaoke', w: 2, minDay: 3, ok: s => s.guests.length >= 8, run(s) {
      for (const g of s.guests) if (g.delay <= 0) { g.mood = clamp(g.mood + (g.trait === 'shy' ? -8 : 7), 0, 100); if (!g.thought) think(g, g.trait === 'shy' ? 'Make it stop...' : '♪ La la la ♪', 3); }
      chaos(s, 'Spontaneous karaoke broke out near the lanes. The song was "Total Eclipse of the Pin". Half the building loves it.');
    } },
    { id: 'lostshoes', w: 2, minDay: 3, ok: s => shoesOn(s) && shoesOwned(s) > 6, run(s) {
      const bs = SHOE_BUCKETS.filter(b => (s.inv.shoes[b.id] || 0) > 0); const b = pick(s, bs); const n = Math.min(2, s.inv.shoes[b.id]);
      s.inv.shoes[b.id] -= n; chaos(s, 'A guest walked out wearing rental shoes. ' + n + ' pair(s) of ' + b.label + ' are gone. They left their own shoes: they are worse.');
    } },
    { id: 'flush', w: 1, minDay: 4, ok: s => s.objects.some(o => o.type === 'restroom' && !o.broken) && ballsOwned(s) > Math.max(2, count(s, 'lane')), run(s) {
      const r = pick(s, s.objects.filter(o => o.type === 'restroom' && !o.broken)); const ws = BALL_WEIGHTS.filter(w => (s.inv.balls[w] || 0) > 0); const w = pick(s, ws); s.inv.balls[w]--;
      breakDown(s, r, 'Someone flushed a bowling ball. We do not know why. We do not know how. The plumber is on the phone, laughing.'); s.stats.events++; emit(s, { type: 'toast', text: 'Ball flushed!' });
    } },
    { id: 'danceoff', w: 2, minDay: 4, ok: s => hasStaff(s, 'mascot') && s.guests.length >= 6, run(s) {
      const m = s.staff.find(q => q.type === 'mascot'); m.mood = clamp(m.mood + 10, 0, 100); addXp(s, m, 12);
      for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - m.x) + Math.abs(g.y - m.y) < 12) g.mood = clamp(g.mood + 10, 0, 100);
      chaos(s, m.name + ' challenged a toddler to a dance-off. The toddler won. The crowd went nuts.');
    } },
    // staff drama
    { id: 'feud', w: 2, minDay: 4, ok: s => s.staff.length >= 2, run(s) {
      const a = pick(s, s.staff), others = s.staff.filter(q => q !== a), b = pick(s, others);
      a.sulkT = 18; b.sulkT = 18; a.mood = clamp(a.mood - 10, 0, 100); b.mood = clamp(b.mood - 10, 0, 100);
      chaos(s, a.name + ' the ' + STAFF_DEFS[a.type].name + ' and ' + b.name + ' the ' + STAFF_DEFS[b.type].name + ' are feuding over a mop. Neither is working.');
    } },
    { id: 'romance', w: 2, minDay: 4, ok: s => s.staff.length >= 2, run(s) {
      const a = pick(s, s.staff), b = pick(s, s.staff.filter(q => q !== a));
      a.sulkT = 10; b.sulkT = 10; a.mood = clamp(a.mood + 15, 0, 100); b.mood = clamp(b.mood + 15, 0, 100);
      chaos(s, a.name + ' and ' + b.name + ' were caught holding hands by the ball rack. Morale is up; work is briefly down.');
    } },
    { id: 'staffkaraoke', w: 2, minDay: 4, ok: s => s.staff.length >= 1 && s.guests.length >= 5, run(s) {
      for (const st of s.staff) st.mood = clamp(st.mood + 10, 0, 100); for (const g of s.guests) if (g.delay <= 0) g.mood = clamp(g.mood + 4, 0, 100);
      chaos(s, 'The staff started a karaoke duet at the front desk. It was surprisingly good. Tips are up.');
    } },
    { id: 'pizzaparty', w: 2, minDay: 5, ok: s => s.staff.length >= 2, run(s) {
      if (s.cash >= 150) { s.cash -= 120; s.stats.dayProfit -= 120; for (const st of s.staff) st.mood = clamp(st.mood + 15, 0, 100); chaos(s, 'The staff demanded a pizza party. You paid $120. Morale is sky-high and grease-stained.'); }
      else { for (const st of s.staff) st.mood = clamp(st.mood - 12, 0, 100); chaos(s, 'The staff demanded a pizza party. You could not afford one. They are sulking in a pile.'); }
    } },
    { id: 'ducttape', w: 2, minDay: 3, ok: s => s.objects.some(o => o.broken) && !hasStaff(s, 'handyman'), run(s) {
      const o = pick(s, s.objects.filter(q => q.broken)); o.broken = false; o.repairing = false; o.cond = 55;
      chaos(s, 'A guest fixed the ' + DEFS[o.type].name + ' with duct tape and confidence. It works. Mostly. Do not look at it.');
    } },
  );

  function runRandomEvent(s) {
    const sn = season(s); const wt = (e) => e.w * (sn === 'spring' && e.id === 'rain' ? 2 : 1) * (sn === 'winter' && e.id === 'party' ? 2 : 1) * (sn === 'fall' && e.id === 'league' ? 2 : 1);
    const pool = EVENTS.filter(e => s.day >= e.minDay && (!e.season || e.season === sn) && e.ok(s));
    if (!pool.length) return;
    let total = 0; for (const e of pool) total += wt(e);
    let r = rand(s) * total;
    for (const e of pool) { r -= wt(e); if (r <= 0) { e.run(s); return; } }
    pool[pool.length - 1].run(s);
  }

  function stepPigeon(s, dt) {
    const p = s.pigeon; if (!p) return;
    p.t -= dt; p.drop -= dt;
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
    if (d < 0.4) { p.tx = rr(s, 3, W - 3); p.ty = rr(s, 3, H - 3); } else { p.x += dx / d * 9.6 * dt; p.y += dy / d * 9.6 * dt; } // about 0.8 tiles a real second (REAL)
    if (p.drop <= 0) { p.drop = 1.6; if (s.litter.length < 70) s.litter.push({ x: p.x, y: p.y }); }
    for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) < 3) { g.mood = clamp(g.mood - dt * 3, 0, 100); if (!g.thought) think(g, 'Shoo!', 2); }
    for (const st of s.staff) {
      if ((st.type === 'mascot' || st.type === 'security' || st.type === 'janitor') && Math.abs(st.x - p.x) + Math.abs(st.y - p.y) < 3) {
        s.pigeon = null; unlock(s, 'PIGEON_PATROL'); pa(s, st.name + ' the ' + STAFF_DEFS[st.type].name + ' chased the pigeon out. A hero.'); return;
      }
    }
    if (p.t <= 0) { s.pigeon = null; pa(s, 'The pigeon left on its own terms. It was never seen again (it was).'); }
  }

  // ------------------------------------------------------------------ tournaments
  const TOURNEY = { size: 8, games: 3, entry: 35, prize: 200, cooldown: 3 };
  function tourneyStatus(s) {
    const t = s.tourney;
    if (t && t.state === 'running') return { ok: false, reason: 'A tournament is already running.' };
    if (s.day - s.stats.lastTourney < TOURNEY.cooldown) return { ok: false, reason: 'Wait ' + (TOURNEY.cooldown - (s.day - s.stats.lastTourney)) + ' more day(s).' };
    if (s.objects.filter(o => o.type === 'lane' && !o.broken && !o.resv).length < 3) return { ok: false, reason: 'Needs 3 working lanes that are not blocked off for a contract.' };
    if (s.cash < TOURNEY.prize) return { ok: false, reason: 'Need $' + TOURNEY.prize + ' for the prize pool.' };
    if (room(s, TOURNEY.size) < TOURNEY.size) return { ok: false, reason: 'Not enough room in the building.' };
    return { ok: true, reason: '' };
  }
  function startTournament(s) {
    const st = tourneyStatus(s); if (!st.ok) return st;
    const id = s.groupId++, grp = s.groupId++;
    const members = [];
    for (let i = 0; i < TOURNEY.size; i++) { const g = spawnGuest(s, 'league', i * 1.0, grp); g.tourney = id; g.stay = 900; g.checkin = 0; members.push(g.id); }
    { const tl = s.objects.filter(o => o.type === 'lane' && !o.broken && !o.resv).sort((a, b) => b.cond - a.cond).slice(0, 4).map(o => o.id); const d = decorate(s, 'T' + id, 'tournament', tl, { until: s.time + 500, grp }); dressGuests(s, d, s.guests.filter(g => g.tourney === id)); bumpBuzz(s, 10, 'Tournament'); }
    s.cash -= TOURNEY.prize; const fees = TOURNEY.entry * TOURNEY.size; s.cash += fees; s.totalEarned += fees; tally(s, 'tourneys', fees); s.stats.dayProfit += fees - TOURNEY.prize;
    s.tourney = { id, state: 'running', members, scores: {}, names: {}, games: TOURNEY.games, day: s.day, start: s.time, prize: TOURNEY.prize };
    s.stats.lastTourney = s.day;
    chaos(s, 'Tournament time! ' + TOURNEY.size + ' bowlers play ' + TOURNEY.games + ' games each for a $' + TOURNEY.prize + ' prize pool.');
    return { ok: true };
  }
  function tourneyStandings(s) {
    const t = s.tourney; if (!t) return [];
    return Object.keys(t.scores).map(id => ({ id: +id, name: t.names[id], games: t.scores[id].length, total: t.scores[id].reduce((a, b) => a + b, 0), best: Math.max.apply(null, t.scores[id]) })).sort((a, b) => b.total - a.total);
  }
  function stepTourney(s) {
    const t = s.tourney; if (!t || t.state !== 'running') return;
    const left = t.members.filter(id => s.guests.some(q => q.id === id)).length;
    const over = left === 0 && s.time - t.start > 20, timeout = s.time - t.start > 500;
    if (!over && !timeout) return;
    const st = tourneyStandings(s).filter(r => r.games >= 1), td = (s.decos || []).find(d => d.src === 'T' + t.id), tl = td && s.objects.find(o => o.id === td.lanes[0]);
    t.state = 'done'; undecorate(s, 'T' + t.id);
    if (!st.length) { chaos(s, 'The tournament was cancelled: nobody got to bowl.'); return; }
    const w = st[0]; s.stats.tourneys++;
    s.trophies.unshift({ day: s.day, name: w.name, total: w.total, games: w.games }); s.trophies.length = Math.min(s.trophies.length, 8);
    s.rating = clamp(s.rating + 3, 0, 100); s.boostT = 90; s.boostMult = 1.4;
    unlock(s, 'CHAMPIONSHIP');
    emit(s, { type: 'tourney', champion: w.name, total: w.total, standings: st.slice(0, 5), prize: t.prize, first: s.stats.tourneys === 1, x: tl ? tl.x + tl.w / 2 : ENTRANCE.x, y: tl ? tl.y + tl.h / 2 : H - 4, guests: t.members.slice() });
    chaos(s, w.name + ' wins the tournament with ' + w.total + ' pins and takes the $' + t.prize + ' prize!');
  }

  // ------------------------------------------------------------------ contracts (book events, reserve attractions, deliver or pay)
  const CSLOTS = [{ name: 'Afternoon', start: 12, end: 62 }, { name: 'Evening', start: 68, end: 118 }];
  const CPREP = 12;            // seconds before the start that the attractions are blocked off
  const CTYPES = {
    playdate: { name: 'Playdate', icon: '\u{1F9F8}', stars: 1, kind: 'kid', n: [6, 8], pay: 260, party: true, clients: ['The Okafor twins', 'Mrs. Lindqvist', 'Tiny Tim\'s dad', 'The Park-Reyes family', 'The Little Sprouts daycare', 'Grandpa Joe and four grandkids', 'The homeschool co-op', 'A rainy-day rescue: the Bauer cousins'] },
    birthday: { name: 'Birthday Party', icon: '\u{1F382}', stars: 3, kind: 'kid', n: [8, 12], pay: 560, party: true, clients: ['Brayden\'s mom', 'Ms. Abernathy (age 7)', 'Grandma Pearl', 'Zoe turns 9 (dinosaur theme)', 'The Nguyen triplets turn 8', 'Lucas, who has asked for this since March', 'A Scout troop\'s end-of-year party'] },
    reserve:  { name: 'Lane Reservation', icon: '\u{260E}\u{FE0F}', stars: 1, kind: 'normal', n: [4, 6], pay: 150, clients: ['Dave (called twice)', 'The Hendersons', 'Priya & friends', 'Coach Mulligan', 'A very polite stranger', 'Mrs. Ochoa\'s retirement roll-off', 'MegaBowl\'s broken-lane overflow', 'The nurses from the night shift', 'A first date (fingers crossed)', 'The book club, minus the book'] },
    league:   { name: 'League Night', icon: '\u{1F3B3}', stars: 1, kind: 'league', n: [8, 10], pay: 760, clients: ['Tri-County Bowling League', 'The Wednesday Wreckers', 'Lenny\'s Lunatics', 'Perfect City Pinheads', 'The Firehouse 12 team', 'Seniors\' Strike Club', 'The Postal Carriers\' league'] },
    corporate:{ name: 'Corporate Outing', icon: '\u{1F454}', stars: 2, kind: 'normal', n: [8, 12], pay: 980, clients: ['Synergy Dynamics', 'Acme Paperclip Co.', 'Dunder-Spare Paper', 'Totally Legit Financial', 'The robotics club fundraiser', 'Town Hall\'s holiday outing', 'The bakery crew (bringing muffins)'] },
    fieldtrip:{ name: 'School Field Trip', icon: '\u{1F68C}', stars: 3, kind: 'kid', n: [14, 18], pay: 900, clients: ['Maple Elementary', 'Mrs. Tibbs\'s class 4B', 'Lakeview Middle School', 'The summer reading club', 'Oak Street\'s science fair winners'] },
    wedding:  { name: 'Wedding Reception', icon: '\u{1F492}', stars: 4, kind: 'normal', n: [16, 20], pay: 1900, clients: ['Chloe & Dmitri', 'The Okonkwo-Bell wedding', 'Sam & Sam', 'Rosa & Ben (they met here)', 'The Hendersons\' 25th anniversary'] },
    // Dec 9 2026: bookings only some campaign maps offer (mapOnly: never in the usual pool; a map lists them in pool, chain or special)
    teen:     { name: 'Teen Night', icon: '\u{1F3A7}', stars: 3, kind: 'teen', n: [8, 10], pay: 620, mapOnly: true, party: true, slots: [1], clients: ['Cakewood High drama club', 'Jaden\'s 15th', 'The robotics team', 'Maya & the whole group chat'] },
    superparty: { name: 'Superhero Party', icon: '\u{1F9B8}', stars: 3, kind: 'kid', n: [14, 16], pay: 1500, mapOnly: true, party: true, clients: ['The Mayor\'s grandson Theo (age 6)'] },
    bqual:    { name: 'Open: Qualifiers', icon: '\u{1F3C6}', stars: 1, kind: 'league', n: [10, 10], pay: 520, mapOnly: true, round: 1, clients: ['Perfect City Open'] },
    bsemi:    { name: 'Open: Semi-final', icon: '\u{1F3C6}', stars: 1, kind: 'league', n: [8, 8], pay: 760, mapOnly: true, round: 2, clients: ['Perfect City Open'] },
    bfinal:   { name: 'Open: The Final', icon: '\u{1F3C6}', stars: 1, kind: 'league', n: [6, 6], pay: 1200, mapOnly: true, round: 3, clients: ['Perfect City Open (on Channel 6)'] },
    tasting:  { name: 'Fern\'s Tasting Table', icon: '\u{1F37D}', stars: 1, kind: 'normal', n: [4, 5], pay: 420, mapOnly: true, clients: ['Fern the Food Critic and friends'] },
    opening:  { name: 'Grand Opening', icon: '\u{1F380}', stars: 3, kind: 'normal', n: [12, 14], pay: 1600, mapOnly: true, clients: ['The Duplicate Springs town council'] },
    tourbus:  { name: 'Tour Bus Afternoon', icon: '\u{1F68C}', stars: 1, kind: 'normal', n: [10, 12], pay: 1100, mapOnly: true, slots: [0], clients: ['Lakeview Lake Tours (with sunglasses)'] },
    reunion:  { name: 'Class of \'87 Skate Night', icon: '\u{1F6FC}', stars: 4, kind: 'normal', n: [12, 14], pay: 1400, mapOnly: true, slots: [1], clients: ['Rollerton High, class of 1987'] },
    // Dec 9 2026 (Andy, 14:08: "let's not worry about booking those rooms, but we can reserve them for parties ... make sure we
    // adjust contracts to reflect new activities"): contracts that ask for the Fun zone. fz: offered only when you own the
    // attractions in needs or can build them (free play, sandbox); on a campaign map only when the map itself builds them.
    teambuild:  { name: 'Team-Building Day', icon: '\u{1F3AF}', stars: 2, kind: 'normal', n: [10, 12], pay: 1150, fz: true, needs: ['laser'], clients: ['Synergy Dynamics', 'Acme Paperclip Co.', 'Totally Legit Financial'] },
    poolweek:   { name: 'Pool League Night', icon: '\u{1F3B1}', stars: 1, kind: 'normal', n: [6, 8], pay: 620, fz: true, needs: ['pool'], slots: [1], clients: ['The Corner Pocket League', 'Tuesday Cue Club', 'Eight-Ball Eddie\'s team'] },
    skatefund:  { name: 'Skate-Night Fundraiser', icon: '\u{1F6FC}', stars: 4, kind: 'normal', n: [10, 12], pay: 1050, fz: true, needs: ['rink'], slots: [1], clients: ['Rollerton PTA', 'The Roller Derby Moms', 'Friends of the Town Library'] },
    golftourney:{ name: 'Mini Golf Tournament', icon: '\u26F3', stars: 2, kind: 'normal', n: [8, 10], pay: 880, fz: true, needs: ['minigolf'], clients: ['The Putt-Putt Society', 'Windmill Wizards', 'Grandpa Gus\'s golf club'] },
    drivecharity:{ name: 'Long-Drive Charity Contest', icon: '\u{1F3CC}', stars: 3, kind: 'normal', n: [8, 10], pay: 840, fz: true, needs: ['drive'], days: [5, 6], clients: ['Swing for Kids', 'The Fairway Fathers', 'Big Swing Brenda\'s league'] },
    premiere:   { name: 'Film Premiere Sponsorship', icon: '\u{1F3AC}', stars: 3, kind: 'normal', n: [12, 14], pay: 1300, fz: true, needs: ['theater'], slots: [1], clients: ['NeoGlo Energy Drink', 'Big Crust Pizza', 'Channel 6 Movie Club'] },
    schoolday:  { name: 'School Day Out', icon: '\u{1F68C}', stars: 3, kind: 'kid', n: [12, 16], pay: 1150, fz: true, needs: ['minigolf', 'theater'], slots: [0], clients: ['Maple Elementary', 'Mrs. Tibbs\'s class 4B', 'Lakeview Middle School'] },
  };
  const CTYPE_IDS = Object.keys(CTYPES);
  const ctr = (s) => s.contracts || (s.contracts = { offers: [], booked: [], done: 0, failed: 0, earned: 0, great: 0, log: [], nextId: 1, offerDay: 0 });
  const contractById = (s, id) => ctr(s).booked.find(c => c.id === id);
  const contractsOpen = (s) => s.stars >= 1 || !!(s.mods && s.mods.contracts);
  function reqLabel(r) {
    if (r.k === 'obj') return r.n + '× ' + DEFS[r.type].name;
    if (r.k === 'ball') return r.n + '× ' + r.w + ' lb balls in stock';
    if (r.k === 'shoe') return r.n + ' clean pairs, ' + SHOE_BUCKETS.find(b => b.id === r.b).label;
    if (r.k === 'menu') return MENU[r.id].name + ' on the menu (' + DEFS[MENU[r.id].at].name + ')';
    if (r.k === 'staff') return r.n + '× ' + STAFF_DEFS[r.type].name;
    if (r.k === 'addon') return '+ ' + ADDON[r.type].name + (r.type === 'theater' && r.film && FILM[r.film] ? ': "' + FILM[r.film].title + '"' : '');
    if (r.k === 'lzq') return 'A laser course scoring ' + r.n + '+';
    if (r.k === 'golfpar') return 'A mini golf course of par ' + r.n + '+';
    if (r.k === 'film') return 'The film "' + (FILM[r.id] ? FILM[r.id].title : '?') + '" licensed';
    if (r.k === 'kidsfilm') return 'A kids\' or family film licensed';
    return (HOOKS.reqLabel && HOOKS.reqLabel(r)) || '?';
  }
  function reqHave(s, c, r) {
    if (r.k === 'obj') return s.objects.filter(o => o.type === r.type && !o.broken && (!o.resv || o.resv === c.id)).length;
    if (r.k === 'ball') return s.inv.balls[r.w] || 0;
    if (r.k === 'shoe') return cleanShoes(s, r.b);
    if (r.k === 'menu') return (s.menu[r.id] && servesItem(s, r.id)) ? 1 : 0;
    if (r.k === 'staff') return s.staff.filter(q => q.type === r.type).length;
    if (r.k === 'addon') return s.objects.filter(o => o.type === r.type && !o.broken && !o.closed && (!o.resv || o.resv === c.id)).length;
    if (r.k === 'lzq') return Math.max(0, ...s.objects.filter(o => o.type === 'laser').map(o => courseScore(o).q));
    if (r.k === 'golfpar') return Math.max(0, ...s.objects.filter(o => o.type === 'minigolf').map(o => courseScore(o).ok ? courseScore(o).par : 0));
    if (r.k === 'film') return s.cinema && s.cinema.lib.some(L => L.id === r.id) ? 1 : 0;
    if (r.k === 'kidsfilm') return s.cinema && s.cinema.lib.some(L => FILM[L.id].appeal === 'kids' || FILM[L.id].appeal === 'families') ? 1 : 0;
    return HOOKS.reqHave ? HOOKS.reqHave(s, c, r) : 0;
  }
  // What the bookings still need, item by item (Dec 10 2026, Andy: "when we go to the items screen (balls, shoes, etc),
  // can we highlight what we need to fulfill it?"). Every booking not yet under way, soonest first, then the offer being
  // looked at (offerId). { 'ball:12': { key, where, k, id, short, list: [{ id, client, title, icon, day, slot, offer, need, have, short }] } }
  // where is the screen that sells it: 'balls', 'shoes', 'snacks' (the menu) or 'build'; staff, a course or a film have
  // no item to buy, so they stay on the booking card only. short is the most any one booking is still missing (stock is
  // not used up by a party, so two bookings on different days need the larger of the two, not the sum).
  const NEED_WHERE = { ball: 'balls', shoe: 'shoes', menu: 'snacks', obj: 'build', addon: 'build' };
  const needKey = (r) => r.k === 'ball' ? 'ball:' + r.w : r.k === 'shoe' ? 'shoe:' + r.b : r.k === 'menu' ? 'menu:' + r.id : (r.k === 'obj' || r.k === 'addon') ? 'obj:' + r.type : '';
  function bookingNeeds(s, offerId) {
    const C = s.contracts, out = {}; if (!C) return out;
    const list = (C.booked || []).filter(c => c.phase === 'booked' || c.phase === 'prep').sort((a, b) => a.day - b.day || a.slot - b.slot);
    const o = offerId ? (C.offers || []).find(q => q.id === offerId) : null; if (o) list.push(o);
    for (const c of list) for (const r of c.reqs || []) {
      const key = needKey(r); if (!key || (r.k === 'menu' && !MENU[r.id]) || ((r.k === 'obj' || r.k === 'addon') && !DEFS[r.type])) continue;
      const have = reqHave(s, c, r), need = r.k === 'menu' ? 1 : r.n, short = Math.max(0, need - have), T = CTYPES[c.type] || {};
      const N = out[key] || (out[key] = { key, where: NEED_WHERE[r.k], k: r.k === 'addon' ? 'obj' : r.k, id: r.k === 'ball' ? r.w : r.k === 'shoe' ? r.b : r.k === 'menu' ? r.id : r.type, short: 0, list: [] });
      N.list.push({ id: c.id, client: c.client, title: T.name || '', icon: T.icon || '', day: c === o ? 0 : c.day, slot: c.slot, offer: c === o, need, have, short });
      N.short = Math.max(N.short, short);
    }
    return out;
  }
  function reqStatus(s, c) {
    const reqs = c.reqs.map(r => { const have = reqHave(s, c, r), need = r.k === 'menu' || r.k === 'film' ? 1 : r.n; return { label: reqLabel(r), have: Math.min(have, 999), need, ok: have >= need, r, addon: r.k === 'addon' }; });
    const must = reqs.filter(q => !q.addon); // an add-on that is broken or missing at party time is a problem to tap, not a failed booking
    return { reqs, ready: must.every(q => q.ok), missing: must.filter(q => !q.ok).length, addonsOk: reqs.filter(q => q.addon).every(q => q.ok) };
  }
  function makeReqs(s, type, n) {
    const lv = clamp(s.stars, 1, 5), R = [], O = (t, k) => { if (isUnlocked(s, t)) R.push({ k: 'obj', type: t, n: k }); }, B = (w, k) => R.push({ k: 'ball', w, n: k }), H = (b, k) => R.push({ k: 'shoe', b, n: k }), M = (id) => { if (isUnlocked(s, MENU[id].at)) R.push({ k: 'menu', id }); }, S = (t, k) => { if (s.stars >= STAFF_DEFS[t].unlock) R.push({ k: 'staff', type: t, n: k }); };
    if (type === 'reserve') { O('lane', n > 4 ? 2 : 1); B(10, 2); B(12, 2); H('s8', 2); H('s10', 2); }
    else if (type === 'playdate') { O('lane', 2); O('arcade', 2); M('soda'); B(6, 2); B(8, 2); H('y', n); }
    else if (type === 'birthday') { O('party', 1); O('lane', 2); O('arcade', lv >= 4 ? 3 : 2); M('slice'); M('soda'); B(6, 3); B(8, 3); H('y', n); }
    else if (type === 'league') { O('lane', Math.min(5, 3 + lv)); B(14, 4); B(16, 4); H('s10', 4); H('s12', 4); M('soda'); M('pretzel'); }
    else if (type === 'corporate') { O('lane', 3); O('minigolf', 1); O('restroom', 2); M('slice'); M('soda'); B(10, 3); B(12, 3); H('s8', 3); H('s10', 3); H('s12', 2); }
    else if (type === 'fieldtrip') { O('ballpit', 1); O('arcade', 3); O('lane', 2); M('candy'); M('soda'); B(6, 4); B(8, 4); H('y', Math.min(10, n)); H('s6', 4); }
    else if (type === 'wedding') { O('party', 1); O('lane', 4); O('laser', 1); M('slice'); M('soda'); M('pretzel'); B(10, 3); B(12, 3); H('s8', 4); H('s10', 4); }
    // Dec 9 2026, map bookings: each asks for something the map's usual play does not (FLAG: every list here)
    else if (type === 'teen') { O('lane', 2); O('airhockey', 1); O('pinball', 1); M('nachos'); M('soda'); B(10, 2); B(12, 2); H('s6', 4); H('s8', 4); }
    else if (type === 'superparty') { O('party', 1); O('lane', 2); O('arcade', 2); O('photobooth', 1); O('neon', 1); M('slice'); M('soda'); M('icecream'); B(6, 3); B(8, 3); H('y', 10); S('mascot', 1); } // Sir Strikealot hosts; a photo booth and neon for the theme
    else if (type === 'bqual') { O('lane', 3); B(14, 3); B(16, 3); H('s10', 3); H('s12', 3); M('soda'); }
    else if (type === 'bsemi') { O('lane', 4); B(14, 4); B(16, 4); H('s10', 4); H('s12', 4); M('soda'); M('pretzel'); S('security', 1); } // a crowd comes to watch
    else if (type === 'bfinal') { O('lane', 5); O('scoreboard', 1); B(14, 4); B(16, 4); H('s10', 4); H('s12', 4); M('soda'); M('pretzel'); S('security', 1); S('handyman', 2); } // TV: a scoreboard, and lanes in tournament shape
    else if (type === 'tasting') { O('pizza', 1); O('lane', 1); O('lanetable', 2); M('slice'); M('nachos'); M('hotdog'); M('icecream'); M('soda'); S('server', 1); } // table service for a critic
    else if (type === 'opening') { O('lane', 6); O('laser', 1); O('party', 1); O('scoreboard', 1); M('slice'); M('soda'); M('pretzel'); B(12, 3); B(14, 3); H('s8', 5); H('s10', 5); S('mascot', 1); } // the council cuts the ribbon: Sir Strikealot, a scoreboard with the town's name
    else if (type === 'tourbus') { O('lane', 2); O('lanetable', 1); M('hotdog'); M('soda'); B(10, 2); B(12, 2); H('s8', 4); H('s10', 4); S('server', 1); } // tourists want lunch brought to the lane
    else if (type === 'reunion') { O('rink', 1); O('lane', 2); O('neon', 1); M('soda'); M('pretzel'); M('hotdog'); B(12, 2); B(14, 2); H('s8', 4); H('s10', 4); }
    // the Fun zone contracts (Dec 9 2026): requirements scale with stars like the rest (FLAG: every number)
    else if (type === 'teambuild') { O('laser', 1); O('lane', 2); R.push({ k: 'lzq', n: 55 + 5 * Math.min(4, lv) }); M('slice'); M('soda'); B(10, 2); B(12, 2); H('s8', 3); H('s10', 3); }
    else if (type === 'poolweek') { O('pool', lv >= 3 ? 2 : 1); M('soda'); M('pretzel'); }
    else if (type === 'skatefund') { O('rink', 1); O('neon', 1); O('djbooth', 1); M('soda'); M('pretzel'); }
    else if (type === 'golftourney') { O('minigolf', 1); R.push({ k: 'golfpar', n: s.scenario ? 9 : 9 + 2 * Math.max(0, lv - 2) }); M('soda'); M('hotdog'); }
    else if (type === 'drivecharity') { O('drive', 1); M('soda'); M('hotdog'); }
    else if (type === 'premiere') { O('theater', 1); R.push({ k: 'film', id: premiereFilm(s) }); M('soda'); M('nachos'); }
    else if (type === 'schoolday') { O('lane', 2); O('minigolf', 1); O('theater', 1); R.push({ k: 'kidsfilm', n: 1 }); M('candy'); M('soda'); B(6, 3); B(8, 3); H('y', Math.min(10, n)); }
    else if (type === 'lasernight') { O('laser', 1); O('arcade', 1); M('nachos'); M('soda'); } // the Fun zone (Dec 9 2026)
    else if (type === 'poolleague') { O('pool', 2); M('soda'); M('pretzel'); }
    else if (type === 'skatenight') { O('rink', 1); O('neon', 1); O('djbooth', 1); M('soda'); M('pretzel'); } // the Class of '87 Skate Night's pieces, any night
    else if (type === 'longdrive') { O('drive', 1); M('soda'); M('hotdog'); }
    else if (type === 'theaterparty') { O('theater', 1); M('soda'); M('nachos'); }
    else if (type === 'bdayscreening') { O('theater', 1); O('party', 1); M('soda'); M('candy'); }
    return R;
  }
  // Variety (Dec 10 2026, Andy: "I had like 5-6 in a row for the same thing. Wasn't sure if they were wanting multiple
  // days or if it wasn't going through. Be more original."). What caused it: each request was drawn at random from the
  // kinds open at your stars (three at 1 star: Playdate, Lane Reservation, League Night) and the board refilled the moment
  // a booking took one off, with no look at what was already showing, what had just come or what you had just booked;
  // and a "(1/3)" series from the same client looked like the same request again. Now: no two requests on the board are
  // the same kind or client, a kind does not come straight back (nor one you booked today), a client or kind you said
  // "Not now" to stays away for a while, and a request can carry a twist. Every number is FLAG for Andy.
  const OFFER_MIX = { recent: 2, recentDays: 2, declineType: 2, declineClient: 6, twist: 0.4 };
  const TWISTS = [
    { id: 'celeb', ok: (s, T) => T.kind !== 'kid', text: (o) => 'A special guest is coming: ' + ['Weatherman Walt from Channel 6', 'the high school\'s state-champ coach', 'Big Lou\'s cousin, the famous one', 'the radio DJ from 97.3'][o.id % 4] + '. Do it well: buzz +6.', pay: 1.15, buzz: 6 },
    { id: 'theme', ok: (s) => isUnlocked(s, 'neon'), text: () => '80s theme night: they want neon lights.', req: () => ({ k: 'obj', type: 'neon', n: 1 }), pay: 1.12 },
    { id: 'surprise', ok: (s, T) => !!T.party && isUnlocked(s, 'party'), text: () => 'It is a surprise party: have the Party Room ready.', req: () => ({ k: 'obj', type: 'party', n: 1 }), pay: 1.1 },
    { id: 'lesson', ok: (s, T) => T.kind !== 'league' && s.stars >= STAFF_DEFS.coach.unlock, text: () => 'Half of them have never bowled: they want a Bowling Coach on hand.', req: () => ({ k: 'staff', type: 'coach', n: 1 }), add: 60 },
    { id: 'proshop', ok: (s, T) => (T.kind === 'normal' || T.kind === 'league') && isUnlocked(s, 'proshop'), text: () => 'Everyone wants a ball fitted at the Pro Shop.', req: () => ({ k: 'obj', type: 'proshop', n: 1 }), pay: 1.15 },
    { id: 'lounge', ok: (s, T) => T.kind === 'normal' && isUnlocked(s, 'lounge') && !T.slots, text: () => 'The grown-ups want the Lounge afterwards (evening only).', req: () => ({ k: 'obj', type: 'lounge', n: 1 }), slots: [1], pay: 1.12 },
    { id: 'cousins', ok: (s, T) => T.n[1] <= 12, text: () => 'They are bringing the cousins: a bigger group.', bigger: 4, pay: 1.3 },
    { id: 'afternoon', ok: (s, T) => !T.slots && T.kind === 'kid', text: () => 'Afternoon only: bedtime is at seven.', slots: [0], pay: 1 },
    { id: 'evening', ok: (s, T) => !T.slots && T.kind !== 'kid', text: () => 'Evening only: they all work days.', slots: [1], pay: 1 },
  ];
  const offerKey = (o) => o.base || o.client;
  function pickOfferType(s, pool) { // a kind not on the board, not just seen, not booked today, not turned down lately; null if none
    const C = ctr(s), board = new Set(C.offers.map(o => o.type)), dec = C.declined || {};
    const K = pool.length >= 5 ? OFFER_MIX.recent : 1, recent = (C.recent || []).filter(r => r.d >= s.day - OFFER_MIX.recentDays + 1).slice(-K).map(r => r.t);
    return pool.filter(t => !board.has(t) && !recent.includes(t) && !((dec['t:' + t] || 0) >= s.day) && !(C.bookedToday && C.bookedToday.d === s.day && C.bookedToday.t.includes(t)));
  }
  function pickClient(s, T) {
    const C = ctr(s), dec = C.declined || {}, used = new Set(C.offers.map(offerKey).concat((C.recent || []).slice(-6).map(r => r.c)));
    const ok = T.clients.filter(c => !used.has(c) && !((dec['c:' + c] || 0) >= s.day));
    return pick(s, ok.length ? ok : T.clients);
  }
  function makeOffer(s, force) {
    const sc = s.scenario && SCENARIOS[s.scenario], C = ctr(s);
    const pool = sc && sc.pool ? sc.pool.slice() : CTYPE_IDS.filter(t => !CTYPES[t].mapOnly && (!CTYPES[t].fz || fzContractOk(s, CTYPES[t])) && (s.stars >= CTYPES[t].stars || (s.mods && s.mods.contracts && s.stars >= CTYPES[t].stars - 1))); // a map can list its own kinds of booking (Dec 9 2026); Fun zone kinds need their attraction
    if (!pool.length && !force) return null;
    if (!force) { const fresh = pickOfferType(s, pool); if (!fresh.length) return null; pool.splice(0, pool.length, ...fresh); } // variety (Dec 10 2026): nothing fresh to offer, no new request today
    const bias = s.mods && s.mods.offerBias, bl = Array.isArray(bias) ? bias.filter(b => pool.includes(b)) : (bias && pool.includes(bias) ? [bias] : []);
    const type = force || (bl.length && rand(s) < (Array.isArray(bias) ? 0.75 : 0.5) ? pick(s, bl) : pick(s, pool)), T = CTYPES[type]; let n = Math.round(rr(s, T.n[0], T.n[1])); // a map can favour some kinds of booking (Birthday Capital: parties)
    let pay = Math.round(T.pay * (0.8 + 0.12 * clamp(s.stars, 1, 5)) * rr(s, 0.9, 1.15) / 10) * 10;
    const client = force ? pick(s, T.clients) : pickClient(s, T), id = C.nextId++;
    // a twist (Dec 10 2026): a special guest, a theme, a surprise, a lesson, the Pro Shop, the Lounge, a bigger group, a time of day
    let tw = null; if (!force && !(sc && (sc.pool || sc.chain || sc.special)) && rand(s) < OFFER_MIX.twist) { const opts = TWISTS.filter(x => x.ok(s, T)); if (opts.length) tw = pick(s, opts); }
    if (tw && tw.bigger) n += tw.bigger;
    const reqs = makeReqs(s, type, n);
    if (tw && tw.bigger) { const L = reqs.find(r => r.k === 'obj' && r.type === 'lane'); if (L) L.n++; }
    if (tw && tw.req) reqs.push(tw.req(s));
    if (tw) pay = Math.round((pay * (tw.pay || 1) + (tw.add || 0)) / 10) * 10;
    const offer = { id, type, client, base: client, n, kind: T.kind, pay, deposit: Math.round(pay * 0.3 / 10) * 10, penalty: Math.round(pay * 0.25 / 10) * 10, reqs, expires: s.day + 5, from: s.day + 1 };
    if (tw) { offer.twist = { id: tw.id, text: tw.text(offer), buzz: tw.buzz || 0 }; if (tw.slots) offer.slots = tw.slots; }
    if (!force) { (C.recent = C.recent || []).push({ t: type, c: client, d: s.day }); if (C.recent.length > 12) C.recent.shift(); }
    partyAddons(s, offer); // the Fun zone (Dec 9 2026): a party can reserve laser tag, a pool table, the rink, mini golf, the bays or a screening
    if (HOOKS.offer) HOOKS.offer(s, offer);
    return offer;
  }
  function refreshOffers(s) {
    if (!contractsOpen(s)) return; const C = ctr(s);
    C.offers = C.offers.filter(o => o.expires >= s.day);
    mapOffers(s);
    let guard = 0, added = 0; while (C.offers.filter(o => !o.map).length < (HOOKS.offerCap ? HOOKS.offerCap(s) : 3) && guard++ < 10) { const o = makeOffer(s); if (o) { C.offers.push(o); added++; } else break; }
    if (added && s.day > 1 && !s.staff.some(q => q.type === 'booker')) emit(s, { type: 'toast', text: '\u{260E}\u{FE0F} The phone is ringing: ' + added + ' new booking request' + (added > 1 ? 's' : '') + '. Open Contracts to schedule (or hire a Booking Assistant).' });
  }
  // Map bookings (Dec 9 2026, Andy: "don't just make it longer, give them more to do"). A map's chain is a run of bookings
  // in order (Championship Town's bracket: qualifiers, semi-final, final): the next one waits on the board until the one
  // before it is delivered, and a round that fails or goes badly comes back to be played again. A map's special is a big
  // one-off request that arrives on a set morning, must be booked within its window and held by its day; missed, the
  // client calls back the next morning with less time. Map bookings never take a slot from the usual requests.
  function mapOffers(s) {
    const sc = s.scenario && SCENARIOS[s.scenario]; if (!sc || s.scDone || !contractsOpen(s)) return;
    const C = ctr(s), live = (t) => C.offers.some(o => o.type === t) || C.booked.some(c => c.type === t && c.phase !== 'done');
    if (sc.chain) { const t = sc.chain[C.chainAt || 0];
      if (t && !live(t)) { const o = makeOffer(s, t); o.map = true; o.expires = s.day + 30; o.from = s.day + 1; C.offers.unshift(o); /* the map's own request at the top of the board */
        emit(s, { type: 'toast', text: CTYPES[t].icon + ' ' + CTYPES[t].name + ' is on the board: book it in Contracts (tomorrow or later), then make every requirement green.' }); } }
    for (const sp of sc.special || []) {
      const K = C.kinds || {}, nx = (C.spNext || (C.spNext = {}))[sp.type] || sp.day; if (K[sp.type] || live(sp.type) || s.day < nx) continue;
      const late = s.day > sp.day, o = makeOffer(s, sp.type); o.map = true; o.expires = s.day + sp.window - 1; o.by = Math.max(sp.by, s.day + 2) + (late ? 1 : 0); o.from = s.day + 1; C.offers.unshift(o);
      C.spNext[sp.type] = o.expires + 1;
      emit(s, { type: 'toast', text: CTYPES[sp.type].icon + ' ' + (late ? 'They called back: ' : 'Big request: ') + CTYPES[sp.type].name + ' for ' + o.client + '. Book it by day ' + o.expires + ', for day ' + o.by + ' at the latest.' });
    }
  }
  // The phone rings: new offers arrive. A Booking Assistant fills the calendar for you.
  function autoBook(s) {
    const bk = s.staff.filter(q => q.type === 'booker'); if (!bk.length || !contractsOpen(s)) return;
    let budget = bk.reduce((a, q) => a + (q.skill || 1), 0), made = 0; const C = ctr(s);
    for (const o of C.offers.slice().sort((a, b) => b.pay - a.pay)) {
      if (budget <= 0) break;
      const st = reqStatus(s, o); if (st.reqs.some(r => r.r.k === 'obj' && !r.ok)) continue; // only what the venue can host
      if (s.cash < o.deposit + 200) continue;
      let done = false;
      for (let d = s.day + 2; d <= s.day + 8 && !done; d++) for (let sl = 0; sl < CSLOTS.length && !done; sl++) {
        if (slotTaken(s, d, sl) || C.booked.filter(c => c.day === d && c.phase !== 'done').length >= 2) continue;
        if (bookContract(s, o.id, d, sl).ok) { done = true; budget--; made++; emit(s, { type: 'toast', text: '\u{260E}\u{FE0F} Your Booking Assistant booked ' + CTYPES[o.type].name + ' for ' + o.client + ' (day ' + d + ', ' + CSLOTS[sl].name + ').' }); }
      }
    }
    return made;
  }
  const slotTaken = (s, day, slot) => ctr(s).booked.some(c => c.day === day && c.slot === slot && c.phase !== 'done');
  function bookContract(s, offerId, day, slot) {
    const C = ctr(s), i = C.offers.findIndex(o => o.id === offerId); if (i < 0) return { ok: false, reason: 'That offer is gone.' };
    if (day < s.day + 1) return { ok: false, reason: 'Pick tomorrow or later: you need time to prepare.' };
    if (day > s.day + 14) return { ok: false, reason: 'Too far ahead.' };
    if (!CSLOTS[slot]) return { ok: false, reason: 'Pick Afternoon or Evening.' };
    if (slotTaken(s, day, slot)) return { ok: false, reason: 'That slot is already booked.' };
    { const o = C.offers[i], T = CTYPES[o.type], sls = o.slots || T.slots; if (sls && !sls.includes(slot)) return { ok: false, reason: T.name + ' for ' + o.client + ' is ' + sls.map(k => CSLOTS[k].name.toLowerCase()).join(' or ') + ' only.' };
      if (o.by && day > o.by) return { ok: false, reason: o.client + ' need it by day ' + o.by + '.' };
      if (T.days && !T.days.includes(dowOf(s, day))) return { ok: false, reason: T.name + ' is weekends only (Saturday or Sunday).' };
      if (slot === EARN.after.slot && ern(s).after && o.reqs.some(r => r.k === 'obj' && r.type === 'party')) return { ok: false, reason: 'The Party Room is rented out after hours (renters set up in the evening). Book the afternoon, or switch After hours off in the Party Room.' }; } // Dec 10 2026
    const o = C.offers.splice(i, 1)[0];
    const c = Object.assign({}, o, { day, slot, phase: 'booked', sats: [], played: 0, left: 0, guestIds: [], bookedDay: s.day });
    C.booked.push(c); C.booked.sort((a, b) => a.day - b.day || a.slot - b.slot);
    if (!C.bookedToday || C.bookedToday.d !== s.day) C.bookedToday = { d: s.day, t: [] }; C.bookedToday.t.push(c.type); // its kind does not ring straight back in today (Dec 10 2026)
    s.cash += c.deposit; s.totalEarned += c.deposit; s.stats.dayProfit += c.deposit; tally(s, 'bookings', c.deposit);
    const when = 'day ' + day + ' (' + DOW[dowOf(s, day)].slice(0, 3) + ') ' + CSLOTS[slot].name.toLowerCase();
    emit(s, { type: 'toast', text: '\u{1F4C5} Booked: ' + c.client + ' \u00B7 ' + CTYPES[c.type].name + ', ' + when + '. Deposit $' + c.deposit + ' received.' });
    refreshOffers(s); return { ok: true, id: c.id, when, text: '\u{1F4C5} Booked: ' + c.client + ' \u00B7 ' + CTYPES[c.type].name + ', ' + when + '. Deposit $' + c.deposit + ' in.' };
  }
  // "Not now" (Dec 10 2026): the request goes, and that client (and, for a couple of days, that kind) stays away a while
  // a series (src/modes.js chains: "(1/3)"): say plainly that each part is its own booking (Dec 10 2026)
  function offerSeries(o) { const ch = o && o.chain; if (!ch) return ''; return '\u{1F501} Part ' + ch.step + ' of ' + ch.of + ' of a series: each part is its own booking on its own day. ' + (ch.step < ch.of ? 'Do this one well and they ask for part ' + (ch.step + 1) + '.' : 'The last one: a loyalty bonus if it goes well.'); }
  function declineOffer(s, offerId) {
    const C = ctr(s), i = C.offers.findIndex(o => o.id === offerId); if (i < 0) return { ok: false, reason: 'That request is gone.' };
    const o = C.offers[i]; if (o.map) return { ok: false, reason: 'This one is the town\'s own request: it stays on the board.' };
    C.offers.splice(i, 1); const D = C.declined = C.declined || {}; D['t:' + o.type] = s.day + OFFER_MIX.declineType - 1; D['c:' + offerKey(o)] = s.day + OFFER_MIX.declineClient - 1;
    for (const k of Object.keys(D)) if (D[k] < s.day) delete D[k];
    return { ok: true, text: 'Told ' + o.client + ' "not this time". No more ' + CTYPES[o.type].name + ' requests for a couple of days.' };
  }
  function cancelContract(s, id) {
    const C = ctr(s), c = contractById(s, id); if (!c) return { ok: false };
    if (c.phase !== 'booked') return { ok: false, reason: 'Too late to cancel: the event is under way.' };
    const fee = Math.round(c.pay * 0.1); s.cash -= c.deposit + fee; s.stats.dayProfit -= c.deposit + fee; s.rating = clamp(s.rating - 1, 0, 100);
    C.booked = C.booked.filter(q => q !== c); pa(s, c.client + ' were told their ' + CTYPES[c.type].name + ' is off. They have a lot of feelings about it.'); mapResult(s, c, 'cancel'); return { ok: true, fee };
  }
  function reserve(s, c) {
    if (c.phase === 'prep' || c.phase === 'active') { const sl = CSLOTS[c.slot], kind = CDECO[c.type]; if (kind) setTimeout0(s, c, kind, sl); }
    for (const r of c.reqs) {
      if (r.k !== 'obj' && r.k !== 'addon') continue; // a party's add-ons are held for it too (Dec 9 2026)
      const have = s.objects.filter(o => o.type === r.type && o.resv === c.id).length; let need = r.n - have;
      const plan = r.type === 'lane' && s.day === c.day ? ctrLanes(s, c) : [], cands = s.objects.filter(o => o.type === r.type && !o.broken && !o.closed && !o.resv).sort((a, b) => (plan.includes(a.id) ? 0 : 1) - (plan.includes(b.id) ? 0 : 1) || b.cond - a.cond); // the lanes planned for it on the lane schedule first (Dec 8 2026)
      for (const o of cands) { if (need <= 0) break; o.resv = c.id; need--;
        // a group game already on the lane wraps up by the start (games of 2 to 4 run long: Dec 2026)
        for (const id of o.users) { const q = s.guests.find(x => x.id === id); if (q && q.state === 'using' && q.contract !== c.id && q.timer > CPREP - 1) { q.timer = CPREP - 1; think(q, 'Last frame: the booking is here!', 2); } } for (const id of o.queue) { const q = s.guests.find(x => x.id === id); if (q) { q.state = 'choose'; q.target = null; q.path = []; think(q, 'Reserved! Of course.', 2); } } o.queue = []; }
    }
    if (HOOKS.reserve) HOOKS.reserve(s, c);
  }
  function release(s, c) { for (const o of s.objects) if (o.resv === c.id) o.resv = 0; undecorate(s, 'c' + c.id); }
  // the booking's decorations go up in the prep window, on its reserved lanes, until the slot ends
  function setTimeout0(s, c, kind, sl) {
    if (c.phase !== 'prep' && c.phase !== 'active') return; // never again once the party is over (Dec 10 2026)
    if (c.phase === 'active' && c.guestIds.length && !s.guests.some(g => g.contract === c.id && !g.gone)) return; // nor after its guests have all gone home
    if ((s.decos || []).some(d => d.src === 'c' + c.id)) return;
    const lanes = s.objects.filter(o => o.type === 'lane' && o.resv === c.id).map(o => o.id); if (!lanes.length) return;
    decorate(s, 'c' + c.id, kind, lanes, { until: s.time + Math.max(30, sl.end - s.dayTime) + 25, contract: c.id, client: c.client });
  }
  function contractFail(s, c, why) {
    const C = ctr(s), loss = c.deposit + c.penalty; s.cash -= loss; s.stats.dayProfit -= loss; s.rating = clamp(s.rating - 6, 0, 100); C.failed++;
    release(s, c); c.phase = 'done'; C.booked = C.booked.filter(q => q !== c);
    C.log.unshift({ day: s.day, title: CTYPES[c.type].name, client: c.client, result: 'failed', net: -c.penalty }); C.log.length = Math.min(C.log.length, 12);
    emit(s, { type: 'contract', stage: 'fail', id: c.id, title: CTYPES[c.type].name, client: c.client, why, loss }); emit(s, { type: 'sfx', name: 'bad' }); s.stats.events++;
    pa(s, c.client + ' showed up for their ' + CTYPES[c.type].name + ' and left disappointed. Refund plus a $' + c.penalty + ' apology fee. Ouch.');
    mapResult(s, c, 'failed');
  }
  // what a finished booking means for the map's goals (Dec 9 2026): kinds delivered, the perfect-party streak, the bracket
  function mapResult(s, c, grade) {
    const C = ctr(s), T = CTYPES[c.type] || {}, ok = grade === 'great' || grade === 'ok';
    if (ok) { C.kinds = C.kinds || {}; C.kinds[c.type] = (C.kinds[c.type] || 0) + 1; }
    if (T.party && grade !== 'cancel') { C.streak = grade === 'great' ? (C.streak || 0) + 1 : 0; C.bestStreak = Math.max(C.bestStreak || 0, C.streak); }
    const sc = s.scenario && SCENARIOS[s.scenario];
    if (sc && sc.chain && sc.chain[C.chainAt || 0] === c.type) {
      if (ok) { C.chainAt = (C.chainAt || 0) + 1; const nx = sc.chain[C.chainAt]; if (nx) mapOffers(s); emit(s, { type: 'toast', text: nx ? '\u{1F3C6} Round ' + C.chainAt + ' of ' + sc.chain.length + ' done! Next: ' + CTYPES[nx].name + '. Book it for tomorrow or later.' : '\u{1F3C6} The final is over. Perfect City has a champion, and so do you.' }); }
      else if (grade !== 'cancel') emit(s, { type: 'toast', text: '\u{1F3C6} The ' + T.name + ' went badly: the league asks you to run it again. It is back on the board.' });
    }
  }
  function contractStart(s, c, force) {
    const st = reqStatus(s, c);
    if (!st.ready && c.sitHQ && !force) { hqAsk(s, c); return; } // never fail silently: cancel or run it short-handed (League HQ, Dec 11 2026)
    if (!st.ready && !force) { contractFail(s, c, st.reqs.filter(q => !q.ok).map(q => q.label + ' (have ' + q.have + ')')); return; }
    c.phase = 'active'; const grp = s.groupId++, party = s.objects.find(o => o.type === 'party' && o.resv === c.id);
    for (const q of st.reqs) if (q.addon && !q.ok) { c.addonMiss = (c.addonMiss || []).concat([q.r.type]); s._fzAddon = { c: c.id, type: q.r.type }; spawnProblem(s, 'addon'); s._fzAddon = null; }
    if (c.type === 'premiere' && s.cinema) { const r = c.reqs.find(x => x.k === 'film'); if (r) s.cinema.ev.premiere = r.id; }
    const bw = c.reqs.filter(r => r.k === 'ball').map(r => r.w), sh = c.reqs.filter(r => r.k === 'shoe').map(r => r.b), mn = c.reqs.filter(r => r.k === 'menu').map(r => r.id);
    for (let i = 0; i < c.n; i++) {
      const g = spawnGuest(s, c.kind, i * 0.7, grp); g.contract = c.id; g.wallet = 60; g.stay = 9999; g.mood += 8; g.name = g.name;
      if (bw.length) g.ballW = pick(s, bw); if (sh.length) g.shoeB = pick(s, sh); if (mn.length) g.favSnack = pick(s, mn);
      if (party) { g.partyRoom = party.id; g.mood += 8; }
      c.guestIds.push(g.id);
    }
    { const kind = CDECO[c.type]; if (kind) { setTimeout0(s, c, kind, CSLOTS[c.slot]); const d = (s.decos || []).find(x => x.src === 'c' + c.id); if (d) { d.grp = grp; dressGuests(s, d, s.guests.filter(g => g.contract === c.id)); } } }
    emit(s, { type: 'toast', text: CTYPES[c.type].icon + ' ' + c.client + ' have arrived for their ' + CTYPES[c.type].name + '! ' + c.n + ' guests.' }); emit(s, { type: 'sfx', name: 'chaos' });
    pa(s, 'Welcome ' + c.client + '! Your ' + CTYPES[c.type].name + ' begins now. Please ignore the pigeon.');
  }
  function contractEnd(s, c) {
    const C = ctr(s), at1 = s.objects.find(o => o.type === 'lane' && o.resv === c.id) || s.objects.find(o => o.resv === c.id) || s.objects.find(o => o.type === 'desk'), at0 = c.at0 ? { x: c.at0.x, y: c.at0.y, w: 0, h: 0 } : at1; release(s, c);
    // guests still in the building count by their mood now (Dec 7 2026 fix: a group still bowling at the end scored 0 and graded "poor")
    const still = s.guests.filter(g => g.contract === c.id && !g.gone).map(g => g.mood), all = c.sats.concat(still);
    const n = c.guestIds.length || c.n, played = c.played / n; let avg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;
    avg = clamp(avg + addonGrade(s, c), 0, 100); // the Fun zone (Dec 9 2026)
    const grade = (played < 0.5 || avg < 35) ? 'poor' : (avg >= 62 && played >= 0.8) ? 'great' : 'ok';
    const rest = c.pay - c.deposit; let pay = grade === 'poor' ? Math.round(rest * 0.4) : rest; if (grade === 'great') pay += Math.round(c.pay * 0.2);
    s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; C.earned += c.deposit + pay; tally(s, 'bookings', pay);
    if (grade !== 'poor') bumpBuzz(s, grade === 'great' ? 8 : 4, grade === 'great' ? 'A great ' + CTYPES[c.type].name : '');
    if (c.short) pay = Math.round(pay * SIT_TUNE.hqShortPay); // run short-handed: less money (Dec 11 2026)
    if (grade === 'poor') { if (!c.short) C.failed++; s.rating = clamp(s.rating - 3, 0, 100); } else { C.done++; s.rating = clamp(s.rating + (grade === 'great' ? 4 : 1), 0, 100); if (grade === 'great') C.great++; if (c.type === 'birthday') { s.stats.parties++; unlock(s, 'PARTY_ANIMAL'); } } // a booked Birthday Party is a party you hosted (Birthday Capital counts them)
    c.phase = 'done'; C.booked = C.booked.filter(q => q !== c);
    C.log.unshift({ day: s.day, title: CTYPES[c.type].name, client: c.client, result: grade, net: pay }); C.log.length = Math.min(C.log.length, 12);
    if (C.done >= 1) unlock(s, 'FIRST_CONTRACT'); if (C.great >= 5) unlock(s, 'CONTRACT_ACE');
    mapResult(s, c, grade);
    if (c.twist && c.twist.buzz && grade !== 'poor') bumpBuzz(s, c.twist.buzz, 'The special guest loved it'); // a booking's twist (Dec 10 2026)
    if (HOOKS.contractEnd) HOOKS.contractEnd(s, c, grade);
    if (c.sitHQ) hqEnd(s, c, grade);
    emit(s, { type: 'contract', stage: 'result', id: c.id, title: CTYPES[c.type].name, client: c.client, grade, avg: Math.round(avg), played: Math.round(played * 100), pay, bonus: grade === 'great' ? Math.round(c.pay * 0.2) : 0,
      ctype: c.type, first: grade !== 'poor' && C.done === 1, rating: grade === 'poor' ? -3 : grade === 'great' ? 4 : 1, x: at0 ? at0.x + at0.w / 2 : ENTRANCE.x, y: at0 ? at0.y + at0.h / 2 : H - 4, guests: c.guestIds.slice() }); // for the celebration (Dec 8 2026)
    emit(s, { type: 'sfx', name: grade === 'poor' ? 'bad' : 'star' }); if (grade !== 'poor') emit(s, { type: 'confetti' });
  }
  function stepContracts(s) {
    const C = s.contracts; if (!C || !C.booked.length) return;
    for (const c of C.booked.slice()) {
      const sl = CSLOTS[c.slot];
      if (c.phase === 'booked') {
        if (s.day > c.day && c.sitHQ) { contractStart(s, c); continue; } // League HQ: its day went by (time skipped): it runs now if ready, else the choice
        if (s.day > c.day) { contractFail(s, c, ['The event date passed without preparation.']); continue; }
        if (s.day === c.day && s.dayTime >= sl.start - CPREP) { c.phase = 'prep'; reserve(s, c); emit(s, { type: 'toast', text: 'Prep time! ' + CTYPES[c.type].name + ' arrives soon. Attractions are blocked off.' }); }
      }
      if (c.phase === 'prep') {
        if (s.day > c.day || s.dayTime >= sl.start) contractStart(s, c); else reserve(s, c);
      } else if (c.phase === 'active') {
        if (s.day > c.day || s.dayTime >= sl.end) {
          c.phase = 'ending'; c.endAt = s.time + 22;
          // (Dec 9 2026) the slot is over: its attractions are free for the next booking now (an evening booking that starts
          // while the afternoon's guests are still walking out failed with "Party Room (have 0)")
          { const o = s.objects.find(q => q.type === 'lane' && q.resv === c.id) || s.objects.find(q => q.resv === c.id); if (o) c.at0 = { x: o.x + o.w / 2, y: o.y + o.h / 2 }; for (const q of s.objects) if (q.resv === c.id) q.resv = 0; }
          for (const g of s.guests) if (g.contract === c.id && !g.exiting && g.state !== 'leaving') { g.exiting = true; if (g.state === 'queue') leaveQueue(s, g); if (g.state !== 'using') sendOut(s, g); }
        }
      } else if (c.phase === 'ending') {
        const left = s.guests.filter(g => g.contract === c.id).length;
        if (!left || s.time >= c.endAt) { for (const g of s.guests) if (g.contract === c.id) { g.exiting = true; if (g.state !== 'using') sendOut(s, g); } contractEnd(s, c); }
      }
    }
  }
  function contractAlerts(s, add) {
    for (const c of ctr(s).booked) {
      if (c.phase !== 'booked' && c.phase !== 'prep') continue; const st = reqStatus(s, c); if (st.ready) continue;
      const days = c.day - s.day, T = CTYPES[c.type];
      add('contract-' + c.id, days <= 1 ? 'bad' : 'warn', T.name + ' (' + c.client + ') ' + (days <= 0 ? 'starts today' : days === 1 ? 'is tomorrow' : 'in ' + days + ' days') + ': ' + st.missing + ' requirement' + (st.missing === 1 ? '' : 's') + ' missing.', 'contracts', []);
    }
  }
  // top 10 rounds of the current week (resets when a new week begins)
  const weekTop = (s) => { const W = s.scores && s.scores.week; return W && W.wk === Math.floor((s.day - 1) / 7) ? W.top : []; };
  const contractsBooked = (s) => ctr(s).booked;

  // ------------------------------------------------------------------ sponsors (they pay you to advertise... with a catch)
  const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const clockOf = (t) => { const h = Math.floor(10 + t / 10); return ((h + 11) % 12 + 1) + (h < 12 || h >= 24 ? ' AM' : ' PM'); }; // day runs 10 AM to 10 PM
  const ARCADE_T = ['arcade', 'pinball', 'claw', 'airhockey'];
  const menuOn = (s) => MENU_IDS.filter(id => s.menu[id] && servesItem(s, id));
  const CATCHES = {
    noarcade:  { w: 1.6, label: () => 'Remove EVERY arcade cabinet, pinball, claw and air hockey table ("games rot young minds, and our logo")', ok: (s) => ARCADE_T.every(t => count(s, t) === 0), avail: (s) => ARCADE_T.some(t => count(s, t) > 0) },
    quiet:     { w: 1.2, label: () => 'No bumper cars or laser tag. Guests must be able to hear the 40-second jingle', ok: (s) => count(s, 'bumper') + count(s, 'laser') === 0, avail: (s) => count(s, 'bumper') + count(s, 'laser') > 0 },
    closeearly:{ w: 1.0, enforced: true, mk: (s) => ({ dow: Math.floor(rand(s) * 7), at: pick(s, [60, 70, 80]) }), label: (p) => 'Close early on ' + DOW[p.dow] + 's: doors shut at ' + clockOf(p.at) + ' ("brand reflection hour")' },
    closedday: { w: 1.5, enforced: true, mk: (s) => ({ dow: Math.floor(rand(s) * 7), at: 0 }), label: (p) => 'Stay completely CLOSED on ' + DOW[p.dow] + 's (their founder insists, it is a long story)' },
    pizzaonly: { w: 1.3, label: () => 'Sell ONLY pizza. No pretzels, nachos, candy or soda', ok: (s) => { const m = menuOn(s); return m.length > 0 && m.every(id => MENU[id].at === 'pizza'); }, avail: (s) => count(s, 'pizza') > 0 },
    nosugar:   { w: 1.0, label: () => 'Take candy and soda off the menu ("sugar-free zone, sponsored by Dr. Chomp")', ok: (s) => !(s.menu.candy && servesItem(s, 'candy')) && !MENU_IDS.some(id => MENU[id].at === 'soda' && s.menu[id] && servesItem(s, id)), avail: (s) => true },
    mascot:    { w: 0.8, label: () => 'Keep a Mascot on payroll, wearing the sponsor\'s foam costume at all times', ok: (s) => s.staff.some(q => q.type === 'mascot'), avail: () => true },
    neon:      { w: 0.9, mk: (s) => ({ n: 2 }), label: (p) => 'Display ' + p.n + ' Neon Signs shaped like the sponsor\'s logo', ok: (s, p) => count(s, 'neon') >= p.n, avail: (s) => isUnlocked(s, 'neon') },
    plants:    { w: 0.7, mk: (s) => ({ n: 4 }), label: (p) => 'Display ' + p.n + ' Potted Plants ("they are fake ficus, and the leaves are ads")', ok: (s, p) => count(s, 'plant') >= p.n, avail: () => true },
    cheap:     { w: 1.6, mk: (s) => ({ max: 3 }), label: (p) => 'Keep every ticket price at $' + p.max + ' or less ("families first, profits last")', ok: (s, p) => s.objects.every(o => DEFS[o.type].price <= 0 || o.price <= p.max), avail: (s) => s.objects.some(o => DEFS[o.type].price > 3) },
    rating:    { w: 0.9, mk: (s) => ({ min: 65 }), label: (p) => 'Keep your rating at ' + p.min + '+ ("we do not sponsor the mediocre")', ok: (s, p) => s.rating >= p.min, avail: (s) => s.rating >= 45 },
    clean:     { w: 0.8, label: () => 'End every day with 4 or fewer pieces of litter ("their logo is white")', ok: (s) => s.litter.length <= 4, avail: () => true },
    security:  { w: 0.8, label: () => 'Keep a Security guard on payroll ("our banners are valuable, apparently")', ok: (s) => s.staff.some(q => q.type === 'security'), avail: (s) => s.stars >= STAFF_DEFS.security.unlock },
    maxlanes:  { w: 1.5, mk: (s) => ({ n: Math.max(2, count(s, 'lane') - 1) }), label: (p) => 'Own at most ' + p.n + ' bowling lanes ("bowling is a bit 1990s, no offence")', ok: (s, p) => count(s, 'lane') <= p.n, avail: (s) => count(s, 'lane') >= 3 },
  };
  const SPONSORS = [
    { id: 'chomp', name: "Dr. Chomp's Dental", icon: '\u{1F9B7}', line: 'Fluoride is a lifestyle.', pool: ['nosugar', 'noarcade', 'clean'] },
    { id: 'crust', name: 'Big Crust Pizza', icon: '\u{1F355}', line: 'If it is not pizza, is it even food?', pool: ['pizzaonly', 'mascot'] },
    { id: 'hush', name: 'Hushmore Library Supply', icon: '\u{1F92B}', line: 'Shhh. But also buy staplers.', pool: ['quiet', 'clean', 'closeearly'] },
    { id: 'zen', name: 'Zenith Wellness Retreat', icon: '\u{1F9D8}', line: 'Breathe in. Pay up. Breathe out.', pool: ['closedday', 'quiet', 'nosugar'] },
    { id: 'cheap', name: 'Penny Pincher Bank', icon: '\u{1F4B0}', line: 'Your money, but smaller.', pool: ['cheap', 'rating'] },
    { id: 'snack', name: 'Sir Snacksalot Foods', icon: '\u{1F36B}', line: 'Now with 4% real ingredients.', pool: ['mascot', 'plants', 'closeearly'] },
    { id: 'neo', name: 'NeoGlo Energy Drink', icon: '\u{26A1}', line: 'Has anyone seen our CEO? He is very fast.', pool: ['neon', 'plants', 'rating'] },
    { id: 'guard', name: 'Gutterguard Insurance', icon: '\u{1F6E1}\u{FE0F}', line: 'Fine. Probably fine.', pool: ['security', 'clean', 'rating'] },
    { id: 'anti', name: 'AntiBowl Inc.', icon: '\u{1F6AB}', line: 'Why roll when you can scroll?', pool: ['maxlanes', 'noarcade'] },
    { id: 'pyr', name: 'Totally Not A Pyramid LLC', icon: '\u{1F53A}', line: 'Be your own boss! Of your friends!', pool: ['closeearly', 'security', 'cheap', 'neon'] },
  ];
  // The fine print: arrives the day after you sign and says exactly how you LOSE the contract (instantly, with a fee).
  const SMALLPRINT = ['Oh, we forgot to mention one tiny thing...', 'Page 47, paragraph 9, in the font you cannot read:', 'Our lawyer (a raccoon) added a clause:', 'Per the updated terms you did not read:'];
  const qMax = (s) => s.objects.reduce((m, o) => Math.max(m, o.queue.length), 0);
  const FINE = {
    pigeon:   { w: 0.2, label: () => 'void the moment a pigeon is spotted inside the building ("our logo is bird-sensitive")', poll: (s) => !!s.pigeon, now: (s) => s.pigeon ? 'PIGEON ON SITE' : 'no pigeons' },
    litter:   { w: 0.3, mk: () => ({ n: 12 }), label: (p) => 'void if litter on the floor ever reaches ' + p.n + ' pieces ("it hides the logo")', poll: (s, p) => s.litter.length >= p.n, now: (s, p) => s.litter.length + '/' + p.n + ' litter' },
    queue:    { w: 0.4, mk: () => ({ n: 8 }), label: (p) => 'void if any line gets ' + p.n + ' guests long ("waiting guests read the banner too slowly")', poll: (s, p) => qMax(s) >= p.n, now: (s, p) => 'longest line ' + qMax(s) + '/' + p.n },
    rating:   { w: 0.4, mk: (s) => ({ min: clamp(Math.round(s.rating) - 10, 25, 70) }), label: (p) => 'void if your rating ever drops below ' + p.min + ' ("we cannot be seen with that")', poll: (s, p) => s.rating < p.min, now: (s, p) => 'rating ' + Math.round(s.rating) + ' (min ' + p.min + ')' },
    review1:  { w: 0.5, ev: 'review1', label: () => 'void on any 1-star review ("one angry person ruins a brand")', now: () => 'no 1-star reviews yet' },
    breakage: { w: 0.4, endCheck: (s) => s.objects.some(o => o.broken), label: () => 'void if anything is out of order when you close for the day ("broken things look unsponsored")', now: (s) => s.objects.some(o => o.broken) ? 'something is broken!' : 'nothing broken' },
    broke:    { w: 0.4, mk: () => ({ n: 800 }), endCheck: (s, p) => s.cash < p.n, label: (p) => 'void if you close the day with under $' + p.n + ' in the till ("poverty is not on-brand")', now: (s, p) => '$' + Math.floor(s.cash) + ' / $' + p.n },
    empty:    { w: 0.5, mk: () => ({ n: 6 }), label: (p) => 'void if fewer than ' + p.n + ' guests are inside at ' + clockOf(60) + ' ("who sees the banner if nobody comes?")', now: (s, p) => s.guests.length + ' guests now' },
    exclusive:{ w: 0.3, ev: 'sign', label: () => 'void the moment you sign any other sponsor ("exclusive, like our parking")', now: () => 'no rivals signed' },
    quit:     { w: 0.4, ev: 'quit', label: () => 'void if any staff member quits ("turnover looks bad on a banner")', now: () => 'no resignations' },
    prize:    { w: 0.3, ev: 'prize', avail: (s) => count(s, 'prizecounter') > 0, label: () => 'void if any guest redeems a prize ("prizes imply winning, we are a loser brand")', now: () => 'no prizes handed out' },
  };
  const FINE_IDS = Object.keys(FINE);
  const fineText = (f) => FINE[f.id].label(f.p || {});
  const lawyerOn = (s) => s.staff.some(q => q.type === 'lawyer');
  function adsS(s) { if (!s.ads) s.ads = { offers: [], active: [], log: [], nextId: 1, done: 0, broke: 0, earned: 0, offerDay: 0 }; return s.ads; }
  const adSlots = (s) => Math.max(1, (s.mods && s.mods.adSlots) || 2);
  const adsOpen = (s) => s.stars >= 2 || !!(s.mods && s.mods.ads);
  const catchText = (c) => CATCHES[c.id].label(c.p || {});
  const dealClauses = (d) => [{ id: d.main.id, p: d.main.p }];
  function adStatus(s, d) {
    const cl = dealClauses(d).map(c => { const C = CATCHES[c.id]; return { text: catchText(c), hidden: false, ok: C.enforced ? true : !!C.ok(s, c.p || {}), enforced: !!C.enforced }; });
    return { clauses: cl, ok: cl.every(q => q.ok), bad: cl.filter(q => !q.ok).length };
  }
  function makeAdOffer(s) {
    const A = adsS(s), taken = new Set(A.offers.concat(A.active).map(o => o.sp));
    const pool = SPONSORS.filter(sp => !taken.has(sp.id)); if (!pool.length) return null;
    for (let tries = 0; tries < 8; tries++) {
      const sp = pick(s, pool), cid = pick(s, sp.pool), C = CATCHES[cid]; if (C.avail && !C.avail(s)) continue;
      const main = { id: cid, p: C.mk ? C.mk(s) : {} };
      const fid = pick(s, FINE_IDS.filter(id => !FINE[id].avail || FINE[id].avail(s))), fine = { id: fid, p: FINE[fid].mk ? FINE[fid].mk(s) : {} };
      const days = Math.round(rr(s, 4, 8)), base = 70 + 28 * clamp(s.stars, 1, 5), wt = C.w + 0.6 * FINE[fid].w;
      const daily = Math.round(base * wt * rr(s, 0.9, 1.15) / 5) * 5;
      return { id: A.nextId++, sp: sp.id, name: sp.name, icon: sp.icon, line: sp.line, main, fine, days, daily, bonus: Math.round(daily * 1.5 / 10) * 10, penalty: Math.round(daily * 2 / 10) * 10, expires: s.day + ((s.mods && s.mods.adExpire) || 10) /* (Dec 9 2026) a short map: offers turn over faster */, strikes: 0, paid: 0, revealed: false, term: 1 };
    }
    return null;
  }
  function refreshAdOffers(s) { // sponsors are just there: a standing board of offers that wait (renewals wait only a few days)
    if (!adsOpen(s)) return; const A = adsS(s);
    A.offers = A.offers.filter(o => o.expires >= s.day);
    const want = Math.max(3, Math.min(6, (s.mods && s.mods.adSlots) ? s.mods.adSlots + 1 : 3)), fresh = A.offers.filter(o => !o.renewal).length; let added = 0, first = null;
    for (let k = 0; k < 2 && fresh + added < want; k++) { if (rand(s) < ((s.mods && s.mods.adRate) ? 1 : 0.7)) { const o = makeAdOffer(s); if (o) { A.offers.push(o); added++; first = first || o; } } }
    if (added && s.day > 1) { emit(s, { type: 'ad', stage: 'offer', name: first.name }); if (!A.told || A.told !== s.day) { A.told = s.day; emit(s, { type: 'toast', text: first.icon + ' ' + first.name + (added > 1 ? ' and ' + (added - 1) + ' more want' : ' wants') + ' to advertise with you. Check Sponsors (Data screen). There is always a catch.' }); } }
  }
  function signAd(s, offerId) {
    const A = adsS(s), i = A.offers.findIndex(o => o.id === offerId); if (i < 0) return { ok: false, reason: 'That sponsor walked off.' };
    if (A.active.length >= adSlots(s)) return { ok: false, reason: (adSlots(s) === 2 ? 'Two' : adSlots(s)) + ' sponsors at once is the limit. Your walls are only so big.' };
    adsEvent(s, 'sign'); // signing a rival voids any 'exclusive' deal
    const d = A.offers.splice(i, 1)[0]; d.start = s.day + 1; d.end = d.start + d.days - 1; d.revealed = !!d.renewal; d.strikes = 0; d.paid = d.bonus; d.term = d.term || 1; d.renewal = false;
    A.active.push(d); A.peak = Math.max(A.peak || 0, A.active.length); s.cash += d.bonus; s.totalEarned += d.bonus; s.stats.dayProfit += d.bonus; A.earned += d.bonus; tally(s, 'sponsors', d.bonus);
    emit(s, { type: 'ad', stage: 'signed', name: d.name, bonus: d.bonus }); emit(s, { type: 'sfx', name: 'cash' }); unlock(s, 'FIRST_SPONSOR');
    pa(s, 'This hour of bowling is brought to you by ' + d.name + '. ' + d.line);
    return { ok: true, id: d.id };
  }
  function declineAd(s, offerId) { const A = adsS(s), i = A.offers.findIndex(o => o.id === offerId); if (i >= 0) A.offers.splice(i, 1); return { ok: i >= 0 }; }
  function closeAd(s, d, why, fee) {
    const A = adsS(s); A.active = A.active.filter(q => q !== d);
    s.cash -= fee; s.stats.dayProfit -= fee; A.earned -= fee;
    A.log.unshift({ day: s.day, name: d.name, icon: d.icon, result: why, net: d.paid - fee }); A.log.length = Math.min(A.log.length, 12);
  }
  function cancelAd(s, id) {
    const d = adsS(s).active.find(q => q.id === id); if (!d) return { ok: false, reason: 'No such deal.' };
    const fee = d.bonus + d.daily; closeAd(s, d, 'cancelled', fee); s.rating = clamp(s.rating - 2, 0, 100);
    emit(s, { type: 'ad', stage: 'cancel', name: d.name, fee }); return { ok: true, fee };
  }
  const adActive = (s, d) => s.day >= d.start && s.day <= d.end;
  // enforced catches: closed days / early closing
  function adClosed(s) {
    const A = s.ads; if (!A || !A.active.length) return false;
    for (const d of A.active) { if (!adActive(s, d)) continue; for (const c of dealClauses(d)) { const C = CATCHES[c.id]; if (C.enforced && (s.day - 1) % 7 === c.p.dow && s.dayTime >= c.p.at) return true; } }
    return false;
  }
  const adBoost = (s) => { const A = s.ads; return A && A.active.length ? 1 + 0.05 * A.active.filter(d => adActive(s, d)).length : 1; }; // being advertised on brings a few extra guests
  function voidAd(s, d, reason) {
    const A = adsS(s); if (!A.active.includes(d)) return;
    const fee = d.bonus + d.penalty; closeAd(s, d, 'voided', fee); s.rating = clamp(s.rating - 4, 0, 100); A.broke++;
    emit(s, { type: 'ad', stage: 'voided', name: d.name, icon: d.icon, reason, fee }); emit(s, { type: 'sfx', name: 'bad' });
  }
  const fineLive = (s, d) => d.revealed && s.day >= d.start;
  function adsEvent(s, kind) { // something happened that some fine print cares about
    const A = s.ads; if (!A) return;
    for (const d of A.active.slice()) if (fineLive(s, d) && FINE[d.fine.id].ev === kind) voidAd(s, d, fineText(d.fine));
  }
  function stepAds(s) { // once a second: the fine print watches you
    const A = s.ads; if (!A) return;
    for (const d of A.active.slice()) {
      if (!d.fine) d.fine = { id: 'litter', p: { n: 12 } };
      if (!fineLive(s, d)) continue; const F = FINE[d.fine.id];
      if (F.poll && F.poll(s, d.fine.p || {})) { voidAd(s, d, fineText(d.fine)); continue; }
      if (d.fine.id === 'empty' && s.dayTime >= 60 && d.chk !== s.day) { d.chk = s.day; if (s.guests.length < d.fine.p.n) voidAd(s, d, fineText(d.fine)); }
    }
  }
  function adsEndDay(s) { // called as the day ends: pay or punish, reveal fine print, finish deals
    const A = s.ads; if (!A || !A.active.length) return;
    for (const d of A.active.slice()) {
      if (!d.fine) d.fine = { id: 'litter', p: { n: 12 } };
      if (!d.revealed && s.day >= d.start - 1) { d.revealed = true; emit(s, { type: 'ad', stage: 'clause', name: d.name, icon: d.icon, intro: pick(s, SMALLPRINT), text: fineText(d.fine) }); }
      if (s.day < d.start) continue;
      { const F = FINE[d.fine.id]; if (F.endCheck && F.endCheck(s, d.fine.p || {})) { voidAd(s, d, fineText(d.fine)); continue; } }
      const st = adStatus(s, d);
      if (st.ok) { s.cash += d.daily; s.totalEarned += d.daily; s.stats.dayProfit += d.daily; tally(s, 'sponsors', d.daily); d.paid += d.daily; A.earned += d.daily; emit(s, { type: 'ad', stage: 'paid', name: d.name, amount: d.daily }); }
      else { d.strikes++; emit(s, { type: 'ad', stage: 'breach', name: d.name, icon: d.icon, strikes: d.strikes, missing: st.clauses.filter(q => !q.ok).map(q => q.text) }); emit(s, { type: 'sfx', name: 'bad' }); }
      if (d.strikes >= 2) { const fee = d.bonus + d.penalty; closeAd(s, d, 'terminated', fee); s.rating = clamp(s.rating - 4, 0, 100); A.broke++; emit(s, { type: 'ad', stage: 'terminated', name: d.name, icon: d.icon, fee }); continue; }
      if (s.day >= d.end) { const bonus = d.strikes === 0 ? d.daily : 0; if (bonus) { s.cash += bonus; s.totalEarned += bonus; s.stats.dayProfit += bonus; tally(s, 'sponsors', bonus); d.paid += bonus; A.earned += bonus; } A.active = A.active.filter(q => q !== d); A.done++; s.rating = clamp(s.rating + 2, 0, 100); { const rn = Object.assign({}, d, { id: A.nextId++, renewal: true, term: (d.term || 1) + 1, bonus: Math.round(d.bonus * 0.5 / 10) * 10, daily: Math.round(d.daily * (d.strikes === 0 ? 1.1 : 1) / 5) * 5, expires: s.day + 4, strikes: 0, paid: 0, revealed: true }); rn.penalty = Math.round(rn.daily * 2 / 10) * 10; A.offers.push(rn); emit(s, { type: 'toast', text: d.icon + ' ' + d.name + ' offers to renew (same catch, same fine print, smaller signing bonus). Drop or renew in Sponsors, no penalty.' }); }
        A.log.unshift({ day: s.day, name: d.name + (d.term > 1 ? ' (term ' + d.term + ')' : ''), icon: d.icon, result: d.strikes === 0 ? 'perfect' : 'completed', net: d.paid }); A.log.length = Math.min(A.log.length, 12);
        emit(s, { type: 'ad', stage: 'end', name: d.name, icon: d.icon, paid: d.paid, perfect: d.strikes === 0, bonus }); if (A.done >= 3) unlock(s, 'SPONSOR_SAINT'); }
    }
  }
  function adAlerts(s, add) {
    const A = s.ads; if (!A) return;
    for (const d of A.active) { if (!d.fine || !fineLive(s, d)) continue; const F = FINE[d.fine.id], p = d.fine.p || {}; const near = (d.fine.id === 'queue' && qMax(s) >= p.n - 2) || (d.fine.id === 'litter' && s.litter.length >= p.n - 3) || (d.fine.id === 'rating' && s.rating < p.min + 5) || (d.fine.id === 'broke' && s.cash < p.n * 1.5) || (d.fine.id === 'breakage' && s.objects.some(o => o.broken)); if (near) add('adv-' + d.id, 'bad', d.name + ' fine print: you are close to voiding the deal (' + F.now(s, p) + ').', 'ads', []); }
    for (const d of A.active) {
      if (s.day < d.start - 0 && s.day !== d.start - 1) continue; const st = adStatus(s, d); if (st.ok) continue;
      const soon = s.day >= d.start; add('ad-' + d.id, soon ? 'bad' : 'warn', d.name + (soon ? ' will dock you today: ' : ' starts tomorrow, still missing: ') + st.clauses.filter(q => !q.ok).map(q => q.text.split(' (')[0]).join('; ') + '.', 'ads', []);
    }
  }

  // ------------------------------------------------------------------ alerts (what is running out?)
  function alerts(s) {
    const out = [], lanes = count(s, 'lane');
    // focus = tile the camera should pan to when the player clicks the alert (first matching object, or the broken / littered thing)
    const add = (id, level, text, tab, types, focus) => {
      if (!focus && types && types.length) { const o = s.objects.find(q => types.includes(q.type)); if (o) focus = { x: o.x + o.w / 2, y: o.y + o.h / 2 }; }
      out.push({ id, level, text, tab: tab || null, types: types || [], focus: focus || null });
    };
    if (lanes) {
      const owned = ballsOwned(s), free = owned - s.guests.filter(q => q.state === 'using' && q.ballOut).length;
      if (free <= 0) add('balls-none', 'bad', 'No free bowling balls right now! Buy more balls.', 'balls', ['ballrack', 'lane']);
      else if (owned < lanes) add('balls-few', 'warn', 'Only ' + owned + ' balls for ' + lanes + ' lanes. Buy more balls.', 'balls', ['ballrack']);
      if (owned >= ballCapacity(s) && owned < lanes * 2) add('racks-full', 'warn', 'Ball racks are full. Build another Ball Rack.', 'balls', ['ballrack']);
      for (const w of BALL_WEIGHTS) { const r = ((s.data.balls || {})[w]) || { want: 0, miss: 0 }; if (r.want >= 5 && r.miss / r.want > 0.3) { add('ballw-' + w, 'warn', 'Guests keep missing a ' + w + ' lb ball (' + r.miss + '/' + r.want + ').', 'balls', ['ballrack']); break; } }
      if (lanesCovered(s) < 1) add('cover', 'warn', 'Not every lane has a ball return or runner. Games run slow.', 'gear', ['lane', 'ballreturn']);
    }
    if (shoesOn(s) && count(s, 'lane')) {
      let dirty = 0; for (const b of SHOE_BUCKETS) dirty += dirtyOf(s, b.id);
      const cleaning = cleanRate(s) > 0;
      if (dirty >= 6 && cleanRate(s) <= count(s, 'desk') * DESK.spray + 1e-9) add('shoes-dirty', 'bad', dirty + ' rental pairs are dirty and the desk cannot keep up! Hire a Shoe Cleaner or build a Sanitizer.', 'shoes', ['shoes']);
      for (const b of SHOE_BUCKETS) { const r = ((s.data.shoes || {})[b.id]) || { want: 0 }; if (cleanShoes(s, b.id) <= 0 && (r.want > 0 || s.guests.length)) { add('shoes-out-' + b.id, 'bad', 'Out of clean ' + b.label + ' shoes: those guests cannot bowl!', 'shoes', ['shoes']); break; } }
    }
    for (const t of ['snack', 'pizza', 'soda']) if (count(s, t) && !MENU_IDS.some(id => s.menu[id] && MENU[id].at === t)) add('menu-' + t, 'bad', 'The ' + DEFS[t].name + ' has nothing on the menu! Stock items in Data.', 'snacks', [t]);
    if (count(s, 'prizecounter')) {
      if (prizeStockTotal(s) === 0) add('prizes-none', 'bad', 'The Prize Counter is empty! Guests are hoarding tickets. Restock in Data.', 'prizes', ['prizecounter']);
      else { const miss = PRIZE_IDS.reduce((a2, id) => a2 + prz(s, id).miss, 0); const big = PRIZE_IDS.filter(id => prz(s, id).stock === 0 && prz(s, id).miss >= 3)[0]; if (big) add('prize-' + big, 'warn', 'Out of ' + PRIZES[big].name + ': guests keep asking (' + prz(s, big).miss + ' missed).', 'prizes', ['prizecounter']); }
    }
    if (s.contracts) contractAlerts(s, add);
    if (s.ads) adAlerts(s, add);
    const brokenN = s.objects.filter(o => o.broken).length;
    if (brokenN && !s.staff.some(q => q.type === 'handyman')) { const bo = s.objects.find(o => o.broken && DEFS[o.type].kind !== 'decor') || s.objects.find(o => o.broken); add('broken', s.objects.some(o => o.broken && o.type === 'lane') ? 'bad' : 'warn', (brokenN === 1 ? 'A ' + DEFS[bo.type].name + ' is broken' : brokenN + ' attractions are broken') + ' and there is no Handyman. Repair it ($75) or hire one.', null, [], bo ? { x: bo.x + bo.w / 2, y: bo.y + bo.h / 2 } : null); }
    if (s.litter.length > 10 && !s.staff.some(q => q.type === 'janitor')) add('litter', 'warn', 'Litter is piling up. Hire a Janitor.', null, [], { x: s.litter[0].x, y: s.litter[0].y });
    if (s.cash < 300) add('cash', s.cash < 0 ? 'bad' : 'warn', s.cash < 0 ? 'You are in the red! Wages come out tonight.' : 'Cash is very low.', null, []);
    out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1));
    return out;
  }

  // ------------------------------------------------------------------ automation
  function alog(s, text) { s.autolog.unshift('Day ' + s.day + ': ' + text); s.autolog.length = Math.min(s.autolog.length, 8); }
  function setAuto(s, key, patch) { if (s.auto[key]) Object.assign(s.auto[key], patch); }
  function runAuto(s) {
    const A = s.auto;
    if (A.shoes.on && shoesOn(s)) for (const b of SHOE_BUCKETS) {
      const avail = cleanShoes(s, b.id);
      if (avail < A.shoes.min && s.cash > 400 && buyStock(s, 'shoe', b.id, 1).ok) alog(s, 'bought a pair of ' + b.label + ' shoes');
    }
    if (A.balls.on) for (const w of BALL_WEIGHTS) {
      const want = ((s.data.balls || {})[w] || {}).want || 0;
      if (want > 0 && (s.inv.balls[w] || 0) < A.balls.min && s.cash > 400 && buyStock(s, 'ball', w, 1).ok) alog(s, 'bought a ' + w + ' lb ball');
    }
    if (A.prizes && A.prizes.on && count(s, 'prizecounter')) for (const id of PRIZE_IDS) { const r = prz(s, id); if ((r.given > 0 || r.miss > 0) && r.stock < A.prizes.min && s.cash > 400 && buyPrize(s, id, PRIZE_LOT).ok) alog(s, 'restocked ' + PRIZES[id].name); }
    for (const o of s.objects) {
      const d = DEFS[o.type]; if (d.kind === 'decor' || d.kind === 'restroom') continue;
      if (A.price.on && d.price > 0) {
        if (o.users.length || o.queue.length) o.idleT = 0; else o.idleT = (o.idleT || 0) + 10;
        if (o.queue.length >= 3 && o.price < d.price * 2) { o.price++; }
        else if ((o.idleT || 0) >= 60 && o.price > Math.ceil(d.price * 0.5)) { o.price--; o.idleT = 0; }
      }
      if (A.repair.on && !o.closed && (o.broken || o.cond < A.repair.below) && s.cash > 1000 && !s.staff.some(q => q.type === 'handyman' && q.target === o.id)) {
        s.cash -= 75; s.stats.dayProfit -= 75; o.cond = maxCond(o); o.pins = 0; o.broken = false; o.repairing = false; alog(s, 'repaired a ' + d.name); // the day report counts it (Dec 7 2026: it showed +$700 a day while repairs ate it)
      }
    }
  }

  // ------------------------------------------------------------------ beat the owner (player-controlled match)
  const OWNER = { name: 'Big Lou', cost: 100, prize: 500 };
  const ownerSkill = (s) => Math.min(0.92, 0.7 + 0.04 * s.stars);
  function ownerStatus(s) {
    const o = s.owner || (s.owner = { lastDay: -99, wins: 0, losses: 0, best: 0 });
    if (o.lastDay >= s.day) return { ok: false, reason: 'Big Lou only plays once a day. Come back tomorrow.' };
    if (!s.objects.some(q => q.type === 'lane' && !q.broken)) return { ok: false, reason: 'You need a working lane.' };
    if (s.cash < OWNER.cost) return { ok: false, reason: 'Need ' + '$' + OWNER.cost + ' for the entry stake.' };
    return { ok: true, reason: '' };
  }
  function startOwnerMatch(s) {
    const st = ownerStatus(s); if (!st.ok) return st;
    s.cash -= OWNER.cost; s.owner.lastDay = s.day; return { ok: true, skill: ownerSkill(s), name: OWNER.name };
  }
  function finishOwnerMatch(s, player, owner) {
    const o = s.owner; o.best = Math.max(o.best, player);
    if (player > owner) {
      o.wins++; s.cash += OWNER.prize; s.totalEarned += OWNER.prize - OWNER.cost; tally(s, 'other', OWNER.prize - OWNER.cost); s.stats.dayProfit += OWNER.prize - OWNER.cost;
      s.rating = clamp(s.rating + 3, 0, 100); s.boostT = 60; s.boostMult = 1.3;
      s.trophies.unshift({ day: s.day, name: 'You (beat ' + OWNER.name + ')', total: player, games: 10 }); s.trophies.length = Math.min(s.trophies.length, 8);
      unlock(s, 'BEAT_OWNER'); chaos(s, 'You beat ' + OWNER.name + ' ' + player + ' to ' + owner + '! The crowd goes wild. Prize: $' + OWNER.prize + '.');
      return { result: 'win', reward: OWNER.prize };
    }
    if (player === owner) { s.cash += OWNER.cost; pa(s, 'A tie with ' + OWNER.name + '! Stakes returned.'); return { result: 'tie', reward: OWNER.cost }; }
    o.losses++; s.stats.dayProfit -= OWNER.cost; pa(s, OWNER.name + ' beat you ' + owner + ' to ' + player + '. He is insufferable about it.');
    return { result: 'lose', reward: 0 };
  }

  // A whole match played without the mini-game, from the sim's own generator (the autoplayer, replays and the Unity
  // check use it; the mini-game in game.js calls start/finish itself). eff 0..1 is how well the player locks aim and power.
  function playOwnerMatch(s, eff) {
    const st = startOwnerMatch(s); if (!st.ok) return st;
    const lane = { oil: 0.6, condition: 1 }, rng = () => rand(s);
    const you = Bowling.scoreGame(Bowling.simulateGame(clamp(+eff || 0.5, 0.12, 0.97), lane, rng)).total;
    const lou = Bowling.scoreGame(Bowling.simulateGame(st.skill, lane, rng)).total;
    const r = finishOwnerMatch(s, you, lou); r.ok = true; r.you = you; r.lou = lou; return r;
  }

  // ------------------------------------------------------------------ goals
  function goalValue(s, id) {
    switch (id) {
      case 'served': return s.served;
      case 'rating': return Math.round(s.rating);
      case 'rdays': return s.rateRun || 0; // goals that must hold (Dec 7 2026, FLAG): days in a row the alley closed at the map's holdRating or better
      case 'cash': return Math.floor(s.cash);
      case 'lanes': return count(s, 'lane');
      case 'bumper': return count(s, 'bumper');
      case 'laser': return count(s, 'laser');
      case 'restroom': return count(s, 'restroom');
      case 'attypes': return attractionTypes(s).size;
      case 'plot': return s.plot + 1;
      case 'staff': return s.staff.length;
      case 'stars': return s.stars;
      case 'parties': return s.stats.parties;
      case 'tourneys': return s.stats.tourneys;
      case 'groups': return s.stats.groups;
      case 'adpeak': return (s.ads && s.ads.peak) || 0;
      case 'adearned': return Math.max(0, Math.floor((s.ads && s.ads.earned) || 0));
      case 'cdone': return (s.contracts && s.contracts.done) || 0;
      case 'cgreat': return (s.contracts && s.contracts.great) || 0;
      case 'prizes': return prizesGiven(s);
      case 'regs': return Object.keys(s.regs || {}).length;
      case 'loyal': return Object.values(s.regs || {}).filter(r => r.loyal).length;
      case 'skilled': return s.staff.filter(q => q.skill >= 3).length;
      case 'owner': return (s.owner && s.owner.wins) || 0;
      case 'menu': return MENU_IDS.filter(id => s.menu[id] && servesItem(s, id)).length;
      case 'profit': return s.lastReport ? Math.max(0, Math.floor(s.lastReport.net)) : 0;
      case 'rink': return count(s, 'rink');
      case 'escape': return count(s, 'escape');
      case 'records': return (s.stats && s.stats.records) || 0;
      // Dec 9 2026: map bookings
      case 'bracket': return (s.contracts && s.contracts.chainAt) || 0;
      case 'pkinds': { const K = (s.contracts && s.contracts.kinds) || {}; return ['playdate', 'teen', 'birthday'].filter(t => K[t]).length; }
      case 'ckinds': return Object.keys((s.contracts && s.contracts.kinds) || {}).length;
      case 'pstreak': return (s.contracts && s.contracts.bestStreak) || 0;
      case 'special': { const sc = SCENARIOS[s.scenario], K = (s.contracts && s.contracts.kinds) || {}; return sc && sc.special ? sc.special.filter(p => K[p.type]).length : 0; }
    }
    return 0;
  }
  function goalProgress(s) {
    return GOALS.map(g => ({ star: g.star, title: g.title, unlocks: g.unlocks, done: s.stars >= g.star,
      reqs: g.reqs.map(r => ({ id: r.id, label: r.label, target: r.target, value: goalValue(s, r.id), met: goalValue(s, r.id) >= r.target })) }));
  }
  function checkGoals(s) {
    const next = GOALS[s.stars]; if (!next) return;
    if (next.reqs.every(r => goalValue(s, r.id) >= r.target)) {
      s.stars++;
      unlock(s, 'STAR_' + s.stars);
      emit(s, { type: 'star', n: s.stars, title: next.title, unlocks: next.unlocks });
      pa(s, 'Congratulations! Star ' + s.stars + ' earned: ' + next.title + '.');
      checkGoals(s);
    }
  }

  // ------------------------------------------------------------------ main step
  function step(s, dtTotal) {
    if (s.bankrupt) return;
    if (!(dtTotal > 0)) return; if (dtTotal > 20000) dtTotal = 20000;
    if (!s.deskChecked) { s.deskChecked = true; ensureDesk(s); } // every venue has a Front Desk (Dec 7 2026) // robustness: Infinity/huge dt would otherwise spin forever (tests fast-forward ~1800 s legitimately)
    let left = dtTotal;
    while (left > 1e-6) {
      const dt = Math.min(left, 0.05); left -= dt;
      s.time += dt; s.dayTime += dt;
      if (s.blackout > 0) s.blackout -= dt;
      if (s.rain > 0) s.rain -= dt;

      // spawning: slower early game; rain and neon signs help; capped by building size
      s.spawnT -= dt;
      const atts = attractions(s);
      if (s.spawnT <= 0 && adClosed(s)) s.spawnT = 3; // a sponsor's catch has the doors shut
      if (s.spawnT <= 0 && !atts.length) s.spawnT = 2; if (s.spawnT <= 0 && s.sit && sitShut(s)) s.spawnT = 2; // the night owl opens at 4 PM (Dec 11 2026) // nothing to play yet: the first party walks in soon after the first attraction opens
      if (s.spawnT <= 0) {
        const types = attractionTypes(s).size;
        const neons = Math.min(3, count(s, 'neon'));
        const rate = (0.25 + s.rating / 120) * (0.5 + 0.3 * types + 0.03 * atts.length) * (1 + 0.07 * neons) * (s.rain > 0 ? 1.7 : 1) * (s.boostT > 0 ? s.boostMult : 1) * seasonOf(s).spawn * adBoost(s) * ((s.mods && s.mods.spawn) || 1) * (s.mods && s.mods.rival ? 1 - s.mods.rival * clamp(1 - s.rating / 85, 0, 1) : 1);
        s.spawnT = clamp(7 / Math.max(0.2, rate * buzzMult(s) * valueMult(s) * (couponToday(s) ? COUPON.crowd : 1) * rivalCouponMult(s) * margeCouponMult(s) * (isCosmic(s) ? COSMIC.spawn * cosmicCrowd(s) : 1) * (s.cosmicFrom !== undefined ? startCrowd(s) : 1) * (s.late ? lateCrowd(s) : 1) * (s.sit ? sitSpawn(s) : 1)), 2.5, 30) * rr(s, 0.7, 1.3) * PARTY_SPAWN_SCALE;
        const queued = s.objects.reduce((n, o) => n + o.queue.length, 0); // a long line out the door discourages new arrivals
        const paced = s.time - (s.partyT === undefined ? -1e9 : s.partyT) >= partyGap(s) && s.dayTime < (lateTonight(s) ? closeAt(s) - DAY_LENGTH * (1 - PACE.lastCall) : DAY_LENGTH * PACE.lastCall); // the venue's pace (Dec 7 2026)
        if (!paced) s.spawnT = Math.min(s.spawnT, 1.5);
        else if (atts.length > 0 && s.guests.length < guestCap(s) && queued <= 6 + 3 * atts.length) { s.partyT = s.time; if (s.day >= 3 && rand(s) < 0.12 && spawnRegular(s)) { /* a regular strolled in */ } else spawnParty(s); }
      }

      if (!(s.blackout > 0)) for (const o of s.objects) { // promote queues
        const d = DEFS[o.type];
        if (d.kind === 'decor' || o.broken) continue;
        if (o.type === 'lane' && o.queue.length > 1 && s.tourney && s.tourney.state === 'running') { // tournament bowlers jump the queue
          const tid = s.tourney.id, isT = (id) => { const q = s.guests.find(x => x.id === id); return q && q.tourney === tid ? 0 : 1; };
          o.queue.sort((x, y) => isT(x) - isT(y));
        }
        if (o.type === 'lane' && o.queue.length && !o.anim && !o.users.length) { // the lane schedule decides who plays next (Dec 8 2026): a party whose time has not come waits, a stranger to a booked lane gives up
          for (const id of o.queue.slice()) { const q = s.guests.find(x => x.id === id); const own = q && q.lbook && (lbById(s, q.lbook) || {}).lane === o.id && lbLive(lbById(s, q.lbook), s);
            if (q && q.state === 'queue' && !own && !laneOkFor(s, o, q, false)) { o.queue = o.queue.filter(x => x !== id); q.state = 'choose'; q.target = null; q.path = []; think(q, 'That lane is booked.', 2); } }
          const h0 = o.queue.map(id => s.guests.find(x => x.id === id)).find(q => q && q.state === 'queue' && laneOkFor(s, o, q, false));
          if (!h0) continue; if (o.queue[0] !== h0.id) o.queue = [h0.id].concat(o.queue.filter(x => x !== h0.id));
          const b0 = h0.lbook && lbById(s, h0.lbook); if (lastLaneCall(s) && b0 && lbLive(b0, s) && b0.lane === o.id && !(s.time < (h0.qT || 0) + 12 && matesComing(s, o, h0))) { o.queue.shift(); beginUse(s, h0, o); continue; } // a booked party plays its game, last lane call or not
        }
        if (o.type === 'lane' && o.queue.length && !o.anim && !o.users.length) { const h = s.guests.find(q => q.id === o.queue[0]); if (h && s.time < (h.qT || 0) + 12 && matesComing(s, o, h)) continue; } // the party's first bowler waits a moment for the rest of the party
        while (o.queue.length && canStart(o, s)) {
          const gid = o.queue.shift(); const g = s.guests.find(q => q.id === gid);
          if (g && g.state === 'queue') beginUse(s, g, o);
        }
      }
      stepDesk(s, dt);
      for (const g of s.guests) stepGuest(s, g, dt);
      if (s.guests.some(g => g.gone)) s.guests = s.guests.filter(g => !g.gone);
      for (const st of s.staff) stepStaff(s, st, dt);
      stepPigeon(s, dt);
      if (s.boostT > 0) s.boostT -= dt;
      { const cr = cleanRate(s); if (cr > 0) { s.cleanAcc = (s.cleanAcc || 0) + cr * dt; while (s.cleanAcc >= 1) { s.cleanAcc -= 1; if (!cleanOne(s)) { s.cleanAcc = 0; break; } } } }
      if (s.rivalT > 0) s.rivalT -= dt;
      for (const o of s.objects) { if (o.ghostT > 0) o.ghostT -= dt; if (o.wizardT > 0) o.wizardT -= dt; }
      if (s.discoT > 0) { s.discoT -= dt; for (const g of s.guests) if (g.delay <= 0) g.mood = clamp(g.mood + dt * 3, 0, 100); }
      if (s.rogueT > 0) {
        s.rogueT -= dt; const m = s.staff.find(q => q.type === 'mascot');
        if (!m) s.rogueT = 0;
        else {
          if (s.staff.some(q => q.type === 'security') && s.rogueT > 4) s.rogueT = 4;
          for (const g of s.guests) if (g.delay <= 0 && Math.abs(g.x - m.x) + Math.abs(g.y - m.y) < 4) { g.mood = clamp(g.mood - dt * 4, 0, 100); if (!g.thought) think(g, 'Get off me!', 2); }
        }
      }
      if (s.tourney && Math.floor(s.time) !== Math.floor(s.time - dt)) stepTourney(s);
      if (s.contracts && s.contracts.booked.length && Math.floor(s.time) !== Math.floor(s.time - dt)) stepContracts(s);
      if (s.ads && s.ads.active.length && Math.floor(s.time) !== Math.floor(s.time - dt)) stepAds(s);
      if (Math.floor(s.time) !== Math.floor(s.time - dt)) { if (s.rinkEv) stepFun(s); if (s.cinema) stepCinema(s); stepDecline(s); stepRgoal(s, false); if (s.staff.length) stepStaffLife(s); if (s.objects.some(o => o.type === 'lane')) stepLaneBook(s); if (anyJobs(s)) stepJobs(s); if (s.sit) stepSit(s); }

      // chaos
      s.eventT -= dt;
      if (s.eventT <= 0) {
        s.eventT = rr(s, 24, 46) * clamp(1.15 - s.day * 0.02, 0.6, 1.15);
        if (s.day >= 2 && s.guests.length >= 3 && !(s.mods && s.mods.noEvents) && !(HOOKS.chaos && HOOKS.chaos(s))) runRandomEvent(s);
      }

      s.autoT -= dt; if (s.autoT <= 0) { s.autoT = 10; runAuto(s); }
      s.sampT += dt; if (s.sampT >= DAY_LENGTH / 12) { s.sampT = 0; s.hourly.cur.push(s.guests.length); }
      s.hotT += dt; if (s.hotT >= 0.5) { s.hotT = 0; for (const g of s.guests) if (g.delay <= 0 && (g.state === 'walk' || g.state === 'leaving' || g.state === 'wait')) { const i = clamp(Math.floor(g.y), 0, H - 1) * W + clamp(Math.floor(g.x), 0, W - 1); s.heat[i]++; } }
      s.paT -= dt;
      if (s.paT <= 0) { s.paT = rr(s, 45, 80); pa(s, (rand(s) < 0.55 && contextPA(s)) || pick(s, PA_LINES)); }

      if (s.late) lateTick(s);
      if (s.dayTime >= closeAt(s)) endDay(s);
      if (Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) { checkGoals(s); checkScenario(s); if (HOOKS.tick) HOOKS.tick(s); if (s.cash >= 10000) unlock(s, 'RICH'); }
    }
  }

  // What closing time costs: staff wages (times the map's wage squeeze) and upkeep (a base, each item, each menu item).
  // pay by the shift (Dec 7 2026, plan item 4): each half of the day worked pays STAFF_LIFE.perShift of the daily wage
  // (a morning-and-evening pair costs a little more than one all-day worker used to); days off are unpaid; office staff get the day rate
  function payToday(s, q) { if (q.rota === undefined || OFFICE[q.type]) return q.wage; let h = dayBits(s, q, s.day); if (q.sentHome === s.day && q.homeHalf === 0) h &= 1; /* sent home in the morning: no evening pay */
    if (q.wk && q.wk.day === s.day) h |= q.wk.m; // a half worked is paid, even if the calendar changed since
    let calls = 0, cb = 0; for (const e of (q.ex || [])) if (e.day === s.day && e.on && e.why === 'call') { calls++; cb |= e.half === 2 ? 3 : 1 << e.half; } // called in: CAL.callPay times the shift
    return q.wage * STAFF_LIFE.perShift * ((h & 1) + (h >> 1) + calls * (CAL.callPay - 1)) + otPremium(s, q, h & ~cb); }
  // overtime (Dec 9 2026): the week's overtime hours are paid HOURS.otPay times. Each day worked carries its share of the
  // week's overtime (its hours x overtime / the week's hours), so a steady week pays exactly the overtime hours at 1.5x.
  // A called-in shift is already paid 1.5x, so it is left out.
  function otPremium(s, q, bits) {
    if (!(bits & 3) || q.rota === undefined || OFFICE[q.type]) return 0; const p = weekPlan(s, q, undefined, true); if (!(p.ot > 0) || !(p.hours > 0)) return 0;
    return q.wage * STAFF_LIFE.perShift / HOURS.half * (HOURS.otPay - 1) * dayHours(bits) * p.ot / p.hours; }
  function dailyCosts(s) {
    const wages = Math.round((s.staff.reduce((a, q) => a + payToday(s, q), 0) + (s.late ? latePay(s) : 0)) * ((s.mods && s.mods.wage) || 1)); // + the late crew (Dec 12 2026)
    let upkeep = UPKEEP.base;
    for (const o of s.objects) upkeep += DEFS[o.type].kind === 'decor' ? UPKEEP.decor : UPKEEP.item;
    for (const id of MENU_IDS) if (s.menu[id] && servesItem(s, id)) upkeep += MENU[id].fee;
    return { wages, upkeep, total: wages + upkeep };
  }
  // Closing time (Dec 8 2026, Andy: "day 2 came and it didn't reset"). Before, guests, lane games, scores and lines
  // carried straight on into the next morning. Now everyone goes home at closing: a lane game still going is wrapped up
  // (the party is credited the game it paid for), lines empty, and every lane starts the next day empty and idle.
  function closeUp(s) {
    let n = 0;
    for (const g of s.guests.slice()) {
      if (g.gone) continue;
      if (g.state === 'using') { const o = s.objects.find(q => q.id === g.target); if (o) { g.exiting = false; endUse(s, g, o); } }
      if (g.state === 'queue') leaveQueue(s, g);
      if (!g.gone && !g.closedOut && g.delay <= 0 && !g.shopped && !g.marge && !g.crewOf && g.fun >= 50 && g.mood >= 40 && g.kind !== 'league' && g.state !== 'using') { // a happy guest still stops at the shop on the way out, as they did when they left on their own
        g.shopped = true; const sh = pickShop(s, g); if (sh && beginUse(s, g, sh) !== false && g.state === 'using') endUse(s, g, sh); }
      if (!g.gone) { if (g.delay > 0 || g.closedOut) g.gone = true; /* never got in: no review (deskClose: no harm done) */ else { leaveStore(s, g); n++; } }
    }
    s.guests = s.guests.filter(g => !g.gone);
    if (s.desk) s.desk.q = s.desk.q.filter(e => e.ids.some(id => s.guests.some(q => q.id === id)));
    for (const o of s.objects) { o.users = []; o.queue = []; if (o.type === 'lane') o.anim = null; }
    s.orders = [];
    if (s.inv && s.inv.dirty) for (const k of Object.keys(s.inv.dirty)) { s.inv.shoes[k] = s.inv.shoes[k] || 0; s.inv.dirty[k] = 0; } // the shoes handed back at closing are sprayed overnight (they all come back at once now)
    for (const st of s.staff) if (st.order) { st.order = null; st.leg = null; st.state = 'idle'; st.target = null; }
    lbClose(s); // today's lane bookings are over (Dec 8 2026)
    return n;
  }
  function endDay(s) {
    adsEndDay(s); deskClose(s); closeUp(s); const lateRep = s.late ? lateClose(s) : null; /* a late night's numbers, tired crew, the mess (Dec 12 2026) */ decosAtClose(s); if (ern(s).after) afterHours(s); // the Party Room rented out after closing (Dec 10 2026)
    if ((s.buzz || 0) > 60) s.buzzRun = (s.buzzRun || 0) + 1; else s.buzzRun = 0;
    if (!s.objects.some(o => o.broken)) s.tidyDays = (s.tidyDays || 0) + 1;
    if (!((s.stolen && s.stolen.today) || 0)) s.cleanDays = (s.cleanDays || 0) + 1;
    declineDay(s);
    if (s.sit) sitClose(s); // the loan, Rosa's raise, the best day (starting situations, Dec 11 2026)
    { const sc = s.scenario && SCENARIOS[s.scenario]; if (sc && sc.holdRating) { const today = s.served - (s.servedDawn || 0); s.rateRun = Math.round(s.rating) >= sc.holdRating && today >= HOLD_SERVED ? (s.rateRun || 0) + 1 : 0; } s.servedDawn = s.served; } // a day counts only with HOLD_SERVED+ guests served (an empty alley's rating does not move)
    const { wages, upkeep } = dailyCosts(s);
    const total = wages + upkeep;
    s.cash -= total;
    for (const st of s.staff.slice()) {
      if (s.cash < 0) st.mood = clamp(st.mood - (st.trait === 'steady' ? 6 : 18), 0, 100);
      else st.mood = clamp(st.mood + 2 + (st.wage > STAFF_DEFS[st.type].wage * 1.2 ? 2 : 0), 0, 100);
      if (st.type === 'mascot' || st.type === 'ballrunner') addXp(s, st, 12);
      if (st.mood < 15) { quitStaff(s, st, '"I deserve more respect (and pay)."'); }
    }
    staffNight(s);
    refreshCandidates(s, true);
    const report = { day: s.day, inc: Object.assign({}, s.inc || {}), income: s.stats.dayProfit, wages, upkeep, net: s.stats.dayProfit - total, cash: Math.floor(s.cash), served: s.served, rating: Math.round(s.rating), events: s.stats.events, buzz: Math.round(s.buzz || 0), stolen: s.lastTheft || 0, closed: s.objects.filter(o => o.closed).length, deskLost: (s.desk && s.desk.lost) || 0, cosmic: cosmicReport(s) }; if (lateRep) report.late = lateRep; // only on a late night (no undefined keys in the state)
    s.lastReport = report; s.cosm = { games: 0, take: 0, extra: 0, free: 0, pricey: 0 }; // tonight's cosmic takings go in the report (Dec 12 2026)
    const hc = s.hourly.cur; s.hist.push({ day: s.day, income: s.stats.dayProfit, net: report.net, rating: report.rating, cash: report.cash, served: s.served, guests: hc.length ? Math.round(hc.reduce((a, b) => a + b, 0) / hc.length) : 0, buzz: Math.round(s.buzz || 0), stolen: s.lastTheft || 0, inc: report.inc, cosmic: report.cosmic.take });
    if (s.hist.length > 40) s.hist.shift(); s.inc = {};
    s.hourly.last = hc; s.hourly.cur = []; s.sampT = 0;
    for (let i = 0; i < s.heat.length; i++) s.heat[i] = Math.floor(s.heat[i] * 0.7);
    emit(s, { type: 'dayend', report });
    s.day++; s.dayTime = 0; s.stats.dayProfit = 0;
    refreshOffers(s); autoBook(s); refreshAdOffers(s);
    campaignDay(s); stepRgoal(s, true); couponMorning(s); calMorning(s); if (s.cinema) cinemaMorning(s); if (s.earn) earnMorning(s); if (s.sit) sitMorning(s); // more ways to earn (Dec 10 2026); starting situations (Dec 11 2026)
    if (s.day === 29) unlock(s, 'YEAR_ONE');
    if ((s.day - 1) % 7 === 0) pa(s, 'A new season begins: ' + seasonOf(s).name + '. ' + seasonOf(s).blurb);
    if (s.cash < -2000 && !s.noBankrupt) { s.bankrupt = true; emit(s, { type: 'bankrupt' }); }
    else if (s.cash < 0) pa(s, 'Notice: the bank has sent a very polite, very firm letter.');
    if (HOOKS.endDay) HOOKS.endDay(s);
  }

  // ------------------------------------------------------------------ More ways to earn (Dec 10 2026)
  // Someone put "more money" in the suggestion box. Andy chose "More ways to earn: new money makers, not bigger numbers."
  // Five new earners, each with a catch, each off until the player chooses it (no state until then), so every game, save
  // and golden replay from before plays the same. Every number here is FLAG for Andy.
  //   Lounge (2 stars, Amenities): drinks for grown-ups 5-10 PM, needs a Bartender on shift; costs a little stock per
  //     drink, some visits leave a mess, and kids near an open Lounge are less happy.
  //   Bowling Coach (1 star, Staff): gives beginners (kids, families, newer bowlers) a lesson during their game for a fee;
  //     they bowl better and enjoy it more. A wage, and one lesson at a time.
  //   Memberships (2 stars, Front Desk): happy guests sign up on the way out; dues come in every morning, rain or shine,
  //     but members bowl free when they visit, and members drift away faster when the rating sags.
  //   Party Room after hours (3 stars, Party Room): rent it out once you close; renters set up during the evening, so
  //     no evening booking can use the Party Room; next morning there is a mess to sweep, and now and then a breakage bill.
  //   Scoreboard ads (1 star, with a Scoreboard): local businesses pay for a slot between frames, per bowler a game;
  //     every bowler likes the game a little less (league bowlers a lot less).
  const EARN = {
    lounge: { from: 70, cogs: 1.5, litter: 0.2, kidNear: 6, kidMood: 12 },                  // opens at 5 PM (70 of the 120 s day); $1.50 stock a drink
    lesson: { fee: 10, skill: 0.15, mood: 8, buzz: 0.5, below: 0.6, yesKid: 0.75, yes: 0.45 }, // party pays $10; each bowler +0.15 skill; only parties averaging under 0.6
    members: { stars: 2, dues: 3.5, join: 0.12, happy: 70, perLane: 10, every: 4, churn: 0.03, churnLow: 0.12, low: 50, visit: 0.7 }, // dues a member a day; each member visits about every 4 days
    after: { stars: 3, pay: 150, perStar: 40, litter: 12, damage: 0.2, bill: 150, slot: 1 }, // renters set up from 9 PM: no evening booking can use the Party Room
    ads: { stars: 1, perGame: 0.75, mood: 2, league: 5, grumble: 0.15 },
  };
  const ern = (s) => s.earn || {};          // read without creating
  const earnS = (s) => s.earn || (s.earn = {});
  // can the player switch this one on? { ok, reason }
  function earnStatus(s, key) {
    const E = EARN[key];
    if (key === 'members') { if (s.stars < E.stars) return { ok: false, reason: 'Memberships open at ' + E.stars + ' stars.' }; if (!count(s, 'lane')) return { ok: false, reason: 'Build a lane first.' }; return { ok: true }; }
    if (key === 'after') { if (s.stars < E.stars) return { ok: false, reason: 'Opens at ' + E.stars + ' stars.' }; if (!count(s, 'party')) return { ok: false, reason: 'Build a Party Room first.' };
      const c = ((s.contracts && s.contracts.booked) || []).find(q => q.slot === E.slot && q.reqs.some(r => r.k === 'obj' && r.type === 'party')); if (c) return { ok: false, reason: 'Day ' + c.day + ' has an evening booking in the Party Room. After that one.' }; return { ok: true }; }
    if (key === 'ads') { if (s.stars < E.stars) return { ok: false, reason: 'Opens at ' + E.stars + ' star.' }; if (!count(s, 'scoreboard')) return { ok: false, reason: 'Build a Scoreboard first.' }; return { ok: true }; }
    return { ok: false, reason: 'Unknown.' };
  }
  function setEarn(s, key, on) {
    if (!EARN[key] || key === 'lounge' || key === 'lesson') return { ok: false, reason: 'Unknown.' };
    on = !!on; if (on) { const st = earnStatus(s, key); if (!st.ok) return st; }
    const E = earnS(s); if (!!E[key] === on) return { ok: true };
    E[key] = on;
    if (key === 'members') { if (on) E.mem = E.mem || { n: 0, quota: 0, joined: 0, left: 0, visits: 0 }; else if (E.mem) { E.mem.left += E.mem.n; E.mem.n = 0; E.mem.quota = 0; } }
    return { ok: true };
  }
  const earnOn = (s, key) => !!ern(s)[key];
  // ---- the Lounge
  function loungeOpen(s, o) { return !o.broken && !o.closed && s.dayTime >= EARN.lounge.from && s.staff.some(q => q.type === 'bartender' && !q.off); }
  function loungeAfter(s, g, o) {
    const L = EARN.lounge; s.cash -= L.cogs; s.stats.dayProfit -= L.cogs;
    if (fzHash(s, 'lounge', g.id + ':' + o.uses) < L.litter && s.litter.length < 70) { const a = accessOf(o); s.litter.push({ x: clamp(a.x + (fzHash(s, 'lx', g.id) - 0.5) * 3, 1, W - 1), y: clamp(a.y + fzHash(s, 'ly', g.id) * 1.5, 1, H - 1) }); }
  }
  // ---- the Bowling Coach: a lesson for a beginner party as its game starts
  function lessonFor(s, o, g) {
    if (!s.staff.length || !s.staff.some(q => q.type === 'coach')) return null;
    if (g.contract || g.tourney || g.lesson || g.kind === 'league' || g.kind === 'vip') return null;
    const E = EARN.lesson, coach = s.staff.find(q => q.type === 'coach' && !q.off && !q.lesson && !q.job && !(q.sulkT > 0)); if (!coach) return null;
    const party = [g].concat(o.queue.map(id => s.guests.find(x => x.id === id)).filter(q => q && q.state === 'queue' && q.target === o.id && sameParty(q, g)));
    if (party.reduce((a, q) => a + q.skill, 0) / party.length >= E.below || g.wallet < E.fee) return null;
    const kids = party.some(q => q.kind === 'kid'), yes = (kids ? E.yesKid : E.yes) + 0.04 * ((coach.skill || 1) - 1);
    if (fzHash(s, 'lesson', g.id) >= yes) { g.lesson = -1; return null; } // asked once a visit; they said no thanks
    g.wallet -= E.fee; g.spent += E.fee; s.cash += E.fee; s.totalEarned += E.fee; s.stats.dayProfit += E.fee; tally(s, 'lessons', E.fee);
    for (const q of party) { q.lesson = 1; q.skill = clamp(q.skill + E.skill, 0, 1); q.mood = clamp(q.mood + E.mood, 0, 100); }
    coach.lesson = o.id; coach.path = []; bumpBuzz(s, E.buzz); s.stats.lessons = (s.stats.lessons || 0) + 1;
    think(g, kids ? 'A bowling lesson! Coach says bend your knees!' : 'A lesson with the coach!', 3);
    emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h, amount: E.fee });
    return { coach };
  }
  // ---- Scoreboard ads: paid per bowler a game, and each bowler likes the game a little less
  function laneAds(s, o, players) {
    const E = EARN.ads; if (!count(s, 'scoreboard')) return; let amt = 0;
    for (const p of players) { const q = s.guests.find(x => x.id === p.guest); if (!q || q.contract || q.tourney) continue; amt += E.perGame; q.mood = clamp(q.mood - (q.kind === 'league' ? E.league : E.mood), 0, 100); if (fzHash(s, 'ad', q.id + ':' + s.stats.lanesPlayed) < E.grumble) think(q, q.kind === 'league' ? 'Ads? During league night?' : 'Ads between frames...', 2); }
    if (!amt) return; s.cash += amt; s.totalEarned += amt; s.stats.dayProfit += amt; tally(s, 'ads', amt);
  }
  // ---- Memberships
  function memberCap(s) { return count(s, 'lane') * EARN.members.perLane; }
  function memberJoin(s, g, sat) {
    const E = EARN.members, M = earnS(s).mem; if (!M || g.contract || g.tourney || g.member || g.marge || g.crewOf || (g.kind !== 'normal' && g.kind !== 'teen')) return;
    if (sat < E.happy || M.n >= memberCap(s) || fzHash(s, 'join', g.id) >= E.join) return;
    M.n++; M.joined++; think(g, 'Signed up as a member!', 2);
  }
  // a walk-in party at the desk is a members' visit while today's member visits last (n / every a day)
  function memberVisit(s, e, ms, lanes) {
    const M = ern(s).mem; if (!M || !M.quota || !lanes.length || e.booked) return false;
    if (ms.some(g => g.contract || g.tourney || g.kind === 'vip' || g.kind === 'league') || M.quota < ms.length * 0.5 || fzHash(s, 'mv', e.id + ':' + s.day) >= EARN.members.visit) return false;
    M.quota = Math.max(0, M.quota - ms.length); M.visits++; return true;
  }
  function earnMorning(s) {
    const M = ern(s).mem, E = EARN.members;
    if (M && ern(s).members) {
      const ex = M.n * (s.rating < E.low ? E.churnLow : E.churn), churn = Math.floor(ex) + (fzHash(s, 'churn', s.day) < ex - Math.floor(ex) ? 1 : 0); // members drift away (faster when the rating sags)
      if (churn > 0) { M.n = Math.max(0, M.n - churn); M.left += churn; }
      M.n = Math.min(M.n, memberCap(s));
      const dues = Math.round(M.n * E.dues);
      if (dues > 0) { s.cash += dues; s.totalEarned += dues; s.stats.dayProfit += dues; tally(s, 'members', dues); }
      M.quota = M.n / E.every; M.today = dues; M.churned = churn;
    }
    const A = ern(s).mess; // the morning after a rental: the Party Room's mess
    if (A && A.day === s.day) {
      const o = s.objects.find(q => q.id === A.room);
      if (o) for (let i = 0; i < EARN.after.litter && s.litter.length < 70; i++) s.litter.push({ x: clamp(o.x + fzHash(s, 'mx', s.day + ':' + i) * (o.w + 2) - 1, 1, W - 1), y: clamp(o.y + o.h + fzHash(s, 'my', s.day + ':' + i) * 2, 1, H - 1), big: i < 3 });
      if (A.bill) { s.cash -= A.bill; s.stats.dayProfit -= A.bill; emit(s, { type: 'toast', text: '\u{1F319} Last night\'s renters broke a table in the Party Room. Repairs: $' + A.bill + '.' }); }
      delete earnS(s).mess;
    }
  }
  // ---- the Party Room after hours: paid tonight, a mess (and maybe a bill) tomorrow morning
  function afterHours(s) {
    const E = EARN.after, room = s.objects.find(o => o.type === 'party' && !o.broken && !o.closed); if (!room) return;
    const pay = E.pay + E.perStar * Math.max(0, s.stars - E.stars);
    s.cash += pay; s.totalEarned += pay; s.stats.dayProfit += pay; tally(s, 'afterhours', pay);
    const X = earnS(s); X.mess = { day: s.day + 1, room: room.id, bill: fzHash(s, 'dmg', s.day) < E.damage ? E.bill : 0 }; X.nights = (X.nights || 0) + 1;
  }
  // what the inspector and the report show about each earner
  function earnInfo(s) {
    const X = ern(s), M = X.mem || { n: 0, quota: 0, joined: 0, left: 0, visits: 0 };
    return { members: { on: !!X.members, n: M.n, cap: memberCap(s), joined: M.joined, left: M.left, visits: M.visits, dues: Math.round(M.n * EARN.members.dues), status: earnStatus(s, 'members') },
      after: { on: !!X.after, pay: EARN.after.pay + EARN.after.perStar * Math.max(0, s.stars - EARN.after.stars), nights: X.nights || 0, status: earnStatus(s, 'after') },
      ads: { on: !!X.ads, status: earnStatus(s, 'ads') }, lessons: (s.stats && s.stats.lessons) || 0 };
  }

  // ------------------------------------------------------------------ Fun zone (Dec 9 2026)
  // Andy (Dec 9, 12:43): "can we add other fun things like laser tag course (that you design in a big space, but shows up
  // in a small room on the side; also a pool table (that you can play on); a skating rink; and lastly a mini golf or
  // long-drive course?" The attractions keep their ids ('laser', 'minigolf', 'rink'); what is new lives on the object:
  //   o.course  laser tag: { w, h, cells, theme } (the arena behind the door); mini golf: { holes: [{ cells }] }
  //   o.lv      upgrades: the laser arena's size, the number of golf holes, the pool table's felt, the drive bays' screens
  // An object with no o.course plays the starter course and an object with no o.lv is level 0, and both give exactly the
  // old numbers (every multiplier is 1), so old saves, campaign maps that pre-build these and the golden replays are
  // unchanged until the player designs, upgrades or hires something new. New chance (falls, a guest's drive) comes from a
  // hash of the state, never from s.rngState, so it does not move anything else. Every number here is FLAG for Andy.
  const LASER = {
    sizes: [[16, 10], [20, 12], [24, 14]], grow: [0, 1800, 3600], // the arena behind the door, by upgrade (the room on the floor stays 6x5)
    pieces: { // block: players cannot walk through it; sight: it blocks a laser; low: cover you duck behind
      W: { name: 'Wall', icon: '\u{1F9F1}', cost: 20, block: 1, sight: 1 },
      R: { name: 'Ramp / level', icon: '\u{1F53C}', cost: 80, level: 1 },
      B: { name: 'Barrels', icon: '\u{1F6E2}\u{FE0F}', cost: 15, block: 1, sight: 1, low: 1 },
      P: { name: 'Glow pillar', icon: '\u{1F4A1}', cost: 45, block: 1, sight: 1, glow: 1 },
      F: { name: 'Fog machine', icon: '\u{1F32B}\u{FE0F}', cost: 180, block: 1, fog: 1 },
      L: { name: 'Black light', icon: '\u{1F7E3}', cost: 120, light: 1 },
      b: { name: 'Blue base', icon: '\u{1F535}', cost: 0, base: 'blue' },
      r: { name: 'Red base', icon: '\u{1F534}', cost: 0, base: 'red' },
    },
    themes: { space: { name: 'Space station', col: '#1a1f4d' }, jungle: { name: 'Jungle temple', col: '#1d3b22' }, neon: { name: 'Neon city', col: '#2a0f3d' } },
    themeCost: 300, refund: 0.5, // a piece taken out gives back half its price
  };
  const GOLF = {
    hw: 12, hh: 7, holes: [3, 6, 9], grow: [0, 1500, 3000], // each hole is a 12x7 green; upgrades add holes
    pieces: {
      W: { name: 'Rock wall', icon: '\u{1FAA8}', cost: 10, block: 1 },
      '~': { name: 'Water', icon: '\u{1F30A}', cost: 40, water: 1 },
      s: { name: 'Sand trap', icon: '\u{1F3D6}\u{FE0F}', cost: 20, sand: 1 },
      R: { name: 'Ramp', icon: '\u{1F53C}', cost: 60, ramp: 1, fun: 1 },
      M: { name: 'Windmill', icon: '\u{1F3A1}', cost: 250, mill: 1, fun: 1 },
      B: { name: 'Bridge', icon: '\u{1F309}', cost: 80, bridge: 1, fun: 1 },
      T: { name: 'Tee', icon: '\u{1F7E2}', cost: 0, tee: 1 },
      C: { name: 'Cup', icon: '\u{26F3}', cost: 0, cup: 1 },
    },
    refund: 0.5,
  };
  const POOLT = { grow: [0, 500, 1100], names: ['Bar table', 'Club felt', 'Tournament table'], mult: [1, 1.15, 1.3], tip: 15, rating: 1, buzz: 3 };
  const DRIVE = { grow: [0, 900, 1800], names: ['Nets and mats', 'Ball-tracer screens', 'Heated bays'], mult: [1, 1.15, 1.3], board: 5, recordBuzz: 2 };
  const RINK = { fee: 2, near: 9, fall: 0.05, worn: 0.15, limbo: 0.05, guard: 1, hurt: 4, evLen: 14, evFun: 1.25, evBuzz: 4, djFun: 1.1, music: { disco: { name: 'Disco', kind: 'kid' }, '80s': { name: '80s night', kind: 'normal' }, pop: { name: 'Pop hits', kind: 'teen' } } };
  const FZ_TYPES = { laser: 1, minigolf: 1, pool: 1, drive: 1, rink: 1 };
  // a number in [0, 1) from the state and two keys, without touching s.rngState (Fun zone chance: falls, guest drives)
  function fzHash(s, a, b) { return strHash(((s.seed | 0) >>> 0) + ':' + a + ':' + b); }

  // ---- laser tag: the course
  function lzCells(w, h, fill) { return new Array(w * h + 1).join(fill || '.'); }
  function laserDefault(lv) { // the starter course: a fair little arena with room to improve (FLAG: the layout)
    lv = clamp(lv | 0, 0, 2); const [w, h] = LASER.sizes[lv], c = lzCells(w, h).split(''), put = (x, y, k) => { if (x >= 0 && y >= 0 && x < w && y < h) c[y * w + x] = k; };
    const my = h >> 1, mx = w >> 1;
    put(1, my, 'b'); put(w - 2, my, 'r');
    for (let y = my - 2; y <= my + 1; y++) { put(mx - 1, y, 'W'); } // a wall in the middle, with a way round each end
    put(4, my - 2, 'B'); put(w - 5, my + 1, 'B'); put(mx + 2, 2, 'P'); put(mx - 4, h - 3, 'B');
    if (lv >= 1) { put(mx - 5, my + 2, 'R'); put(mx + 5, my - 2, 'R'); put(mx, h - 2, 'F'); put(mx + 3, my + 2, 'B'); }
    if (lv >= 2) { put(2, 1, 'P'); put(w - 3, h - 2, 'P'); put(mx + 1, my + 3, 'W'); put(mx + 1, my + 4, 'W'); put(mx - 6, my - 3, 'B'); }
    return { w, h, cells: c.join(''), theme: 'neon' };
  }
  // a strong course (Great, no dead ends) the scripted player builds, and the designer's "Try an idea" button (FLAG)
  const LZ_IDEA = ['.....B....B.....', '..B..P....P..B..', '.W..W..BB..W..W.', '.W.L..........W.', '.b..R.WFFW.R..r.', '.W....W..W....W.', '.W..W..BB..W..W.', '..B..P..L.P..B..', '...W........W...', '.......B........'].join('');
  function laserPreset(lv) {
    lv = clamp(lv | 0, 0, 2); const [w, h] = LASER.sizes[lv], c = lzCells(w, h).split(''), ox = (w - 16) >> 1, oy = (h - 10) >> 1;
    for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) c[(y + oy) * w + x + ox] = LZ_IDEA[y * 16 + x];
    if (lv) for (let y = 1; y < h - 1; y += 3) { c[y * w + 1] = c[y * w + 1] === '.' ? 'B' : c[y * w + 1]; c[y * w + w - 2] = c[y * w + w - 2] === '.' ? 'B' : c[y * w + w - 2]; }
    return { w, h, cells: c.join(''), theme: 'space' };
  }
  // a cheap, decent tidy-up of the starter course (about $400: barrels break the long lines, two pillars and a black light):
  // what the scripted player builds once it can spare the money, and the designer's "Quick fix" (FLAG)
  const LZ_TIDY = [[3, 0, 'B'], [11, 0, 'B'], [7, 1, 'B'], [3, 8, 'B'], [12, 8, 'B'], [5, 9, 'B'], [5, 5, 'B'], [10, 4, 'B'], [1, 2, 'B'], [14, 7, 'B'], [13, 2, 'B'], [10, 6, 'P'], [5, 3, 'P'], [8, 7, 'L']];
  function laserTidy(lv) {
    const d = laserDefault(lv), c = d.cells.split(''), ox = (d.w - 16) >> 1, oy = (d.h - 10) >> 1;
    for (const [x, y, k] of LZ_TIDY) { const i = (y + oy) * d.w + x + ox; if (c[i] === '.') c[i] = k; }
    return { w: d.w, h: d.h, cells: c.join(''), theme: d.theme };
  }
  function okLaser(c) { return !!(c && typeof c === 'object' && Number.isInteger(c.w) && Number.isInteger(c.h) && c.w >= 8 && c.h >= 6 && c.w <= 40 && c.h <= 30 && typeof c.cells === 'string' && c.cells.length === c.w * c.h && /^[.WRBPFLbr]*$/.test(c.cells)); }
  function grid4(w, h, open, from) { // distances over open cells (4 ways) from one cell; -1 = cannot get there
    const d = new Int16Array(w * h).fill(-1); if (from < 0 || !open(from)) return d; const q = [from]; d[from] = 0;
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % w, y = (c / w) | 0;
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (n >= 0 && d[n] < 0 && open(n)) { d[n] = d[c] + 1; q.push(n); } }
    return d;
  }
  const lzMemo = new Map();
  function laserScore(course) {
    if (!okLaser(course)) return { q: 0, grade: 'Poor', words: ['No course yet'], good: [], bad: ['No course yet'], deadEnds: 0, ok: false };
    const key = course.w + 'x' + course.h + ':' + (course.theme || '') + ':' + course.cells; if (lzMemo.has(key)) return lzMemo.get(key);
    const { w, h, cells } = course, P = LASER.pieces, at = (i) => cells[i], blk = (i) => !!(P[at(i)] && P[at(i)].block), sgt = (i) => !!(P[at(i)] && P[at(i)].sight);
    const door = (h - 1) * w + (w >> 1), blue = cells.indexOf('b'), red = cells.indexOf('r'), open = (i) => !blk(i);
    const fromDoor = grid4(w, h, open, door), fromBlue = grid4(w, h, open, blue);
    const reachB = blue >= 0 && fromDoor[blue] >= 0, reachR = red >= 0 && fromDoor[red] >= 0, linked = blue >= 0 && red >= 0 && fromBlue[red] >= 0;
    let walk = 0, covered = 0, dead = 0, n = { W: 0, R: 0, B: 0, P: 0, F: 0, L: 0 }; const deadCells = [];
    for (let i = 0; i < w * h; i++) {
      const k = at(i); if (n[k] !== undefined) n[k]++;
      if (blk(i) || fromDoor[i] < 0) continue; walk++;
      const x = i % w, y = (i / w) | 0; let cov = false, nb = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (blk(j)) cov = true; if (!blk(j) && (dx === 0 || dy === 0)) nb++; }
      if (cov) covered++;
      if (nb <= 1 && i !== door && i !== blue && i !== red) { dead++; deadCells.push(i); }
    }
    const cr = walk ? covered / walk : 0, cover = cr < 0.55 ? cr / 0.55 * 100 : cr <= 0.82 ? 100 : Math.max(0, 100 - (cr - 0.82) * 400);
    let midB = 0, midN = 0; for (let y = Math.floor(h / 4); y < Math.ceil(h * 3 / 4); y++) for (let x = Math.floor(w / 3); x < Math.ceil(w * 2 / 3); x++) { midN++; if (blk(y * w + x)) midB++; }
    const midF = midN ? midB / midN : 0, middle = clamp(midF / 0.1 * 100, 0, 100);
    let run = 0, longest = 0; // the longest straight line a laser can travel (rows and columns)
    for (let y = 0; y < h; y++) { run = 0; for (let x = 0; x < w; x++) { run = sgt(y * w + x) ? 0 : run + 1; longest = Math.max(longest, run); } }
    for (let x = 0; x < w; x++) { run = 0; for (let y = 0; y < h; y++) { run = sgt(y * w + x) ? 0 : run + 1; longest = Math.max(longest, run); } }
    const limit = Math.round(0.5 * Math.max(w, h)), sight = clamp(100 - (longest - limit) * 10, 0, 100);
    let routes = 0, twist = 1, routeN = 0;
    if (linked) { // a second way between the bases: block the first way's inside and look again
      const dB = fromBlue, path = new Set(); let c = red; while (c !== blue) { path.add(c); const x = c % w, y = (c / w) | 0; let nx = -1; for (const m of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (m >= 0 && dB[m] === dB[c] - 1) { nx = m; break; } if (nx < 0) break; c = nx; }
      path.delete(red); const again = grid4(w, h, (i) => open(i) && !path.has(i), blue); routeN = again[red] >= 0 ? 2 : 1; routes = routeN === 2 ? 100 : 35;
      const man = Math.abs(blue % w - red % w) + Math.abs(((blue / w) | 0) - ((red / w) | 0)); twist = man ? dB[red] / man : 1;
    }
    const flow = 0.55 * clamp(100 - dead * 15, 0, 100) + 0.45 * (twist <= 1.6 ? 100 : clamp(100 - (twist - 1.6) * 80, 0, 100));
    const dDB = reachB ? fromDoor[blue] : 99, dDR = reachR ? fromDoor[red] : 99, far = Math.max(dDB, dDR) / Math.max(1, Math.min(dDB, dDR)), balance = far <= 1.5 ? 100 : clamp(100 - (far - 1.5) * 90, 0, 100);
    const atmos = clamp(Math.min(2, n.F) * 20 + Math.min(3, n.L) * 12 + Math.min(4, n.P) * 6 + Math.min(4, n.R) * 7 + (course.theme && course.theme !== 'neon' ? 8 : 0), 0, 100);
    let q = 0.25 * cover + 0.15 * flow + 0.17 * sight + 0.1 * routes + 0.08 * middle + 0.07 * balance + 0.18 * atmos;
    const good = [], bad = [];
    if (blue < 0 || red < 0) bad.push(blue < 0 ? 'No blue base' : 'No red base');
    else if (!reachB || !reachR) bad.push((!reachB ? 'Blue' : 'Red') + ' base can\'t be reached');
    else if (!linked) bad.push('The bases are walled off from each other');
    if (fromDoor.length && blk(door)) bad.push('The door is blocked');
    if (!(reachB && reachR && linked) || blk(door)) q = Math.min(q, 20);
    if (dead >= 2) bad.push(dead + ' dead ends'); else if (dead === 1) bad.push('A dead end');
    if (midF < 0.06) bad.push('Too open in the middle');
    if (sight < 50) bad.push('Long sightlines: easy sniping');
    if (cr < 0.35) bad.push('Not enough cover'); else if (cr > 0.9) bad.push('Too cramped');
    if (far > 1.5 && reachB && reachR) bad.push((dDB > dDR ? 'Blue' : 'Red') + ' base hard to reach');
    if (twist > 2.3) bad.push('A twisty maze');
    if (linked && routeN === 1) bad.push('Only one way between bases');
    if (cover >= 85) good.push('Great cover'); else if (cover >= 65) good.push('Good cover');
    if (flow >= 85 && dead === 0 && cr >= 0.3) good.push('Smooth flow');
    if (routeN === 2 && cr >= 0.3) good.push('Two ways between bases');
    if (sight >= 90) good.push('No easy sniping');
    if (atmos >= 60) good.push(n.F && n.L ? 'Spooky fog and black lights' : 'Great atmosphere'); else if (atmos < 25) bad.push('Plain: add fog, lights or pillars');
    q = Math.round(clamp(q, 0, 100));
    const r = { q, grade: q >= 80 ? 'Great' : q >= 65 ? 'Good' : q >= 45 ? 'OK' : 'Poor', words: q < 55 ? bad.slice(0, 3).concat(good.slice(0, 1)) : good.slice(0, 2).concat(bad.slice(0, 2)), good, bad, ok: q > 20,
      cover: Math.round(cover), flow: Math.round(flow), sight: Math.round(sight), routes: routeN, middle: Math.round(middle), balance: Math.round(balance), atmos: Math.round(atmos), deadEnds: dead, deadCells, longest, reach: { blue: reachB, red: reachR, linked }, door, blue, red, pieces: n };
    if (!r.words.length) r.words = ['A fair arena'];
    if (lzMemo.size > 200) lzMemo.clear(); lzMemo.set(key, r); return r;
  }

  // ---- mini golf: the course
  const golfHole = (rows) => rows.join('');
  function golfDefault(lv) { // three starter holes (the windmill the blurb promised is on hole 3); upgrades add more (FLAG)
    const H = [
      golfHole(['WWWWWWWWWWWW', 'W..........W', 'W.T......C.W', 'W..........W', 'W..ss......W', 'W..........W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W.T..W.....W', 'W....W.....W', 'W....W..~~.W', 'W.......~~.W', 'W.......C..W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W....W.....W', 'W.T..W..C..W', 'W....M.....W', 'W..........W', 'W..s....s..W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W.T........W', 'W.....~~~..W', 'W..R..~B~..W', 'W.....~~~..W', 'W.........CW', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W.....W..C.W', 'W.WWW.W....W', 'W.W...W.WWWW', 'W.W.WWW....W', 'W.T........W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W...ss.....W', 'W.T.ss..M..W', 'W.......WC.W', 'W..~~...W..W', 'W..~~......W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'WC........TW', 'W.WWWWWWWW.W', 'W..R.......W', 'W..........W', 'W...ss.....W', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W.T..~~....W', 'W....BB....W', 'W....~~..M.W', 'W....~~....W', 'W....~~...CW', 'WWWWWWWWWWWW']),
      golfHole(['WWWWWWWWWWWW', 'W.......s..W', 'W.T.R...s..W', 'W....M.....W', 'W.~~...R...W', 'W.~~.....C.W', 'WWWWWWWWWWWW']),
    ];
    return { holes: H.slice(0, GOLF.holes[clamp(lv | 0, 0, 2)]).map(c => ({ cells: c })) };
  }
  function golfPreset(lv) { const all = golfDefault(2).holes, pick3 = [2, 3, 5, 7, 4, 8, 0, 1, 6]; return { holes: pick3.slice(0, GOLF.holes[clamp(lv | 0, 0, 2)]).map(i => ({ cells: all[i].cells })) }; }
  const okHole = (c) => typeof c === 'string' && c.length === GOLF.hw * GOLF.hh && /^[.W~sRMBTC]*$/.test(c);
  function okGolf(c) { return !!(c && typeof c === 'object' && Array.isArray(c.holes) && c.holes.length >= 1 && c.holes.length <= 9 && c.holes.every(hh => hh && okHole(hh.cells))); }
  function golfHoleInfo(cells) {
    const w = GOLF.hw, h = GOLF.hh, P = GOLF.pieces, tee = cells.indexOf('T'), cup = cells.indexOf('C');
    const open = (i) => { const k = cells[i]; return k !== 'W' && k !== '~'; }; // a ball rolls over sand, ramps, the windmill gap and bridges
    if (tee < 0 || cup < 0) return { ok: false, why: tee < 0 ? 'No tee' : 'No cup', par: 0, diff: 0, dist: 0, fun: 0 };
    const d = grid4(w, h, open, tee); if (d[cup] < 0) return { ok: false, why: 'The cup can\'t be reached', par: 0, diff: 0, dist: 0, fun: 0 };
    const path = []; let c = cup, bends = 0, lastDir = -1; while (c !== tee) { path.push(c); const x = c % w, y = (c / w) | 0; let nx = -1, dir = -1;
      const nbs = [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]; for (let k = 0; k < 4; k++) { const m = nbs[k]; if (m >= 0 && d[m] === d[c] - 1) { nx = m; dir = k; break; } } if (nx < 0) break; if (lastDir >= 0 && dir !== lastDir) bends++; lastDir = dir; c = nx; }
    const near = new Set(); for (const p of path) { const x = p % w, y = (p / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) near.add(yy * w + xx); } }
    let haz = 0, mill = 0, fun = 0; for (const i of near) { const k = cells[i]; if (k === '~' || k === 's' || k === 'M') haz++; if (k === 'M') mill = 1; }
    for (const k of cells) if (P[k] && P[k].fun) fun++;
    const dist = d[cup], par = clamp(2 + Math.floor((dist - 1) / 6) + (haz >= 4 || bends >= 4 ? 1 : 0), 2, 5);
    const diff = Math.round(clamp(1 + haz / 3 + mill + bends / 4, 1, 5) * 10) / 10;
    return { ok: true, par, diff, dist, fun, bends, haz, tee, cup };
  }
  const golfMemo = new Map();
  function golfScore(course) {
    if (!okGolf(course)) return { q: 0, grade: 'Poor', words: ['No course yet'], good: [], bad: ['No course yet'], holes: [], par: 0, ok: false };
    const key = course.holes.map(x => x.cells).join('|'); if (golfMemo.has(key)) return golfMemo.get(key);
    const info = course.holes.map(x => golfHoleInfo(x.cells)), playable = info.filter(i => i.ok), n = info.length;
    const kinds = new Set(); for (const x of course.holes) for (const k of x.cells) if ('~sRMB'.includes(k)) kinds.add(k);
    const variety = kinds.size / 5 * 100, funObs = clamp(playable.reduce((a, i) => a + Math.min(3, i.fun), 0) / Math.max(1, n) / 2 * 100, 0, 100);
    const pars = new Set(playable.map(i => i.par)), parSpread = clamp((pars.size - 1) / 2 * 100, 0, 100);
    const avgD = playable.length ? playable.reduce((a, i) => a + i.diff, 0) / playable.length : 0, balance = avgD >= 2 && avgD <= 3.5 ? 100 : clamp(100 - Math.min(Math.abs(avgD - 2), Math.abs(avgD - 3.5)) * 70, 0, 100);
    const same = n - new Set(course.holes.map(x => x.cells)).size, size = clamp(n / 9 * 100, 0, 100);
    let q = 0.25 * variety + 0.22 * funObs + 0.15 * parSpread + 0.2 * balance + 0.18 * size - same * 12;
    const good = [], bad = [];
    info.forEach((i, k) => { if (!i.ok) bad.push('Hole ' + (k + 1) + ': ' + i.why.toLowerCase()); });
    if (playable.length < n) q = Math.min(q, 25);
    if (same) bad.push(same === 1 ? 'Two holes are the same' : same + ' holes are copies');
    if (variety >= 80) good.push('Lots of variety'); else if (variety < 40) bad.push('Every hole looks alike: add water, sand, ramps');
    if (funObs >= 70) good.push('Fun obstacles'); else if (funObs < 30) bad.push('Needs windmills, bridges or ramps');
    if (pars.size >= 3) good.push('Pars from ' + Math.min(...pars) + ' to ' + Math.max(...pars));
    if (avgD > 3.5) bad.push('Too hard for families'); else if (avgD < 2 && playable.length) bad.push('A bit too easy');
    else if (playable.length) good.push('Just the right challenge');
    q = Math.round(clamp(q, 0, 100));
    const r = { q, grade: q >= 80 ? 'Great' : q >= 65 ? 'Good' : q >= 45 ? 'OK' : 'Poor', words: good.slice(0, 2).concat(bad.slice(0, 2)), good, bad, ok: playable.length === n, holes: info, par: playable.reduce((a, i) => a + i.par, 0), avgDiff: Math.round(avgD * 10) / 10, variety: Math.round(variety) };
    if (!r.words.length) r.words = ['A fair little course'];
    if (golfMemo.size > 200) golfMemo.clear(); golfMemo.set(key, r); return r;
  }
  const LZ_REF = laserScore(laserDefault(0)).q, GOLF_REF = golfScore(golfDefault(0)).q; // the starter courses play exactly as before (multiplier 1)
  function courseOf(o) { if (!o) return null; if (o.type === 'laser') return okLaser(o.course) ? o.course : laserDefault(o.lv); if (o.type === 'minigolf') return okGolf(o.course) ? o.course : golfDefault(o.lv); return null; }
  function courseScore(o) { const c = courseOf(o); return !c ? null : o.type === 'laser' ? laserScore(c) : golfScore(c); }
  // how much better (or worse) than the old attraction this one plays: 1 for an untouched one (FLAG: the slopes)
  function courseMult(type, q, lv) { return clamp(1 + (q - (type === 'laser' ? LZ_REF : GOLF_REF)) * 0.01 + 0.04 * (lv | 0), 0.6, 1.5); } // +1% fun per point over the starter course, +4% a size up
  function fzMultO(o) {
    if (!o || !FZ_TYPES[o.type]) return 1;
    if (o.type === 'laser' || o.type === 'minigolf') { if (!o.course && !o.lv) return 1; return courseMult(o.type, courseScore(o).q, o.lv); }
    if (o.type === 'pool') return POOLT.mult[clamp(o.lv | 0, 0, 2)];
    if (o.type === 'drive') return DRIVE.mult[clamp(o.lv | 0, 0, 2)];
    return 1;
  }
  function fzMult(s, o) { // the whole multiplier on fun: the course or upgrade, plus the rink's DJ and events
    let m = fzMultO(o);
    if (o && o.type === 'rink' && s) { if (djNear(s, o)) m *= RINK.djFun; if (s.rinkEv && s.rinkEv.id === o.id && s.time < s.rinkEv.until) m *= RINK.evFun; }
    return m;
  }
  const fzDur = (o) => { const m = fzMultO(o); return m === 1 ? 1 : 0.8 + 0.2 * m; }; // a better course: longer sessions
  const fzRepeat = (o) => fzMultO(o); // ...and people want to go round again
  function nearObj(s, o, type, r) { for (const q of s.objects) if (q.type === type && Math.abs(q.x + q.w / 2 - (o.x + o.w / 2)) + Math.abs(q.y + q.h / 2 - (o.y + o.h / 2)) <= r) return q; return null; }
  const djNear = (s, o) => count(s, 'djbooth') ? nearObj(s, o, 'djbooth', RINK.near) : null;
  const skatesNear = (s, o) => count(s, 'skaterental') ? nearObj(s, o, 'skaterental', RINK.near) : null;
  function fzPref(s, g, o) { // the DJ's music draws its crowd (disco: kids, 80s: grown-ups, pop: teens)
    if (o.type === 'theater') return filmPref(s, g, o); // what is on, and who it is for
    if (o.type !== 'rink' || !count(s, 'djbooth')) return 0; const dj = djNear(s, o); if (!dj) return 0; const M = RINK.music[dj.music || 'disco'];
    return M && M.kind === g.kind ? 8 : 0;
  }
  function courseCost(type, from, to) { // what changing the course costs: new pieces at full price, pieces taken out give half back
    const P = type === 'laser' ? LASER.pieces : GOLF.pieces, fr = type === 'laser' ? LASER.refund : GOLF.refund, tally = (str) => { const n = {}; for (const k of str) if (P[k]) n[k] = (n[k] || 0) + 1; return n; };
    const a = tally(type === 'laser' ? from.cells : from.holes.map(x => x.cells).join('')), b = tally(type === 'laser' ? to.cells : to.holes.map(x => x.cells).join(''));
    let cost = 0; for (const k of Object.keys(P)) { const d = (b[k] || 0) - (a[k] || 0); cost += d > 0 ? d * P[k].cost : d * P[k].cost * fr; }
    if (type === 'laser' && (to.theme || 'neon') !== (from.theme || 'neon')) cost += LASER.themeCost;
    return Math.round(cost);
  }
  // Save a course from the designer: it is checked, priced and paid for. Returns { ok, cost, score }.
  function setCourse(s, id, course) {
    const o = s.objects.find(q => q.id === id); if (!o || (o.type !== 'laser' && o.type !== 'minigolf')) return { ok: false, reason: 'Only laser tag and mini golf have a course.' };
    course = JSON.parse(JSON.stringify(course || null));
    if (o.type === 'laser') { const [w, h] = LASER.sizes[clamp(o.lv | 0, 0, 2)]; if (!okLaser(course) || course.w !== w || course.h !== h) return { ok: false, reason: 'That course does not fit this arena.' }; if (!LASER.themes[course.theme]) course.theme = 'neon'; }
    else { if (!okGolf(course) || course.holes.length > GOLF.holes[clamp(o.lv | 0, 0, 2)]) return { ok: false, reason: 'Too many holes for this course: upgrade it first.' }; course = { holes: course.holes.map(x => ({ cells: x.cells })) }; }
    const cost = courseCost(o.type, courseOf(o), course);
    if (cost > 0 && s.cash < cost) return { ok: false, reason: 'Need ' + '$' + cost + ' for the new pieces.' };
    const before = courseScore(o).q;
    s.cash -= cost; s.stats.dayProfit -= Math.max(0, cost); o.course = course; o.nov = Math.max(o.nov === undefined ? 100 : o.nov, 90);
    const sc = courseScore(o); if (sc.q >= before + 10) bumpBuzz(s, 6, 'A new ' + (o.type === 'laser' ? 'laser tag course' : 'mini golf course'));
    emit(s, { type: 'fz', k: 'course', id: o.id, t: o.type, q: sc.q, grade: sc.grade, before, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    emit(s, { type: 'sfx', name: 'build' }); if (cost) emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h / 2, amount: -cost });
    return { ok: true, cost, score: sc };
  }
  const UPGRADES = { laser: { grow: LASER.grow, names: ['Small arena', 'Big arena', 'Huge arena'] }, minigolf: { grow: GOLF.grow, names: ['3 holes', '6 holes', '9 holes'] }, pool: { grow: POOLT.grow, names: POOLT.names }, drive: { grow: DRIVE.grow, names: DRIVE.names } };
  function upgradeInfo(s, o) { const U = o && UPGRADES[o.type]; if (!U) return null; const lv = clamp(o.lv | 0, 0, 2); return { lv, name: U.names[lv], next: lv < 2 ? U.names[lv + 1] : null, cost: lv < 2 ? Math.round(U.grow[lv + 1] * ((s.mods && s.mods.cost) || 1) / 5) * 5 : 0 }; }
  function upgrade(s, id) {
    const o = s.objects.find(q => q.id === id), U = upgradeInfo(s, o); if (!U) return { ok: false, reason: 'Nothing to upgrade.' };
    if (!U.next) return { ok: false, reason: 'Already the best.' }; if (s.cash < U.cost) return { ok: false, reason: 'Need $' + U.cost + '.' };
    const old = o.type === 'laser' ? courseOf(o) : null;
    s.cash -= U.cost; s.stats.dayProfit -= U.cost; o.lv = U.lv + 1; o.paid = (o.paid || 0) + U.cost;
    if (o.type === 'laser') { // a bigger arena: the course you built stays, centred, with the new space round it
      const [w, h] = LASER.sizes[o.lv], c = lzCells(w, h).split(''), ox = Math.floor((w - old.w) / 2), oy = Math.floor((h - old.h) / 2);
      if (o.course) { for (let y = 0; y < old.h; y++) for (let x = 0; x < old.w; x++) c[(y + oy) * w + x + ox] = old.cells[y * old.w + x]; o.course = { w, h, cells: c.join(''), theme: old.theme || 'neon' }; }
    }
    if (o.type === 'minigolf' && o.course) { const more = golfDefault(o.lv).holes; o.course = { holes: o.course.holes.concat(more.slice(o.course.holes.length)) }; }
    bumpBuzz(s, 5, U.next); emit(s, { type: 'fz', k: 'upgrade', id: o.id, t: o.type, name: U.next, x: o.x + o.w / 2, y: o.y + o.h / 2 }); emit(s, { type: 'sfx', name: 'build' });
    return { ok: true, cost: U.cost };
  }

  // ---- the roller rink: DJ, events, rental skates, falls and the rink guard
  const fzDay = (s) => { if (!s.fz || s.fz.day !== s.day) s.fz = Object.assign({ day: s.day, falls: 0, helped: 0, pool: 0, ev: {}, drive: 0 }, s.fz && s.fz.keep ? { keep: s.fz.keep } : {}); return s.fz; };
  function setMusic(s, id, theme) { const o = s.objects.find(q => q.id === id && q.type === 'djbooth'); if (!o || !RINK.music[theme]) return { ok: false, reason: 'Pick disco, 80s or pop.' }; o.music = theme; return { ok: true }; }
  function rinkEventStatus(s, id, kind) {
    const o = s.objects.find(q => q.id === id && q.type === 'rink'); if (!o) return { ok: false, reason: 'No rink.' };
    if (kind !== 'couples' && kind !== 'limbo') return { ok: false, reason: 'Unknown event.' };
    if (!djNear(s, o)) return { ok: false, reason: 'Build a DJ Booth by the rink to call it.' };
    if (kind === 'limbo' && !dutyStaff(s, 'rinkguard').length) return { ok: false, reason: 'Limbo needs a Rink Guard on shift to hold the bar.' };
    if (o.broken || o.closed) return { ok: false, reason: 'The rink is out of order.' };
    if (s.rinkEv && s.time < s.rinkEv.until) return { ok: false, reason: 'Something is on already.' };
    if (fzDay(s).ev[kind]) return { ok: false, reason: 'Once a day: tomorrow again.' };
    return { ok: true };
  }
  function rinkEvent(s, id, kind) {
    const st = rinkEventStatus(s, id, kind); if (!st.ok) return st; const o = s.objects.find(q => q.id === id);
    s.rinkEv = { id, kind, until: s.time + RINK.evLen, t0: s.time }; fzDay(s).ev[kind] = 1; bumpBuzz(s, RINK.evBuzz, kind === 'couples' ? 'Couples Skate' : 'The limbo contest');
    for (const g of s.guests) if (g.target === id && g.state === 'using') { g.mood = clamp(g.mood + 5, 0, 100); think(g, kind === 'couples' ? 'Couples skate!' : 'How low can you go?', 3); }
    emit(s, { type: 'fz', k: 'rink', ev: kind, id, x: o.x + o.w / 2, y: o.y + o.h / 2 }); pa(s, kind === 'couples' ? 'Couples Skate! Grab a partner, grab a hand, try not to grab the rail.' : 'Limbo time on the rink! How low can you go? (Not lower than the Rink Guard, please.)');
    return { ok: true };
  }
  function rinkFall(s, g, o) { // a skater goes down: the Rink Guard helps them up, or they limp off grumbling (hash chance, no dice)
    const F = fzDay(s), lim = s.rinkEv && s.rinkEv.id === o.id && s.rinkEv.kind === 'limbo' && s.time < s.rinkEv.until;
    const p = RINK.fall + Math.max(0, 50 - o.cond) / 50 * RINK.worn + (lim ? RINK.limbo : 0) - (skatesNear(s, o) ? 0.02 : 0);
    if (fzHash(s, 'fall' + o.id, o.uses + ':' + g.id) >= p) return;
    const guard = dutyStaff(s, 'rinkguard')[0]; F.falls++; o.falls = (o.falls || 0) + 1;
    if (guard) { F.helped++; g.mood = clamp(g.mood - RINK.guard, 0, 100); think(g, 'Whoops! The guard helped me up.', 3); addXp(s, guard, 3); }
    else { g.mood = clamp(g.mood - RINK.hurt, 0, 100); flag(g, 'fell'); think(g, o.cond < 50 ? 'Ow! This floor is a mess!' : 'Ow! I fell!', 3); }
    emit(s, { type: 'fz', k: 'fall', id: o.id, helped: !!guard, x: o.x + o.w / 2, y: o.y + o.h / 2 });
  }

  // ---- pool: the rack you play (src/funzone.js runs the table; the sim only hands out the prize, once a day)
  // who you play when you pick "a guest": someone at the table, else the nearest guest in the building who can stay a while
  function poolOpponent(s, id) {
    const o = s.objects.find(q => q.id === id && q.type === 'pool'); if (!o) return null; const a = accessOf(o);
    const ok = (g) => g && !g.gone && g.delay <= 0 && !g.exiting && g.state !== 'leaving' && g.state !== 'deskwait' && !g.contract && !g.tourney && !g.marge && !g.crewOf && g.kind !== 'vip' && g.kind !== 'kid';
    let g = o.users.map(x => s.guests.find(q => q.id === x)).find(ok);
    if (!g) g = s.guests.filter(ok).sort((p, q) => (Math.abs(p.x - a.x) + Math.abs(p.y - a.y)) - (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) || p.id - q.id)[0];
    return g ? { id: g.id, name: g.name, party: g.group ? s.guests.filter(q => q.group === g.group && !q.gone).length : 1, comped: !!(s.fz && s.fz.day === s.day && (s.fz.comps || {})[partyKey(g)]) } : null;
  }
  // Andy (Dec 9, 14:05): "lets say if they beat me, they get a free game of bowling?" The guest's party gets one comped lane
  // game: a lane booking at the next free time (now, if a lane is free) that they do not pay for. One per party a day; the
  // house never collects (the house is the alley).
  function poolComp(s, gid, tableId) {
    const g = s.guests.find(q => q.id === gid && !q.gone); if (!g) return { ok: false, reason: 'They have gone home.' };
    const F = fzDay(s), key = partyKey(g), party = g.group ? s.guests.filter(q => q.group === g.group && !q.gone) : [g]; F.comps = F.comps || {};
    if (F.comps[key]) { for (const q of party) think(q, q === g ? 'Rematch! Rematch!' : 'Again?!', 3); g.mood = clamp(g.mood + 2, 0, 100); return { ok: true, comped: false, rematch: true, text: g.name.split(' ')[0] + ' wins again! (They already have their free game today.)' }; }
    F.comps[key] = 1; F.comped = (F.comped || 0) + 1;
    for (const q of party) { q.mood = clamp(q.mood + 8, 0, 100); q.stay += 15; flag(q, 'compwin'); think(q, q === g ? 'Won a free game!' : 'Free bowling!', 3); }
    s.rating = clamp(s.rating + 0.5, 0, 100); bumpBuzz(s, 1); // a happy party tells its friends: a few more come back
    const n = party.length, slot = s.objects.some(q => q.type === 'lane') ? findLaneSlot(s, n, { key }) : null, lane = slot && s.objects.find(q => q.id === slot.lane);
    let text = g.name.split(' ')[0] + "'s party won a free game of bowling";
    if (lane) {
      for (const q of party) { if (q.lbook) { const ob = lbById(s, q.lbook); if (ob && ob.state === 'wait') ob.state = 'gone'; } }
      const b = makeBooking(s, lane.id, slot.from, slot.to, n, 'comp', key, g.name.split(' ')[0] + "'s party (free game)", g.hue);
      for (const q of party) { q.lbook = b.id; q.prepaid = lane.id; q.comp = 1; q.laneAssigned = lane.id; q.away = false; q.stay = Math.max(q.stay, q.age + Math.max(0, slot.from - s.dayTime) + 30); } // they stay for their free game
      F.compValue = (F.compValue || 0) + lane.price * n; text += slot.from <= s.dayTime + 0.5 ? ': they head to ' + objLabel(s, lane) + ' now.' : ' at ' + clockHM(slot.from) + ' on ' + objLabel(s, lane) + '.';
    } else text += ', but every lane is full tonight: they will be back for it.';
    const o = s.objects.find(q => q.id === tableId);
    emit(s, { type: 'fz', k: 'comp', gid: g.id, name: g.name, lane: lane ? lane.id : 0, at: slot ? slot.from : 0, x: o ? o.x + o.w / 2 : g.x, y: o ? o.y : g.y });
    return { ok: true, comped: true, lane: lane ? lane.id : 0, from: slot ? slot.from : null, text };
  }
  function poolPrize(s, id, result, vs, gid) {
    const o = s.objects.find(q => q.id === id && q.type === 'pool'); if (!o) return { ok: false, reason: 'No pool table.' };
    const F = fzDay(s), won = result === 'win';
    if (!won) { if (vs !== 'guest' || !gid) return { ok: true, prize: null, text: vs === 'house' ? 'The house wins. (No harm done: the house is you.)' : 'Good game! Rack them again any time.' };
      const c = poolComp(s, gid, id); return { ok: true, prize: null, comp: c, text: c.ok ? c.text : 'Good game! Rack them again any time.' }; }
    if (F.pool) return { ok: true, prize: null, text: 'You won! (The prize is once a day: this one is for the glory.)' };
    F.pool = 1; let text;
    if (vs === 'guest') { s.cash += POOLT.tip; s.totalEarned += POOLT.tip; s.stats.dayProfit += POOLT.tip; tally(s, 'other', POOLT.tip); s.rating = clamp(s.rating + POOLT.rating, 0, 100); bumpBuzz(s, POOLT.buzz); text = 'You beat the guest! They tipped $' + POOLT.tip + ' and told their friends (rating +' + POOLT.rating + ').'; }
    else { bumpBuzz(s, 2); text = 'You beat the house! Word gets round (buzz +2).'; }
    emit(s, { type: 'fz', k: 'pool', id, vs, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    return { ok: true, prize: vs === 'guest' ? 'tip' : 'buzz', text };
  }

  // ---- long-drive bays: every drive of the day on the board, the longest at the top
  function driveBoard(s) { const D = s.drives; return D && D.day === s.day ? D.top : []; }
  function recordDrive(s, name, yards, you, id) {
    yards = Math.round(clamp(+yards || 0, 0, 450)); const D = s.drives && s.drives.day === s.day ? s.drives : (s.drives = { day: s.day, top: [], best: (s.drives && s.drives.best) || null });
    const was = D.top.length ? D.top[0].yards : 0, rec = { name: String(name || 'Guest').slice(0, 24), yards }; if (you) rec.you = 1;
    D.top.push(rec); D.top.sort((a, b) => b.yards - a.yards); D.top.length = Math.min(D.top.length, DRIVE.board);
    let record = false; if (!D.best || yards > D.best.yards) { D.best = { name: rec.name, yards, day: s.day }; record = true; }
    const lead = yards > was && D.top[0] === rec;
    if (you && lead && !fzDay(s).drive) { fzDay(s).drive = 1; bumpBuzz(s, DRIVE.recordBuzz); }
    const o = you && s.objects.find(q => q.id === id); if (o) emit(s, { type: 'fz', k: 'drive', id, yards, lead, record, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    return { ok: true, lead, record, place: D.top.indexOf(rec) + 1 };
  }
  function guestDrive(s, g, o) { const lv = clamp(o.lv | 0, 0, 2), r = fzHash(s, 'drive' + o.id, o.uses + ':' + g.id); return Math.round(130 + 175 * g.skill + 55 * r + 8 * lv - (g.kind === 'teen' ? 10 : 0)); }
  // what a fun-zone attraction adds when a guest finishes it (endUse)
  function fzEndUse(s, g, o) {
    if (o.type === 'rink') rinkFall(s, g, o);
    else if (o.type === 'drive') { const y = guestDrive(s, g, o), r = recordDrive(s, g.name, y); if (r.lead && y >= 260) think(g, y + ' yards! Top of the board!', 3); else think(g, y + ' yards!', 2); }
    else if ((o.type === 'laser' || o.type === 'minigolf') && o.course) {
      const sc = courseScore(o);
      if (sc.q >= 75) { flag(g, o.type === 'laser' ? 'lasergood' : 'golfgood'); g.stay += 10; }
      if (o.type === 'laser' && sc.deadEnds >= 3 && fzHash(s, 'dead' + o.id, o.uses) < 0.5) { flag(g, 'deadend'); g.mood -= 3; think(g, 'We got stuck in a dead end!', 3); }
      if (o.type === 'laser' && !sc.ok) { flag(g, 'deadend'); g.mood -= 5; think(g, 'We couldn\'t even find the base!', 3); }
    }
  }
  // the day's fun-zone line for the closing report
  function fzReport(s, day) { // day: the day the closing report is about (the clock has already moved on to the next)
    day = day || s.day; const out = [], F = s.fz && s.fz.day === day ? s.fz : null, D = s.drives && s.drives.day === day ? s.drives.top : [];
    const C = s.cinema, CT = C ? (C.today && C.today.day === day ? C.today : C.yday && C.yday.day === day ? C.yday : null) : null;
    if (CT && CT.sold) { const top = Object.entries(CT.films || {}).sort((a, b) => b[1] - a[1])[0]; out.push({ icon: '\u{1F3AC}', text: 'Movies: ' + CT.sold + ' tickets, ' + CT.snacks + ' popcorns' + (top ? '; most seen: ' + FILM[top[0]].title : '') + (CT.soldout.length ? '; ' + CT.soldout.length + ' sold out' : '') }); }
    if (CT && CT.breaks && !s.staff.some(q => q.type === 'projectionist')) out.push({ icon: '\u{1F39E}', text: CT.breaks + ' film' + (CT.breaks > 1 ? 's' : '') + ' stopped mid-show: hire a Projectionist', fix: { k: 'hire', type: 'projectionist' } });
    if (F && F.comped) out.push({ icon: '\u{1F3B1}', text: 'Comped: ' + F.comped + ' pool game' + (F.comped > 1 ? 's' : '') + ' lost (a free bowling game each' + (F.compValue ? ', about $' + Math.round(F.compValue) : '') + ')' });
    if (D.length) out.push({ icon: '\u{26F3}', text: 'Longest drive today: ' + D[0].name + ', ' + D[0].yards + ' yards' + (D[0].you ? ' (you!)' : '') });
    if (F && F.falls) out.push({ icon: '\u{1F6FC}', text: F.falls + ' fall' + (F.falls > 1 ? 's' : '') + ' on the rink' + (F.helped ? ', ' + F.helped + ' helped up by the Rink Guard' : ': no Rink Guard to help') });
    for (const o of s.objects) if ((o.type === 'laser' || o.type === 'minigolf') && o.course) { const sc = courseScore(o); if (sc.bad.length && sc.q < 60) out.push({ icon: o.type === 'laser' ? '\u{1F3AF}' : '\u{26F3}', text: DEFS[o.type].name + ' course: ' + sc.bad[0].toLowerCase(), fix: { k: 'course', id: o.id } }); }
    for (const o of s.objects) if (o.type === 'theater' && (o.snk || 0) < CINEMA.restockAt && !s.staff.some(q => q.type === 'concession')) out.push({ icon: '\u{1F37F}', text: 'The popcorn machine is nearly empty (' + (o.snk || 0) + ' left)', fix: { k: 'restock', id: o.id } });
    return out;
  }
  function stepFun(s) { if (s.rinkEv && s.time >= s.rinkEv.until) { const o = s.objects.find(q => q.id === s.rinkEv.id); if (o) emit(s, { type: 'fz', k: 'rinkend', ev: s.rinkEv.kind, id: o.id }); s.rinkEv = null; } }
  function fzInfo(s, id) { // everything the panel shows about a fun-zone attraction
    const o = s.objects.find(q => q.id === id); if (!o || !(FZ_TYPES[o.type] || o.type === 'djbooth')) return null;
    const r = { id, type: o.type, up: upgradeInfo(s, o), mult: Math.round(fzMult(s, o) * 100) / 100 };
    if (o.type === 'laser' || o.type === 'minigolf') { r.score = courseScore(o); r.custom = !!o.course; r.size = o.type === 'laser' ? LASER.sizes[clamp(o.lv | 0, 0, 2)] : null; r.holes = o.type === 'minigolf' ? courseOf(o).holes.length : null; }
    if (o.type === 'rink') { const dj = djNear(s, o); r.dj = dj ? { id: dj.id, music: dj.music || 'disco' } : null; r.skates = !!skatesNear(s, o); r.guard = dutyStaff(s, 'rinkguard').length; r.guards = s.staff.filter(q => q.type === 'rinkguard').length; r.floor = Math.round(o.cond); r.falls = (s.fz && s.fz.day === s.day) ? s.fz.falls : 0; r.ev = s.rinkEv && s.rinkEv.id === o.id && s.time < s.rinkEv.until ? s.rinkEv.kind : null; r.couples = rinkEventStatus(s, o.id, 'couples'); r.limbo = rinkEventStatus(s, o.id, 'limbo'); }
    if (o.type === 'drive') { r.board = driveBoard(s); r.best = s.drives && s.drives.best; }
    if (o.type === 'pool') r.prized = !!(s.fz && s.fz.day === s.day && s.fz.pool);
    return r;
  }

  // ------------------------------------------------------------------ the movie theater (Dec 9 2026)
  // Andy (Dec 9, 13:22): "add movie theater with made up sounding movies, snacks, employees". A small screening room on
  // the floor (1 screen, then 2, then a Mega Screen). Films are licensed from a distributor (s.cinema), each has a genre,
  // who it appeals to, a hype that fades over its run, and a hidden quality (a flop now and then). Each screen plays its
  // film on a showtime schedule (auto, or the film you pick); guests buy a ticket for the next show, go in and come out
  // when the film ends with an opinion, and most buy snacks on the way in (the theater's real money). Staff: a
  // Projectionist (films break without one), an Usher (cleans between shows, deals with talkers), a Concession Clerk
  // (restocks the popcorn). Everything here is chance from fzHash (never s.rngState) and only exists once a theater is
  // built, so every old game and golden replay plays as before. Every number is FLAG for Andy.
  const FILMS = [ // [id, title, genre, appeal, hype, run days, licence $, quality 0-1, blurb]
    ['pin50', 'Attack of the 50-Foot Bowling Pin', 'action', 'teens', 82, 5, 900, 0.8, 'It was knocked down once. Never again.'],
    ['gutter3', 'Gutter Ball 3: The Revenge', 'action', 'teens', 70, 4, 650, 0.55, 'This time, the gutter is personal.'],
    ['pizzanb', 'My Neighbor the Pizza', 'kids', 'kids', 66, 6, 520, 0.85, 'He is warm, cheesy and lives next door.'],
    ['llamas2', 'Space Llamas II', 'comedy', 'families', 88, 6, 1100, 0.75, 'They spit. In zero gravity. On purpose.'],
    ['lanetime', 'The Lane That Time Forgot', 'kids', 'families', 60, 5, 450, 0.7, 'A dinosaur learns to bowl. Badly.'],
    ['furter', 'Frank Furter, Private Eye', 'comedy', 'adults', 55, 4, 380, 0.6, 'A hot dog detective with a relish for justice.'],
    ['ballret', 'Love in the Ball Return', 'romance', 'adults', 58, 5, 420, 0.65, 'Two balls. One return. A lot of feelings.'],
    ['mildstorm', 'Mildly Windy Afternoon', 'horror', 'teens', 40, 3, 220, 0.3, 'A weather event of modest concern.'],
    ['sockmon', 'The Sock Monster Under Lane 9', 'horror', 'teens', 64, 4, 560, 0.7, 'It only eats left socks. For now.'],
    ['grandmax', 'Grandma Turbo', 'action', 'families', 72, 5, 700, 0.8, 'She is 84 and she has a rocket scooter.'],
    ['pretzelk', 'The Pretzel King', 'kids', 'kids', 62, 5, 480, 0.75, 'A twisty tale of salt and destiny.'],
    ['moonbowl', 'Moon Bowl', 'comedy', 'teens', 68, 4, 600, 0.5, 'Low gravity. High scores. Lunar league night.'],
    ['umbrella', 'The Umbrella That Knew Too Much', 'comedy', 'adults', 50, 4, 330, 0.6, 'It saw everything. It was open the whole time.'],
    ['robodad', 'RoboDad: Firmware Update', 'action', 'families', 76, 5, 780, 0.45, 'He loves you. He will now reboot.'],
    ['catcaptain', 'Captain Whiskers and the Laser Dot', 'kids', 'kids', 70, 6, 600, 0.8, 'The red dot is out there. He will catch it.'],
    ['fogcastle', 'The Fog Machine of Castle Gloom', 'horror', 'teens', 61, 4, 470, 0.6, 'Something is in the fog. It is mostly more fog.'],
    ['sundae', 'Sundae Bloody Sundae', 'horror', 'adults', 52, 3, 360, 0.4, 'The sprinkles are watching.'],
    ['vanlove', 'Two Vans in Love', 'romance', 'adults', 48, 4, 300, 0.55, 'Parked side by side. Destined for the open road.'],
    ['kazoo', 'The Last Kazoo', 'comedy', 'families', 57, 5, 400, 0.7, 'One note to save the town talent show.'],
    ['shoesize', 'Size 14: A Shoe Story', 'romance', 'adults', 45, 4, 280, 0.75, 'Rented once. Remembered forever.'],
    ['ducks', 'Ducks of the Deep', 'kids', 'families', 64, 5, 500, 0.65, 'They can hold their breath for a very long time.'],
    ['nachohe', 'Nacho Average Hero', 'action', 'teens', 74, 5, 720, 0.7, 'Cheesy powers. Extra cheesy jokes.'],
    ['ghostpin', 'The Ghost Pin of Lane 7', 'horror', 'families', 59, 4, 430, 0.75, 'It always stands back up. Spooky.'],
    ['plantmom', 'My Plant Is Too Loud', 'comedy', 'adults', 47, 4, 300, 0.5, 'A fern with opinions moves in.'],
    ['galaxyg', 'Galaxy Goats', 'action', 'kids', 69, 5, 560, 0.6, 'Horns, helmets, hyperdrive.'],
    ['tuesday', 'Tuesday Forever', 'romance', 'teens', 53, 4, 350, 0.65, 'A love story stuck on the second day of the week.'],
    ['bigsneeze', 'The Big Sneeze', 'comedy', 'kids', 56, 4, 360, 0.55, 'Bless you. Bless everyone.'],
    ['snowpal', 'Snowpal Summer', 'kids', 'kids', 58, 5, 420, 0.7, 'A snowman takes a beach holiday. Briefly.'],
    ['mallcop9', 'Mall Robot 9', 'action', 'teens', 60, 4, 470, 0.35, 'Escalators. Explosions. Mild escalator explosions.'],
    ['lighthouse', 'The Lighthouse Knitting Club', 'romance', 'adults', 44, 5, 260, 0.8, 'Yarn, waves and second chances.'],
    ['cosmicl', 'Cosmic Lanes: The Musical', 'comedy', 'families', 80, 6, 980, 0.7, 'Eleven songs about spares. Twelve about strikes.'],
    ['wormhole', 'Wormhole in the Snack Bar', 'action', 'families', 78, 5, 850, 0.6, 'Order a pretzel, get a different dimension.'],
    ['owlnight', 'Owl Be There', 'romance', 'families', 54, 4, 340, 0.6, 'Two owls, one very late date.'],
    ['cardboard', 'Return of the Cardboard Knight', 'kids', 'kids', 65, 5, 470, 0.5, 'Armour by recycling. Courage by mum.'],
  ].map(([id, title, genre, appeal, hype, days, cost, q, blurb]) => ({ id, title, genre, appeal, hype, days, cost, q, blurb }));
  const FILM = {}; for (const f of FILMS) FILM[f.id] = f;
  const CINEMA = { seats: [12, 12, 20], screens: [1, 2, 3], gap: 6, first: 9, last: 104, board: 8, start: ['lanetime', 'umbrella'], every: 3, offers: 3,
    fade: 0.82, flopCut: 0.3, stock: 40, cap: [80, 120], lot: 40, unit: 1.2, butter: 400, snack: 5, buy: { kid: 0.85, teen: 0.75, normal: 0.65, league: 0.4, vip: 0.9 },
    brk: 0.012, brkPro: 0.0015, mess: 1, messy: 12, events: { premiere: 'Midnight premiere', matinee: 'Kids\' matinee', datenight: 'Date-night double feature', badmovie: 'Bad Movie Night' },
    grow: [0, 2200, 4400], names: ['1 screen', '2 screens', 'Mega Screen'], restockAt: 15 };
  const APPEAL = { kids: { kid: 14, normal: 2 }, teens: { teen: 14 }, adults: { normal: 12, vip: 6 }, families: { kid: 9, normal: 7 } };
  UPGRADES.theater = { grow: CINEMA.grow, names: CINEMA.names };
  function cin(s) { // the film library, made the first time a theater is on the floor (two cheap films to start)
    if (s.cinema) return s.cinema;
    s.cinema = { lib: CINEMA.start.map(id => ({ id, from: s.day, until: s.day + FILM[id].days - 1, hype: FILM[id].hype })), offers: [], next: s.day, ev: {}, day: s.day, today: { day: s.day, sold: 0, snacks: 0, soldout: [], best: null, breaks: 0 }, licensed: 0 };
    cinemaOffers(s); return s.cinema;
  }
  function cinemaOffers(s) { // the distributor calls every few days with three films you do not have (FLAG: every 3 days)
    const C = s.cinema; if (s.day < C.next) return; C.next = s.day + CINEMA.every;
    const have = new Set(C.lib.map(f => f.id).concat(C.offers.map(o => o.id))), pool = FILMS.filter(f => !have.has(f.id)), out = [];
    for (let k = 0; k < CINEMA.offers && pool.length; k++) { const i = Math.floor(fzHash(s, 'film' + s.day, k) * pool.length) % pool.length; out.push(pool.splice(i, 1)[0]); }
    C.offers = out.map(f => ({ id: f.id, cost: Math.round(f.cost * ((s.mods && s.mods.cost) || 1) / 10) * 10, until: s.day + CINEMA.every })); if (out.length && s.day > 1) emit(s, { type: 'fz', k: 'films', n: out.length });
  }
  function licenseFilm(s, id) {
    const C = cin(s), i = C.offers.findIndex(o => o.id === id); if (i < 0) return { ok: false, reason: 'That film is no longer on offer.' };
    const o = C.offers[i], f = FILM[id]; if (s.cash < o.cost) return { ok: false, reason: 'Need $' + o.cost + ' for the licence.' };
    s.cash -= o.cost; s.stats.dayProfit -= o.cost; C.offers.splice(i, 1); C.licensed++;
    const flop = fzHash(s, 'flop' + id, s.day) > f.q + 0.25; // a flop: the audience decides after the first day (FLAG)
    C.lib.push({ id, from: s.day, until: s.day + f.days - 1, hype: Math.round(f.hype * (0.9 + 0.2 * fzHash(s, 'hype' + id, s.day))), flop });
    bumpBuzz(s, f.hype >= 80 ? 6 : 3, f.hype >= 80 ? 'A blockbuster: ' + f.title : ''); return { ok: true, cost: o.cost };
  }
  function cinemaMorning(s) { // a day of each film's run: hype fades, a flop is found out, films end, new offers
    const C = s.cinema; if (!C) return; if (!count(s, 'theater')) return;
    for (const L of C.lib) { L.hype = Math.max(5, Math.round(L.hype * CINEMA.fade)); if (L.flop && !L.found && s.day > L.from) { L.found = 1; L.hype = Math.round(L.hype * CINEMA.flopCut); emit(s, { type: 'fz', k: 'flop', title: FILM[L.id].title }); } }
    const gone = C.lib.filter(L => L.until < s.day).map(L => L.id); C.lib = C.lib.filter(L => L.until >= s.day);
    for (const o of s.objects) if (o.type === 'theater' && o.screens) o.screens = o.screens.map(id => (gone.includes(id) ? null : id));
    C.offers = C.offers.filter(o => o.until >= s.day); cinemaOffers(s);
    C.ev = {}; C.day = s.day; C.yday = C.today; C.today = { day: s.day, sold: 0, snacks: 0, soldout: [], best: null, breaks: 0 };
    for (const o of s.objects) if (o.type === 'theater') { o.seats = {}; o.mess = o.mess || 0; }
  }
  const screensOf = (o) => CINEMA.screens[clamp(o.lv | 0, 0, 2)];
  const seatsOf = (o, k) => k === 2 ? CINEMA.seats[2] : CINEMA.seats[0];
  function nowShowing(s, o) { // the film on each screen: yours, or (auto) the most hyped films you have
    const C = cin(s), n = screensOf(o), have = C.lib.filter(L => L.from <= s.day).slice().sort((a, b) => b.hype - a.hype || (a.id < b.id ? -1 : 1)), out = [];
    for (let k = 0; k < n; k++) { let id = null; if (o.screens && o.screens[k] && have.some(L => L.id === o.screens[k])) id = o.screens[k]; else { const free = have.find(L => !out.includes(L.id)); id = free ? free.id : have.length ? have[k % have.length].id : null; } out.push(id); }
    return out;
  }
  function showsOf(s, o) { // today's showtimes on every screen [{ key, screen, film, at, end, cap, sold, ev }]
    const out = [], films = nowShowing(s, o), C = cin(s), ev = C.ev || {};
    films.forEach((id, k) => { if (!id) return; const len = 14 + Math.round(FILM[id].hype % 9); let t = CINEMA.first + k * 3;
      if (ev.matinee && k === 0) t = CINEMA.first; while (t + len <= DAY_LENGTH - 2 && t <= CINEMA.last) { const key = k + ':' + t; out.push({ key, screen: k, film: id, at: t, end: t + len, cap: seatsOf(o, k), sold: (o.seats && o.seats[key]) || 0, ev: ev.matinee && k === 0 && t === CINEMA.first ? 'matinee' : '' }); t += len + CINEMA.gap; } });
    if (ev.premiere) { const id = ev.premiere, len = 16; out.push({ key: 'p:' + 104, screen: 0, film: id, at: 103, end: Math.min(DAY_LENGTH - 0.5, 103 + len), cap: seatsOf(o, 0) + 4, sold: (o.seats && o.seats['p:104']) || 0, ev: 'premiere' }); }
    return out.sort((a, b) => a.at - b.at || a.screen - b.screen);
  }
  function boarding(s, o, soon) { // the show a guest can buy a ticket for now (soon: within a few minutes)
    if (o.broken || o.closed) return null; const t = s.dayTime;
    for (const sh of showsOf(s, o)) if (t >= sh.at - (soon ? 10 : 7) && t <= sh.at + 1.5 && sh.sold < sh.cap) return sh;
    return null;
  }
  function filmPref(s, g, o) { // a guest's interest in what is on now
    const sh = boarding(s, o, true); if (!sh) return -999; const f = FILM[sh.film], L = cin(s).lib.find(x => x.id === sh.film), ev = cin(s).ev || {};
    let p = ((APPEAL[f.appeal] || {})[g.kind] || 0) + ((L ? L.hype : f.hype) - 50) * 0.35;
    if (sh.ev === 'matinee' && g.kind === 'kid') p += 15; if (ev.datenight && s.dayTime > 60 && (g.groupKind === 'couple' || g.kind === 'normal')) p += 12; if (sh.ev === 'premiere') p += 10;
    if (ev.badmovie && L && L.flop) p += 14;
    return p;
  }
  function theaterTicket(s, g, o, sh) { // buy the ticket (and the snacks): returns the price of the ticket
    if (!o.seats) o.seats = {}; o.seats[sh.key] = (o.seats[sh.key] || 0) + 1; const C = cin(s); C.today.sold++;
    g.show = sh.key; g.showEnd = sh.end; g.film = sh.film;
    if (o.seats[sh.key] >= sh.cap && !C.today.soldout.includes(sh.key)) { C.today.soldout.push(sh.key); emit(s, { type: 'fz', k: 'soldout', id: o.id, at: sh.at, title: FILM[sh.film].title, ev: sh.ev, x: o.x + o.w / 2, y: o.y + o.h / 2 }); if (sh.ev === 'premiere') bumpBuzz(s, 8, 'A sold-out premiere'); }
    // snacks: most moviegoers buy some on the way in (FLAG: CINEMA.buy by guest kind)
    const pr = o.snkPrice || CINEMA.snack, fair = 7 * (o.butter ? 1.2 : 1), want = (CINEMA.buy[g.kind] || 0.6) * (pr > fair ? Math.max(0.2, 1 - (pr - fair) * 0.15) : 1) + (o.butter ? 0.08 : 0);
    if (fzHash(s, 'snk' + o.id, g.id + ':' + sh.key) < want && g.wallet >= pr) {
      if ((o.snk === undefined ? CINEMA.stock : o.snk) > 0) { o.snk = (o.snk === undefined ? CINEMA.stock : o.snk) - 1; g.wallet -= pr; g.spent += pr; s.cash += pr; s.totalEarned += pr; s.stats.dayProfit += pr; o.earned += pr; tally(s, 'food', pr); C.today.snacks++; g.hunger = clamp(g.hunger + 35, 0, 100); g.mood += o.butter ? 3 : 1; if (o.butter && fzHash(s, 'b', g.id) < 0.3) think(g, 'Real butter!', 2); }
      else { g.mood -= 4; flag(g, 'nopop'); think(g, 'The popcorn machine is EMPTY?!', 3); }
    }
    const ev = sh.ev === 'premiere' ? 1.5 : sh.ev === 'matinee' ? 0.7 : 1; return ev;
  }
  function theaterOut(s, g, o) { // the film is over: out they come with an opinion
    const f = FILM[g.film], L = f && cin(s).lib.find(x => x.id === g.film); if (!f) return 1;
    const liked = (L && L.flop ? (cin(s).ev.badmovie ? 0.75 : 0.25) : f.q) + ((APPEAL[f.appeal] || {})[g.kind] ? 0.15 : -0.1), mess = (o.mess || 0) >= CINEMA.messy;
    o.mess = (o.mess || 0) + CINEMA.mess * (fzHash(s, 'mess' + o.id, g.id) < 0.4 ? 1 : 0);
    if (mess) { g.mood -= 3; flag(g, 'messy'); }
    const C = cin(s), T = C.today; T.films = T.films || {}; T.films[g.film] = (T.films[g.film] || 0) + 1;
    if (fzHash(s, 'like' + g.id, g.film) < liked) { flag(g, 'filmgood'); g.mood += 4; think(g, f.title + ': loved it!', 3); return 1.15; }
    flag(g, 'filmbad'); g.mood -= 2; think(g, f.title + '... meh.', 3); return 0.8;
  }
  function stepCinema(s) { // once a second: shows end (the usher cleans), films break without a projectionist, the clerk restocks
    const C = s.cinema; if (!C) return; if (C.day !== s.day) cinemaMorning(s);
    for (const o of s.objects) {
      if (o.type !== 'theater') continue; if (o.snk === undefined) o.snk = CINEMA.stock;
      const shows = showsOf(s, o), t = s.dayTime;
      for (const sh of shows) { // a show just ended: the usher sweeps the room
        if (t >= sh.end && t < sh.end + 1 && (o.cleanAt || '') !== sh.key) { o.cleanAt = sh.key; if (dutyStaff(s, 'usher').length) o.mess = 0; }
        if (t >= sh.at && t < sh.end && sh.sold > 0 && !(o.stops || {})[sh.key]) { // the film breaks: a guest problem you tap
          const pro = dutyStaff(s, 'projectionist').length > 0, p = pro ? CINEMA.brkPro : CINEMA.brk;
          if (fzHash(s, 'brk' + o.id + ':' + sh.key, Math.floor(s.time)) < p && !probS(s).some(q => q.kind === 'filmstop')) { (o.stops = o.stops || {})[sh.key] = 1; C.today.breaks++; for (const g of s.guests) if (g.show === sh.key && g.target === o.id && g.state === 'using') { g.mood -= 5; g.timer += 4; think(g, 'The film stopped!', 3); } s._fzWhere = o.id; spawnProblem(s, 'filmstop'); s._fzWhere = 0; }
        }
      }
      const cap = CINEMA.cap[o.butter ? 1 : 0];
      if (o.snk < CINEMA.restockAt && dutyStaff(s, 'concession').length && s.cash >= CINEMA.lot * CINEMA.unit) theaterRestock(s, o.id, true);
      if (o.snk > cap) o.snk = cap;
    }
  }
  function theaterRestock(s, id, staff) {
    const o = s.objects.find(q => q.id === id && q.type === 'theater'); if (!o) return { ok: false, reason: 'No theater.' };
    const cap = CINEMA.cap[o.butter ? 1 : 0], n = Math.min(CINEMA.lot, cap - (o.snk === undefined ? CINEMA.stock : o.snk)), c = Math.round(n * CINEMA.unit);
    if (n <= 0) return { ok: false, reason: 'The popcorn machine is full.' }; if (s.cash < c) return { ok: false, reason: 'Need $' + c + '.' };
    s.cash -= c; s.stats.dayProfit -= c; o.snk = (o.snk === undefined ? CINEMA.stock : o.snk) + n; if (!staff) emit(s, { type: 'cash', x: o.x + o.w / 2, y: o.y + o.h / 2, amount: -c });
    return { ok: true, cost: c, n };
  }
  function theaterSet(s, id, what, v) { // the player's settings: a film on a screen (or auto), the snack price, the butter machine
    const o = s.objects.find(q => q.id === id && q.type === 'theater'); if (!o) return { ok: false, reason: 'No theater.' };
    if (what === 'screen') { const k = v.screen | 0; if (k < 0 || k >= screensOf(o)) return { ok: false, reason: 'No such screen.' }; if (v.film && !cin(s).lib.some(L => L.id === v.film)) return { ok: false, reason: 'You have not licensed that film.' }; o.screens = (o.screens || []).slice(0, screensOf(o)); while (o.screens.length < screensOf(o)) o.screens.push(null); o.screens[k] = v.film || null; return { ok: true }; }
    if (what === 'price') { o.snkPrice = clamp(Math.round(+v || CINEMA.snack), 1, 15); return { ok: true }; }
    if (what === 'butter') { if (o.butter) return { ok: false, reason: 'Already buttered.' }; if (s.cash < CINEMA.butter) return { ok: false, reason: 'Need $' + CINEMA.butter + '.' }; s.cash -= CINEMA.butter; s.stats.dayProfit -= CINEMA.butter; o.butter = 1; bumpBuzz(s, 3, 'Real butter on the popcorn'); return { ok: true }; }
    return { ok: false, reason: 'Unknown setting.' };
  }
  function cinemaEventStatus(s, id, kind) {
    const o = s.objects.find(q => q.id === id && q.type === 'theater'); if (!o) return { ok: false, reason: 'No theater.' }; const C = cin(s);
    if (!CINEMA.events[kind]) return { ok: false, reason: 'Unknown event.' }; if (C.ev[kind]) return { ok: false, reason: 'Already on today.' };
    if (kind === 'premiere') { const L = C.lib.find(x => x.from >= s.day - 1 && x.hype >= 55); if (!L) return { ok: false, reason: 'Needs a hyped new film (licensed today or yesterday).' }; if (s.dayTime > 98) return { ok: false, reason: 'Too late for tonight.' }; }
    if (kind === 'matinee') { if (s.dayTime > CINEMA.first - 2) return { ok: false, reason: 'Matinees are set up before opening: tomorrow morning.' }; if (!C.lib.some(L => FILM[L.id].appeal === 'kids' || FILM[L.id].appeal === 'families')) return { ok: false, reason: 'Needs a kids\' or family film.' }; }
    if (kind === 'badmovie' && !C.lib.some(L => L.flop && L.found)) return { ok: false, reason: 'Needs a flop. (Every theater gets one eventually.)' };
    return { ok: true };
  }
  function cinemaEvent(s, id, kind) {
    const st = cinemaEventStatus(s, id, kind); if (!st.ok) return st; const C = cin(s), o = s.objects.find(q => q.id === id);
    if (kind === 'premiere') { const L = C.lib.filter(x => x.from >= s.day - 1).sort((a, b) => b.hype - a.hype)[0]; C.ev.premiere = L.id; }
    else if (kind === 'matinee') { const L = C.lib.find(x => FILM[x.id].appeal === 'kids') || C.lib.find(x => FILM[x.id].appeal === 'families'); o.screens = o.screens || []; o.screens[0] = L.id; C.ev.matinee = 1; }
    else C.ev[kind] = 1;
    bumpBuzz(s, kind === 'premiere' ? 6 : 4, CINEMA.events[kind]); emit(s, { type: 'fz', k: 'cinema', ev: kind, name: CINEMA.events[kind], id, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    pa(s, kind === 'premiere' ? 'Tonight: a midnight premiere! Red carpet, real popcorn, and a cardboard cut-out of the star.' : kind === 'matinee' ? 'Kids\' matinee this morning! Booster seats are by the door.' : kind === 'datenight' ? 'Date night: bowl a game, catch a film. Hold hands responsibly.' : 'Bad Movie Night! The worse it is, the louder we cheer.');
    return { ok: true };
  }
  function cinemaInfo(s, id) {
    const o = s.objects.find(q => q.id === id && q.type === 'theater'); if (!o) return null; const C = cin(s), shows = showsOf(s, o), t = s.dayTime;
    return { id, screens: screensOf(o), showing: nowShowing(s, o).map(fid => fid && Object.assign({}, FILM[fid], C.lib.find(L => L.id === fid))), mine: (o.screens || []).slice(), shows: shows.map(x => Object.assign({ title: FILM[x.film].title, time: clockHM(x.at), state: t >= x.end ? 'over' : t >= x.at ? 'playing' : t >= x.at - 7 ? 'boarding' : 'later' }, x)),
      lib: C.lib.map(L => Object.assign({}, FILM[L.id], L, { daysLeft: L.until - s.day + 1 })), offers: C.offers.map(x => Object.assign({}, FILM[x.id], x)), snk: o.snk === undefined ? CINEMA.stock : o.snk, cap: CINEMA.cap[o.butter ? 1 : 0], price: o.snkPrice || CINEMA.snack, butter: !!o.butter, mess: o.mess || 0,
      today: C.today, ev: C.ev, events: Object.keys(CINEMA.events).map(k => ({ k, name: CINEMA.events[k], st: cinemaEventStatus(s, id, k) })), staff: { projectionist: dutyStaff(s, 'projectionist').length, usher: dutyStaff(s, 'usher').length, concession: dutyStaff(s, 'concession').length } };
  }

  // ------------------------------------------------------------------ party add-ons and Fun zone contracts (Dec 9 2026)
  // Andy (14:08): "let's not worry about booking those rooms, but we can reserve them for parties". A party's request can
  // come with add-ons for the attractions you own: the laser arena, a pool table, rink time, a mini golf round, the drive
  // bays, a screening. They are held for the party's slot (walk-ins wait or go elsewhere), raise the price, and how well
  // they go (course quality, a clean theater, staff on hand) moves the party's mood. Broken or missing at party time: a
  // problem you tap. Chance from fzHash (never the dice). On a campaign map only what the map itself builds. FLAG: all.
  const ADDON = {
    laser: { name: 'Laser arena', icon: '\u{1F3AF}', pay: 180, kinds: { teen: 1, normal: 1 } },
    pool: { name: 'Pool table', icon: '\u{1F3B1}', pay: 60, kinds: { teen: 1, normal: 1 } },
    rink: { name: 'Rink time', icon: '\u{1F6FC}', pay: 120 },
    minigolf: { name: 'Mini golf round', icon: '\u26F3', pay: 100 },
    drive: { name: 'Drive bays', icon: '\u{1F3CC}', pay: 90, kinds: { teen: 1, normal: 1 } },
    theater: { name: 'Screening', icon: '\u{1F3AC}', pay: 150 },
  };
  const ADDON_OK = { playdate: 1, birthday: 1, teen: 1, superparty: 1, corporate: 1, wedding: 1, fieldtrip: 1, reserve: 1, opening: 1, tourbus: 1 };
  const mapBuilds = (sc, type) => !!(sc && (sc.build || []).some(b => b[0] === type));
  function fzContractOk(s, T) { const sc = s.scenario && SCENARIOS[s.scenario];
    return T.needs.every(t => sc ? mapBuilds(sc, t) && count(s, t) > 0 : count(s, t) > 0 || isUnlocked(s, t)); }
  function premiereFilm(s) { const L = s.cinema && s.cinema.lib.slice().sort((a, b) => b.hype - a.hype || (a.id < b.id ? -1 : 1))[0]; if (L) return L.id;
    const o = s.cinema && s.cinema.offers[0]; return o ? o.id : FILMS[Math.floor(fzHash(s, 'prem', s.day) * FILMS.length) % FILMS.length].id; }
  function partyAddons(s, o) {
    if (!ADDON_OK[o.type]) return; const sc = s.scenario && SCENARIOS[s.scenario], add = [];
    for (const t of Object.keys(ADDON)) {
      if (add.length >= 2 || !count(s, t) || (sc && !mapBuilds(sc, t))) continue; const A = ADDON[t];
      if (A.kinds && !A.kinds[o.kind]) continue; if (fzHash(s, 'addon' + o.id + ':' + s.day, t) >= 0.4) continue;
      const pay = Math.round(A.pay * (0.8 + 0.12 * clamp(s.stars, 1, 5)) / 10) * 10, r = { k: 'addon', type: t, n: 1, pay };
      if (t === 'theater') r.film = premiereFilm(s); o.reqs.push(r); add.push(t); o.pay += pay;
    }
    if (add.length) { o.deposit = Math.round(o.pay * 0.3 / 10) * 10; o.penalty = Math.round(o.pay * 0.25 / 10) * 10; }
  }
  // one line for the booking card: "Birthday Party for 8 · Lanes x2 · + Laser arena 11:12 AM-4:12 PM · + Screening of 'Space Llamas II'"
  function addonText(s, c) {
    const T = CTYPES[c.type], A = (c.reqs || []).filter(r => r.k === 'addon'); if (!A.length) return '';
    const L = (c.reqs || []).find(r => r.k === 'obj' && r.type === 'lane'), sl = c.slot !== undefined && CSLOTS[c.slot], when = sl ? ' ' + clockHM(sl.start) + '-' + clockHM(sl.end) : ' (party time)';
    return T.name + ' for ' + c.n + (L ? ' · Lanes x' + L.n : '') + A.map(r => ' · + ' + (r.type === 'theater' && r.film && FILM[r.film] ? 'Screening of "' + FILM[r.film].title + '"' : ADDON[r.type].name + when)).join('');
  }
  function addonGrade(s, c) { // how the add-ons went, as points on the party's mood
    let d = 0; const miss = c.addonMiss || [];
    for (const r of (c.reqs || []).filter(x => x.k === 'addon')) {
      if (miss.includes(r.type)) { d -= (c.addonDrop || []).includes(r.type) ? 3 : 8; continue; }
      const o = s.objects.find(q => q.type === r.type && (q.resv === c.id || c.at0)) || s.objects.find(q => q.type === r.type); if (!o) { d -= 8; continue; }
      if (r.type === 'laser' || r.type === 'minigolf') d += clamp((courseScore(o).q - 50) / 8, -4, 5);
      else if (r.type === 'theater') d += ((o.mess || 0) < CINEMA.messy ? 2 : -3) + (dutyStaff(s, 'projectionist').length ? 2 : -2);
      else if (r.type === 'rink') d += dutyStaff(s, 'rinkguard').length ? 3 : 0;
      else d += 2;
    }
    if (c.type === 'premiere' && s.cinema && s.cinema.today && (s.cinema.today.soldout || []).length) d += 6; // a sold-out premiere
    return d;
  }

  // ------------------------------------------------------------------ save / load
  function serialize(s) {
    const copy = Object.assign({}, s); delete copy._grid; copy.events = [];
    if (s.staff && s.litter) copy.staff = s.staff.map(q => (q.litterRef && !s.litter.includes(q.litterRef) ? Object.assign({}, q, { litterRef: null }) : q)); // a janitor's target another janitor already swept is stale: drop it so saves round-trip
    return JSON.stringify(copy);
  }
  // Robustness: repair a hand-edited / partially corrupted save so the sim never throws or loops on dangling references.
  function sanitize(s) {
    const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    const base = baseGame(num(s.seed, 1));
    for (const k of Object.keys(base)) {
      const d = base[k], v = s[k];
      if (d === null || d === undefined) continue;
      if (Array.isArray(d) ? !Array.isArray(v) : typeof d === 'object' ? (!v || typeof v !== 'object' || Array.isArray(v)) : typeof d !== typeof v || (typeof d === 'number' && !Number.isFinite(v))) s[k] = d;
    }
    for (const k of ['balls', 'shoes']) if (!s.inv[k] || typeof s.inv[k] !== 'object') s.inv[k] = base.inv[k];
    if (s.heat.length !== W * H) s.heat = base.heat;
    s.plot = clamp(Math.floor(s.plot), 0, PLOTS.length - 1); s.rating = clamp(s.rating, 0, 100); s.stars = clamp(Math.floor(s.stars), 0, MAX_STARS);
    for (const o of s.objects) if (o && typeof o === 'object') { const r = (o.rot | 0) & 3; if (r) o.rot = r; else delete o.rot; } // old saves have no rot: they load facing down
    for (const o of s.objects) if (o && typeof o === 'object') { // the Fun zone (Dec 9 2026): a damaged course or level is dropped (the starter course plays)
      if (o.lv !== undefined) { const lv = clamp(Math.floor(+o.lv) || 0, 0, 2); if (lv) o.lv = lv; else delete o.lv; }
      if (o.course !== undefined && !(o.type === 'laser' ? okLaser(o.course) && o.course.w === LASER.sizes[o.lv | 0][0] && o.course.h === LASER.sizes[o.lv | 0][1] : o.type === 'minigolf' ? okGolf(o.course) : false)) delete o.course;
      if (o.music !== undefined && !RINK.music[o.music]) delete o.music;
    }
    for (const o of s.objects) if (o && o.type === 'theater') { if (o.screens !== undefined && !Array.isArray(o.screens)) delete o.screens; if (o.seats !== undefined && (!o.seats || typeof o.seats !== 'object')) o.seats = {}; if (o.snk !== undefined) o.snk = clamp(Math.floor(+o.snk) || 0, 0, 200); }
    if (s.cinema !== undefined && !(s.cinema && Array.isArray(s.cinema.lib) && Array.isArray(s.cinema.offers))) delete s.cinema; else if (s.cinema) { s.cinema.lib = s.cinema.lib.filter(L => L && FILM[L.id]); s.cinema.offers = s.cinema.offers.filter(x => x && FILM[x.id]); s.cinema.ev = s.cinema.ev || {}; s.cinema.today = s.cinema.today || { sold: 0, snacks: 0, soldout: [], best: null, breaks: 0 }; }
    if (s.drives !== undefined && !(s.drives && typeof s.drives === 'object' && Array.isArray(s.drives.top))) delete s.drives;
    if (s.rinkEv !== undefined && !(s.rinkEv && Number.isFinite(s.rinkEv.until))) delete s.rinkEv;
    s.objects = s.objects.filter(o => o && DEFS[o.type] && Number.isInteger(o.x) && Number.isInteger(o.y) && o.x >= 0 && o.y >= 0 && o.x + dimsOf(o.type, rotOf(o)).w <= W && o.y + dimsOf(o.type, rotOf(o)).h <= H);
    s.staff = s.staff.filter(q => q && STAFF_DEFS[q.type]);
    s.guests = s.guests.filter(g => g && typeof g === 'object');
    let maxId = 0; for (const e of s.objects.concat(s.staff, s.guests)) maxId = Math.max(maxId, num(e.id, 0));
    s.nextId = Math.max(num(s.nextId, 1), maxId + 1);
    for (const o of s.objects) {
      const d = DEFS[o.type], dm = dimsOf(o.type, rotOf(o)); o.w = dm.w; o.h = dm.h; o.cond = clamp(num(o.cond, 100), 0, 100); o.price = clamp(num(o.price, d.price), 0, 40);
      o.users = Array.isArray(o.users) ? o.users : []; o.queue = Array.isArray(o.queue) ? o.queue : []; o.broken = !!o.broken; o.uses = num(o.uses, 0); o.earned = num(o.earned, 0);
    }
    if (s.contracts) { const gone = (s.contracts.booked || []).filter(c => !CTYPES[c.type]).map(c => c.id); s.contracts.offers = (s.contracts.offers || []).filter(o => CTYPES[o.type]); s.contracts.booked = (s.contracts.booked || []).filter(c => CTYPES[c.type]); for (const o of s.objects) if (gone.includes(o.resv)) o.resv = 0; } // (Dec 9 2026) the short-lived room bookings
    const oIds = new Set(s.objects.map(o => o.id)), cIds = new Set(((s.contracts && s.contracts.booked) || []).map(c => c.id));
    for (const o of s.objects) if (o.resv && !cIds.has(o.resv)) o.resv = 0;
    const JK = { repair: 1, clean: 1, problem: 1 }, okJob = (j) => j && typeof j === 'object' && JK[j.k] && Number.isFinite(j.id); // assigned jobs (Dec 9 2026): old saves have none
    for (const q of s.staff) { if (q.jobs !== undefined) { q.jobs = Array.isArray(q.jobs) ? q.jobs.filter(okJob) : []; if (!q.jobs.length) delete q.jobs; } if (q.job && !jobsOf(q).some(j => j.id === q.job)) q.job = 0; }
    if (s.orphans !== undefined) { s.orphans = Array.isArray(s.orphans) ? s.orphans.filter(okJob) : []; if (!s.orphans.length) delete s.orphans; }
    for (const q of s.staff) { q.x = num(q.x, ENTRANCE.x); q.y = num(q.y, ENTRANCE.y - 1); q.path = Array.isArray(q.path) ? q.path : []; q.mood = clamp(num(q.mood, 70), 0, 100); q.skill = num(q.skill, 1); q.wage = num(q.wage, STAFF_DEFS[q.type].wage); if (q.target && !oIds.has(q.target)) { q.target = null; q.state = 'idle'; q.path = []; } }
    for (const g of s.guests) {
      g.x = clamp(num(g.x, ENTRANCE.x), 0, W); g.y = clamp(num(g.y, ENTRANCE.y), 0, H); g.path = Array.isArray(g.path) ? g.path : [];
      for (const k of ['mood', 'fun', 'hunger', 'bladder']) g[k] = num(g[k], 50); // (not clamped: the sim legitimately overshoots 100 between ticks)
      g.wallet = num(g.wallet, 20); g.delay = num(g.delay, 0); g.timer = num(g.timer, 0); g.age = num(g.age, 0); g.stay = num(g.stay, 200); g.visits = g.visits || {};
      if (g.contract && !cIds.has(g.contract)) { g.contract = 0; g.exiting = true; }
      if ((g.state === 'using' || g.state === 'queue' || g.state === 'walk') && !oIds.has(g.target)) { g.state = 'choose'; g.target = null; g.path = []; }
      if (!['choose', 'wait', 'walk', 'queue', 'using', 'leaving', 'deskwait'].includes(g.state)) { g.state = 'choose'; g.target = null; g.path = []; }
    }
    const gById = new Map(s.guests.map(g => [g.id, g]));
    for (const o of s.objects) {
      o.users = o.users.filter(id => { const g = gById.get(id); return g && g.state === 'using' && g.target === o.id; }).slice(0, DEFS[o.type].cap);
      o.queue = o.queue.filter((id, i, a) => { const g = gById.get(id); return g && g.state === 'queue' && g.target === o.id && a.indexOf(id) === i; });
    }
    for (const g of s.guests) { // guests claiming a slot that the object does not list go back to choosing
      const o = (g.state === 'using' || g.state === 'queue') ? s.objects.find(q => q.id === g.target) : null;
      if (o && !(g.state === 'using' ? o.users : o.queue).includes(g.id)) { g.state = 'choose'; g.target = null; g.path = []; }
    }
    s.litter = s.litter.filter(l => l && Number.isFinite(l.x) && Number.isFinite(l.y)).slice(0, 120);
    if (!Array.isArray(s.desk.q)) s.desk.q = []; s.desk.q = s.desk.q.filter(e => e && Array.isArray(e.ids) && oIds.has(e.desk));
    for (const g of s.guests) if (g.state === 'deskwait' && !s.desk.q.some(e => e.ids.includes(g.id))) { g.state = 'choose'; g.checkin = 0; g.target = null; }
    if (!Array.isArray(s.decos)) s.decos = []; decosOnLoad(s); s.buzz = clamp(num(s.buzz, DECLINE.buzzStart), 0, 100);
    // JSON turns object references into copies: re-link the janitors' target litter by identity (else loaded games behave differently from live ones)
    for (const q of s.staff) if (q.litterRef) q.litterRef = s.litter.find(l => l.x === q.litterRef.x && l.y === q.litterRef.y) || null;
    for (const q of s.staff) { if (OFFICE[q.type]) continue; if (!(Number.isFinite(q.hoursWant) && q.hoursWant > 0)) { delete q.hoursWant; ensureWant(q); } } // staff hours (Dec 9 2026): a save from before gets what each worker works now
    for (const [ty, L] of Object.entries(s.cands || {})) if (Array.isArray(L) && !OFFICE[ty]) for (const c of L) if (c && !(c.hours > 0)) c.hours = wantFor(c.name + ':' + c.wage);
    return s;
  }
  function deserialize(str) {
    const s = JSON.parse(str);
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.v !== SAVE_VERSION) throw new Error('Incompatible save version');
    s._grid = null; s.events = s.events || [];
    s.auto = s.auto || {}; s.auto.prizes = s.auto.prizes || { on: false, min: 5 };
    if (s.contracts) { s.contracts.log = s.contracts.log || []; s.contracts.offers = s.contracts.offers || []; s.contracts.booked = s.contracts.booked || []; }
    s.regs = s.regs || {}; s.reviews = s.reviews || []; s.prizes = s.prizes || {}; s.discoT = s.discoT || 0;
    for (const g of s.guests || []) { g.tickets = g.tickets || 0; g.fl = g.fl || {}; g.best = g.best || 0; g.pzSeen = g.pzSeen || 0; }
    if (s.sit !== undefined && !(s.sit && SITUATIONS[s.sit.id] && Array.isArray(s.sit.goals) && s.sit.done && typeof s.sit.done === 'object')) delete s.sit; // a damaged situation is dropped (Dec 11 2026)
    return sanitize(s);
  }

  const api = {
    SITUATIONS, SIT_IDS, SIT_TUNE, QUIRKS, sitFits, sitFitting, sitOffer, sitSurprise, applySituation, sitProgress, sitChoose, repCost, plotCost, inFlood, sitShut, // starting situations (Dec 11 2026)
    INC_SRC, srcOf, tally, EARN, earnStatus, setEarn, earnOn, earnInfo, loungeOpen, memberCap, // Dec 10 2026: income by source, more ways to earn
    hooks: HOOKS, REAL, realSecs, BOWL, BOWL_TEMPO, bowlPlan, frameSpans, turnResult, bowlerOnLane, BOWLER_AT, bowlerSpot, closeUp, LAST_GAME, makeReqs, shoesOn, SHOES_AT_DESK, W, H, ENTRANCE, DAY_LENGTH, PLOTS, DEFS, STAFF_DEFS, GOALS, ACHIEVEMENTS, MAX_STARS, GUEST_CAP, EVENTS,
    CHAPTERS, STORY, SPEAKERS, MEDAL_PTS, FINALE_PTS, campaignState, storyOf,
    newGame, step, canPlace, canMove, move, place, sell, rotate: rotateObj, rotOf, dimsOf, localPt, localCell, facingOf, frontOf, buyPlot, setPrice, repairManual, hire, fire,
    goalProgress, goalValue, alerts, dailyCosts, UPKEEP, cleanShoes, cleanRate, OWNER, ownerStatus, startOwnerMatch, finishOwnerMatch, playOwnerMatch, SCENARIOS, scenarioProgress, setAuto, SEASONS, seasonOf, trainStaff, raiseStaff, trainCost, TRAITS, TRAIT_BLURB, refreshCandidates, startTournament, tourneyStatus, tourneyStandings, TOURNEY, buyStock, setMenu, ballCapacity, shoeCapacity, ballsOwned, shoesOwned, lanesCovered, ballCost, MENU, MENU_IDS, SHOE_BUCKETS, BALL_WEIGHTS, SHOE_PAIR_COST, servesItem, isUnlocked, count, costOf, accessOf, serialize, deserialize, checkGoals, spawnGuest, runRandomEvent, CSLOTS, CTYPES, CTYPE_IDS, CPREP, ensureContracts: (s) => { refreshOffers(s); return ctr(s); }, bookContract, cancelContract, declineOffer, offerSeries, TWISTS, OFFER_MIX, reqStatus, contractsBooked, contractsOpen, stepContracts, refreshOffers, autoBook, adsOpen, adSlots, adsS, adStatus, adsEvent, stepAds, FINE, fineText, lawyerOn, signAd, declineAd, cancelAd, refreshAdOffers, adClosed, adBoost, CATCHES, SPONSORS, DOW, clockOf, catchText, weekTop, GTRAITS, REGULARS, PRIZES, PRIZE_IDS, PRIZE_MIN, PRIZE_LOT, PRIZE_CAP, TICKETS, buyPrize, prizeStockTotal, prizesGiven, spawnRegular, contextPA, REVIEW_LEAD,
    // Dec 7 2026: parties, front desk, decline and chaos, event decorations, rotating goals
    PARTY_MIX, PARTY_SPAWN_SCALE, PACE, partyGap, deskClose, DESK, DECLINE, PROMOS, DECO_KINDS, ROTATING_GOALS, spawnParty, partySize, walkable, inPlot,
    deskHead, deskInfo, deskLine, deskClerk, checkIn, clerkUnlocked, laneChoices, laneNo, ensureDesk, stepDesk,
    MARGE, margeS, stepMarge, CREW, crewHire, stepCrew, EMPIRE, PROSHOP, proS, buyProStock, proPull, proOpen, margeCut, margeTake, margeGrow, reportMarge, margeShut, margeCouponDay, buzzMult, bumpBuzz, maxCond, runPromo, promoStatus, renew, renewCost, restore, restoreCost, setPolicy, mischief, stepDecline, declineDay,
    decorate, undecorate, decoOnLane, partyCake, bookingNeeds, needKey, answerAsk, rgoalProgress, stepRgoal, sameParty,
    FAIR_PRICE, priceLevel, valueMult, valueRating, ballReport, trouble,
    SHIFTS, STAFF_LIFE, OFFICE, rotaMask, onRota, onShiftNow, dutyStaff, setShift, setDaysOff, sendBreak, sendHome, sendHomeHint, closePost, staffHoles, staffStatus, staffShown, payToday, stepStaffLife, staffNight, posts, dowOf, staffRoom,
    CAL, dayBits, worksOn, setCell, copyRota, swapRota, cover, calHoles, fillHoles, planWeek, hasScheduler, makeRequest, answerRequest, requestHoles, callInOptions, callIn, calMorning, calNight, syncShift, halvesOf, doublesOf, sickOn,
    PROB, PROBLEMS, PROB_IDS, spawnProblem, probChoices, handleProblem, ignoreProblem, stepProblems, probCap, setStanding, standingFor, tap, tapOptions, needsFix,
    COUPON, COSMIC, couponToday, couponMult, scheduleCoupon, cancelCoupon, couponMorning, isCosmic,
    START, LATE, LATE_IDS, cosmicFrom, cosmicStartMin, setCosmicStart, darkOK, owlLate, startFeel, startCrowd, lateOf, lateTonight, closeAt, isLate, lateNeeds, lateStatus, bookLate, cancelLate, askLate, fillLate, latePay, lateHoles, minToFrac, fracToMin, // the cosmic start time and late nights (Dec 12 2026)
    cosmicPrice, setCosmicPrice, cosmicAt, cosmicFair, cosmicHype, cosmicOver, cosmicCrowd, cosmicReport, // the cosmic price (Dec 12 2026)
    // Dec 8 2026: lane reservations, calendar holes
    LB, lbStats, estGame, bookLen, lenText, clockHM, findLaneSlot, laneFree, laneNextFree, laneBusyTo, moveBooking, bookingFix, stuckBookings, laneTimeline, stepLaneBook, phoneCall, lbS, lbById, lbDay, laneOkFor, laneKeeper, lbClose, ctrLanes, deskBook,
    fillHole, holeText,
    // Dec 9 2026: staff hours and overtime; the worker panel
    HOURS, wantFor, wantKind, ensureWant, weekPlan, hoursInfo, rotaHours, dayHours, addShiftCost, otWilling, otOffer, otAskFirst, askOvertime, otPremium, requestOT, workerPanel, addableJobs,
    // Dec 9 2026: jobs you assign to a worker (his queue, ahead of his own rounds; carried to his next shift)
    jobsOf, jobFor, jobDead, jobText, jobAt, jobRole, jobCands, nextShift, assignJob, unassignJob, moveJob, reassignJobs, orphanJobs, stepJobs, jobQueues, objLabel, JOB_MAX,
    // Dec 9 2026: the Fun zone (laser tag and mini golf courses you design, pool, long-drive bays, the roller rink)
    LASER, GOLF, POOLT, DRIVE, RINK, UPGRADES, laserDefault, golfDefault, laserPreset, golfPreset, laserTidy, laserScore, golfScore, golfHoleInfo, okLaser, okGolf, courseOf, courseScore, courseCost, setCourse, upgrade, upgradeInfo,
    FILMS, FILM, CINEMA, cinemaInfo, licenseFilm, cinemaEvent, cinemaEventStatus, theaterSet, theaterRestock, showsOf, nowShowing, boarding, cinemaMorning, stepCinema, cin,
    fzMult, fzMultO, courseMult, fzInfo, fzReport, setMusic, rinkEvent, rinkEventStatus, poolPrize, poolOpponent, poolComp, ADDON, partyAddons, addonText, addonGrade, fzContractOk, recordDrive, driveBoard, djNear, skatesNear, fzHash, LZ_REF, GOLF_REF,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
