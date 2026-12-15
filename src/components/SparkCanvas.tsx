import React, { useEffect, useRef } from 'react';

export interface SparkBurstOptions {
  x?: number; // viewport X (defaults to center-left hit zone if omitted)
  y?: number; // viewport Y
  count?: number;
  intensity?: 'normal' | 'combo';
}

export function emitSparks(options: SparkBurstOptions = {}) {
  window.dispatchEvent(new CustomEvent('fretglow-spark', { detail: options }));
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const COLORS_NORMAL = ['#ffffff', '#fff3b0', '#ffb800', '#ff6b00', '#ff2a54'];
const COLORS_COMBO = ['#ffffff', '#ffe066', '#ffb800', '#ff6b00', '#ff2a54', '#38bdf8'];

export const SparkCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: Particle[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const onSpark = (e: Event) => {
      const detail = (e as CustomEvent<SparkBurstOptions>).detail ?? {};
      const cx = detail.x ?? window.innerWidth * 0.28;
      const cy = detail.y ?? window.innerHeight * 0.42;
      const isCombo = detail.intensity === 'combo';
      const count = detail.count ?? (isCombo ? 42 : 20);
      const palette = isCombo ? COLORS_COMBO : COLORS_NORMAL;

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (isCombo ? 3.5 : 2.2) + Math.random() * (isCombo ? 8.5 : 5.8);
        const maxLife = 0.32 + Math.random() * (isCombo ? 0.55 : 0.35);
        particles.push({
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isCombo ? 2.6 : 1.6),
          life: maxLife,
          maxLife,
          size: 1.5 + Math.random() * (isCombo ? 3.2 : 2.3),
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    };

    window.addEventListener('fretglow-spark', onSpark);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (particles.length > 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'lighter';

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          const prevX = p.x;
          const prevY = p.y;

          p.life -= dt;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }

          p.vy += 15 * dt; // Gravity
          p.vx *= 0.96; // Air drag
          p.x += p.vx;
          p.y += p.vy;

          const alpha = Math.max(0, p.life / p.maxLife);

          // Glowing spark streak
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Hot core dot
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = alpha * 0.85;
          ctx.fill();
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('fretglow-spark', onSpark);
    };
  }, []);

  return <canvas ref={canvasRef} className="spark-canvas-overlay" />;
};
