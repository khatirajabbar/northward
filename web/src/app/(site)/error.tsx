"use client";

// If a page breaks: the same quiet page as any other, and a way to try again.
import { useEffect } from "react";
import Path from "@/components/Path";
import Shuffle from "@/components/Shuffle";

export default function Broken({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="home">
      <Path to="a-fallen-tree" />
      <h1 className="line">something fell across the road.</h1>
      <p className="line line--quiet">it&apos;s not you. try once more.</p>
      <div className="home__go">
        <button className="box" onClick={() => retry()}>
          <Shuffle text="try again" />
          <span aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
  );
}
