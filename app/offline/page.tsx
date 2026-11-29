import Link from "next/link";
export const metadata = { title: "Offline · Violin Tutor" };
export default function Offline() {
  return (
    <main className="home">
      <div className="card test-card">
        <h1>You&apos;re offline</h1>
        <p className="muted">Pages you have opened before still work, including built-in songs, lessons and the tuner. Importing from YouTube and cloud save need the internet.</p>
        <Link className="btn btn-lime" href="/">Go to songs</Link>
      </div>
    </main>
  );
}
