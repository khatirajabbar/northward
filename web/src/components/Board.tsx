// The leaderboard as a table. `by` is what it's sorted on, so that column comes first.
import { getTop, type By } from "@/lib/board";
import BoardRows from "./BoardRows";
import OrAskAgain from "./OrAskAgain";

export default function Board({ by, limit }: { by: By; limit: number }) {
  return (
    <OrAskAgain by={by} limit={limit}>
      <LastSeen by={by} limit={limit} />
    </OrAskAgain>
  );
}

async function LastSeen({ by, limit }: { by: By; limit: number }) {
  return <BoardRows by={by} limit={limit} first={await getTop(by, limit)} />;
}

// what stands in its place for the moment before the board arrives
export function BoardWaiting({ rows }: { rows: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}
