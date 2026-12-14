/**
 * Visões "de engenharia" sobre o progresso, sem React:
 * - o curso como pipeline de CI (cada período é um estágio);
 * - uma cadeia de pré-requisitos como git graph (lanes e arestas).
 */
import { SUBJECT_MAP, classify, nextPeriod, sumHours, type StatusMap } from "@/lib/curriculum";
import type { Curriculum, SubjectKind } from "@/lib/types";

/* ------------------------------------------------------------------
   Pipeline
   ------------------------------------------------------------------ */

export type StageState = "passed" | "failed" | "running" | "ready" | "blocked";

export interface Stage {
  period: number;
  state: StageState;
  total: number;
  counts: Record<SubjectKind, number>;
  hours: number;
  hoursDone: number;
  /** 0–100, por horas concluídas. */
  pct: number;
}

function emptyCounts(): Record<SubjectKind, number> {
  return { done: 0, studying: 0, failed: 0, ready: 0, together: 0, blocked: 0 };
}

/**
 * Estado do estágio, do mais urgente para o menos:
 * tudo aprovado → passed; alguma reprovada → failed; alguma em curso → running;
 * alguma liberada (e o período não está à frente do aluno) → ready; senão, blocked.
 */
export function stageState(counts: Record<SubjectKind, number>, total: number, ahead = false): StageState {
  if (counts.done === total) return "passed";
  if (counts.failed > 0) return "failed";
  if (counts.studying > 0) return "running";
  if (!ahead && counts.ready + counts.together > 0) return "ready";
  return "blocked";
}

export function pipelineStages(
  grade: Curriculum,
  status: StatusMap,
  planAhead: boolean,
  basket: string[]
): Stage[] {
  const window = nextPeriod(status);
  return grade.periods.map((period) => {
    const subjects = grade.subjects.filter((s) => s.period === period);
    const counts = emptyCounts();
    for (const s of subjects) counts[classify(s, status, planAhead, basket).kind] += 1;
    const hours = sumHours(subjects.map((s) => s.id));
    const hoursDone = sumHours(subjects.filter((s) => status[s.id] === "done").map((s) => s.id));
    return {
      period,
      state: stageState(counts, subjects.length, period > window),
      total: subjects.length,
      counts,
      hours,
      hoursDone,
      pct: hours ? Math.round((hoursDone / hours) * 100) : 0,
    };
  });
}

export interface JobCounts {
  done: number;
  studying: number;
  failed: number;
  /** Liberadas até o próximo período do aluno. */
  ready: number;
  /** O resto: travadas por pré-requisito ou de períodos à frente. */
  later: number;
}

export function jobCounts(
  grade: Curriculum,
  status: StatusMap,
  planAhead: boolean,
  basket: string[]
): JobCounts {
  const window = nextPeriod(status);
  const counts: JobCounts = { done: 0, studying: 0, failed: 0, ready: 0, later: 0 };
  for (const s of grade.subjects) {
    const kind = classify(s, status, planAhead, basket).kind;
    if (kind === "done" || kind === "studying" || kind === "failed") counts[kind] += 1;
    else if ((kind === "ready" || kind === "together") && s.period <= window) counts.ready += 1;
    else counts.later += 1;
  }
  return counts;
}

/* ------------------------------------------------------------------
   Git graph
   ------------------------------------------------------------------ */

export interface GraphRow {
  id: string;
  /** Lane (coluna) do commit. */
  lane: number;
  /** Lanes ativas que atravessam a linha de cima para baixo (sem contar o commit). */
  through: number[];
  /** Lanes que entram na linha por cima e terminam neste commit (merges). */
  mergesFrom: number[];
  /** Lanes novas que saem deste commit para baixo (pais extras). */
  branchesTo: number[];
  /** Chega uma linha por cima na própria lane (algum commit acima depende deste)? */
  incoming: boolean;
  /** O commit continua para baixo na própria lane? */
  continues: boolean;
}

export interface GitGraph {
  rows: GraphRow[];
  lanes: number;
}

/**
 * Layout clássico de `git log --graph` para um subconjunto de disciplinas.
 * "Commits" mais recentes (períodos maiores) ficam em cima; os pais são os pré-requisitos
 * dentro do conjunto. Cada lane guarda o id que está esperando aparecer.
 */
export function buildGitGraph(ids: Iterable<string>): GitGraph {
  const set = new Set(ids);
  const ordered = [...set]
    .map((id) => SUBJECT_MAP.get(id)!)
    .filter(Boolean)
    .sort((a, b) => b.period - a.period || a.name.localeCompare(b.name, "pt-BR"));

  const parentsOf = (id: string) =>
    (SUBJECT_MAP.get(id)?.prerequisites ?? [])
      .filter((p) => set.has(p))
      .sort((a, b) => {
        const pa = SUBJECT_MAP.get(a)!;
        const pb = SUBJECT_MAP.get(b)!;
        return pb.period - pa.period || pa.name.localeCompare(pb.name, "pt-BR");
      });

  const waiting: (string | null)[] = [];
  const rows: GraphRow[] = [];
  let maxLanes = 0;

  const freeLane = () => {
    const hole = waiting.indexOf(null);
    if (hole >= 0) return hole;
    waiting.push(null);
    return waiting.length - 1;
  };

  for (const subject of ordered) {
    const id = subject.id;
    const matches = waiting.flatMap((w, i) => (w === id ? [i] : []));
    const lane = matches.length ? matches[0] : freeLane();
    const mergesFrom = matches.slice(1);
    const through = waiting.flatMap((w, i) => (w !== null && w !== id ? [i] : []));

    for (const m of matches) waiting[m] = null;
    const parents = parentsOf(id);
    const branchesTo: number[] = [];
    let continues = false;

    parents.forEach((parent, index) => {
      const existing = waiting.indexOf(parent);
      if (index === 0 && existing < 0) {
        waiting[lane] = parent;
        continues = true;
        return;
      }
      if (existing >= 0) {
        // Outra lane já espera esse pai: une nela.
        if (existing !== lane) branchesTo.push(existing);
        else continues = true;
        return;
      }
      const target = freeLane();
      waiting[target] = parent;
      branchesTo.push(target);
    });

    while (waiting.length && waiting[waiting.length - 1] === null) waiting.pop();
    maxLanes = Math.max(maxLanes, lane + 1, waiting.length, ...through.map((t) => t + 1));
    rows.push({ id, lane, through, mergesFrom, branchesTo, incoming: matches.length > 0, continues });
  }

  return { rows, lanes: Math.max(1, maxLanes) };
}
