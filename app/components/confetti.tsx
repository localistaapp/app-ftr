import { useEffect, useRef } from "react";

/*
 * A one-off confetti burst over its parent (which must be position: relative).
 * Drawn on a canvas, runs for about three seconds, then removes itself. Skipped
 * entirely when the visitor prefers reduced motion.
 */

const colors = ["#9fd3ae", "#e6f0e8", "#ffffff", "#fbae50", "#f472b6", "#60a5fa", "#facc15", "#34d399"];
const durationMs = 3200;

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
  round: boolean;
};

export function Confetti() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);

    // Two bursts from the lower corners, angled up and inwards.
    const burst = (originX: number, direction: 1 | -1): Piece[] =>
      Array.from({ length: 70 }, () => {
        const angle = (-Math.PI / 2) + direction * (Math.random() * 0.9 + 0.15);
        const speed = Math.random() * 9 + 7;
        return {
          x: originX,
          y: height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() * 6 + 5,
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.3,
          color: colors[Math.floor(Math.random() * colors.length)],
          round: Math.random() < 0.3,
        };
      });
    const pieces = [...burst(width * 0.08, 1), ...burst(width * 0.92, -1)];

    let frame = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const elapsed = now - start;
      context.clearRect(0, 0, width, height);
      context.globalAlpha = Math.max(0, 1 - Math.max(0, elapsed - durationMs * 0.6) / (durationMs * 0.4));
      for (const p of pieces) {
        p.vy += 0.22; // gravity
        p.vx *= 0.99; // air resistance
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rotation);
        context.fillStyle = p.color;
        if (p.round) {
          context.beginPath();
          context.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        context.restore();
      }
      if (elapsed < durationMs) frame = requestAnimationFrame(draw);
      else canvas.style.display = "none";
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />;
}
