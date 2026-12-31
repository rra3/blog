import { notFound } from "next/navigation";

// Dev-only: checked on the server, so a production build renders a 404 and never sends the editor.
// The import sits inside the check so the editor is left out of the production bundle too.
export default async function EditorPage() {
  if (process.env.NODE_ENV === "development") {
    const { default: PostEditor } = await import("@/app/editor/post-editor");
    return <PostEditor />;
  }
  notFound();
}
