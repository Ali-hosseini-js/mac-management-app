import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // خروجی مستقل برای بسته‌بندی در برنامه مک (Electron)
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  // بدون سرویس بهینه‌سازی تصویر (نیازی به ماژول بومی sharp نباشد)
  images: { unoptimized: true },
};

export default nextConfig;
