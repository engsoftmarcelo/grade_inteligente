/**
 * Vocabulário visual do Rumo.
 *
 * O app fala a língua de quem estuda Engenharia de Software:
 * - cada disciplina é um "job" de CI (passed, running, failed, queued…);
 * - cada aba é um arquivo aberto numa IDE;
 * - cada trilha é uma branch.
 * As classes são strings completas (Tailwind não enxerga classes dinâmicas).
 */
import type { SubjectKind, TrailId } from "@/lib/types";
import type { Tab } from "@/store/useUiStore";

export interface KindMeta {
  /** Rótulo em português (o que o aluno lê). */
  label: string;
  /** Termo de CI equivalente (identidade visual). */
  ci: string;
  /** Glifo do job. */
  glyph: string;
  /** Classes do badge (pílula de status). */
  badge: string;
  /** Cor do texto/ícone de status. */
  text: string;
  /** Cor sólida (trilho do card, nós do pipeline e do git graph). */
  solid: string;
  /** Classes extras do card (borda/realce). */
  card: string;
}

export const KIND_META: Record<SubjectKind, KindMeta> = {
  done: {
    label: "Aprovada",
    ci: "passed",
    glyph: "✓",
    badge: "bg-emerald-500/15 text-emerald-300",
    text: "text-emerald-300",
    solid: "bg-emerald-400",
    card: "",
  },
  studying: {
    label: "Cursando",
    ci: "running",
    glyph: "⟳",
    badge: "bg-purple-500/15 text-purple-300",
    text: "text-purple-300",
    solid: "bg-purple-400",
    card: "",
  },
  failed: {
    label: "Refazer",
    ci: "failed",
    glyph: "✗",
    badge: "bg-rose-500/15 text-rose-300",
    text: "text-rose-300",
    solid: "bg-rose-400",
    card: "",
  },
  ready: {
    label: "Liberada",
    ci: "queued",
    glyph: "▶",
    badge: "bg-blue-500/20 text-blue-300",
    text: "text-blue-300",
    solid: "bg-blue-400",
    card: "shadow-[0_0_24px_-10px_rgba(59,130,246,0.55)]",
  },
  together: {
    label: "Puxa junto",
    ci: "needs",
    glyph: "⇄",
    badge: "bg-amber-500/15 text-amber-300",
    text: "text-amber-300",
    solid: "bg-amber-400",
    card: "",
  },
  blocked: {
    label: "Travada",
    ci: "blocked",
    glyph: "⏸",
    badge: "bg-white/5 text-slate-400",
    text: "text-slate-500",
    solid: "bg-slate-600",
    card: "opacity-75",
  },
};

/** Cada trilha é uma branch de carreira. */
export const TRAIL_BRANCH: Record<TrailId, string> = {
  frontend: "feature/front-end",
  backend: "feature/back-end",
  "dados-ia": "feature/dados-ia",
  "devops-sre": "infra/devops-sre",
  "produto-ux": "feature/produto-ux",
  "pesquisa-tcc": "research/tcc",
  portfolio: "release/portfolio",
};

export const TRAIL_EMOJI: Record<TrailId, string> = {
  frontend: "🎨",
  backend: "⚙️",
  "dados-ia": "🤖",
  "devops-sre": "☁️",
  "produto-ux": "🧩",
  "pesquisa-tcc": "🔬",
  portfolio: "🚀",
};

/** Cada aba é um arquivo aberto na "IDE". */
export interface FileMeta {
  file: string;
  /** Nome curto (navegação mobile). */
  label: string;
  /** Selo do tipo de arquivo, como nos ícones de uma IDE. */
  badge: string;
  /** Cor do selo. */
  tone: string;
  /** Linha de descrição (vira comentário no topo do arquivo). */
  comment: string;
}

export const TAB_FILES: Record<Tab, FileMeta> = {
  inicio: {
    file: "caminho.ts",
    label: "Caminho",
    badge: "TS",
    tone: "text-blue-300",
    comment: "seu pipeline até o diploma",
  },
  mapa: {
    file: "grade.json",
    label: "Grade",
    badge: "{}",
    tone: "text-amber-300",
    comment: "as 62 disciplinas da matriz 37204",
  },
  trilhas: {
    file: "trilhas.md",
    label: "Trilhas",
    badge: "#",
    tone: "text-purple-300",
    comment: "branches de carreira",
  },
  plano: {
    file: "plano.yml",
    label: "Plano",
    badge: "≡",
    tone: "text-rose-300",
    comment: "o próximo semestre",
  },
  horario: {
    file: "horario.ics",
    label: "Horário",
    badge: "◷",
    tone: "text-sky-300",
    comment: "monte sua grade semanal de 2027/1",
  },
  perfil: {
    file: "perfil.env",
    label: "Perfil",
    badge: "$",
    tone: "text-emerald-300",
    comment: "configurações e backup",
  },
};
