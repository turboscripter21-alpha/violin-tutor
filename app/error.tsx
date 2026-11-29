"use client";
import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="home">
      <div className="card test-card" role="alert">
        <h1>Something went wrong</h1>
        <p className="muted">{error.message || "An unexpected error happened."} Your progress and library are safe on this device.</p>
        <div className="row">
          <button className="btn btn-lime" onClick={reset}>Try again</button>
          <Link className="btn" href="/">Back to songs</Link>
        </div>
      </div>
    </main>
  );
}
