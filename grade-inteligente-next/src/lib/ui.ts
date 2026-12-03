/**
 * Mapa de apresentação por estado derivado (SubjectKind).
 * Centraliza cores/emoji/labels para manter os componentes consistentes.
 * As classes são strings completas (Tailwind não enxerga classes dinâmicas).
 */
import type { SubjectKind } from "@/lib/types";

export interface KindMeta {
  emoji: string;
  label: string;
  /** Classes do badge (pílula de status). */
  badge: string;
  /** Classes extras do card (borda/realce). */
  card: string;
}

export const KIND_META: Record<SubjectKind, KindMeta> = {
  done: {
    emoji: "✅",
    label: "Aprovada",
    badge: "bg-emerald-500/15 text-emerald-300",
    card: "border-emerald-400/25",
  },
  studying: {
    emoji: "🎯",
    label: "Cursando",
    badge: "bg-purple-500/15 text-purple-300",
    card: "border-purple-400/30",
  },
  failed: {
    emoji: "↩️",
    label: "Refazer",
    badge: "bg-rose-500/15 text-rose-300",
    card: "border-rose-400/30",
  },
  blocked: {
    emoji: "🔒",
    label: "Pendente",
    badge: "bg-white/5 text-slate-400",
    card: "opacity-70",
  },
  together: {
    emoji: "🤝",
    label: "Puxa junto",
    badge: "bg-amber-500/15 text-amber-300",
    card: "border-amber-400/30",
  },
  ready: {
    emoji: "⚡",
    label: "Liberada",
    badge: "bg-blue-500/20 text-blue-300",
    card: "border-blue-400/45 shadow-[0_0_24px_-8px_rgba(59,130,246,0.45)]",
  },
};

export const TRAIL_EMOJI: Record<string, string> = {
  frontend: "🎨",
  backend: "⚙️",
  "dados-ia": "🤖",
  "devops-sre": "☁️",
  "produto-ux": "🧩",
  "pesquisa-tcc": "🔬",
  portfolio: "🚀",
};
