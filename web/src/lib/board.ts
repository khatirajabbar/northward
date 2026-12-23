// The leaderboard, asked for by the site's server.
//
// Published, the board falls asleep when nobody's been by for a while
// (render.yaml) and can take a minute to wake. Nobody should wait for that: the
// site keeps the last board it saw and shows it at once, and asks for a fresh
// one behind the scenes. Then the page itself looks once more, from the
// browser, and any new rows come in by themselves (components/Board.tsx).
import { cacheLife } from "next/cache";

export type By = "scores" | "times";

export type BoardEntry = {
  id: string;
  username: string;
  characterType: string;
  score: number;
  completionTime: string; // "00:07:58"
  completedAt: string;
  rank: number | null;
};

const BOARD = process.env.LEADERBOARD_URL ?? "http://localhost:5003";
const PATIENCE_MS = 45_000; // (building the site gives up on anything that takes 50 seconds)

// Fetching the board again and not reaching it has to fail out loud: that way
// the last board we saw is kept, and shown until it can be reached. Only while
// the site is being built (or worked on) is there nothing to keep: null, and
// the browser asks for itself.
const QUIETLY = process.env.NEXT_PHASE === "phase-production-build" || process.env.NODE_ENV !== "production";

export async function getTop(by: By, limit: number): Promise<BoardEntry[] | null> {
  "use cache";
  const entries = await ask(by, limit);
  if (entries) {
    cacheLife({ stale: 60, revalidate: 60, expire: 60 * 60 * 24 * 30 });
    return entries;
  }
  if (!QUIETLY) throw new Error("the board can't be reached");
  cacheLife("seconds");
  return null;
}

async function ask(by: By, limit: number): Promise<BoardEntry[] | null> {
  try {
    const response = await fetch(`${BOARD}/api/leaderboard/top-${by}?limit=${limit}`, { signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!response.ok) return null;
    return (await response.json()) as BoardEntry[];
  } catch {
    return null;
  }
}
