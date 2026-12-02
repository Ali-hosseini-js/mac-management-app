import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { StoreProvider } from "@/components/store";
import { AppShell } from "@/components/AppShell";

const vazir = localFont({
  src: "./fonts/Vazirmatn-Variable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-vazir",
});

export const metadata: Metadata = {
  title: { default: "SNP — مدیریت داخلی", template: "%s · SNP" },
  description: "سامانه مدیریت داخلی پروژه‌های SNP — نسخه محلی روی همین لپ‌تاپ",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-180.png" },
  appleWebApp: { capable: true, title: "SNP", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#14304b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazir.variable}>
      <body>
        <StoreProvider>
          <AppShell>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
