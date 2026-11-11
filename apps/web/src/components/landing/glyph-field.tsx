"use client";
import { cn } from "@niveshghar/ui/lib/utils";
import { useEffect, useRef } from "react";

/** Cell size in CSS pixels: one glyph per cell. */
const CELL_W = 14;
const CELL_H = 20;
/** Redraws per second. The waves are slow, so more would only cost battery. */
const FPS = 24;
/** How far the cursor's glow reaches, in cells. */
const GLOW = 7;

/** Glyphs from faint to strong. Empty means the cell is left blank. */
const RAMP = ["", "·", "/", "₹", "₹"] as const;

/**
 * A field of ₹ and slash glyphs drifting in slow, overlapping waves, brighter around the cursor. Drawn on one
 * canvas in the theme's foreground colour, so it turns from day to night with the theme. It stops drawing when
 * off screen or in a hidden tab, and stays still for visitors who prefer less motion.
 */
export default function GlyphField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cols = 0;
    let rows = 0;
    let color = "#888";
    let mouse: { x: number; y: number } | null = null;
    let raf = 0;
    let last = 0;
    let visible = true;
    // A random start, so the pattern differs on every visit.
    const seed = Math.random() * 1000;

    const readColor = () => {
      color = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() || "#888";
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `13px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      cols = Math.ceil(width / CELL_W);
      rows = Math.ceil(height / CELL_H);
    };

    const draw = (time: number) => {
      const t = seed + time / 4000;
      const { width, height } = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      // Glyphs are bucketed by strength so the alpha changes only five times a frame.
      const buckets: [number, number, number][][] = [[], [], [], [], []];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // Three slow waves at different angles and speeds; their sum looks random but drifts smoothly.
          let v =
            Math.sin(x * 0.11 + t * 1.3) * Math.cos(y * 0.17 - t * 0.9) +
            Math.sin((x + y) * 0.07 - t * 0.6) * 0.8 +
            Math.cos(x * 0.031 - y * 0.09 + t * 0.4) * 0.6;
          v = (v + 2.4) / 4.8;
          if (mouse) {
            const dx = (x * CELL_W - mouse.x) / (CELL_W * GLOW);
            const dy = (y * CELL_H - mouse.y) / (CELL_W * GLOW);
            v += Math.exp(-(dx * dx + dy * dy)) * 0.55;
          }
          const level = Math.min(4, Math.floor(v * 5.2) - 1);
          if (level < 1) continue;
          buckets[level]!.push([x, y, level]);
        }
      }
      for (let level = 1; level < 5; level++) {
        ctx.globalAlpha = [0, 0.18, 0.28, 0.38, 0.6][level]!;
        for (const [x, y] of buckets[level]!) {
          ctx.fillText(RAMP[level]!, x * CELL_W + CELL_W / 2, y * CELL_H + CELL_H / 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (time - last < 1000 / FPS) return;
      last = time;
      draw(time);
    };
    const start = () => {
      if (!still && visible && !document.hidden && !raf) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    readColor();
    resize();
    draw(0);
    start();

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => (mouse = null);
    const onVisibility = () => (document.hidden ? stop() : start());
    const sized = new ResizeObserver(() => {
      resize();
      draw(last);
    });
    sized.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      visible ? start() : stop();
    });
    seen.observe(canvas);
    // The theme toggle swaps the class on <html>: pick up the new colour and redraw at once.
    const themed = new MutationObserver(() => {
      readColor();
      draw(last);
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (!still) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      sized.disconnect();
      seen.disconnect();
      themed.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none size-full", className)} />;
}
