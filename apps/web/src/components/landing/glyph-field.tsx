"use client";
import { cn } from "@niveshghar/ui/lib/utils";
import { useEffect, useRef } from "react";

/** Cell size in CSS pixels: one glyph per cell. */
const CELL_W = 14;
const CELL_H = 20;
/** Redraws per second. Enough for smooth ripples; more would only cost battery. */
const FPS = 24;
/** How far the cursor's glow reaches, in cells. */
const GLOW = 7;
/** Ripple slots. Each rests a moment between ripples, so 6 to 10 are on screen at any time. */
const RIPPLES = 10;

/** Strokes for a line running across, down, up-right and down-right (canvas y grows downwards). */
const STROKES = ["-", "|", "/", "\\"] as const;
/** For the brightest crests: Gujarati ઘ (ghar, home) most often, then ₹, ૱ (rupee) and ન (nivesh). */
const CRESTS = ["ઘ", "ઘ", "ઘ", "ઘ", "₹", "૱", "ન"] as const;

/** A fixed pseudo-random number for a cell, so a cell keeps its glyph instead of flickering every frame. */
const hash = (x: number, y: number, k = 0) => (((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 997;

/** Opacity per strength level: kept low so the field glows rather than shines. */
const ALPHA = [0, 0.07, 0.13, 0.19, 0.3] as const;
/** Cells are taller than wide; distances are measured in cell widths so rings come out round. */
const ASPECT = CELL_H / CELL_W;

type Ripple = {
  x: number;
  y: number;
  /** When it starts and how long it lives, in ms. */
  born: number;
  life: number;
  /** How far its front travels, in cell widths. */
  reach: number;
  /** Ring spacing: larger is tighter rings. */
  tight: number;
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Ripples that appear at random spots, spread out as a few short rings and fade, over a faint field of drifting
 * wave lines. Each stroke points along the line under it; the ring crests are mostly ઘ (ghar), with some ₹,
 * ૱ and ન. Drawn on one canvas in the
 * theme's foreground colour, so it turns from day to night with the theme. It stops drawing when off screen or
 * in a hidden tab, and stays still for visitors who prefer less motion.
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

    const spawn = (now: number, first = false): Ripple => ({
      x: rand(0, cols),
      y: rand(0, rows),
      // At start they are spread through their lives, so the field is busy from the first frame.
      born: first ? now - rand(0, 4000) : now + rand(0, 1200),
      life: rand(2600, 5000),
      reach: rand(6, 16),
      tight: rand(1.4, 2.4),
    });
    let ripples: Ripple[] = [];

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
      ripples = Array.from({ length: RIPPLES }, () => spawn(performance.now(), true));
    };

    const draw = (now: number) => {
      const t = seed + now / 2500;
      const { width, height } = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;

      // Where each live ripple's front is now, and how strong it is: up fast in the first quarter, then a quick fade.
      const live: { x: number; y: number; front: number; amp: number; tight: number }[] = [];
      ripples = ripples.map((r) => {
        const age = (now - r.born) / r.life;
        if (age >= 1) return spawn(now);
        const amp = age < 0.25 ? age / 0.25 : ((1 - age) / 0.75) ** 2;
        if (age > 0) live.push({ x: r.x, y: r.y, front: age * r.reach, amp, tight: r.tight });
        return r;
      });

      // Glyphs are bucketed by strength so the alpha changes only five times a frame.
      const buckets: [number, number, string][][] = [[], [], [], [], []];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // Faint drifting waves underneath.
          const a = x * 0.2 + t * 1.3;
          const b = y * 0.3 - t * 0.9;
          const c = (x + y) * 0.13 - t * 0.6;
          let v = ((Math.sin(a) * Math.cos(b) + Math.sin(c) * 0.8 + 1.8) / 3.6) * 0.78;
          let gx = 0.2 * Math.cos(a) * Math.cos(b) + 0.104 * Math.cos(c);
          let gy = -0.3 * Math.sin(a) * Math.sin(b) + 0.104 * Math.cos(c);

          // Ripples: a few short rings around the front, strongest at the front itself.
          let strongest = 0;
          for (const r of live) {
            const dx = x - r.x;
            const dy = (y - r.y) * ASPECT;
            const dist = Math.hypot(dx, dy);
            const off = dist - r.front;
            if (off > 2 || off < -6) continue;
            const ring = r.amp * Math.exp(-(off * off) / 9) * (0.5 + 0.5 * Math.cos(off * r.tight));
            v += ring * 0.75;
            if (ring > strongest && dist > 0) {
              // Rings run round the centre, so the stroke here follows the circle.
              strongest = ring;
              gx = dx;
              gy = dy;
            }
          }

          if (mouse) {
            const mx = (x * CELL_W - mouse.x) / (CELL_W * GLOW);
            const my = (y * CELL_H - mouse.y) / (CELL_W * GLOW);
            v += Math.exp(-(mx * mx + my * my)) * 0.3;
          }

          const level = Math.min(4, Math.floor(v * 5.2) - 1);
          if (level < 1) continue;
          let glyph = "·";
          if (level === 4) glyph = CRESTS[hash(x, y) % CRESTS.length]!;
          // The band below the crests: half ઘ, a quarter ₹, and a quarter left as lines (below).
          else if (level === 3 && hash(x, y, 1) % 4 < 2) glyph = "ઘ";
          else if (level === 3 && hash(x, y, 1) % 4 === 2) glyph = "₹";
          else if (level >= 2) {
            // The line runs at right angles to the slope of the field here.
            const angle = Math.atan2(gx, -gy);
            const octant = Math.round(((angle + Math.PI) / Math.PI) * 4) % 4;
            glyph = STROKES[[0, 3, 1, 2][octant]!]!;
          }
          buckets[level]!.push([x, y, glyph]);
        }
      }
      for (let level = 1; level < 5; level++) {
        ctx.globalAlpha = ALPHA[level]!;
        for (const [x, y, glyph] of buckets[level]!) {
          ctx.fillText(glyph, x * CELL_W + CELL_W / 2, y * CELL_H + CELL_H / 2);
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
    draw(performance.now());
    start();

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => (mouse = null);
    const onVisibility = () => (document.hidden ? stop() : start());
    const sized = new ResizeObserver(() => {
      resize();
      draw(performance.now());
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
      draw(performance.now());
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
