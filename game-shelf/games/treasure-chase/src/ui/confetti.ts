// A small confetti burst on a full-screen canvas (replaces the canvas-confetti package). Paper-and-brass colours.
export function confetti({ count = 90, originY = 0.55 } = {}) {
  if (typeof document === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90';
  document.body.appendChild(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr);
  const g = c.getContext('2d')!;
  const colors = ['#ecc155', '#f6d77e', '#c4402f', '#3f9e70', '#f4ead3', '#6fb1d6'];
  const bits = Array.from({ length: count }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = (9 + Math.random() * 9) * dpr;
    return { x: W / 2, y: H * originY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      w: (6 + Math.random() * 6) * dpr, h: (3 + Math.random() * 4) * dpr, c: colors[(Math.random() * colors.length) | 0] };
  });
  let t = 0;
  const step = () => {
    g.clearRect(0, 0, W, H); t++;
    for (const b of bits) {
      b.vy += 0.35 * dpr; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.max(0, 1 - t / 160); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    if (t < 160) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
