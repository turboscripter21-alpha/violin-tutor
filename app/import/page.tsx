import AppNav from "@/components/AppNav";
import ImportClient from "@/components/import/ImportClient";

export const metadata = { title: "Import a song · Violin Tutor" };

export default function ImportPage() {
  return (
    <main className="home">
      <AppNav />
      <h1 style={{ margin: "4px 0 6px" }}>Import any song</h1>
      <p className="muted" style={{ marginBottom: 14, maxWidth: 720 }}>
        Paste a YouTube link, upload a recording or a score. The app turns it into violin notes with fingering and bowing, right in your browser, free.
      </p>
      <ImportClient />
    </main>
  );
}
