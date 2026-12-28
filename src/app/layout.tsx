import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Inter, JetBrains_Mono, Source_Sans_3, Tenor_Sans, Bodoni_Moda } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const tenorSans = Tenor_Sans({
  variable: "--font-tenor",
  weight: "400",
  subsets: ["latin"],
});

const bodoniModa = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  style: ['normal', 'italic'],
});

const sourceSans = Source_Sans_3({
  variable: "--font-student-ui",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const dmSerif = DM_Serif_Display({
  variable: "--font-student-editorial",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-student-notation",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "JustPrem | A Journey Into Devotion",
  description: "Premium Harmoniums and Sacred Sound.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F7F7F3",
};

import { LivePricesProvider } from "@/hooks/useLivePrices";
import { CartProvider } from "@/lib/context/CartContext";
import { getPagePrices } from "@/lib/livePricesServer";
import { SiteChrome } from "@/components/layout/SiteChrome";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const prices = await getPagePrices();
  return (
    <html
      lang="en"
      className={`${inter.variable} ${tenorSans.variable} ${bodoniModa.variable} ${sourceSans.variable} ${dmSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-ivory text-charcoal">
        <LivePricesProvider {...prices}>
          <CartProvider>
            <SiteChrome>{children}</SiteChrome>
          </CartProvider>
        </LivePricesProvider>
      </body>
    </html>
  );
}
