import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import SwRegister from "@/components/SwRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finora — Smart multi-currency expense tracker",
  description:
    "Track daily expenses in every currency of the world, set budgets and get AI-style suggestions on where to spend smarter.",
  applicationName: "Finora",
  appleWebApp: { capable: true, title: "Finora", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#06080f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="text-slate-100 antialiased">
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
