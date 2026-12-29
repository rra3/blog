import type { Metadata } from "next";
import { getComment, verifyModeration, type ModerationAction } from "@/app/lib/comments";
import ModerateForm from "@/app/moderate/moderate-form";

export const metadata: Metadata = {
  title: "Moderate comment",
  robots: { index: false, follow: false },
};

// Email links land here with a GET. We only show a confirm button rather than acting immediately,
// because mail scanners and link previews often fetch links automatically.
export default async function ModeratePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; action?: string; sig?: string }>;
}) {
  const { id: rawId, action: rawAction, sig = "" } = await searchParams;
  const id = Number(rawId);
  const action = rawAction as ModerationAction;

  const valid =
    Number.isInteger(id) && (action === "approve" || action === "delete") && verifyModeration(id, action, sig);
  if (!valid) {
    return <p>This link isn&apos;t valid.</p>;
  }

  const comment = await getComment(id);
  if (!comment) {
    return <p>That comment no longer exists — it may already have been deleted.</p>;
  }
  if (action === "approve" && comment.approved) {
    return (
      <p>
        Already approved. <a href={`/posts/${comment.slug}`}>View the post</a>.
      </p>
    );
  }

  return (
    <div className="not-prose space-y-6">
      <h2 className="text-lg font-bold">{action === "approve" ? "Approve this comment?" : "Delete this comment?"}</h2>
      <p className="text-sm text-zinc-500">
        On <a className="underline" href={`/posts/${comment.slug}`}>/posts/{comment.slug}</a>
      </p>
      <div className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
        <p className="mb-2 text-sm font-bold">{comment.name}</p>
        <p className="whitespace-pre-wrap break-words">{comment.body}</p>
      </div>
      <ModerateForm id={id} action={action} sig={sig} />
    </div>
  );
}
