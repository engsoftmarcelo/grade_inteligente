/**
 * Lógica pura do domínio — sem React, sem estado global.
 * Tudo aqui é função determinística sobre (dados estáticos + progresso do aluno),
 * o que mantém a regra de negócio testável e fora dos componentes.
 */
import { CURRICULA } from "@/data/curriculum";
import { TRAIL_DEFS } from "@/data/trails";
import type { ClassifyInfo, Curriculum, CurriculumId, Subject, SubjectStatus, TrailId } from "@/lib/types";

export type StatusMap = Record<string, SubjectStatus>;

/* ------------------------------------------------------------------
   Índices estáticos do grafo (calculados uma vez no load do módulo)
   Os ids são únicos entre os currículos, então um mapa só serve aos dois.
   Funções que percorrem o curso inteiro recebem o currículo como 1º parâmetro.
   ------------------------------------------------------------------ */
const ALL_SUBJECTS: Subject[] = Object.values(CURRICULA).flatMap((c) => c.subjects);
export const SUBJECT_MAP = new Map<string, Subject>(ALL_SUBJECTS.map((s) => [s.id, s]));
const LAST_PERIOD = Math.max(...ALL_SUBJECTS.map((s) => s.period));

function buildDependents(key: "prerequisites" | "corequisites") {
  const map = new Map<string, string[]>(ALL_SUBJECTS.map((s) => [s.id, []]));
  for (const s of ALL_SUBJECTS) {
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

/** Horas que faltam para a carga mínima que a disciplina exige (0 = nada falta). */
export function missingHours(subject: Subject, status: StatusMap, planAhead: boolean): number {
  if (!subject.minHours) return 0;
  const counted = [...idsByStatus(status, "done"), ...(planAhead ? idsByStatus(status, "studying") : [])];
  return Math.max(0, subject.minHours - sumHours(counted));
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
  const hoursShort = missingHours(subject, status, planAhead);
  if (hoursShort) return { kind: "blocked", missing, missingHours: hoursShort };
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
  for (const [id, value] of Object.entries(status)) {
    if (value === "done" || value === "studying") max = Math.max(max, SUBJECT_MAP.get(id)?.period ?? 0);
  }
  return Math.min(LAST_PERIOD, max + 1);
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
  return ALL_SUBJECTS.filter((s) => status[s.id] === value).map((s) => s.id);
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

export function progress(
  grade: Curriculum,
  status: StatusMap,
  planAhead: boolean,
  basket: string[]
): Progress {
  const doneIds = idsByStatus(status, "done");
  const hoursDone = sumHours(doneIds);
  const pct = Math.round((hoursDone / grade.totalHours) * 100);
  return {
    pct: Math.min(100, Math.max(0, pct)),
    doneCount: doneIds.length,
    total: grade.subjects.length,
    hoursDone,
    hoursLeft: Math.max(0, grade.totalHours - hoursDone),
    studying: idsByStatus(status, "studying").length,
    ready: grade.subjects.filter(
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
 * Semestre em que a projeção começa a contar, como ano * 2 + (0 ou 1).
 * Sem nada em curso e com a matrícula do semestre seguinte já aberta (dezembro, ou a partir
 * de 21 de junho), o semestre atual acabou: conta a partir do próximo.
 */
function firstTermIndex(now: Date, studying: boolean): number {
  const month = now.getMonth(); // 0 = janeiro
  const current = now.getFullYear() * 2 + (month < 6 ? 0 : 1); // jan–jun = /1, jul–dez = /2
  const ending = month === 11 || (month === 5 && now.getDate() >= 21);
  return current + (ending && !studying ? 1 : 0);
}

/**
 * Projeção de formatura.
 * - Semestres = horas restantes ÷ carga escolhida (com folga), mas nunca menos que a
 *   maior cadeia de pré-requisitos pendente.
 * - Se há disciplinas em curso, o semestre atual conta como 1 e abate as horas delas.
 */
export function graduationForecast(
  grade: Curriculum,
  status: StatusMap,
  load: number,
  now = new Date()
): Forecast | null {
  const hoursLeft = Math.max(0, grade.totalHours - sumHours(idsByStatus(status, "done")));
  if (hoursLeft <= 0) return null;
  const studyingIds = idsByStatus(status, "studying");
  const hoursStudying = sumHours(studyingIds);
  const current = hoursStudying > 0 ? 1 : 0;

  const pendingAfter = new Set(
    grade.subjects.filter((s) => status[s.id] !== "done" && status[s.id] !== "studying").map((s) => s.id)
  );
  const afterHours = Math.max(0, hoursLeft - hoursStudying);
  const byHours = afterHours > 0 ? Math.max(1, Math.ceil(afterHours / load - FORECAST_SLACK)) : 0;
  const semesters = current + Math.max(byHours, pendingChainDepth(pendingAfter));

  const index = firstTermIndex(now, current > 0) + (semesters - 1);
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
  grade: Curriculum,
  status: StatusMap,
  planAhead: boolean,
  basket: string[],
  load: number,
  trail: TrailId | null = null
): string[] {
  const planned = new Set([...basket, ...idsByStatus(status, "studying")]);
  const window = nextPeriod(status);
  const failedFirst = grade.subjects.filter((s) => status[s.id] === "failed" && !basket.includes(s.id));
  const enrollable = grade.subjects.filter((s) => {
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
  grade: Curriculum,
  status: StatusMap,
  planAhead: boolean,
  limit = 4
): { subject: Subject; missingId: string }[] {
  const out: { subject: Subject; missingId: string }[] = [];
  for (const s of grade.subjects) {
    if (status[s.id] || missingHours(s, status, planAhead)) continue;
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
  "c03-calculo-i",
  "c03-calculo-ii",
  "c03-estatistica-e-probabilidade",
  "c03-teoria-dos-grafos-e-computabilidade",
  "c03-fundamentos-de-projeto-e-analise-de-algoritmos",
  "c03-modelagem-e-avaliacao-de-desempenho",
  "c03-medicao-e-experimentacao",
]);

/** Aulas de 50 min por semana para uma carga do semestre. */
export function weeklyLessons(hours: number, curriculum: CurriculumId): number {
  return Math.round(hours / CURRICULA[curriculum].weeks);
}

/**
 * Puxada da disciplina, de 1 (leve) a 5 (pesada), com o porquê.
 * 1) Carga horária: até 36h → 1 · até 60h → 2 · até 90h → 3 · até 120h → 4 · acima → 5.
 * 2) Base matemática/teórica soma +1 (máx. 5).
 * Leve = 1–2 · Média = 3 · Pesada = 4–5.
 */
export function effortInfo(subject: Subject) {
  const h = subject.hours;
  const weekly = weeklyLessons(h, subject.curriculum);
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

export { CURRICULA, TRAIL_DEFS };
