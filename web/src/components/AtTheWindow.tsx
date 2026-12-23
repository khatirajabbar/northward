"use client";

// The home page's one drawing: a window in thin lines, and the bird on its
// sill. Come near it, or point at "play", and it gives a small hop. It always
// stays: an empty window is a dull thing to look at.
import { useEffect, useRef, useState } from "react";

const NEAR = 110; // px

export default function AtTheWindow() {
  const bird = useRef<HTMLSpanElement>(null);
  const [hopping, setHopping] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hop = () => setHopping(true);
    let wasNear = false; // one hop each time you come up to it, not one for every move
    const look = (e: PointerEvent) => {
      const box = bird.current?.getBoundingClientRect();
      if (!box || box.width === 0) return;
      const near = Math.hypot(e.clientX - (box.left + box.width / 2), e.clientY - (box.top + box.height / 2)) < NEAR;
      if (near && !wasNear) hop();
      wasNear = near;
    };
    const el = bird.current;
    const play = document.querySelector<HTMLElement>(".home__go .box");
    window.addEventListener("pointermove", look);
    el?.addEventListener("pointerdown", hop);
    play?.addEventListener("pointerenter", hop);
    play?.addEventListener("focus", hop);
    return () => {
      window.removeEventListener("pointermove", look);
      el?.removeEventListener("pointerdown", hop);
      play?.removeEventListener("pointerenter", hop);
      play?.removeEventListener("focus", hop);
    };
  }, []);

  return (
    <div className="window" aria-hidden="true">
      <div className="window__frame" />
      <div className="window__sill" />
      <span
        ref={bird}
        className={`window__bird ${hopping ? "is-hopping" : ""}`}
        onAnimationEnd={(e) => {
          if (e.animationName === "bird-hop") setHopping(false);
        }}
      >
        <svg viewBox="0 0 90 80">
          <path d="M4 66 L30 45 Q33 24 51 17 Q63 13 69 22 L83 27 L70 31 Q70 53 50 61 L30 62 Z" />
          <path className="window__fold" d="M26 60 L58 36 Q59 50 44 57" />
          <path className="window__legs" d="M44 61 V79 M52 59 V79" />
        </svg>
      </span>
    </div>
  );
}
