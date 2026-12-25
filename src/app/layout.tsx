import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Finora | Ruang Keuangan Personal",
  description: "Kelola keuangan personalmu dengan lebih terarah bersama Finora.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={geistSans.variable} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
