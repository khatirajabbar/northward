"use client";

// The home page's one drawing: a window in thin lines, and the bird on its
// sill. Come near it, or point at "play", and it does what the sentence beside
// it says: it flies north. After a while it's back.
import { useEffect, useRef, useState } from "react";

const NEAR = 150; // px
const GONE_MS = 7000;
const FLIGHT_MS = 1700;

type Doing = "sitting" | "leaving" | "away" | "coming";

export default function AtTheWindow() {
  const bird = useRef<HTMLSpanElement>(null);
  const [doing, setDoing] = useState<Doing>("sitting");

  // what startles it: the pointer coming near, or "play" being pointed at (or tabbed to)
  useEffect(() => {
    if (doing !== "sitting") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fly = () => setDoing("leaving");
    const near = (e: PointerEvent) => {
      const box = bird.current?.getBoundingClientRect();
      if (!box || box.width === 0) return;
      if (Math.hypot(e.clientX - (box.left + box.width / 2), e.clientY - (box.top + box.height / 2)) < NEAR) fly();
    };
    const play = document.querySelector<HTMLElement>(".home__go .box");
    window.addEventListener("pointermove", near);
    play?.addEventListener("pointerenter", fly);
    play?.addEventListener("focus", fly);
    return () => {
      window.removeEventListener("pointermove", near);
      play?.removeEventListener("pointerenter", fly);
      play?.removeEventListener("focus", fly);
    };
  }, [doing]);

  // out of sight, a while away, and back
  useEffect(() => {
    if (doing === "sitting") return;
    const next: Record<Exclude<Doing, "sitting">, [Doing, number]> = {
      leaving: ["away", FLIGHT_MS],
      away: ["coming", GONE_MS],
      coming: ["sitting", FLIGHT_MS],
    };
    const [then, after] = next[doing];
    const timer = window.setTimeout(() => setDoing(then), after);
    return () => window.clearTimeout(timer);
  }, [doing]);

  return (
    <div className="window" aria-hidden="true">
      <div className="window__frame" />
      <div className="window__sill" />
      <span ref={bird} className={`window__bird is-${doing}`}>
        {doing === "sitting" ? (
          <svg className="window__sitting" viewBox="0 0 90 80">
            <path d="M4 66 L30 45 Q33 24 51 17 Q63 13 69 22 L83 27 L70 31 Q70 53 50 61 L30 62 Z" />
            <path className="window__fold" d="M26 60 L58 36 Q59 50 44 57" />
            <path className="window__legs" d="M44 61 V79 M52 59 V79" />
          </svg>
        ) : (
          <svg className="window__flying" viewBox="0 0 100 80">
            <path d="M2 36 L14 46 L4 56 L30 51 L54 51 Q72 47 84 38 L98 33 L82 29 Q70 30 58 36 L30 41 Z" />
            <path className="mark__wing" d="M40 40 L30 4 L66 35 Z" />
          </svg>
        )}
      </span>
    </div>
  );
}
