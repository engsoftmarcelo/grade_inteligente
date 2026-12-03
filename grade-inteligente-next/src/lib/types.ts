/**
 * Tipos do domínio: a matriz curricular 37204 (Engenharia de Software, PUC Minas)
 * e os estados que o aluno atribui a cada disciplina.
 */

/** Trilhas de carreira curadas manualmente (formação geral fica sem trilha). */
export type TrailId =
  | "frontend"
  | "backend"
  | "dados-ia"
  | "devops-sre"
  | "produto-ux"
  | "pesquisa-tcc"
  | "portfolio";

/** Estados persistidos — o que o aluno marcou. */
export type SubjectStatus = "done" | "studying" | "failed";

/** Estados derivados — o que o grafo de pré-requisitos diz sobre a disciplina. */
export type SubjectKind = SubjectStatus | "ready" | "together" | "blocked";

export interface Subject {
  id: string;
  period: number;
  name: string;
  hours: number;
  prerequisites: string[];
  corequisites: string[];
  aliases: string[];
  description: string;
  trails: TrailId[];
  skills: string[];
  /** O que vale revisar antes de matricular (ex.: "Git básico"). */
  recommendedPrerequisites: string[];
  /** Puxada da disciplina, 1 (leve) a 5 (pesada). */
  effortScore: number;
  /** Entrega principal, quando relevante (projetos/protótipos). */
  deliverable: string | null;
  /** true = projeto interdisciplinar que vira portfólio. */
  projectLine: boolean;
  /**
   * true = pré/correquisitos conferidos no site oficial da PUC Minas.
   * false = estimativa do Rumo (o currículo é novo e a PUC ainda não publicou).
   */
  officialRequisites: boolean;
}

export interface TrailDefinition {
  label: string;
  description: string;
}

export interface Curriculum {
  source: string;
  sourceUrl: string;
  course: string;
  campus: string;
  shifts: string[];
  /** Data (AAAA-MM-DD) em que a grade foi conferida no site oficial. */
  updatedAt: string;
  /** Até qual período a PUC já publicou os requisitos. */
  officialRequisitesUntilPeriod: number;
  totalHours: number;
  trailDefinitions: Record<TrailId, TrailDefinition>;
  subjects: Subject[];
}

/** Resultado da classificação de uma disciplina contra o progresso do aluno. */
export interface ClassifyInfo {
  kind: SubjectKind;
  /** Pré-requisitos que faltam de verdade (bloqueiam). */
  missing?: string[];
  /** Correquisitos que precisam entrar juntos no plano. */
  missingCo?: string[];
  /** Pré-requisitos "cursando" assumidos como aprovados (modo matrícula). */
  assumed?: string[];
  /** Correquisitos que ainda estão travados por pré-requisitos (travam esta também). */
  blockedCo?: string[];
}
