"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import ThemeToggle from "@/components/ThemeToggle";

const Tuner = dynamic(() => import("@/components/tuner/Tuner"), { ssr: false });

export default function TunerPage() {
  return (
    <main className="home tuner-page">
      <header className="topbar">
        <Link href="/" className="brand" style={{ textDecoration: "none" }}>
          <span className="brand-mark">𝄞</span> Violin Tutor
        </Link>
        <ThemeToggle />
      </header>
      <Tuner />
    </main>
  );
}
