import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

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
  title: "Rumo · Engenharia de Software",
  description:
    "Planeje sua grade de Engenharia de Software (PUC Minas, matriz 37204): veja o que está liberado, monte o próximo semestre e acompanhe seu caminho até o diploma.",
  applicationName: "Rumo",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Rumo",
  },
  openGraph: {
    title: "Rumo · Engenharia de Software",
    description:
      "Veja o que está liberado, monte o próximo semestre e acompanhe seu caminho até o diploma.",
    type: "website",
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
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
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* Aplica o tema salvo antes da pintura (evita piscar o tema errado). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {content}
      </body>
    </html>
  );
}
