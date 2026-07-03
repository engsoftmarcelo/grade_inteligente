import type { MetadataRoute } from "next";

/**
 * Web App Manifest servido em /manifest.webmanifest (convenção do App Router).
 * Substitui o manifest.webmanifest estático do app vanilla.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Grade Inteligente — Engenharia de Software PUC Minas",
    short_name: "Grade ES",
    description:
      "Planeje sua grade de Engenharia de Software (matriz 37204): veja o que está liberado, monte o próximo semestre e acompanhe seu caminho até o diploma.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#020617",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
