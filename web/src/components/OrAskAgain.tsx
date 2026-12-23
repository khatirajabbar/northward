"use client";

// Around the board: if the site has no board to show and can't reach one
// either, the page doesn't break; the browser asks the board for itself.
import { catchError } from "next/error";
import type { By } from "@/lib/board";
import BoardRows from "./BoardRows";

function AskAgain({ by, limit }: { by: By; limit: number }) {
  return <BoardRows by={by} limit={limit} first={null} />;
}

export default catchError(AskAgain);
