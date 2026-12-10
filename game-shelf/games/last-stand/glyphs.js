/* Last Stand: the glyphs (the game's own pictures, drawn in code; not the Game Shelf kit's art.js hook) as small SVGs (original art; an artist's set can replace this module).
 * unit(side, kind, opts): a human unit or an alien silhouette. An unclassified alien is a dark silhouette by its type
 *   (ground walker, heavy, flyer) wearing its marks (the species' signature mark and the type's own mark), in the
 *   colour of its signature. Once the Field Guide identifies it, it is drawn as its race (a few strokes in the race's
 *   colour on top of the same body).
 * kindIcon(kind): the space glyph. node(style): a link node marker. All return SVG markup strings. */
(function (root) {
  'use strict';
  const w = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  // ---------- humans: the resistance ----------
  const HUM = '#4fb3ff', HUM2 = '#1d4f7a';
  function human(k, col) {
    col = col || HUM;
    if (k === 'g') return w('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="${HUM2}"/><circle cx="20" cy="12" r="5" fill="${col}"/><path d="M11 32 q1-12 9-13 q8 1 9 13z" fill="${col}"/><path d="M25 18 l8-6" stroke="#e8eef6" stroke-width="2.2" stroke-linecap="round"/><path d="M14 10 q6-6 12 0" stroke="#0b111b" stroke-width="2" fill="none"/>`);
    if (k === 'h') return w('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="${HUM2}"/><rect x="7" y="17" width="20" height="9" rx="2" fill="${col}"/><rect x="25" y="19" width="8" height="7" rx="1.5" fill="${col}"/><rect x="27" y="20" width="4" height="3" fill="#cfe9ff"/><circle cx="12" cy="28" r="3.4" fill="#0b111b"/><circle cx="28" cy="28" r="3.4" fill="#0b111b"/><path d="M14 17 v-5 h6 M17 12 l10-3" stroke="#e8eef6" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    return w('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="${HUM2}"/><rect x="16" y="17" width="8" height="6" rx="2" fill="${col}"/><g stroke="${col}" stroke-width="2.2"><path d="M16 18 L9 12 M24 18 L31 12 M16 22 L9 28 M24 22 L31 28"/></g><g fill="none" stroke="#e8eef6" stroke-width="1.4"><circle cx="9" cy="12" r="3.6"/><circle cx="31" cy="12" r="3.6"/><circle cx="9" cy="28" r="3.6"/><circle cx="31" cy="28" r="3.6"/></g><circle cx="20" cy="20" r="1.6" fill="#ff4d4d"/>`);
  }
  // ---------- aliens ----------
  // the bodies, by type; marks drawn on top
  const BODY = {
    g: '<path d="M20 6 q7 1 7 9 q0 6-4 8 l3 11 h-3 l-3-9 l-3 9 h-3 l3-11 q-4-2-4-8 q0-8 7-9z"/>',
    h: '<path d="M6 26 q0-14 14-16 q14 2 14 16 l-2 6 h-4 l-2-4 h-12 l-2 4 h-4z"/>',
    f: '<path d="M2 20 q9-8 18-6 q9-2 18 6 q-9-1-12 3 q-3 5-6 9 q-3-4-6-9 q-3-4-12-3z"/>'
  };
  const MARK = {
    // signature marks
    hooks: c => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M12 18 q-4 2-2 6"/><path d="M28 18 q4 2 2 6"/></g><circle cx="12" cy="18" r="1.6" fill="${c}"/><circle cx="28" cy="18" r="1.6" fill="${c}"/>`,
    ridge: c => `<path d="M14 12 l2-3 l2 3 l2-3 l2 3 l2-3 l2 3" stroke="${c}" stroke-width="2" fill="none"/>`,
    hum: c => `<g fill="none" stroke="${c}" stroke-width="1.4" opacity=".9"><circle cx="20" cy="20" r="15"/><circle cx="20" cy="20" r="18" stroke-dasharray="2 3"/></g>`,
    shim: c => `<path d="M6 34 q6-4 10 0 q4 4 8 0 q4-4 10 0" stroke="${c}" stroke-width="1.8" fill="none" stroke-dasharray="3 2"/>`,
    spine: c => `<g stroke="${c}" stroke-width="1.8" stroke-linecap="round"><path d="M15 10 l-3-5 M20 9 v-6 M25 10 l3-5"/></g>`,
    ring: c => `<g fill="none" stroke="${c}" stroke-width="1.6"><ellipse cx="20" cy="17" rx="8" ry="2.5"/><ellipse cx="20" cy="23" rx="9" ry="2.6"/></g>`,
    vent: c => `<g fill="${c}" opacity=".85"><circle cx="13" cy="8" r="2"/><circle cx="16" cy="5" r="1.4"/><circle cx="27" cy="8" r="2"/><circle cx="24" cy="5" r="1.4"/></g>`,
    eyes: c => `<g fill="${c}"><circle cx="17" cy="13" r="1.5"/><circle cx="20" cy="11" r="1.5"/><circle cx="23" cy="13" r="1.5"/><circle cx="18.5" cy="16" r="1.2"/><circle cx="21.5" cy="16" r="1.2"/></g>`,
    // type marks
    stilt: c => `<path d="M17 34 v4 M23 34 v4" stroke="${c}" stroke-width="2"/>`,
    crawl: c => `<path d="M8 34 h24" stroke="${c}" stroke-width="2" stroke-dasharray="2 2"/>`,
    hop: c => `<path d="M10 36 q10-8 20 0" stroke="${c}" stroke-width="1.6" fill="none"/>`,
    pair: c => `<circle cx="32" cy="30" r="3" fill="${c}" opacity=".8"/>`,
    plate: c => `<path d="M10 22 h20 M12 26 h16" stroke="${c}" stroke-width="1.8"/>`,
    dome: c => `<path d="M14 14 q6-8 12 0" stroke="${c}" stroke-width="2" fill="none"/>`,
    tusk: c => `<path d="M8 26 l-5 3 M32 26 l5 3" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`,
    tread: c => `<path d="M8 33 h24" stroke="${c}" stroke-width="3" stroke-dasharray="3 1.5"/>`,
    wing: c => `<path d="M4 20 l6 3 l4-4 M36 20 l-6 3 l-4-4" stroke="${c}" stroke-width="1.6" fill="none"/>`,
    sac: c => `<g fill="${c}" opacity=".7"><circle cx="14" cy="25" r="2.4"/><circle cx="26" cy="25" r="2.4"/></g>`,
    disc: c => `<ellipse cx="20" cy="17" rx="7" ry="2" fill="none" stroke="${c}" stroke-width="1.6"/>`,
    kite: c => `<path d="M20 28 l-4 7 h8z" fill="${c}" opacity=".8"/>`
  };
  // alien(k, { sig, mk, col, race, raceCol, glow, disguised })
  function alien(k, o) {
    o = o || {};
    const col = o.disguised ? '#6b6680' : (o.col || '#b9b0a2');
    const body = `<g fill="${o.race ? o.raceCol || '#3a2f4a' : '#1d1824'}" stroke="${o.race ? o.glow || col : col}" stroke-width="1.2">${BODY[k] || BODY.g}</g>`;
    const marks = o.disguised ? `<text x="20" y="25" font-size="14" text-anchor="middle" fill="#cfc8e0" font-family="sans-serif">?</text>` : (MARK[o.sig] ? MARK[o.sig](col) : '') + (MARK[o.mk] ? MARK[o.mk](col) : '');
    return w('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#0b0912" stroke="${col}" stroke-width="1" opacity=".95"/>${body}${marks}`);
  }
  const unit = (side, k, o) => (side === 'human' ? human(k, o && o.col) : alien(k, o));
  // the marks alone (for the Field Guide's rows)
  const markOnly = (id, col) => w('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#1d1824"/>${MARK[id] ? MARK[id](col || '#ffd27a') : ''}`);
  // ---------- spaces ----------
  const ICON = {
    big: '<path d="M-3.5 4 v-8 h3 v-2 h2 v2 h2 v8z" fill="currentColor"/>',
    hood: '<path d="M-4 4 v-4 l4-3.4 l4 3.4 v4 h-3 v-2.6 h-2 v2.6z" fill="currentColor"/>',
    strong: '<path d="M-4 4 v-6 h1.6 v1.6 h1.6 v-1.6 h1.6 v1.6 h1.6 v-1.6 h1.6 v6z" fill="currentColor"/>',
    under: '<path d="M-4.4 3 a4.4 4.4 0 0 1 8.8 0" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M-2 3 v-1.4 h4 v1.4" fill="currentColor"/>',
    relay: '<path d="M0 -5 l-3.2 9 M0 -5 l3.2 9 M-2 1 h4" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="0" cy="-5" r="1.3" fill="currentColor"/>',
    gate: '<path d="M-4.4 4 l2.6-8 h3.6 l2.6 8z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M0 -3 v1.6 M0 0 v1.6 M0 3 v1" stroke="currentColor" stroke-width="1"/>'
  };
  const kindIcon = k => ICON[k] || '';
  // link node markers: a race's own look once identified, a plain diamond before
  const NODE = {
    takers: c => `<path d="M0 -4 l3 4 l-3 4 l-3-4z" fill="${c}"/><circle r="1.4" fill="#fff"/>`,
    annihilators: c => `<path d="M0 -5 l1.6 5 l-1.6 4 l-1.6-4z" fill="${c}"/>`,
    unseen: c => `<g fill="${c}"><path d="M-2.5 3 l1-6 l1.2 6z"/><path d="M0 3 l1.4-7 l1.2 7z"/><path d="M2 3 l1-4 l1 4z"/></g>`,
    architects: c => `<path d="M0 -5 v9 M-2.4 -3 h4.8" stroke="${c}" stroke-width="1.1"/><circle cy="-4.2" r="1.2" fill="${c}"/>`,
    swarm: c => `<g fill="none" stroke="${c}" stroke-width=".9"><path d="M-3 3 q0-5 3-6 q3 1 3 6"/><path d="M-1.5 3 q0-3 1.5-4 q1.5 1 1.5 4"/></g>`,
    chorus: c => `<rect x="-3" y="-2.4" width="6" height="4.8" rx="1" fill="none" stroke="${c}" stroke-width="1"/><circle cx="-1.3" r=".7" fill="${c}"/><circle cx="1.3" r=".7" fill="${c}"/>`,
    grapes: c => `<path d="M0 -4.6 v2" stroke="${c}" stroke-width=".8"/><g fill="${c}"><circle cx="-1.3" cy="-1.4" r="1.3"/><circle cx="1.3" cy="-1.4" r="1.3"/><circle cy=".9" r="1.3"/><circle cx="-1.2" cy="3" r="1"/><circle cx="1.2" cy="3" r="1"/></g>`,
    reef: c => `<path d="M-3.6 3.4 v-3 h1.8 v-2 h3.6 v2 h1.8 v3z" fill="none" stroke="${c}" stroke-width=".9"/><circle cy="-.2" r=".9" fill="${c}"/>`,
    plain: c => `<path d="M0 -3.6 l3.6 3.6 l-3.6 3.6 l-3.6-3.6z" fill="none" stroke="${c}" stroke-width="1.2"/>`
  };
  const node = (race, col) => (NODE[race] || NODE.plain)(col || '#ffd27a');
  // a salvage hauler (map units, centred): a flatbed with crates, and how many loads it carries
  const hauler = (col, n) => `<g><rect x="-3.6" y="-1.6" width="7.2" height="2.6" rx=".5" fill="#1b2b2a" stroke="${col}" stroke-width=".5"/><rect x="-3" y="-3.2" width="2" height="1.8" fill="${col}"/><rect x="-.7" y="-3.6" width="2.2" height="2.2" fill="${col}" opacity=".8"/><circle cx="-2.2" cy="1.4" r=".8" fill="#0b111b"/><circle cx="2.2" cy="1.4" r=".8" fill="#0b111b"/><text x="4.4" y="1" font-size="2.6" font-weight="800" fill="${col}" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0b111b" stroke-width=".5">${n}</text></g>`;
  // the Spire at its stage (0-4; map units, standing on the space's centre)
  function spire(stage, col) {
    let o = `<path d="M-3.4 2.6 h6.8" stroke="${col}" stroke-width=".7"/>`;
    for (let i = 0; i < 4; i++) { const w2 = 2.8 - i * 0.6, y = 2.4 - (i + 1) * 2.2; o += i < stage ? `<rect x="${-w2}" y="${y}" width="${w2 * 2}" height="2" fill="${col}" stroke="#0b111b" stroke-width=".25"/>` : `<rect x="${-w2}" y="${y}" width="${w2 * 2}" height="2" fill="none" stroke="${col}" stroke-width=".25" stroke-dasharray=".6 .5" opacity=".7"/>`; }
    if (stage >= 4) o += `<path d="M0 -6.6 v-2.2" stroke="${col}" stroke-width=".6"/><circle cy="-9" r=".7" fill="#fff"/>`;
    return `<g>${o}</g>`;
  }
  // a hijack's tell on one of your own units: the radio light in the wrong colour, softly pulsing
  const TELL = '#e6f8ff';
  const tell = () => `<circle cx="31" cy="9" r="5.2" fill="${TELL}" stroke="#5fd0ff" stroke-width="1.6"><animate attributeName="opacity" values="1;.35;1" dur="1.4s" repeatCount="indefinite"/></circle>`;
  const hijacked = k => human(k).replace('</svg>', tell() + '</svg>');
  root.LSArt = { unit, human, alien, markOnly, kindIcon, node, hauler, spire, hijacked, tell, TELL, HUM };
})(typeof window !== 'undefined' ? window : globalThis);
