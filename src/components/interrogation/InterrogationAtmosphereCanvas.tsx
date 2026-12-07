import { useEffect, useRef } from 'react';

interface InterrogationAtmosphereCanvasProps {
  reducedMotion: boolean;
  stress: number;
  isBroken: boolean;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

function createDustMotes(count: number): DustMote[] {
  let seed = 418921;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    // Concentrated inside the central spotlight cone (x ~ 0.25..0.75, y ~ 0.14..0.82)
    x: 0.24 + rand() * 0.52,
    y: 0.14 + rand() * 0.68,
    r: 0.9 + rand() * 1.6,
    vx: (rand() - 0.5) * 0.012,
    vy: -0.004 - rand() * 0.011,
    alpha: 0.14 + rand() * 0.34,
    phase: rand() * Math.PI * 2
  }));
}

export function InterrogationAtmosphereCanvas({
  reducedMotion,
  stress,
  isBroken
}: InterrogationAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motesRef = useRef<DustMote[] | null>(null);
  const stressRef = useRef(stress);
  const isBrokenRef = useRef(isBroken);
  const rafRef = useRef<number>(0);
  const drawRef = useRef<((dt: number) => void) | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    stressRef.current = stress;
    isBrokenRef.current = isBroken;
  }, [isBroken, stress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!motesRef.current) {
      motesRef.current = createDustMotes(38);
    }

    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (dt: number) => {
      if (dt > 0) {
        elapsedRef.current += dt;
      }

      ctx.clearRect(0, 0, width, height);
      const t = elapsedRef.current;
      const tension = Math.min(1, stressRef.current / 100);
      const critical = isBrokenRef.current || stressRef.current >= 75;
      const speedMult = 1 + tension * 0.95;

      for (const m of motesRef.current ?? []) {
        if (dt > 0) {
          const sway = Math.sin(t * 1.4 + m.phase) * 0.006;
          m.x += (m.vx + sway) * speedMult * dt;
          m.y += m.vy * speedMult * dt;

          if (m.y < 0.13) {
            m.y = 0.82;
            m.x = 0.28 + ((m.phase / (Math.PI * 2)) * 0.44);
          }
          if (m.x < 0.2) m.x = 0.78;
          if (m.x > 0.8) m.x = 0.22;
        }

        // Fade motes naturally near cone edges
        const dxCenter = Math.abs(m.x - 0.5) / 0.28;
        const coneMask = Math.max(0, 1 - dxCenter * dxCenter);
        const flicker = 0.72 + 0.28 * Math.sin(t * 2.1 + m.phase);
        const alpha = m.alpha * coneMask * flicker * (0.85 + tension * 0.45);
        if (alpha <= 0.01) continue;

        ctx.fillStyle = critical
          ? `rgba(248, 165, 110, ${alpha.toFixed(3)})`
          : `rgba(250, 215, 145, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawRef.current = draw;
    resize();
    draw(0);

    const onResize = () => {
      resize();
      draw(0);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      drawRef.current = null;
    };
  }, []);

  useEffect(() => {
    const stopLoop = () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };

    if (reducedMotion) {
      stopLoop();
      return;
    }

    let last = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        stopLoop();
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      drawRef.current?.(dt);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (document.hidden || rafRef.current) return;
      last = performance.now();
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopLoop();
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
