import { useEffect, useRef } from "react";

type HslParts = { h: string; s: string; l: string };

const parseCssHslParts = (raw: string): HslParts | null => {
  // Expected: "153 100% 50%"
  const parts = raw.trim().split(/\s+/g).filter(Boolean);
  if (parts.length < 3) return null;
  const [h, s, l] = parts;
  return { h, s, l };
};

const toHsla = ({ h, s, l }: HslParts, alpha: number) => `hsla(${h}, ${s}, ${l}, ${alpha})`;

const ParticleField = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const primaryPartsRef = useRef<HslParts>({ h: "153", s: "100%", l: "50%" });
  const secondaryPartsRef = useRef<HslParts>({ h: "193", s: "100%", l: "50%" });

  useEffect(() => {
    const readPaletteFromCss = () => {
      if (typeof document === "undefined") return;
      const root = document.documentElement;
      const primaryRaw = getComputedStyle(root).getPropertyValue("--primary").trim();
      primaryPartsRef.current = parseCssHslParts(primaryRaw) ?? { h: "153", s: "100%", l: "50%" };

      const secondaryRaw = getComputedStyle(root).getPropertyValue("--secondary").trim();
      secondaryPartsRef.current = parseCssHslParts(secondaryRaw) ?? { h: "193", s: "100%", l: "50%" };
    };

    readPaletteFromCss();

    // In Expert Mode, CSS variables change on the <html> via the .expert-mode class.
    // Observe class toggles so the canvas updates immediately WITHOUT reinitializing particles.
    const mo = new MutationObserver(() => readPaletteFromCss());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      // Prevent cumulative scaling on repeated resizes
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = 40;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.offsetWidth,
      y: Math.random() * canvas.offsetHeight,
      // Slow drift (avoid jitter/flicker)
      vx: (Math.random() - 0.5) * 0.16,
      vy: (Math.random() - 0.5) * 0.16,
      r: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.4 + 0.1,
      tone: Math.random() < 0.5 ? "primary" : "secondary",
    }));

    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      const primaryParts = primaryPartsRef.current;
      const secondaryParts = secondaryPartsRef.current;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        // Primary/secondary hues from CSS variables
        ctx.fillStyle = p.tone === "secondary" ? toHsla(secondaryParts, p.opacity) : toHsla(primaryParts, p.opacity);
        ctx.fill();
      }

      // Draw faint connections (constellation/network)
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            const alpha = 0.06 * (1 - dist / 100);
            const strokeParts =
              particles[i].tone === "secondary" || particles[j].tone === "secondary" ? secondaryParts : primaryParts;
            ctx.strokeStyle = toHsla(strokeParts, alpha);
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(draw);
    };
    draw();

    // Pause the animation loop while the tab is in the background (saves CPU/battery).
    const handleVisibility = () => {
      cancelAnimationFrame(animId);
      if (!document.hidden) animId = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
      mo.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};

export default ParticleField;
