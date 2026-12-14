/**
 * Tipos do domínio: a matriz curricular de Engenharia de Software (PUC Minas)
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

/** Currículos ativos: 04 (18 semanas, 1º ao 3º período em 2027/1) e 03 (20 semanas, 4º ao 8º). */
export type CurriculumId = "04" | "03";

export interface SubjectData {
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
  /** Entrega principal, quando relevante (projetos/protótipos). */
  deliverable: string | null;
  /** true = projeto interdisciplinar que vira portfólio. */
  projectLine: boolean;
  /**
   * true = pré/correquisitos publicados pela PUC Minas.
   * false = estimativa do Rumo (o currículo 04 é novo e a PUC ainda não publicou).
   */
  officialRequisites: boolean;
  /** Ausente = presencial. */
  format?: "semipresencial" | "ead";
  /** Carga mínima já cursada para poder se matricular. */
  minHours?: number;
}

export interface Subject extends SubjectData {
  curriculum: CurriculumId;
}

export interface TrailDefinition {
  label: string;
  description: string;
}

export interface CurriculumData {
  id: CurriculumId;
  label: string;
  /** Quem está neste currículo hoje. */
  audience: string;
  /** Duração do semestre em semanas. */
  weeks: 18 | 20;
  /** Cargas por semestre dos ritmos Leve, Normal e Acelerado (Normal = média da matriz). */
  loads: [number, number, number];
  /** Horas de atividades complementares exigidas além das disciplinas (null = não informado). */
  activityHours: number | null;
  source: string;
  sourceUrl: string;
  /** Data (AAAA-MM-DD) da versão conferida. */
  updatedAt: string;
  /** Até qual período os requisitos são oficiais. */
  officialRequisitesUntilPeriod: number;
  /** Soma das disciplinas (sem atividades complementares). */
  totalHours: number;
  subjects: SubjectData[];
}

export interface Curriculum extends CurriculumData {
  subjects: Subject[];
  periods: number[];
}

/** Resultado da classificação de uma disciplina contra o progresso do aluno. */
export interface ClassifyInfo {
  kind: SubjectKind;
  /** Pré-requisitos que faltam de verdade (bloqueiam). */
  missing?: string[];
  /** Horas que faltam para a carga mínima exigida. */
  missingHours?: number;
  /** Correquisitos que precisam entrar juntos no plano. */
  missingCo?: string[];
  /** Pré-requisitos "cursando" assumidos como aprovados (modo matrícula). */
  assumed?: string[];
  /** Correquisitos que ainda estão travados por pré-requisitos (travam esta também). */
  blockedCo?: string[];
}
