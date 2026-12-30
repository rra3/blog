# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start dev server (localhost:3000)
- `npm run build` — production build
- `npm run lint` — run ESLint (flat config, Next.js core-web-vitals + TypeScript rules)

No test framework is configured.

## Architecture

This is a personal blog built with Next.js 16 (App Router), React 19, Tailwind CSS 4, and TypeScript. Deployed on Vercel at `boblog.ink`.

**MDX pipeline:** Blog posts are `.mdx` files in `app/markdown/` with YAML frontmatter (title, date, tags, optional image, optional image_layout). `app/lib/markdown.ts` uses `compileMDX` from `next-mdx-remote/rsc` for server-side rendering and `gray-matter` for frontmatter parsing. Posts with `breaks: true` in frontmatter (poems) get `remark-breaks`, which keeps single newlines as `<br>`, plus `app/lib/rehype-poem-lines.ts`, which splits each stanza at those `<br>`s into one `<span class="poem-line">` per line. CSS in `globals.css` gives each line a hanging indent, so a line too long for a narrow screen wraps with its overflow indented beneath it (the print "turnover" convention) instead of looking like a new line. Prose posts get neither plugin. `PostImage` and `SpotifyEmbed` are registered as MDX components so they can be used inline in posts. Three key exports:
- `renderMarkDown(filename)` — takes a filename (without extension), returns `{ content: ReactElement, meta }`
- `getAllPosts()` — reads all `.mdx` files, skips those without a date, returns sorted by date descending
- `getPostPlainText(filename)` — returns plain text (frontmatter/markup stripped) for SEO descriptions

**Routing:**
- `app/page.tsx` — index page listing all posts (date + linked title)
- `app/posts/[slug]/page.tsx` — dynamic article view with `generateStaticParams()` for static generation

**Image layouts:** Posts can include an `image` frontmatter field pointing to a file in `public/images/`. The `image_layout` field controls display:
- Default (float) — image floats right with text wrapping around it (good for prose)
- `side` — image sits beside content in a flex layout (good for poetry where line breaks matter)
- Optional `image_description` frontmatter field adds a caption shown in the lightbox overlay

**Image lightbox:** `app/components/post-image.tsx` is a client component that renders thumbnails and opens a fullscreen modal on click. Closes via backdrop click, X button, or Escape. Supports an optional `description` prop for captions.

**Layout:** `app/layout.tsx` contains the shared page shell including:
- ASCII art header (figlet "small" font) that links to the index
- Tailwind Typography (`prose` classes) wrapper
- Footer with social links (GitHub, Instagram, Threads, Facebook, Bluesky, Mastodon) and copyright
- Vercel Analytics (`@vercel/analytics`)

**Comments:** Self-hosted, no reader account needed. Comments are stored in Neon Postgres (`DATABASE_URL`, table created by `node --env-file=.env.local scripts/setup-comments-db.mjs`). New comments are saved unapproved and an email (via Resend's REST API) is sent to `COMMENT_NOTIFY_EMAIL` with HMAC-signed Approve/Delete links (`COMMENT_SECRET`). The links open `app/moderate/page.tsx`, which shows a confirm button rather than acting on GET (mail scanners prefetch links). Approving calls `revalidatePath` on the statically generated post page. Spam defense is a honeypot field plus a minimum fill time. Code: `app/lib/comments.ts` (DB + signing), `app/actions/comments.ts` (server actions + email), `app/components/comments.tsx` / `comment-form.tsx`. Env vars: `DATABASE_URL`, `COMMENT_SECRET`, `RESEND_API_KEY`, `COMMENT_NOTIFY_EMAIL`, optional `COMMENT_FROM_EMAIL`, optional `SITE_URL`.

**Styling:** Base font is 14px monospace (Lucida Console/Monaco). CSS is in `app/globals.css` using Tailwind v4's `@import "tailwindcss"` syntax with `@config` pointing to `tailwind.config.mjs`. Dark mode uses `prefers-color-scheme`. The `@tailwindcss/typography` plugin handles rendered markdown styling.

**Path alias:** `@/*` maps to the project root (configured in tsconfig.json).
