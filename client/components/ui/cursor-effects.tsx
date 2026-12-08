"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE =
  'a, button, [role="button"], [role="tab"], input, textarea, select, label, summary, .dcf-doodle';

/**
 * Site-wide pointer polish:
 * - a custom cursor (precise dot + soft trailing ring) for mouse/trackpad users
 * - a tiny ripple wherever the page is tapped or clicked, for every pointer type
 */
export function CursorEffects() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const ripplesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    // ---- tap ripple (all pointer types) ----
    const onDown = (e: PointerEvent) => {
      const layer = ripplesRef.current;
      if (!layer || e.button > 0) return;
      const el = document.createElement("span");
      el.className = "tap-ripple";
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      el.addEventListener("animationend", () => el.remove(), { once: true });
      layer.appendChild(el);
      // Safety net in case animations are disabled.
      window.setTimeout(() => el.remove(), 900);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });

    // ---- custom cursor (fine pointers only) ----
    let raf = 0;
    let enabled = false;
    const target = { x: -100, y: -100 };
    const ring = { x: -100, y: -100, s: 1 };
    let hover = false;
    let pressed = false;
    let visible = false;

    const setVisible = (v: boolean) => {
      visible = v;
      if (dotRef.current) dotRef.current.style.opacity = v ? "1" : "0";
      if (ringRef.current) ringRef.current.style.opacity = v ? "1" : "0";
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        ring.x = target.x;
        ring.y = target.y;
        setVisible(true);
      }
      const el = e.target instanceof Element ? e.target : null;
      const next = !!el?.closest(INTERACTIVE);
      if (next !== hover) {
        hover = next;
        ringRef.current?.toggleAttribute("data-hover", hover);
      }
    };
    const onPress = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pressed = true;
    };
    const onRelease = () => {
      pressed = false;
    };
    const onLeave = () => setVisible(false);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const follow = reduced.matches ? 1 : 0.2;
      ring.x += (target.x - ring.x) * follow;
      ring.y += (target.y - ring.y) * follow;
      const goal = (hover ? 1.6 : 1) * (pressed ? 0.85 : 1);
      ring.s += (goal - ring.s) * (reduced.matches ? 1 : 0.18);
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) scale(${pressed ? 0.6 : hover ? 0 : 1})`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0) translate(-50%, -50%) scale(${ring.s.toFixed(3)})`;
      }
    };

    const enable = () => {
      if (enabled) return;
      enabled = true;
      root.classList.add("custom-cursor");
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onPress, { passive: true });
      window.addEventListener("pointerup", onRelease, { passive: true });
      document.addEventListener("mouseleave", onLeave);
      raf = requestAnimationFrame(tick);
    };
    const disable = () => {
      if (!enabled) return;
      enabled = false;
      root.classList.remove("custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("pointerup", onRelease);
      document.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
      setVisible(false);
    };
    const sync = () => (finePointer.matches ? enable() : disable());
    sync();
    finePointer.addEventListener("change", sync);

    return () => {
      window.removeEventListener("pointerdown", onDown);
      finePointer.removeEventListener("change", sync);
      disable();
    };
  }, []);

  return (
    <>
      <div ref={ripplesRef} aria-hidden className="pointer-events-none fixed inset-0 z-[100]" />
      <div ref={ringRef} aria-hidden className="cursor-ring" />
      <div ref={dotRef} aria-hidden className="cursor-dot">
        <svg viewBox="0 0 16 22" aria-hidden="true">
          <path d="M1 1v18l4.3-4.2L9 21l3.2-1.8-3.7-6.2H15L1 1Z" />
        </svg>
      </div>
    </>
  );
}
