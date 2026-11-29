"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import TunerButton from "@/components/tuner/TunerButton";

const LINKS = [
  { href: "/", label: "Songs", icon: "🎵" },
  { href: "/learn", label: "Learn", icon: "🎓" },
  { href: "/import", label: "Import", icon: "➕" },
  { href: "/progress", label: "Progress", icon: "📈" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

/** Top bar for every page except the player. */
export default function AppNav() {
  const path = usePathname();
  return (
    <header className="topbar">
      <Link href="/" className="brand" style={{ textDecoration: "none" }}>
        <span className="brand-mark" aria-hidden>
          𝄞
        </span>
        <span className="brand-name">Violin Tutor</span>
      </Link>
      <nav className="navlinks card" aria-label="Main">
        {LINKS.map((l) => {
          const on = l.href === "/" ? path === "/" : path?.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={`pill ${on ? "on" : ""}`} aria-current={on ? "page" : undefined}>
              <span aria-hidden>{l.icon}</span>
              <span className="lbl"> {l.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="row">
        <TunerButton className="btn btn-lime" label="🎚 Tune" />
        <ThemeToggle />
      </div>
    </header>
  );
}
