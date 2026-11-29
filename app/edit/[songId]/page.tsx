import Link from "next/link";
import NoteEditor from "@/components/editor/NoteEditor";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = { title: "Note editor · Violin Tutor" };

export default async function EditPage({ params }: { params: Promise<{ songId: string }> }) {
  const { songId } = await params;
  return (
    <main className="home editor-page">
      <header className="topbar" style={{ marginBottom: 10 }}>
        <Link href="/import" className="icon-btn" aria-label="Back to library">
          ←
        </Link>
        <b>Note editor</b>
        <ThemeToggle />
      </header>
      <NoteEditor songId={songId} />
    </main>
  );
}
