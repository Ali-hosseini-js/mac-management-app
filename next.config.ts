import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // خروجی مستقل برای بسته‌بندی در برنامه مک (Electron)
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  // خروجی‌های ساخت قبلی (از جمله برنامه مک در dist) و فایل‌های غیرسروری نباید وارد سرور داخلی شوند
  outputFileTracingExcludes: {
    "*": ["dist/**", "build/**", "docs/**", "logo/**", "build-resources/**", "electron-app/**", "scripts/**", "tests/**", "*.md"],
  },
  // بدون سرویس بهینه‌سازی تصویر (نیازی به ماژول بومی sharp نباشد)
  images: { unoptimized: true },
};

export default nextConfig;
