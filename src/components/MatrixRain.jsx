import React, { useEffect, useRef } from 'react';

const GLYPHS = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ#$%*+-:<>';

/**
 * Subtle hacker matrix code-rain canvas matching the charcoal & ice-cyan palette.
 */
export default function MatrixRain({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    const fontSize = 13;
    let drops = [];
    let columnActive = [];

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.max(1, Math.floor(width / 22));
      drops = Array.from({ length: cols }, () => Math.random() * (height / fontSize));
      // Denser columns along edges, sparser in center like the reference hologram backdrop
      columnActive = Array.from({ length: cols }, (_, i) => {
        const norm = Math.abs((i / Math.max(1, cols - 1)) * 2 - 1);
        return Math.random() < 0.25 + norm * 0.65;
      });
    };

    resize();
    window.addEventListener('resize', resize);

    let lastTime = 0;
    const draw = (time) => {
      animId = requestAnimationFrame(draw);
      if (time - lastTime < 55) return;
      lastTime = time;

      ctx.fillStyle = 'rgba(11, 14, 17, 0.22)';
      ctx.fillRect(0, 0, width, height);
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        if (!columnActive[i]) continue;
        const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const x = i * 22 + 6;
        const y = drops[i] * fontSize;

        // Bright head glyph + soft teal trail
        ctx.fillStyle = Math.random() > 0.85 ? 'rgba(204, 251, 241, 0.85)' : 'rgba(94, 234, 212, 0.42)';
        ctx.fillText(char, x, y);

        if (y > height && Math.random() > 0.96) {
          drops[i] = 0;
        } else {
          drops[i] += 0.72;
        }
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
