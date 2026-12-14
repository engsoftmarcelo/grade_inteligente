/**
 * Estado global do progresso do aluno (Zustand + persist).
 *
 * - Persistido em localStorage ("grade-inteligente-next-v1").
 * - Migra automaticamente o progresso do app vanilla antigo ("grade-inteligente-v7"),
 *   então quem já usava a versão anterior não perde nada.
 * - Toda regra de negócio vive em @/lib/curriculum — as actions só orquestram.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { TRAIL_DEFS } from "@/data/trails";
import {
  CURRICULA,
  SUBJECT_MAP,
  canEnroll,
  classify,
  coreqBundle,
  idsByStatus,
  nextPeriod,
  pruneBasket,
  suggestSemester,
  type StatusMap,
} from "@/lib/curriculum";
import type { Curriculum, CurriculumId, SubjectStatus, TrailId } from "@/lib/types";
import type { Shift } from "@/data/schedule";
import { autoArrange } from "@/lib/timetable";

const LOAD_LABELS = ["Leve", "Normal", "Acelerado"] as const;

/** Ritmos do currículo: Normal é a média de horas por período da matriz. */
export function loadsOf(curriculum: CurriculumId) {
  return CURRICULA[curriculum].loads.map((hours, i) => ({
    id: hours,
    label: LOAD_LABELS[i],
    note: LOAD_LABELS[i] === "Normal" ? `~${hours}h · o da grade` : `~${hours}h`,
  }));
}

/** A parte do progresso que pertence a um currículo (os ids mudam de um para o outro). */
interface Snapshot {
  status: StatusMap;
  basket: string[];
  customNames: Record<string, string>;
  sections: Record<string, string>;
  load: number;
}

interface GradeState {
  /** Currículo do aluno: 04 (18 semanas) ou 03 (20 semanas). */
  curriculum: CurriculumId;
  /** Progresso guardado do outro currículo, para trocar sem perder nada. */
  stash: Partial<Record<CurriculumId, Snapshot>>;
  /** id -> done | studying | failed (ausente = pendente). */
  status: StatusMap;
  /** Plano do próximo semestre. */
  basket: string[];
  /** Nome escolhido para optativas (id -> texto). */
  customNames: Record<string, string>;
  /** Modo matrícula: trata "cursando" como aprovada ao planejar. */
  planAhead: boolean;
  /** Carga-alvo do semestre em horas. */
  load: number;
  /** Turno preferido para montar a grade horária. */
  shift: Shift;
  /** Turma escolhida por disciplina na grade horária (id -> chave da opção). */
  sections: Record<string, string>;
  /** Trilha de carreira que a sugestão prioriza (null = nenhuma). */
  trail: TrailId | null;
  /** true depois da primeira interação (controla o onboarding). */
  touched: boolean;
  /** true quando o persist terminou de hidratar (evita mismatch de SSR). */
  hydrated: boolean;

  setStatus: (id: string, status: SubjectStatus | null) => void;
  /**
   * Troca de currículo guardando o progresso do atual. Na primeira vez, marca como aprovados
   * os mesmos períodos já concluídos; devolve "seeded" nesse caso, para o aluno conferir.
   */
  setCurriculum: (id: CurriculumId) => "restored" | "seeded" | "same";
  fillUntilPeriod: (period: number) => void;
  /** Marca todas as disciplinas de um período como aprovadas. */
  markPeriodDone: (period: number) => void;
  /** Boas-vindas: aprova tudo antes do período informado e salva turno e ritmo. */
  completeOnboarding: (setup: { curriculum: CurriculumId; period: number; shift: Shift; load: number }) => void;
  startFresh: () => void;
  setTrail: (trail: TrailId | null) => void;
  addToBasket: (id: string) => number;
  removeFromBasket: (id: string) => void;
  clearBasket: () => void;
  suggest: () => boolean;
  setLoad: (load: number) => void;
  setPlanAhead: (value: boolean) => void;
  setCustomName: (id: string, name: string) => void;
  setShift: (shift: Shift) => void;
  setSection: (id: string, key: string) => void;
  setSections: (sections: Record<string, string>) => void;
  importProfile: (payload: unknown) => boolean;
  reset: () => void;
}

/* Tudo que vem de fora (arquivo importado, versão antiga) passa por aqui antes de entrar. */

const belongs = (id: string, curriculum: CurriculumId) => SUBJECT_MAP.get(id)?.curriculum === curriculum;

/** Entradas de um objeto qualquer cujas chaves são disciplinas do currículo. */
function subjectEntries(input: unknown, curriculum: CurriculumId): [string, unknown][] {
  if (!input || typeof input !== "object") return [];
  return Object.entries(input).filter(([id]) => belongs(id, curriculum));
}

function sanitizeStatus(input: unknown, curriculum: CurriculumId): StatusMap {
  const clean: StatusMap = {};
  for (const [id, value] of subjectEntries(input, curriculum)) {
    if (value === "done" || value === "studying" || value === "failed") clean[id] = value;
  }
  return clean;
}

function sanitizeBasket(input: unknown, curriculum: CurriculumId): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((id): id is string => typeof id === "string" && belongs(id, curriculum)))];
}

function sanitizeNames(input: unknown, curriculum: CurriculumId): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [id, value] of subjectEntries(input, curriculum)) {
    if (typeof value === "string" && value.trim()) clean[id] = value.trim().slice(0, 80);
  }
  return clean;
}

function sanitizeShift(input: unknown, fallback: Shift): Shift {
  return input === "manha" || input === "noite" ? input : fallback;
}

function sanitizeSections(input: unknown, curriculum: CurriculumId): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [id, value] of subjectEntries(input, curriculum)) {
    if (typeof value === "string" && /^(manha|noite):[\w-]*$/.test(value)) clean[id] = value;
  }
  return clean;
}

function sanitizeTrail(input: unknown): TrailId | null {
  return typeof input === "string" && Object.hasOwn(TRAIL_DEFS, input) ? (input as TrailId) : null;
}

function sanitizeCurriculum(input: unknown): CurriculumId {
  return input === "03" ? "03" : "04";
}

function sanitizeLoad(input: unknown, curriculum: CurriculumId): number {
  const loads: number[] = CURRICULA[curriculum].loads;
  return typeof input === "number" && loads.includes(input) ? input : loads[1];
}

function sanitizeSnapshot(input: unknown, curriculum: CurriculumId, planAhead: boolean): Snapshot {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const status = sanitizeStatus(raw.status, curriculum);
  return {
    status,
    basket: pruneBasket(status, planAhead, sanitizeBasket(raw.basket, curriculum)),
    customNames: sanitizeNames(raw.customNames, curriculum),
    sections: sanitizeSections(raw.sections, curriculum),
    load: sanitizeLoad(raw.load, curriculum),
  };
}

/** Marca como aprovadas as disciplinas do currículo que passam no filtro. */
function approve(status: StatusMap, grade: Curriculum, match: (period: number) => boolean): StatusMap {
  const next = { ...status };
  for (const subject of grade.subjects) if (match(subject.period)) next[subject.id] = "done";
  return next;
}

/** Mesmo ritmo (Leve, Normal ou Acelerado) no outro currículo. */
function translateLoad(load: number, from: CurriculumId, to: CurriculumId): number {
  const index = CURRICULA[from].loads.indexOf(load);
  return CURRICULA[to].loads[index < 0 ? 1 : index];
}

/** Lê o progresso salvo pelo app vanilla anterior, se existir. */
function readLegacyVanilla(): Partial<GradeState> | null {
  try {
    const raw = localStorage.getItem("grade-inteligente-v7");
    if (!raw) return null;
    const old = JSON.parse(raw);
    return {
      ...sanitizeSnapshot(old, "04", !!old.planAhead),
      planAhead: !!old.planAhead,
      touched: !!old.touched,
    };
  } catch {
    return null;
  }
}

export const useGradeStore = create<GradeState>()(
  persist(
    (set, get) => ({
      curriculum: "04",
      stash: {},
      status: {},
      basket: [],
      customNames: {},
      planAhead: false,
      load: CURRICULA["04"].loads[1],
      shift: "manha",
      sections: {},
      trail: null,
      touched: false,
      hydrated: false,

      setStatus: (id, status) =>
        set((s) => {
          const next = { ...s.status };
          if (status === null) delete next[id];
          else next[id] = status;
          // Feita/cursando sai do plano; o que ficou travado também.
          return { status: next, basket: pruneBasket(next, s.planAhead, s.basket), touched: true };
        }),

      setCurriculum: (id) => {
        const s = get();
        if (id === s.curriculum) return "same";
        const { status, basket, customNames, sections, load } = s;
        const stash = { ...s.stash, [s.curriculum]: { status, basket, customNames, sections, load } };
        const saved = s.stash[id];
        delete stash[id];
        const target = nextPeriod(status);
        const next: Snapshot = saved ?? {
          status: approve({}, CURRICULA[id], (period) => period < target),
          basket: [],
          customNames: {},
          sections: {},
          load: translateLoad(load, s.curriculum, id),
        };
        set({ curriculum: id, stash, ...next });
        return saved || target === 1 ? "restored" : "seeded";
      },

      fillUntilPeriod: (period) =>
        set((s) => {
          const next = approve(s.status, CURRICULA[s.curriculum], (p) => p <= period);
          return { status: next, basket: pruneBasket(next, s.planAhead, s.basket), touched: true };
        }),

      markPeriodDone: (period) =>
        set((s) => {
          const next = approve(s.status, CURRICULA[s.curriculum], (p) => p === period);
          return { status: next, basket: pruneBasket(next, s.planAhead, s.basket), touched: true };
        }),

      completeOnboarding: ({ curriculum, period, shift, load }) =>
        set({
          curriculum,
          status: approve({}, CURRICULA[curriculum], (p) => p < period),
          basket: [],
          shift,
          load: sanitizeLoad(load, curriculum),
          touched: true,
        }),

      startFresh: () => set({ touched: true }),
      setTrail: (trail) => set({ trail }),

      addToBasket: (id) => {
        const s = get();
        const subject = SUBJECT_MAP.get(id);
        if (!subject || !canEnroll(classify(subject, s.status, s.planAhead, s.basket).kind)) return 0;
        const planned = new Set([...s.basket, ...idsByStatus(s.status, "studying")]);
        const bundle = coreqBundle(id, s.status, planned);
        const basket = [...s.basket, ...bundle.filter((b) => !s.basket.includes(b))];
        // Já encaixa a turma das matérias novas no horário, evitando choques.
        set({ basket, sections: autoArrange(basket, s.shift, s.sections) });
        return bundle.length;
      },

      removeFromBasket: (id) =>
        set((s) => ({
          basket: pruneBasket(s.status, s.planAhead, s.basket.filter((b) => b !== id)),
        })),
      clearBasket: () => set({ basket: [] }),

      suggest: () => {
        const s = get();
        const picked = suggestSemester(CURRICULA[s.curriculum], s.status, s.planAhead, s.basket, s.load, s.trail);
        const grew = picked.length > s.basket.length;
        set({ basket: picked, sections: autoArrange(picked, s.shift, s.sections) });
        return grew;
      },

      setLoad: (load) => set({ load }),
      setPlanAhead: (value) =>
        set((s) => ({ planAhead: value, basket: pruneBasket(s.status, value, s.basket) })),

      setCustomName: (id, name) =>
        set((s) => {
          const next = { ...s.customNames };
          const trimmed = name.trim().slice(0, 80);
          if (trimmed) next[id] = trimmed;
          else delete next[id];
          return { customNames: next };
        }),

      setShift: (shift) => set({ shift }),
      setSection: (id, key) => set((s) => ({ sections: { ...s.sections, [id]: key } })),
      setSections: (sections) => set({ sections }),

      importProfile: (payload) => {
        if (!payload || typeof payload !== "object" || !("status" in payload)) return false;
        const p = payload as Record<string, unknown>;
        const planAhead = typeof p.planAhead === "boolean" ? p.planAhead : get().planAhead;
        // Perfis exportados antes dos dois currículos não têm o campo: eram todos do 04.
        const curriculum = sanitizeCurriculum(p.curriculum);
        const other: CurriculumId = curriculum === "04" ? "03" : "04";
        const stashed = p.stash && typeof p.stash === "object" ? (p.stash as Record<string, unknown>)[other] : null;
        set({
          curriculum,
          stash: stashed ? { [other]: sanitizeSnapshot(stashed, other, planAhead) } : {},
          ...sanitizeSnapshot(p, curriculum, planAhead),
          planAhead,
          shift: sanitizeShift(p.shift, get().shift),
          trail: sanitizeTrail(p.trail),
          touched: true,
        });
        return true;
      },

      reset: () =>
        set({
          curriculum: "04",
          stash: {},
          load: CURRICULA["04"].loads[1],
          status: {},
          basket: [],
          customNames: {},
          planAhead: false,
          sections: {},
          trail: null,
          touched: false,
        }),
    }),
    {
      // Chave mantida do nome antigo ("Grade Inteligente") para preservar o progresso salvo.
      name: "grade-inteligente-next-v1",
      storage: createJSONStorage(() => localStorage),
      // hydrated fica fora do snapshot persistido.
      partialize: (state) => ({
        curriculum: state.curriculum,
        stash: state.stash,
        status: state.status,
        basket: state.basket,
        customNames: state.customNames,
        planAhead: state.planAhead,
        load: state.load,
        shift: state.shift,
        sections: state.sections,
        trail: state.trail,
        touched: state.touched,
      }),
    }
  )
);

/**
 * Pós-hidratação. Fica fora do `persist(...)` de propósito: com localStorage a hidratação
 * roda de forma síncrona dentro do `create`, antes de `useGradeStore` existir.
 */
function afterHydration() {
  const s = useGradeStore.getState();
  // Se este app nunca foi usado, importa o progresso do app vanilla (mesmo navegador/origem).
  if (!s.touched && Object.keys(s.status).length === 0) {
    const legacy = readLegacyVanilla();
    if (legacy) useGradeStore.setState(legacy);
  }
  // Dados antigos podem ter um plano que não vale mais com a lógica atual.
  const now = useGradeStore.getState();
  const basket = pruneBasket(now.status, now.planAhead, now.basket);
  useGradeStore.setState(basket.length !== now.basket.length ? { basket, hydrated: true } : { hydrated: true });
}

if (typeof window !== "undefined") {
  useGradeStore.persist.onFinishHydration(afterHydration);
  if (useGradeStore.persist.hasHydrated()) afterHydration();
}

/** Currículo atual do aluno, com disciplinas e períodos. */
export function useGrade(): Curriculum {
  return CURRICULA[useGradeStore((s) => s.curriculum)];
}

/** Nome exibido: optativas ganham o nome escolhido pelo aluno. */
export function useDisplayName(id: string): string {
  const custom = useGradeStore((s) => s.customNames[id]);
  const base = SUBJECT_MAP.get(id)?.name ?? id;
  return custom ? `${base}: ${custom}` : base;
}

/** Versão não-hook (para uso dentro de callbacks). */
export function displayName(id: string, customNames: Record<string, string>): string {
  const base = SUBJECT_MAP.get(id)?.name ?? id;
  const custom = customNames[id];
  return custom ? `${base}: ${custom}` : base;
}
