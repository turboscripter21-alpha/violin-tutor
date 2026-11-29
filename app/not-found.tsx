import Link from "next/link";
export default function NotFound() {
  return (
    <main className="home">
      <div className="card test-card">
        <h1>Page not found</h1>
        <p className="muted">That page doesn&apos;t exist. Pick a song or a lesson instead.</p>
        <div className="row">
          <Link className="btn btn-lime" href="/">Songs</Link>
          <Link className="btn" href="/learn">Lessons</Link>
        </div>
      </div>
    </main>
  );
}
