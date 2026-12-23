import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// The pages worth finding, for search engines.
const PAGES = ["", "/play", "/how-to-play", "/leaderboard", "/say-something", "/credits"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: `${SITE}${page}` }));
}
