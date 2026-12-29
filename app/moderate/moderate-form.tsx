"use client";

import { useActionState } from "react";
import { moderateComment, type ModerateState } from "@/app/actions/comments";

export default function ModerateForm({ id, action, sig }: { id: number; action: "approve" | "delete"; sig: string }) {
  const [state, formAction, pending] = useActionState<ModerateState, FormData>(moderateComment, { status: "idle" });

  if (state.status === "done") {
    return (
      <p>
        {state.message}{" "}
        {state.slug && (
          <a className="underline" href={`/posts/${state.slug}`}>
            View the post
          </a>
        )}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="sig" value={sig} />
      {state.status === "error" && <p className="text-sm text-red-600 dark:text-red-400">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className={`rounded px-4 py-2 text-sm text-white disabled:opacity-50 ${
          action === "approve" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"
        }`}
      >
        {pending ? "Working…" : action === "approve" ? "Approve" : "Delete"}
      </button>
    </form>
  );
}
