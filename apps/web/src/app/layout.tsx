import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { brand } from "@/config/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${brand.name} — 3D packaging mockups`,
  description: brand.tagline,
};

// Brand colours become CSS variables, so the whole UI follows brand.ts
const brandVars = {
  "--brand": brand.primary,
  "--brand-dark": brand.primaryDark,
  "--brand-soft": `color-mix(in srgb, ${brand.primary} 10%, white)`,
  "--workspace": brand.workspace,
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} style={brandVars}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
