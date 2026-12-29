// One-time setup for the comments table. Safe to re-run.
// Usage: node --env-file=.env.local scripts/setup-comments-db.mjs
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Pull it from Vercel into .env.local first.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

await sql`
  CREATE TABLE IF NOT EXISTS comments (
    id          SERIAL PRIMARY KEY,
    slug        TEXT NOT NULL,
    name        TEXT NOT NULL,
    body        TEXT NOT NULL,
    approved    BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
await sql`CREATE INDEX IF NOT EXISTS comments_slug_approved_idx ON comments (slug, approved)`;

// Carry over the two comments that were posted through Giscus (GitHub Discussions).
const giscus = [
  {
    slug: "new-blog",
    created_at: "2026-02-10T20:50:04Z",
    body: "but who is going to take the time to create a github account (to add a comment) if they don't have one, and even if they do have one, will they bother to login? yeah good question. i went with giscus anyways, because it was free.",
  },
  {
    slug: "our-places",
    created_at: "2026-02-10T16:14:09Z",
    body: "this poem came to me one day while washing the dishes - pretty much completely formed. i make no claims to being a good poet, and this was a unique experiences - not a common experience for me. despite being (admittedly)  poetry naive, i was kind of proud of it, so it decided to post it here.",
  },
];

for (const c of giscus) {
  const existing = await sql`SELECT 1 FROM comments WHERE slug = ${c.slug} AND created_at = ${c.created_at}`;
  if (existing.length) continue;
  await sql`
    INSERT INTO comments (slug, name, body, approved, created_at)
    VALUES (${c.slug}, 'Bob', ${c.body}, true, ${c.created_at})`;
}

console.log("Comments table ready.");
