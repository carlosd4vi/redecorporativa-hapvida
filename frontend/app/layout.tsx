import type { Metadata } from "next";
import { Alatsi, Instrument_Sans, Spline_Sans_Mono } from "next/font/google";
import { RenderWakeupGate } from "@/components/RenderWakeupGate";
import "./globals.css";

const alatsi = Alatsi({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-alatsi",
});

const instrumentSans = Instrument_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

const splineMono = Spline_Sans_Mono({
  weight: "500",
  subsets: ["latin"],
  variable: "--font-spline-mono",
});

export const metadata: Metadata = {
  title: {
    default: "Início | Hapvida",
    template: "%s | Hapvida",
  },
  icons: {
    icon: "/ico.png",
    apple: "/ico.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${alatsi.variable} ${instrumentSans.variable} ${splineMono.variable}`}
    >
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-light-background text-light-on-surface dark:bg-[#10131A] dark:text-[#E0E2EB] font-body antialiased transition-colors">
        <RenderWakeupGate>{children}</RenderWakeupGate>
      </body>
    </html>
  );
}