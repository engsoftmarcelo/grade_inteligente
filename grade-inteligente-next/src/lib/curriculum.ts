/**
 * Lógica pura do domínio — sem React, sem estado global.
 * Tudo aqui é função determinística sobre (dados estáticos + progresso do aluno),
 * o que mantém a regra de negócio testável e fora dos componentes.
 */
import { CURRICULUM, SUBJECTS, TOTAL_HOURS } from "@/data/curriculum";
import type { ClassifyInfo, Subject, SubjectStatus, TrailId } from "@/lib/types";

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
/** Pré-requisitos que ainda faltam (no modo matrícula, "cursando" conta como aprovado). */
export function missingPrereqs(subject: Subject, status: StatusMap, planAhead: boolean): string[] {
  return subject.prerequisites.filter(
    (id) => status[id] !== "done" && !(planAhead && status[id] === "studying")
  );
}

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
  if (missingCo.length) {
    // Um correquisito só pode entrar junto se ele mesmo estiver liberado.
    // Se algum (ou um correquisito dele) ainda depende de pré-requisito, esta também trava.
    const bundle = coreqBundle(subject.id, status, planned).filter((id) => id !== subject.id);
    const blockedCo: string[] = [];
    const blockers = new Set<string>();
    for (const id of bundle) {
      const co = SUBJECT_MAP.get(id);
      if (!co) continue;
      const lacking = missingPrereqs(co, status, planAhead);
      if (lacking.length) {
        blockedCo.push(id);
        lacking.forEach((m) => blockers.add(m));
      }
    }
    if (blockedCo.length) return { kind: "blocked", missing: [...blockers], blockedCo };
    return { kind: "together", missingCo, assumed };
  }

  return { kind: "ready", assumed };
}

/**
 * Período que o aluno cursa a seguir: o seguinte ao maior período com matéria aprovada
 * ou em curso (calouro = 1º). Serve de janela para não empurrar matérias do 7º período
 * para quem está começando só porque elas não têm pré-requisito.
 */
export function nextPeriod(status: StatusMap): number {
  let max = 0;
  for (const s of SUBJECTS) {
    if (status[s.id] === "done" || status[s.id] === "studying") max = Math.max(max, s.period);
  }
  return Math.min(PERIODS[PERIODS.length - 1], max + 1);
}

/** Matéria de um período à frente da janela do aluno (mesmo que esteja liberada). */
export function isAhead(subject: Subject, status: StatusMap): boolean {
  return subject.period > nextPeriod(status);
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
    ready: SUBJECTS.filter(
      (s) => canEnroll(classify(s, status, planAhead, basket).kind) && !isAhead(s, status)
    ).length,
  };
}

export interface Forecast {
  semesters: number;
  /** Ex.: "2028/1" */
  label: string;
}

/**
 * Folga da projeção: sobras menores que 10% da carga (ex.: 0,25h na grade de 4522h)
 * cabem num semestre já existente em vez de criar um semestre a mais.
 */
const FORECAST_SLACK = 0.1;

/** Maior cadeia de pré-requisitos entre as pendentes: nenhum ritmo forma antes disso. */
function pendingChainDepth(pending: Set<string>): number {
  const memo = new Map<string, number>();
  const depth = (id: string): number => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const subject = SUBJECT_MAP.get(id);
    let d = 1;
    for (const p of subject?.prerequisites ?? []) if (pending.has(p)) d = Math.max(d, 1 + depth(p));
    memo.set(id, d);
    return d;
  };
  let max = 0;
  for (const id of pending) max = Math.max(max, depth(id));
  return max;
}

/**
 * Projeção de formatura.
 * - Semestres = horas restantes ÷ carga escolhida (com folga), mas nunca menos que a
 *   maior cadeia de pré-requisitos pendente.
 * - Se há disciplinas em curso, o semestre atual conta como 1 e abate as horas delas.
 */
export function graduationForecast(status: StatusMap, load: number, now = new Date()): Forecast | null {
  const hoursLeft = Math.max(0, TOTAL_HOURS - sumHours(idsByStatus(status, "done")));
  if (hoursLeft <= 0) return null;
  const studyingIds = idsByStatus(status, "studying");
  const hoursStudying = sumHours(studyingIds);
  const current = hoursStudying > 0 ? 1 : 0;

  const pendingAfter = new Set(
    SUBJECTS.filter((s) => status[s.id] !== "done" && status[s.id] !== "studying").map((s) => s.id)
  );
  const afterHours = Math.max(0, hoursLeft - hoursStudying);
  const byHours = afterHours > 0 ? Math.max(1, Math.ceil(afterHours / load - FORECAST_SLACK)) : 0;
  const semesters = current + Math.max(byHours, pendingChainDepth(pendingAfter));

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
 * Sugestão gulosa de semestre: reprovadas primeiro (travam a cadeia), depois liberadas
 * até o próximo período do aluno, ordenadas por quantas disciplinas destravam
 * (com preferência pela trilha escolhida). Matérias de períodos à frente só entram
 * se nada da janela couber.
 */
export function suggestSemester(
  status: StatusMap,
  planAhead: boolean,
  basket: string[],
  load: number,
  trail: TrailId | null = null
): string[] {
  const planned = new Set([...basket, ...idsByStatus(status, "studying")]);
  const window = nextPeriod(status);
  const failedFirst = SUBJECTS.filter((s) => status[s.id] === "failed" && !basket.includes(s.id));
  const enrollable = SUBJECTS.filter((s) => {
    const k = classify(s, status, planAhead, basket).kind;
    return (k === "ready" || k === "together") && !basket.includes(s.id);
  }).sort(
    (a, b) =>
      a.period - b.period ||
      Number(trail !== null && b.trails.includes(trail)) - Number(trail !== null && a.trails.includes(trail)) ||
      downstreamCount(b.id) - downstreamCount(a.id)
  );
  const inWindow = enrollable.filter((s) => s.period <= window);
  const ahead = enrollable.filter((s) => s.period > window);

  const picked = [...basket];
  let hours = sumHours(picked);
  const fill = (candidates: Subject[]) => {
    for (const s of candidates) {
      const add = coreqBundle(s.id, status, planned).filter((id) => !picked.includes(id));
      // Nunca sugere um pacote com correquisito ainda travado por pré-requisito.
      if (add.some((id) => id !== s.id && missingPrereqs(SUBJECT_MAP.get(id)!, status, planAhead).length)) {
        continue;
      }
      const addHours = sumHours(add);
      if (hours + addHours <= load) {
        for (const id of add) {
          picked.push(id);
          planned.add(id);
        }
        hours += addHours;
      }
    }
  };
  fill([...failedFirst, ...inWindow]);
  if (picked.length === basket.length) fill(ahead);
  return picked;
}

/**
 * Tira do plano o que deixou de ser cursável (ex.: o aluno desmarcou um pré-requisito)
 * e o que ficou sem o correquisito que precisava entrar junto. Repete até estabilizar.
 */
export function pruneBasket(status: StatusMap, planAhead: boolean, basket: string[]): string[] {
  let current = basket.filter((id) => SUBJECT_MAP.has(id) && status[id] !== "done" && status[id] !== "studying");
  for (;;) {
    const next = current.filter((id) => {
      const kind = classify(SUBJECT_MAP.get(id)!, status, planAhead, current).kind;
      return kind === "ready" || kind === "failed";
    });
    if (next.length === current.length) return next;
    current = next;
  }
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
    const missing = missingPrereqs(s, status, planAhead);
    if (missing.length === 1) out.push({ subject: s, missingId: missing[0] });
  }
  return out
    .sort((a, b) => downstreamCount(b.subject.id) - downstreamCount(a.subject.id))
    .slice(0, limit);
}

/* ------------------------------------------------------------------
   Apresentação (helpers puros usados pelos componentes)
   ------------------------------------------------------------------ */
/** Semanas letivas usadas para converter carga do semestre em aulas por semana. */
const WEEKS = 18;

/** Matérias de base matemática/teórica: mais lista, prova e abstração por hora de aula. */
const MATH_HEAVY = new Set([
  "computabilidade",
  "calculo-i",
  "calculo-ii",
  "estatistica-e-probabilidade",
  "algoritmos-em-grafos",
  "analise-e-projeto-de-algoritmos",
  "metodos-formais-em-engenharia-de-software",
  "modelagem-e-avaliacao-de-desempenho",
  "medicao-e-experimentacao-em-engenharia-de-software",
]);

/**
 * Puxada da disciplina, de 1 (leve) a 5 (pesada), com o porquê.
 * 1) Carga horária: até 36h → 1 · até 60h → 2 · até 90h → 3 · até 120h → 4 · acima → 5.
 * 2) Base matemática/teórica soma +1 (máx. 5).
 * Leve = 1–2 · Média = 3 · Pesada = 4–5.
 */
export function effortInfo(subject: Subject) {
  const h = subject.hours;
  const weekly = Math.round(h / WEEKS);
  let score = h <= 36 ? 1 : h <= 60 ? 2 : h <= 90 ? 3 : h <= 120 ? 4 : 5;
  const reasons = [`${h}h no semestre (~${weekly} ${weekly === 1 ? "aula" : "aulas"} por semana)`];
  if (MATH_HEAVY.has(subject.id)) {
    score = Math.min(5, score + 1);
    reasons.push("base matemática/teórica (+1)");
  }
  if (subject.projectLine) reasons.push("projeto em equipe com entrega");
  const label = score <= 2 ? "Leve" : score === 3 ? "Média" : "Pesada";
  const tone = score <= 2 ? "low" : score === 3 ? "mid" : "high";
  return { score, label, tone, reasons } as const;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export const TRAIL_DEFS = CURRICULUM.trailDefinitions;
export { SUBJECTS, TOTAL_HOURS };
