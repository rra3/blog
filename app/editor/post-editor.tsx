"use client";

import { useState, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface PostListItem {
  slug: string;
  title: string;
  date: string | null;
}

interface Frontmatter {
  title: string;
  date: string;
  tags: string[];
  image: string;
  image_layout: "" | "float" | "side";
  image_description: string;
  spotify: string;
  breaks: boolean;
}

// Local date as YYYY-MM-DD. toISOString() is UTC, so in US time zones it is already tomorrow in the evening.
function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const defaultFrontmatter: Frontmatter = {
  title: "",
  date: today(),
  tags: [],
  image: "",
  image_layout: "",
  image_description: "",
  spotify: "",
  breaks: false,
};

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function PostEditor() {
  const [fm, setFm] = useState<Frontmatter>({ ...defaultFrontmatter });
  const [content, setContent] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManual, setSlugManual] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Load the post list for the "Load existing" menu
  useEffect(() => {
    fetch("/api/editor")
      .then((r) => r.json())
      .then((data) => setPosts(data))
      .catch(() => setMessage({ type: "error", text: "Failed to load the post list" }));
  }, []);

  // Auto-generate slug from title
  useEffect(() => {
    if (!slugManual && fm.title) {
      setSlug(slugify(fm.title));
    }
  }, [fm.title, slugManual]);

  const updateFm = useCallback(
    <K extends keyof Frontmatter>(key: K, value: Frontmatter[K]) => {
      setFm((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const setPostType = useCallback((type: "prose" | "poetry") => {
    if (type === "poetry") {
      setFm((prev) => ({
        ...prev,
        breaks: true,
        image_layout: prev.image ? "side" : prev.image_layout,
      }));
    } else {
      setFm((prev) => ({ ...prev, breaks: false, image_layout: "" }));
    }
  }, []);

  const addTag = useCallback(() => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !fm.tags.includes(tag)) {
      updateFm("tags", [...fm.tags, tag]);
    }
    setTagInput("");
  }, [tagInput, fm.tags, updateFm]);

  const removeTag = useCallback(
    (tag: string) => {
      updateFm(
        "tags",
        fm.tags.filter((t) => t !== tag)
      );
    },
    [fm.tags, updateFm]
  );

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/editor", { method: "PUT", body: formData });
      const data = await res.json();
      if (data.path) {
        setFm((prev) => ({ ...prev, image: data.path }));
        setMessage({ type: "success", text: `Image uploaded: ${data.path}` });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to upload image" });
    } finally {
      setUploading(false);
    }
  }, []);

  const loadPost = useCallback(async (postSlug: string) => {
    try {
      const res = await fetch(`/api/editor?slug=${postSlug}`);
      const data = await res.json();
      if (data.error) {
        setMessage({ type: "error", text: data.error });
        return;
      }
      const f = data.frontmatter;
      setFm({
        title: f.title ?? "",
        date: f.date ? new Date(f.date).toISOString().split("T")[0] : "",
        tags: f.tags ?? [],
        image: f.image ?? "",
        image_layout: f.image_layout ?? "",
        image_description: f.image_description ?? "",
        spotify: f.spotify ?? "",
        breaks: f.breaks ?? false,
      });
      setContent(data.content);
      setSlug(postSlug);
      setSlugManual(true);
      setIsEditing(true);
      setMessage({ type: "success", text: `Loaded "${f.title}"` });
    } catch {
      setMessage({ type: "error", text: "Failed to load post" });
    }
  }, []);

  const newPost = useCallback(() => {
    setFm({ ...defaultFrontmatter });
    setContent("");
    setSlug("");
    setSlugManual(false);
    setIsEditing(false);
    setMessage(null);
  }, []);

  const savePost = useCallback(async () => {
    if (!slug) {
      setMessage({ type: "error", text: "Title is required to generate a slug" });
      return;
    }
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/editor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          frontmatter: {
            ...fm,
            image_layout: fm.image_layout || undefined,
            image_description: fm.image_description || undefined,
            spotify: fm.spotify || undefined,
            image: fm.image || undefined,
          },
          content,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: `Saved to app/markdown/${slug}.mdx` });
        setIsEditing(true);
        // Refresh post list
        const listRes = await fetch("/api/editor");
        const listData = await listRes.json();
        setPosts(listData);
      } else {
        setMessage({ type: "error", text: data.error ?? "Failed to save" });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to save post" });
    } finally {
      setSaving(false);
    }
  }, [slug, fm, content]);

  return (
    <div className="not-prose mx-auto max-w-6xl py-4">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-bold">Post Editor</h1>
        <div className="flex gap-2">
          <button onClick={newPost} className="rounded bg-zinc-200 px-3 py-1 text-sm hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600">
            New Post
          </button>
          <select
            onChange={(e) => e.target.value && loadPost(e.target.value)}
            value=""
            className="rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          >
            <option value="">Load existing...</option>
            {posts.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title} {p.date ? `(${p.date.split("T")[0]})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Metadata form */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* Title */}
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-zinc-500">Title</label>
          <input
            type="text"
            value={fm.title}
            onChange={(e) => updateFm("title", e.target.value)}
            placeholder="Post title"
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          />
        </div>

        {/* Slug */}
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">
            Slug (filename)
            {!slugManual && <span className="ml-1 text-zinc-400">— auto</span>}
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugManual(true);
            }}
            placeholder="post-slug"
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          />
        </div>

        {/* Date */}
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">Date</label>
          <input
            type="date"
            value={fm.date}
            onChange={(e) => updateFm("date", e.target.value)}
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          />
        </div>

        {/* Post type */}
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">Post Type</label>
          <div className="flex gap-2">
            <button
              onClick={() => setPostType("prose")}
              className={`rounded px-4 py-2 text-sm ${
                !fm.breaks
                  ? "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-black"
                  : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
              }`}
            >
              Prose
            </button>
            <button
              onClick={() => setPostType("poetry")}
              className={`rounded px-4 py-2 text-sm ${
                fm.breaks
                  ? "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-black"
                  : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
              }`}
            >
              Poetry
            </button>
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">Tags</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
              placeholder="Add tag..."
              className="flex-1 rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
            />
            <button onClick={addTag} className="rounded bg-zinc-200 px-3 py-2 text-sm hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600">
              Add
            </button>
          </div>
          {fm.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {fm.tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                  {tag}
                  <button onClick={() => removeTag(tag)} className="text-zinc-400 hover:text-zinc-600">
                    x
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Image */}
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">Image</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={fm.image}
              onChange={(e) => updateFm("image", e.target.value)}
              placeholder="/images/my-image.jpg"
              className="flex-1 rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
            />
            <label className="cursor-pointer rounded bg-zinc-200 px-3 py-2 text-sm hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600">
              {uploading ? "..." : "Upload"}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Image layout */}
        {fm.image && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Image Layout</label>
              <select
                value={fm.image_layout}
                onChange={(e) => updateFm("image_layout", e.target.value as Frontmatter["image_layout"])}
                className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
              >
                <option value="">Float (default)</option>
                <option value="side">Side</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Image Description</label>
              <input
                type="text"
                value={fm.image_description}
                onChange={(e) => updateFm("image_description", e.target.value)}
                placeholder="Caption for lightbox"
                className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
              />
            </div>
          </>
        )}

        {/* Spotify */}
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-zinc-500">Spotify URL (optional)</label>
          <input
            type="text"
            value={fm.spotify}
            onChange={(e) => updateFm("spotify", e.target.value)}
            placeholder="https://open.spotify.com/track/..."
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          />
        </div>
      </div>

      {/* Write / Preview tabs */}
      <div className="mb-0 flex border-b border-zinc-300 dark:border-zinc-600">
        <button
          onClick={() => setShowPreview(false)}
          className={`px-4 py-2 text-sm font-medium ${
            !showPreview
              ? "border-b-2 border-zinc-800 text-zinc-800 dark:border-zinc-200 dark:text-zinc-200"
              : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
          }`}
        >
          Write
        </button>
        <button
          onClick={() => setShowPreview(true)}
          className={`px-4 py-2 text-sm font-medium ${
            showPreview
              ? "border-b-2 border-zinc-800 text-zinc-800 dark:border-zinc-200 dark:text-zinc-200"
              : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
          }`}
        >
          Preview
        </button>
      </div>

      {/* Full-width editor or preview */}
      {!showPreview ? (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={fm.breaks ? "Write your poem here...\nSingle line breaks will be preserved." : "Write your post here...\n\nUse Markdown syntax. You can also use <PostImage> and <SpotifyEmbed> components."}
          className="min-h-[70vh] w-full resize-y rounded-b border border-t-0 border-zinc-300 bg-white p-4 font-mono text-sm leading-relaxed dark:border-zinc-600 dark:bg-zinc-800"
          spellCheck
        />
      ) : (
        <div className="min-h-[70vh] overflow-auto rounded-b border border-t-0 border-zinc-300 p-6 dark:border-zinc-600">
          <div className="prose dark:prose-invert max-w-none">
            <h2>{fm.title || "Untitled"}</h2>
            {fm.image && (
              <div className="mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fm.image} alt={fm.image_description || ""} className="max-h-48 rounded" />
                {fm.image_description && <p className="text-xs text-zinc-500">{fm.image_description}</p>}
              </div>
            )}
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={
                fm.breaks
                  ? {
                      // Preserve line breaks in poetry mode
                      p: ({ children }) => {
                        if (typeof children === "string") {
                          return (
                            <p>
                              {children.split("\n").map((line, i, arr) => (
                                <span key={i}>
                                  {line}
                                  {i < arr.length - 1 && <br />}
                                </span>
                              ))}
                            </p>
                          );
                        }
                        return <p>{children}</p>;
                      },
                    }
                  : {}
              }
            >
              {content}
            </ReactMarkdown>
            {fm.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1 border-t pt-3">
                {fm.tags.map((tag) => (
                  <span key={tag} className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={savePost}
          disabled={saving || !slug}
          className="rounded bg-zinc-800 px-6 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-200 dark:text-black dark:hover:bg-zinc-300"
        >
          {saving ? "Saving..." : isEditing ? "Update Post" : "Save Post"}
        </button>
        {slug && (
          <span className="text-xs text-zinc-400">
            app/markdown/{slug}.mdx
          </span>
        )}
        {message && (
          <span className={`text-sm ${message.type === "success" ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
            {message.text}
          </span>
        )}
      </div>

      {/* Help text */}
      <div className="mt-6 rounded border border-zinc-200 p-3 text-xs text-zinc-500 dark:border-zinc-700">
        <p className="mb-1 font-medium">Tips</p>
        <ul className="list-inside list-disc space-y-0.5">
          <li>Use <strong>Poetry</strong> mode for poems — it preserves single line breaks</li>
          <li>Use <strong>Prose</strong> mode for essays and articles — standard Markdown paragraph rules</li>
          <li>Inline images in content: <code>{"<PostImage src=\"/images/file.jpg\" size=\"m\" float=\"left\" alt=\"desc\" />"}</code></li>
          <li>Embed Spotify in content: <code>{"<SpotifyEmbed url=\"https://open.spotify.com/track/...\" />"}</code></li>
          <li>The header image (set above) is separate from inline PostImage components</li>
        </ul>
      </div>
    </div>
  );
}
