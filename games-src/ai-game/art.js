/* Signal & Noise — art drawn in code: AI emblems, case-file portraits, player badges (all SVG strings). */
(function (root) {
  'use strict';
  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let uid = 0;

  function lanternSVG(px, glow) {
    const id = 'lg' + (uid++);
    return `<svg viewBox="0 0 100 100" width="${px}" height="${px}" aria-hidden="true"><defs>
      <radialGradient id="${id}a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff4d6"/><stop offset=".35" stop-color="#ffc061"/><stop offset=".75" stop-color="#ff8a1f" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a8"/><stop offset="1" stop-color="#d9731a"/></linearGradient></defs>
      ${glow !== false ? `<circle cx="50" cy="50" r="48" fill="url(#${id}a)" opacity=".55"/>` : ''}
      <circle cx="50" cy="50" r="36" fill="none" stroke="url(#${id}b)" stroke-width="2.5" opacity=".9"/>
      <circle cx="50" cy="50" r="28" fill="none" stroke="#ffc061" stroke-width="1" stroke-dasharray="2 4" opacity=".8"/>
      <path d="M50 26 C60 38 64 46 64 54 A14 14 0 0 1 36 54 C36 46 40 38 50 26Z" fill="url(#${id}b)"/>
      <path d="M50 40 C55 47 57 51 57 56 A7 7 0 0 1 43 56 C43 51 45 47 50 40Z" fill="#fff4d6"/>
      <path d="M38 74 H62 M42 79 H58" stroke="#ffc061" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }
  function meridianSVG(px, glow) {
    const id = 'mg' + (uid++);
    return `<svg viewBox="0 0 100 100" width="${px}" height="${px}" aria-hidden="true"><defs>
      <radialGradient id="${id}a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".4" stop-color="#6fa6d6" stop-opacity=".35"/><stop offset="1" stop-color="#6fa6d6" stop-opacity="0"/></radialGradient></defs>
      ${glow !== false ? `<circle cx="50" cy="50" r="48" fill="url(#${id}a)" opacity=".5"/>` : ''}
      <polygon points="50,12 83,31 83,69 50,88 17,69 17,31" fill="none" stroke="#A9D3F5" stroke-width="2.5"/>
      <polygon points="50,24 72,37 72,63 50,76 28,63 28,37" fill="#102033" stroke="#6fa6d6" stroke-width="1.5"/>
      <path d="M50 4 V30 M50 70 V96 M4 50 H30 M70 50 H96" stroke="#A9D3F5" stroke-width="1.5" opacity=".7"/>
      <circle cx="50" cy="50" r="9" fill="none" stroke="#6fa6d6" stroke-width="2"/><circle cx="50" cy="50" r="3" fill="#fff"/>
      <path d="M36 50 H44 M56 50 H64 M50 36 V44 M50 56 V64" stroke="#6fa6d6" stroke-width="2"/></svg>`;
  }
  const emblem = (side, px, glow) => side === 'L' ? lanternSVG(px, glow) : meridianSVG(px, glow);

  const SKIN = ['#f2d0b5', '#e0ac87', '#c58c62', '#9b6845', '#70482e', '#f6dcc8'];
  const HAIR = ['#1c1410', '#3b2619', '#6b4423', '#b07a3c', '#d9b97a', '#8c8c8c', '#5b2a1a', '#24304a'];
  const SHIRT = ['#2c3e66', '#5a2b3c', '#2e5a4a', '#5e5a2a', '#3d3d46', '#6b3b1f', '#264d66'];
  function portraitSVG(seed, side, px) {
    const r = srand(seed), id = 'pt' + (uid++);
    const skin = SKIN[Math.floor(r() * SKIN.length)], hair = HAIR[Math.floor(r() * HAIR.length)], shirt = SHIRT[Math.floor(r() * SHIRT.length)];
    const style = Math.floor(r() * 6), glasses = r() < 0.3, collar = r() < 0.5;
    const L = side === 'L';
    const bg0 = L ? '#3a2410' : '#1d3754', bg1 = L ? '#120a05' : '#0f2033';
    const hw = 17 + r() * 3, hh = 21 + r() * 3;
    let hairBack = '', hairFront = '';
    if (style === 0) hairFront = `<path d="M${50 - hw} 40 Q50 ${14 - r() * 4} ${50 + hw} 40 Q${50 + hw - 4} 28 50 26 Q${50 - hw + 4} 28 ${50 - hw} 40Z" fill="${hair}"/>`;
    if (style === 1) { hairBack = `<path d="M${50 - hw - 4} 40 Q50 8 ${50 + hw + 4} 40 L${50 + hw + 6} 78 L${50 - hw - 6} 78Z" fill="${hair}"/>`; hairFront = `<path d="M${50 - hw} 42 Q50 14 ${50 + hw} 42 Q50 30 ${50 - hw} 42Z" fill="${hair}"/>`; }
    if (style === 2) { hairBack = `<circle cx="50" cy="18" r="9" fill="${hair}"/>`; hairFront = `<path d="M${50 - hw} 40 Q50 12 ${50 + hw} 40 Q50 27 ${50 - hw} 40Z" fill="${hair}"/>`; }
    if (style === 3) hairFront = `<path d="M${50 - hw + 2} 36 Q50 22 ${50 + hw - 2} 36" stroke="${hair}" stroke-width="3" fill="none" opacity=".5"/>`;
    if (style === 4) { let c = ''; for (let i = 0; i < 11; i++) { const a = Math.PI * (1.05 + i * 0.09); c += `<circle cx="${50 + Math.cos(a) * (hw + 1)}" cy="${42 + Math.sin(a) * (hh + 1)}" r="${6 + r() * 2}" fill="${hair}"/>`; } hairBack = c; }
    if (style === 5) hairFront = `<path d="M${50 - hw} 44 Q${50 - hw} 18 50 20 Q${50 + hw + 2} 18 ${50 + hw} 36 L${50 + 4} 30 Q${50 - 8} 34 ${50 - hw} 44Z" fill="${hair}"/>`;
    const eyesY = 44 + r() * 2;
    return `<svg viewBox="0 0 100 110" width="${px}" height="${Math.round(px * 1.1)}" aria-hidden="true"><defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg0}"/><stop offset="1" stop-color="${bg1}"/></linearGradient>
      <pattern id="${id}s" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".22"/></pattern></defs>
      <rect width="100" height="110" fill="url(#${id})"/>
      ${L ? '<circle cx="50" cy="44" r="40" fill="#ff9a3a" opacity=".16"/>' : '<path d="M0 55 H100 M50 0 V110" stroke="#6fa6d6" stroke-width=".6" opacity=".5"/>'}
      ${hairBack}
      <path d="M14 110 Q16 78 50 74 Q84 78 86 110Z" fill="${shirt}"/>
      ${collar ? `<path d="M40 76 L50 90 L60 76" fill="none" stroke="#e8e2d6" stroke-width="3"/>` : ''}
      <rect x="44" y="60" width="12" height="16" rx="5" fill="${skin}"/>
      <ellipse cx="50" cy="44" rx="${hw}" ry="${hh}" fill="${skin}"/>
      <ellipse cx="${50 - hw}" cy="46" rx="3" ry="5" fill="${skin}"/><ellipse cx="${50 + hw}" cy="46" rx="3" ry="5" fill="${skin}"/>
      ${hairFront}
      <ellipse cx="${50 - 7}" cy="${eyesY}" rx="2" ry="2.3" fill="#1a1414"/><ellipse cx="${50 + 7}" cy="${eyesY}" rx="2" ry="2.3" fill="#1a1414"/>
      <path d="M${50 - 11} ${eyesY - 6} q4 -2 8 0 M${50 + 3} ${eyesY - 6} q4 -2 8 0" stroke="${hair}" stroke-width="1.6" fill="none"/>
      <path d="M50 ${eyesY + 3} v7 l-2 2" stroke="#000" stroke-opacity=".25" stroke-width="1.3" fill="none"/>
      <path d="M44 ${eyesY + 15} q6 ${2 + r() * 2} 12 0" stroke="#5a2a2a" stroke-width="1.6" fill="none"/>
      ${glasses ? `<g fill="none" stroke="#111" stroke-width="1.4"><circle cx="${50 - 7}" cy="${eyesY}" r="5"/><circle cx="${50 + 7}" cy="${eyesY}" r="5"/><path d="M${50 - 2} ${eyesY} h4"/></g>` : ''}
      <rect width="100" height="110" fill="url(#${id}s)"/>
      <g stroke="${L ? '#ffc061' : '#A9D3F5'}" stroke-width="2" fill="none">
        <path d="M6 18 V6 H18 M82 6 H94 V18 M94 92 V104 H82 M18 104 H6 V92"/></g>
      ${L ? '' : `<rect x="24" y="16" width="52" height="58" fill="none" stroke="#6fa6d6" stroke-width="1" stroke-dasharray="3 3"/>`}
    </svg>`;
  }

  function badgeSVG(color, initial, px) {
    return `<svg viewBox="0 0 40 40" width="${px}" height="${px}" aria-hidden="true">
      <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="#102033" stroke="${color}" stroke-width="2"/>
      <polygon points="20,7 31,13.5 31,26.5 20,33 9,26.5 9,13.5" fill="${color}" opacity=".18"/>
      <text x="20" y="25.5" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="15" fill="${color}">${String(initial || '?').slice(0, 1).toUpperCase().replace(/[<&>"]/g, '')}</text></svg>`;
  }

  root.SNArt = { emblem, lanternSVG, meridianSVG, portraitSVG, badgeSVG, srand };
})(typeof window !== 'undefined' ? window : globalThis);
