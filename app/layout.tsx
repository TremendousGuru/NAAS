import type { Metadata } from "next";
import "./globals.css";
import "./workspace-system.css";
import "./typography.css";

export const metadata: Metadata = {
  title: "NAASCONNECT Nigeria",
  description: "Connecting NAAS, Adventist Students Fellowships, churches and members across Nigeria.",
  icons: { icon: "/favicon.ico", shortcut: "/favicon.ico", apple: "/brand/naasconnect-logo.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><head><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/><link href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap" rel="stylesheet"/></head><body>{children}</body></html>;
}
