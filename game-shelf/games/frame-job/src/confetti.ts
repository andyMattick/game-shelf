// A small canvas confetti burst (replaces canvas-confetti). Gold, paper and gallery colours; respects reduced motion.
export function confetti(colors = ['#e8c45a', '#f4efe2', '#b8453a', '#3d68b8', '#3f9a62']) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90';
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; document.body.appendChild(cv);
  const g = cv.getContext('2d')!; g.scale(dpr, dpr);
  const bits = Array.from({ length: 140 }, (_, i) => ({ x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .45, vx: (Math.random() - .5) * 11, vy: -Math.random() * 13 - 4, r: Math.random() * 6, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, s: (Math.random() - .5) * .3, c: colors[i % colors.length] }));
  const t0 = performance.now();
  const step = (t: number) => {
    const age = t - t0; g.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) { b.vy += .32; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.s; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.max(0, 1 - age / 2600); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
    if (age < 2600) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
