import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export interface Comment {
    id: number;
    slug: string;
    name: string;
    body: string;
    created_at: string;
}

export type ModerationAction = "approve" | "delete";

function db() {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    return neon(url);
}

export async function getApprovedComments(slug: string): Promise<Comment[]> {
    // Without a database configured (e.g. a fresh local checkout), render no comments rather than failing the page.
    if (!process.env.DATABASE_URL) return [];
    try {
        const rows = await db()`
            SELECT id, slug, name, body, created_at
            FROM comments
            WHERE slug = ${slug} AND approved
            ORDER BY created_at ASC`;
        return rows as Comment[];
    } catch (err) {
        console.error("Failed to load comments", err);
        return [];
    }
}

export async function getComment(id: number): Promise<(Comment & { approved: boolean }) | null> {
    const rows = await db()`
        SELECT id, slug, name, body, created_at, approved
        FROM comments WHERE id = ${id}`;
    return (rows[0] as (Comment & { approved: boolean }) | undefined) ?? null;
}

export async function insertPendingComment(slug: string, name: string, body: string): Promise<number> {
    const rows = await db()`
        INSERT INTO comments (slug, name, body)
        VALUES (${slug}, ${name}, ${body})
        RETURNING id`;
    return rows[0].id as number;
}

export async function approveComment(id: number): Promise<void> {
    await db()`UPDATE comments SET approved = true WHERE id = ${id}`;
}

export async function deleteComment(id: number): Promise<void> {
    await db()`DELETE FROM comments WHERE id = ${id}`;
}

function secret(): string {
    const s = process.env.COMMENT_SECRET;
    if (!s) throw new Error("COMMENT_SECRET is not set");
    return s;
}

export function signModeration(id: number, action: ModerationAction): string {
    return createHmac("sha256", secret()).update(`${action}:${id}`).digest("hex");
}

export function verifyModeration(id: number, action: ModerationAction, sig: string): boolean {
    const expected = Buffer.from(signModeration(id, action), "hex");
    const given = Buffer.from(sig, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
}
