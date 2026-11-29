import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import RotateOverlay from "@/components/RotateOverlay";
import PwaRegister from "@/components/PwaRegister";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Violin Tutor · learn any song on the violin",
  description: "Free violin tutor in your browser: 3D finger and bow guide, wait mode that listens to you play, lessons for every level, sargam mode and song import.",
  applicationName: "Violin Tutor",
  appleWebApp: { capable: true, title: "Violin Tutor", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#c7c0ea",
};

const themeScript = `try{var t=localStorage.getItem('vt-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={outfit.variable}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <div id="main">{children}</div>
        <PwaRegister />
        <RotateOverlay />
      </body>
    </html>
  );
}
