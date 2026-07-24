import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteNav } from "@/components/SiteNav";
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
  title: "DOM Explorer — an interactive museum of browser internals",
  description:
    "Walk through the browser's machinery: HTML parsing, the CSSOM, the rendering pipeline, layout, paint, compositing, the JavaScript engine and the event loop — every stage animated and inspectable.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="museum-bg min-h-dvh">
        <SiteNav />
        <div className="lg:pl-60">{children}</div>
      </body>
    </html>
  );
}
