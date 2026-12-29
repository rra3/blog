import { getApprovedComments } from "@/app/lib/comments";
import CommentForm from "@/app/components/comment-form";

export default async function Comments({ slug }: { slug: string }) {
  const comments = await getApprovedComments(slug);

  return (
    <section className="not-prose mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-800">
      <h3 className="mb-6 text-base font-bold">
        {comments.length > 0 ? `Comments (${comments.length})` : "Comments"}
      </h3>
      {comments.length > 0 && (
        <ul className="mb-10 space-y-6">
          {comments.map((c) => (
            <li key={c.id}>
              <p className="mb-1 text-sm">
                <span className="font-bold">{c.name}</span>
                <span className="text-zinc-500">
                  {" · "}
                  {new Date(c.created_at).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </p>
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      <CommentForm slug={slug} />
    </section>
  );
}
