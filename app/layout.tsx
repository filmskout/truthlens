import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "TruthLens 真相透镜 — 去中心化事实核查",
  description:
    "TruthLens · 去中心化事实核查 Decentralized Fact-Checking · Powered by Gonka (Kimi + MiniMax)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0a0a12] text-[#e6e6f0]">
        <div className="tl-bg" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
