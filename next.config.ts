import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

// Auto-detect the optional real violin model at build/dev start, so the app
// uses /public/models/violin.glb when it exists without probing for it at runtime.
const hasViolinGlb = fs.existsSync(path.join(process.cwd(), "public", "models", "violin.glb"));

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_HAS_VIOLIN_GLB: hasViolinGlb ? "1" : "0",
  },
};

export default nextConfig;
