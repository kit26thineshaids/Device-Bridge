"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";

const GLYPHS = "01010110ABCDEF>#$_/\\{}[]<>";

/**
 * Live Hacker Matrix Digital Rain background canvas.
 * Stays subtle behind cards for crisp readability, pauses when tab is hidden,
 * and respects prefers-reduced-motion.
 */
export function LiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let timerId: number | null = null;
    let paused = false;

    const fontSize = 14;
    let columns = Math.ceil(width / fontSize);
    let drops: number[] = [];

    const initDrops = () => {
      columns = Math.ceil(width / fontSize);
      drops = Array.from({ length: columns }, () =>
        Math.floor(Math.random() * -(height / fontSize))
      );
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      initDrops();
    };
    resize();

    const isDark = theme === "dark";
    // Clear immediately on theme switch so opposite-theme trails never linger
    ctx.fillStyle = isDark ? "#020805" : "#f0fdf6";
    ctx.fillRect(0, 0, width, height);

    const draw = () => {
      if (paused) return;

      // Soft trail fade
      ctx.fillStyle = isDark
        ? "rgba(2, 8, 5, 0.08)"
        : "rgba(240, 253, 246, 0.14)";
      ctx.fillRect(0, 0, width, height);

      ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

      for (let i = 0; i < drops.length; i++) {
        // Sparse columns keep text readable and sleek
        if (i % 2 === 1) continue;

        const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        if (y > -fontSize && y < height + fontSize) {
          // Bright leading glyph
          ctx.fillStyle = isDark
            ? "rgba(0, 255, 136, 0.28)"
            : "rgba(5, 150, 105, 0.18)";
          ctx.fillText(char, x, y);

          // Trailing emerald glyph
          if (y - fontSize > 0) {
            ctx.fillStyle = isDark
              ? "rgba(16, 185, 129, 0.12)"
              : "rgba(16, 185, 129, 0.08)";
            ctx.fillText(GLYPHS[(i + drops[i]) % GLYPHS.length], x, y - fontSize);
          }
        }

        if (y > height && Math.random() > 0.965) {
          drops[i] = Math.floor(Math.random() * -20);
        }
        drops[i] += 1;
      }
    };

    if (!prefersReduced) {
      // Slightly slower interval on narrow mobile screens for silky scrolling & lower battery use
      const intervalMs = width < 640 ? 95 : 58;
      timerId = window.setInterval(draw, intervalMs);
    } else {
      // Static subtle snapshot for reduced motion users
      for (let k = 0; k < 18; k++) draw();
    }

    const onVisibility = () => {
      paused = document.hidden;
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timerId !== null) window.clearInterval(timerId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-95"
    />
  );
}
