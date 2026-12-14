/**
 * Vocabulário visual do Rumo.
 *
 * A estética é de IDE (abas como arquivos, comentários de código, mono nos números),
 * mas o que o aluno lê é português claro: "aprovada", "cursando", "liberada".
 * As classes são strings completas (Tailwind não enxerga classes dinâmicas).
 */
import {
  BrainCircuit,
  BriefcaseBusiness,
  Cloud,
  FlaskConical,
  MonitorSmartphone,
  Server,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import type { SubjectKind, TrailId } from "@/lib/types";
import type { Tab } from "@/store/useUiStore";

export interface KindMeta {
  /** Rótulo em português (o que o aluno lê). */
  label: string;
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
    glyph: "✓",
    badge: "bg-emerald-500/15 text-emerald-300",
    text: "text-emerald-300",
    solid: "bg-emerald-400",
    card: "",
  },
  studying: {
    label: "Cursando",
    glyph: "⟳",
    badge: "bg-purple-500/15 text-purple-300",
    text: "text-purple-300",
    solid: "bg-purple-400",
    card: "",
  },
  failed: {
    label: "A refazer",
    glyph: "✗",
    badge: "bg-rose-500/15 text-rose-300",
    text: "text-rose-300",
    solid: "bg-rose-400",
    card: "",
  },
  ready: {
    label: "Liberada",
    glyph: "▶",
    badge: "bg-blue-500/20 text-blue-300",
    text: "text-blue-300",
    solid: "bg-blue-400",
    card: "shadow-[0_0_24px_-10px_rgba(59,130,246,0.55)]",
  },
  together: {
    label: "Puxa junto",
    glyph: "⇄",
    badge: "bg-amber-500/15 text-amber-300",
    text: "text-amber-300",
    solid: "bg-amber-400",
    card: "",
  },
  blocked: {
    label: "Travada",
    glyph: "⏸",
    badge: "bg-white/5 text-slate-400",
    text: "text-slate-500",
    solid: "bg-slate-600",
    card: "opacity-75",
  },
};

/** Ícone de cada trilha de carreira. */
export const TRAIL_ICON: Record<TrailId, LucideIcon> = {
  frontend: MonitorSmartphone,
  backend: Server,
  "dados-ia": BrainCircuit,
  "devops-sre": Cloud,
  "produto-ux": Shapes,
  "pesquisa-tcc": FlaskConical,
  portfolio: BriefcaseBusiness,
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
    comment: "todas as disciplinas do curso",
  },
  trilhas: {
    file: "trilhas.md",
    label: "Trilhas",
    badge: "#",
    tone: "text-purple-300",
    comment: "caminhos de carreira",
  },
  plano: {
    file: "plano.md",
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
