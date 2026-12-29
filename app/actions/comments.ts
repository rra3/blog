"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAllPosts } from "@/app/lib/markdown";
import {
    approveComment,
    deleteComment,
    getComment,
    insertPendingComment,
    signModeration,
    verifyModeration,
    type ModerationAction,
} from "@/app/lib/comments";

export interface SubmitState {
    status: "idle" | "ok" | "error";
    message?: string;
    // Echoed back on error so the form can restore what the reader typed (React resets forms after an action).
    values?: { name: string; body: string; startedAt: string };
}

const MAX_NAME = 80;
const MAX_BODY = 5000;
// Humans take more than a few seconds to read a post and write something; most bots don't.
const MIN_FILL_MS = 3000;

export async function submitComment(_prev: SubmitState, form: FormData): Promise<SubmitState> {
    const slug = String(form.get("slug") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const body = String(form.get("body") ?? "").trim();
    const honeypot = String(form.get("website") ?? "");
    const startedAt = Number(form.get("started_at") ?? 0);

    // Silently accept likely bots so they get no signal to adapt to.
    if (honeypot || !startedAt || Date.now() - startedAt < MIN_FILL_MS) {
        return { status: "ok" };
    }

    const values = { name, body, startedAt: String(startedAt) };
    const fail = (message: string): SubmitState => ({ status: "error", message, values });

    if (!name || !body) {
        return fail("Please add your name and a comment.");
    }
    if (name.length > MAX_NAME || body.length > MAX_BODY) {
        return fail("That's a bit too long — please shorten it.");
    }

    const posts = await getAllPosts();
    const post = posts.find((p) => p.slug === slug);
    if (!post) {
        return fail("Something went wrong. Please try again.");
    }

    let id: number;
    try {
        id = await insertPendingComment(slug, name, body);
    } catch (err) {
        console.error("Failed to save comment", err);
        return fail("Something went wrong saving your comment. Please try again.");
    }

    try {
        await notify(id, post.title, name, body);
    } catch (err) {
        // The comment is saved; it just won't trigger an email. Log it and move on.
        console.error("Failed to send comment notification", err);
    }

    return { status: "ok" };
}

async function siteUrl(): Promise<string> {
    if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
    // In production never trust the Host header for links we email out.
    if (process.env.NODE_ENV === "production") return "https://boblog.ink";
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "boblog.ink";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
}

function escapeHtml(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

async function notify(id: number, postTitle: string, name: string, body: string) {
    const apiKey = process.env.RESEND_API_KEY;
    const to = process.env.COMMENT_NOTIFY_EMAIL;
    if (!apiKey || !to) {
        console.warn("RESEND_API_KEY or COMMENT_NOTIFY_EMAIL not set; skipping comment email");
        return;
    }
    const from = process.env.COMMENT_FROM_EMAIL ?? "Blog comments <onboarding@resend.dev>";

    const base = await siteUrl();
    const link = (action: ModerationAction) =>
        `${base}/moderate?id=${id}&action=${action}&sig=${signModeration(id, action)}`;

    const text = `New comment on "${postTitle}"\n\nFrom: ${name}\n\n${body}\n\nApprove: ${link("approve")}\nDelete: ${link("delete")}\n`;
    const html = `
        <p>New comment on <strong>${escapeHtml(postTitle)}</strong></p>
        <p>From: ${escapeHtml(name)}</p>
        <blockquote style="white-space:pre-wrap;border-left:3px solid #ccc;margin:0;padding-left:12px">${escapeHtml(body)}</blockquote>
        <p style="margin-top:24px">
          <a href="${link("approve")}" style="padding:8px 16px;background:#16a34a;color:#fff;text-decoration:none;border-radius:4px">Approve</a>
          &nbsp;
          <a href="${link("delete")}" style="padding:8px 16px;background:#dc2626;color:#fff;text-decoration:none;border-radius:4px">Delete</a>
        </p>`;

    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from,
            to,
            subject: `New comment on "${postTitle}" from ${name}`,
            text,
            html,
        }),
    });
    if (!res.ok) {
        throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
    }
}

export interface ModerateState {
    status: "idle" | "done" | "error";
    message?: string;
    slug?: string;
}

export async function moderateComment(_prev: ModerateState, form: FormData): Promise<ModerateState> {
    const id = Number(form.get("id"));
    const action = String(form.get("action")) as ModerationAction;
    const sig = String(form.get("sig") ?? "");

    if (!Number.isInteger(id) || (action !== "approve" && action !== "delete") || !verifyModeration(id, action, sig)) {
        return { status: "error", message: "This link isn't valid." };
    }

    const comment = await getComment(id);
    if (!comment) {
        return { status: "error", message: "That comment no longer exists — it may already have been deleted." };
    }

    if (action === "approve") {
        await approveComment(id);
    } else {
        await deleteComment(id);
    }
    revalidatePath(`/posts/${comment.slug}`);

    return {
        status: "done",
        message: action === "approve" ? "Approved — it's now live on the post." : "Deleted.",
        slug: comment.slug,
    };
}
