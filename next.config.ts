import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // خروجی مستقل برای بسته‌بندی در برنامه مک (Electron)
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  // outputFileTracingExcludes اینجا استفاده نشود: الگوها هر جای مسیر را می‌گیرند
  // (مثلاً "dist/**" پوشه node_modules/next/dist را هم حذف کرد و API در 1.1.0 از کار افتاد).
  // پوشه‌های اضافی در scripts/package-mac.sh پاک می‌شوند.
  // بدون سرویس بهینه‌سازی تصویر (نیازی به ماژول بومی sharp نباشد)
  images: { unoptimized: true },
  // مسیرهای نسخه ۱ به نماهای SNP 2 (نشانک‌ها و پیوندهای قدیمی کار می‌کنند)
  async redirects() {
    return [
      { source: "/projects", destination: "/portfolio", permanent: false },
      { source: "/projects/:id", destination: "/portfolio/:id", permanent: false },
      { source: "/my", destination: "/day", permanent: false },
      { source: "/tasks", destination: "/day", permanent: false },
      { source: "/support", destination: "/day", permanent: false },
      { source: "/clients", destination: "/people", permanent: false },
      { source: "/meetings", destination: "/people", permanent: false },
      { source: "/documents", destination: "/inbox", permanent: false },
      { source: "/reports", destination: "/intelligence", permanent: false },
    ];
  },
};

export default nextConfig;
