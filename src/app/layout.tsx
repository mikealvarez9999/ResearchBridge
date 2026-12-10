import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResearchBridge | IUB CSE",
  description:
    "Academic research discovery, supervision, and collaboration for IUB CSE.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
