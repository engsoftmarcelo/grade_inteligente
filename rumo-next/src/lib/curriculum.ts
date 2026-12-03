/**
 * Lógica pura do domínio — sem React, sem estado global.
 * Tudo aqui é função determinística sobre (dados estáticos + progresso do aluno),
 * o que mantém a regra de negócio testável e fora dos componentes.
 */
import { CURRICULUM, SUBJECTS, TOTAL_HOURS } from "@/data/curriculum";
import type { ClassifyInfo, Subject, SubjectStatus } from "@/lib/types";

export type StatusMap = Record<string, SubjectStatus>;

/* ------------------------------------------------------------------
   Índices estáticos do grafo (calculados uma vez no load do módulo)
   ------------------------------------------------------------------ */
export const SUBJECT_MAP = new Map<string, Subject>(SUBJECTS.map((s) => [s.id, s]));
export const PERIODS = [...new Set(SUBJECTS.map((s) => s.period))].sort((a, b) => a - b);

function buildDependents(key: "prerequisites" | "corequisites") {
  const map = new Map<string, string[]>(SUBJECTS.map((s) => [s.id, []]));
  for (const s of SUBJECTS) {
    for (const reqId of s[key]) {
      if (!map.has(reqId)) map.set(reqId, []);
      map.get(reqId)!.push(s.id);
    }
  }
  return map;
}

/** id -> disciplinas que dependem diretamente dela. */
export const DIRECT_DEPENDENTS = buildDependents("prerequisites");
const COREQ_DEPENDENTS = buildDependents("corequisites");

/** Quantas disciplinas uma matéria destrava no total (fecho transitivo). */
const downstreamCache = new Map<string, number>();
export function downstreamCount(id: string): number {
  const cached = downstreamCache.get(id);
  if (cached !== undefined) return cached;
  const visited = new Set<string>();
  const stack = [...(DIRECT_DEPENDENTS.get(id) ?? []), ...(COREQ_DEPENDENTS.get(id) ?? [])];
  while (stack.length) {
    const next = stack.pop()!;
    if (visited.has(next)) continue;
    visited.add(next);
    stack.push(...(DIRECT_DEPENDENTS.get(next) ?? []), ...(COREQ_DEPENDENTS.get(next) ?? []));
  }
  downstreamCache.set(id, visited.size);
  return visited.size;
}

/** Cadeia completa de uma disciplina: ancestrais + descendentes (para o modo "cadeia no mapa"). */
export function chainSet(id: string): Set<string> {
  const set = new Set([id]);
  const up = [id];
  while (up.length) {
    const cur = SUBJECT_MAP.get(up.pop()!);
    if (!cur) continue;
    for (const p of [...cur.prerequisites, ...cur.corequisites]) {
      if (!set.has(p)) {
        set.add(p);
        up.push(p);
      }
    }
  }
  const down = [id];
  while (down.length) {
    const cur = down.pop()!;
    for (const d of [...(DIRECT_DEPENDENTS.get(cur) ?? []), ...(COREQ_DEPENDENTS.get(cur) ?? [])]) {
      if (!set.has(d)) {
        set.add(d);
        down.push(d);
      }
    }
  }
  return set;
}

/* ------------------------------------------------------------------
   Classificação: o coração do app
   ------------------------------------------------------------------ */
export function classify(
  subject: Subject,
  status: StatusMap,
  planAhead: boolean,
  basket: string[]
): ClassifyInfo {
  const own = status[subject.id];
  if (own === "done") return { kind: "done" };
  if (own === "studying") return { kind: "studying" };
  if (own === "failed") return { kind: "failed" };

  const isDone = (id: string) => status[id] === "done";
  const isStudying = (id: string) => status[id] === "studying";

  const missingAll = subject.prerequisites.filter((id) => !isDone(id));
  // Modo matrícula: pré-requisitos "cursando" contam como aprovados no planejamento.
  const assumed = planAhead ? missingAll.filter(isStudying) : [];
  const missing = missingAll.filter((id) => !(planAhead && isStudying(id)));
  if (missing.length) return { kind: "blocked", missing };

  const planned = new Set([...basket, ...Object.keys(status).filter(isStudying)]);
  const missingCo = subject.corequisites.filter((id) => !isDone(id) && !planned.has(id));
  if (missingCo.length) return { kind: "together", missingCo, assumed };

  return { kind: "ready", assumed };
}

/** Disciplina pode entrar no plano do próximo semestre? */
export function canEnroll(kind: ClassifyInfo["kind"]): boolean {
  return kind === "ready" || kind === "together" || kind === "failed";
}

/* ------------------------------------------------------------------
   Métricas e projeção
   ------------------------------------------------------------------ */
export function sumHours(ids: Iterable<string>): number {
  let total = 0;
  for (const id of ids) total += SUBJECT_MAP.get(id)?.hours ?? 0;
  return total;
}

export function idsByStatus(status: StatusMap, value: SubjectStatus): string[] {
  return SUBJECTS.filter((s) => status[s.id] === value).map((s) => s.id);
}

export interface Progress {
  pct: number;
  doneCount: number;
  total: number;
  hoursDone: number;
  hoursLeft: number;
  studying: number;
  ready: number;
}

export function progress(status: StatusMap, planAhead: boolean, basket: string[]): Progress {
  const doneIds = idsByStatus(status, "done");
  const hoursDone = sumHours(doneIds);
  const pct = TOTAL_HOURS ? Math.round((hoursDone / TOTAL_HOURS) * 100) : 0;
  return {
    pct: Math.min(100, Math.max(0, pct)),
    doneCount: doneIds.length,
    total: SUBJECTS.length,
    hoursDone,
    hoursLeft: Math.max(0, TOTAL_HOURS - hoursDone),
    studying: idsByStatus(status, "studying").length,
    ready: SUBJECTS.filter((s) => canEnroll(classify(s, status, planAhead, basket).kind)).length,
  };
}

export interface Forecast {
  semesters: number;
  /** Ex.: "2028/1" */
  label: string;
}

/**
 * Projeção de formatura: horas restantes ÷ carga escolhida.
 * Se há disciplinas em curso, o semestre atual conta como 1 e abate as horas delas.
 */
export function graduationForecast(status: StatusMap, load: number, now = new Date()): Forecast | null {
  const hoursLeft = Math.max(0, TOTAL_HOURS - sumHours(idsByStatus(status, "done")));
  if (hoursLeft <= 0) return null;
  const hoursStudying = sumHours(idsByStatus(status, "studying"));
  const semesters =
    hoursStudying > 0
      ? 1 + Math.ceil(Math.max(0, hoursLeft - hoursStudying) / load)
      : Math.ceil(hoursLeft / load);
  const half = now.getMonth() < 6 ? 1 : 2; // jan–jun = /1, jul–dez = /2
  const index = now.getFullYear() * 2 + (half - 1) + (semesters - 1);
  return { semesters, label: `${Math.floor(index / 2)}/${(index % 2) + 1}` };
}

/* ------------------------------------------------------------------
   Planejamento do semestre (cesto)
   ------------------------------------------------------------------ */

/** Fecho de correquisitos pendentes de uma disciplina (entram juntos no plano). */
export function coreqBundle(id: string, status: StatusMap, planned: Set<string>): string[] {
  const bundle = new Set([id]);
  const stack = [id];
  while (stack.length) {
    const cur = SUBJECT_MAP.get(stack.pop()!);
    if (!cur) continue;
    for (const co of cur.corequisites) {
      if (status[co] !== "done" && !planned.has(co) && !bundle.has(co)) {
        bundle.add(co);
        stack.push(co);
      }
    }
  }
  return [...bundle];
}

/**
 * Sugestão gulosa de semestre: reprovadas primeiro (travam a cadeia),
 * depois liberadas ordenadas por quantas disciplinas destravam.
 */
export function suggestSemester(
  status: StatusMap,
  planAhead: boolean,
  basket: string[],
  load: number
): string[] {
  const planned = new Set([...basket, ...idsByStatus(status, "studying")]);
  const failedFirst = SUBJECTS.filter((s) => status[s.id] === "failed" && !basket.includes(s.id));
  const enrollable = SUBJECTS.filter((s) => {
    const k = classify(s, status, planAhead, basket).kind;
    return (k === "ready" || k === "together") && !basket.includes(s.id);
  }).sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);

  const picked = [...basket];
  let hours = sumHours(picked);
  for (const s of [...failedFirst, ...enrollable]) {
    const add = coreqBundle(s.id, status, planned).filter((id) => !picked.includes(id));
    const addHours = sumHours(add);
    if (hours + addHours <= load) {
      for (const id of add) {
        picked.push(id);
        planned.add(id);
      }
      hours += addHours;
    }
  }
  return picked;
}

/** "Quase lá": pendentes que dependem de exatamente 1 disciplina. */
export function nextUnlocks(
  status: StatusMap,
  planAhead: boolean,
  limit = 4
): { subject: Subject; missingId: string }[] {
  const out: { subject: Subject; missingId: string }[] = [];
  for (const s of SUBJECTS) {
    if (status[s.id]) continue;
    const missing = s.prerequisites.filter(
      (id) => status[id] !== "done" && !(planAhead && status[id] === "studying")
    );
    if (missing.length === 1) out.push({ subject: s, missingId: missing[0] });
  }
  return out
    .sort((a, b) => downstreamCount(b.subject.id) - downstreamCount(a.subject.id))
    .slice(0, limit);
}

/* ------------------------------------------------------------------
   Apresentação (helpers puros usados pelos componentes)
   ------------------------------------------------------------------ */
export function effortInfo(subject: Subject) {
  const score = Math.min(5, Math.max(1, subject.effortScore || 3));
  const label = score <= 2 ? "Leve" : score === 3 ? "Média" : "Pesada";
  const tone = score <= 2 ? "low" : score === 3 ? "mid" : "high";
  return { score, label, tone } as const;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export const TRAIL_DEFS = CURRICULUM.trailDefinitions;
export { SUBJECTS, TOTAL_HOURS };
