// Where the site lives, for the few places that need the whole address: the
// picture shown when it's shared, the map for search engines. Vercel says what
// the address is when it builds, so a new domain needs no change here.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE = host ? `https://${host}` : "http://localhost:3000";
