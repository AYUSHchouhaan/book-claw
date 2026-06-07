import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "better-sqlite3",
    "@lancedb/lancedb",
    "@xenova/transformers",
    "sharp",
    "onnxruntime-node",
  ],
};

export default nextConfig;
