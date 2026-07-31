import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Privacy Mixer - Decentralized Transaction Privacy",
  description:
    "A decentralized privacy mixer that breaks the on-chain link between source and destination addresses using cryptographic commitments and Merkle proofs.",
  keywords: ["privacy", "mixer", "ethereum", "blockchain", "crypto", "defi"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased bg-gray-950`}>
        {children}
      </body>
    </html>
  );
}
