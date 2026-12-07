import { useEffect, useRef } from 'react';

interface OfficeRainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

function createDrops(count: number): OfficeRainDrop[] {
  let seed = 77319;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    x: rand(),
    y: rand(),
    len: 16 + rand() * 18,
    speed: 0.55 + rand() * 0.45
  }));
}

export function OfficeRainCanvas({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dropsRef = useRef<OfficeRainDrop[] | null>(null);
  const rafRef = useRef<number>(0);
  const drawRef = useRef<((dt: number) => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Scale rain density proportionally to viewport area (base 64 at 1280x800)
      const areaRatio = Math.max(0.5, Math.min(1.8, (width * height) / (1280 * 800)));
      const targetCount = Math.round(64 * areaRatio);
      if (!dropsRef.current || Math.abs(dropsRef.current.length - targetCount) > 12) {
        dropsRef.current = createDrops(targetCount);
      }
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(214, 224, 238, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const drop of dropsRef.current ?? []) {
        if (dt > 0) {
          drop.y = (drop.y + drop.speed * dt) % 1;
          drop.x = (drop.x + drop.speed * 0.12 * dt) % 1;
        }
        const rx = drop.x * width * 0.72;
        const ry = drop.y * height * 0.78;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + drop.len * 0.18, ry + drop.len);
      }
      ctx.stroke();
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

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopLoop();
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
