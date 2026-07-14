import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // 避免误检测到用户主目录下无关的 lockfile 作为 workspace root
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
