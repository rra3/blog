import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

const markdownDir = path.join(process.cwd(), "app", "markdown");
const imagesDir = path.join(process.cwd(), "public", "images");

// Only allow in development
function devOnly() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not available" }, { status: 403 });
  }
  return null;
}

// GET — list all posts or load a specific post
export async function GET(request: NextRequest) {
  const blocked = devOnly();
  if (blocked) return blocked;

  const slug = request.nextUrl.searchParams.get("slug");

  if (slug) {
    // Load a specific post
    try {
      const filePath = path.join(markdownDir, `${slug}.mdx`);
      const source = await readFile(filePath, "utf8");
      const { data, content } = matter(source);
      return NextResponse.json({ frontmatter: data, content: content.trim() });
    } catch {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
  }

  // List all posts
  const files = await readdir(markdownDir);
  const posts = [];
  for (const file of files) {
    if (!file.endsWith(".mdx")) continue;
    const source = await readFile(path.join(markdownDir, file), "utf8");
    const { data } = matter(source);
    posts.push({
      slug: file.replace(/\.mdx$/, ""),
      title: data.title ?? file.replace(/\.mdx$/, ""),
      date: data.date ?? null,
    });
  }
  posts.sort((a, b) => {
    if (!a.date || !b.date) return 0;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
  return NextResponse.json(posts);
}

// POST — save a post
export async function POST(request: NextRequest) {
  const blocked = devOnly();
  if (blocked) return blocked;

  const body = await request.json();
  const { slug, frontmatter, content } = body;

  if (!slug) {
    return NextResponse.json({ error: "Slug is required" }, { status: 400 });
  }

  // Build frontmatter YAML
  const fm: Record<string, unknown> = {
    title: frontmatter.title,
    date: frontmatter.date,
    tags: frontmatter.tags,
  };

  if (frontmatter.image) fm.image = frontmatter.image;
  if (frontmatter.image_layout) fm.image_layout = frontmatter.image_layout;
  if (frontmatter.image_description) fm.image_description = frontmatter.image_description;
  if (frontmatter.spotify) fm.spotify = frontmatter.spotify;
  if (frontmatter.breaks) fm.breaks = true;

  const fileContent = matter.stringify(`\n${content}\n`, fm);
  const filePath = path.join(markdownDir, `${slug}.mdx`);

  await writeFile(filePath, fileContent, "utf8");

  return NextResponse.json({ success: true, path: filePath });
}

// POST to /api/editor/upload is in a separate route file

// PUT — upload an image
export async function PUT(request: NextRequest) {
  const blocked = devOnly();
  if (blocked) return blocked;

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = file.name.toLowerCase().replace(/\s+/g, "-");
  const filePath = path.join(imagesDir, filename);

  await writeFile(filePath, buffer);

  return NextResponse.json({ path: `/images/${filename}` });
}
