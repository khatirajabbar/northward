"use client";

// The rows of the leaderboard. They're there as soon as the page is (`first`:
// the last board the site saw), and then the browser asks the board itself: if
// someone has arrived since, their row comes in.
import { useEffect, useState } from "react";
import type { BoardEntry, By } from "@/lib/board";
import { clock, day } from "@/lib/format";

const SLOW_MS = 4000; // still nothing to show after this long: say why

export default function BoardRows({ by, limit, first }: { by: By; limit: number; first: BoardEntry[] | null }) {
  const [entries, setEntries] = useState(first);
  const [state, setState] = useState<"asking" | "slow" | "answered">("asking");

  useEffect(() => {
    let here = true;
    const slow = window.setTimeout(() => {
      if (here) setState("slow");
    }, SLOW_MS);
    fetch(`/svc/leaderboard/top-${by}?limit=${limit}`)
      .then((response) => (response.ok ? (response.json() as Promise<BoardEntry[]>) : null))
      .catch(() => null)
      .then((fresh) => {
        if (!here) return;
        window.clearTimeout(slow);
        if (fresh) setEntries(fresh); // (if it can't be reached, the last one we saw stays)
        setState("answered");
      });
    return () => {
      here = false;
      window.clearTimeout(slow);
    };
  }, [by, limit]);

  if (entries === null) {
    return (
      <p className="board__empty" role="status">
        {state === "answered"
          ? "the board can't be reached right now. come back in a little while."
          : state === "slow"
            ? "the board was asleep. it's waking up; that can take a minute."
            : "asking the board…"}
      </p>
    );
  }
  if (entries.length === 0) return <p className="board__empty">nobody has reached the end of the road yet.</p>;

  return (
    <table className="board">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">traveler</th>
          <th scope="col" className="num">{by === "scores" ? "kindness" : "time"}</th>
          <th scope="col" className="num">{by === "scores" ? "time" : "kindness"}</th>
          <th scope="col" className="num hide-small">arrived</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry, i) => (
          <tr key={entry.id} style={{ "--i": i } as React.CSSProperties}>
            <td className="board__rank">{String(entry.rank ?? i + 1).padStart(2, "0")}</td>
            <td className="board__who">{entry.username}</td>
            <td className="num">{by === "scores" ? `♥ ${entry.score}` : clock(entry.completionTime)}</td>
            <td className="num board__quiet">{by === "scores" ? clock(entry.completionTime) : `♥ ${entry.score}`}</td>
            <td className="num board__quiet hide-small">{day(entry.completedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
