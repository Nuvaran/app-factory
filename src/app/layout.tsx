import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "App Factory",
  description: "A multi-agent app generation system powered by Hermes Agent orchestration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
