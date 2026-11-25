"use client";
import { useEffect, useState } from "react";

export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
    const obs = new MutationObserver(() => setDark(document.documentElement.dataset.theme === "dark"));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export default function ThemeToggle() {
  const dark = useTheme();
  return (
    <button
      className="icon-btn"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      onClick={() => {
        const t = dark ? "light" : "dark";
        document.documentElement.dataset.theme = t;
        try {
          localStorage.setItem("vt-theme", t);
        } catch {}
      }}
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}
