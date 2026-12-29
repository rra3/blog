"use client";

import { useActionState, useRef } from "react";
import { submitComment, type SubmitState } from "@/app/actions/comments";

const inputClass =
  "w-full rounded border border-zinc-300 bg-transparent px-3 py-2 font-[inherit] text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:focus:border-zinc-400";

export default function CommentForm({ slug }: { slug: string }) {
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(submitComment, { status: "idle" });
  // Records when the reader first focuses the form; the server rejects submissions that come implausibly fast.
  const startedAt = useRef<HTMLInputElement>(null);
  const markStarted = () => {
    if (startedAt.current && !startedAt.current.value) startedAt.current.value = String(Date.now());
  };

  if (state.status === "ok") {
    return (
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Thanks — your comment will appear here once it&apos;s been approved.
      </p>
    );
  }

  return (
    <form action={formAction} onFocus={markStarted} className="space-y-3">
      <p className="text-sm text-zinc-500">Leave a comment. No account needed; comments appear after approval.</p>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="started_at" ref={startedAt} defaultValue={state.values?.startedAt} />
      {/* Honeypot: hidden from people, but bots that fill every field will fill this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm">Name</span>
        <input name="name" defaultValue={state.values?.name} required maxLength={80} autoComplete="name" className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm">Comment</span>
        <textarea name="body" defaultValue={state.values?.body} required maxLength={5000} rows={5} className={inputClass} />
      </label>
      {state.status === "error" && <p className="text-sm text-red-600 dark:text-red-400">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-zinc-800 px-4 py-2 text-sm text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? "Sending…" : "Post comment"}
      </button>
    </form>
  );
}
