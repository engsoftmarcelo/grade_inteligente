import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

/**
 * Tipografia do design system:
 * - Geist (sans) para a interface — legível e moderna.
 * - JetBrains Mono para números "de dev": cargas horárias, períodos, percentuais.
 * next/font faz self-hosting: zero request para o Google em runtime.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Grade Inteligente · Engenharia de Software",
  description:
    "Planeje sua grade de Engenharia de Software (PUC Minas, matriz 37204): veja o que está liberado, monte o próximo semestre e acompanhe seu caminho até o diploma.",
  applicationName: "Grade Inteligente",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Grade ES",
  },
  openGraph: {
    title: "Grade Inteligente · Engenharia de Software",
    description:
      "Veja o que está liberado, monte o próximo semestre e acompanhe seu caminho até o diploma.",
    type: "website",
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: "#020617", // slate-950
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const content =
    process.env.NODE_ENV === "production" ? (
      <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
    ) : (
      children
    );

  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {content}
      </body>
    </html>
  );
}
