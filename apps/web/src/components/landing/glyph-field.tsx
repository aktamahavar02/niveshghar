"use client";
import { cn } from "@niveshghar/ui/lib/utils";
import { useEffect, useRef } from "react";

/** Cell size in CSS pixels: one glyph per cell. */
const CELL_W = 14;
const CELL_H = 20;
/** Redraws per second. The land drifts slowly, so more would only cost battery. */
const FPS = 24;
/** Terrain features per cell: smaller is broader hills. */
const SCALE = 0.11;
/** Height between two contour lines, on a 0 to 1 terrain. About 12 lines from the lowest ground to the highest. */
const SPACING = 0.08;
/** Every fifth contour is an index contour, drawn stronger, as on a survey map. */
const INDEX_EVERY = 5;
/** How far the hill under the cursor spreads, in cells, and how tall it is. */
const HILL_REACH = 6;
const HILL_HEIGHT = 0.2;
/** Terrain drift speed. */
const SPEED = 0.35;

/**
 * Contour lines are written as ઘર (ghar, home) over and over. Gujarati has no straight strokes to point along a
 * line, and a line one cell wide already shows its own direction.
 */
const LINE = ["ઘ", "ર"] as const;
/** For hilltops: ₹ and ૱ (rupee) and ન (nivesh), set apart from the ઘર of the lines. */
const CRESTS = ["₹", "₹", "૱", "ન"] as const;

/** A fixed pseudo-random number for a cell, so a cell keeps its glyph instead of flickering every frame. */
const hash = (x: number, y: number, k = 0) => (((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 997;

/** Opacity per strength level: kept low so the field glows rather than shines. */
const ALPHA = [0, 0.06, 0.12, 0.19, 0.3] as const;
/** Cells are taller than wide; distances are measured in cell widths so hills come out round. */
const ASPECT = CELL_H / CELL_W;

/** A few crossing sine waves: smooth rolling ground, roughly -1.6 to 1.6. */
function waves(x: number, y: number, t: number) {
  return (
    Math.sin(0.7 * x + 0.25 * t) * Math.cos(0.55 * y + 0.2 * t) * 0.55 +
    Math.sin(1.4 * x + 1.1 * y + 0.12 * t) * 0.25 +
    Math.sin(0.35 * x - 0.3 * t) * Math.cos(0.45 * y + 0.22 * t) * 0.55 +
    Math.sin(0.45 * (x - y) + 0.3 * t) * 0.3
  );
}

/** Terrain height from 0 to 1: broad hills with two finer layers on top, so the contours wobble like real land. */
function terrain(x: number, y: number, t: number) {
  const h = waves(x, y, t) + 0.4 * waves(2.1 * x, 2.1 * y, 0.7 * t) + 0.15 * waves(4.3 * x, 4.3 * y, 0.4 * t);
  return Math.max(0, Math.min(1, (h + 1.8) / 3.6));
}

/**
 * A drifting contour map of rolling land, in text. Each contour line is one cell wide and reads ઘરઘર along its
 * length, like names lettered along a survey sheet; every fifth contour is stronger, the high ground is dotted,
 * and the hilltops carry ₹, ૱ and ન. The cursor raises a hill that the contours bend around.
 * Drawn on one canvas in the --foreground colour where it sits, so it follows the theme, and a `dark` wrapper
 * turns it light on a black band. It stops
 * drawing when off screen or in a hidden tab, and stays still for visitors who prefer less motion.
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
    let width = 0;
    let height = 0;
    /** Heights with a one-cell border, so every cell has neighbours for its slope. */
    let heights = new Float32Array(0);
    let color = "#888";
    /** Where the cursor is, in cells, and where its hill is now: the hill glides after it and sinks when it leaves. */
    let target: { x: number; y: number } | null = null;
    const hill = { x: 0, y: 0, h: 0 };
    let raf = 0;
    let last = 0;
    let visible = true;
    // A random start, so the land differs on every visit.
    const seed = Math.random() * 1000;

    const readColor = () => {
      color = getComputedStyle(canvas).getPropertyValue("--foreground").trim() || "#888";
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ({ width, height } = canvas.getBoundingClientRect());
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `13px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      cols = Math.ceil(width / CELL_W);
      rows = Math.ceil(height / CELL_H);
      heights = new Float32Array((cols + 2) * (rows + 2));
    };

    const draw = (now: number) => {
      const t = seed + (now / 1000) * SPEED;

      if (target) {
        // Glide a fifth of the way each frame; jump there if the hill had sunk, so it rises under the cursor.
        const k = hill.h < 0.01 ? 1 : 0.2;
        hill.x += (target.x - hill.x) * k;
        hill.y += (target.y - hill.y) * k;
      }
      hill.h += ((target ? HILL_HEIGHT : 0) - hill.h) * 0.08;

      const stride = cols + 2;
      for (let y = -1; y <= rows; y++) {
        for (let x = -1; x <= cols; x++) {
          let h = terrain(x * SCALE, y * SCALE * ASPECT, t);
          if (hill.h > 0.001) {
            const dx = (x - hill.x) / HILL_REACH;
            const dy = ((y - hill.y) * ASPECT) / HILL_REACH;
            h += hill.h * Math.exp(-(dx * dx + dy * dy));
          }
          heights[(y + 1) * stride + x + 1] = h;
        }
      }

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      // Glyphs are bucketed by strength so the alpha changes only five times a frame.
      const buckets: [number, number, string][][] = [[], [], [], [], []];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y + 1) * stride + x + 1;
          const h = heights[i]!;
          // Slope in height per cell width, across and down.
          const gx = (heights[i + 1]! - heights[i - 1]!) / 2;
          const gy = (heights[i + stride]! - heights[i - stride]!) / 2 / ASPECT;
          const slope = Math.hypot(gx, gy);

          // How far this cell is from the nearest contour, in cell widths. Measuring along the slope keeps every
          // line one cell wide, instead of smearing into a blob where the ground is flat.
          const steps = h / SPACING;
          const nearest = Math.round(steps);
          const away = slope > 1e-4 ? (Math.abs(steps - nearest) * SPACING) / slope : Infinity;

          if (away > 0.5) {
            // Off the lines: sparse dots on the high ground only, so hills stand out from valleys.
            if (h > 0.55 && hash(x, y, 2) % 3 === 0) buckets[1]!.push([x, y, "·"]);
            continue;
          }

          const index = nearest % INDEX_EVERY === 0;
          let level = index ? 3 : 2;
          // Steep ground reads as relief: its lines are a step stronger.
          if (slope > 0.05) level++;
          level = Math.min(4, level);

          let glyph: string;
          if (h > 0.72 && hash(x, y) % 3 === 0) {
            glyph = CRESTS[hash(x, y, 1) % CRESTS.length]!;
            level = 4;
          } else {
            // The line runs at right angles to the slope: count cells across for a flat line and down for a
            // steep one, so ઘ and ર take turns along it.
            const along = Math.abs(gy) >= Math.abs(gx) ? x : y;
            glyph = LINE[along % 2]!;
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
      target = { x: (e.clientX - r.left) / CELL_W, y: (e.clientY - r.top) / CELL_H };
    };
    const onLeave = () => (target = null);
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
