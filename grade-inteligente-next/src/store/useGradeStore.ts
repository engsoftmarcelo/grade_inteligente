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
import {
  SUBJECT_MAP,
  SUBJECTS,
  canEnroll,
  classify,
  coreqBundle,
  idsByStatus,
  pruneBasket,
  suggestSemester,
  type StatusMap,
} from "@/lib/curriculum";
import type { SubjectStatus, TrailId } from "@/lib/types";
import type { Shift } from "@/data/schedule";
import { autoArrange } from "@/lib/timetable";

/** Cargas por semestre calibradas pela matriz real (média ~565h/período). */
export const LOADS = [
  { id: 420, label: "Leve", note: "~420h" },
  { id: 565, label: "Normal", note: "~565h · o da grade" },
  { id: 700, label: "Acelerado", note: "~700h" },
] as const;

interface GradeState {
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
  fillUntilPeriod: (period: number) => void;
  /** Marca todas as disciplinas de um período como aprovadas. */
  markPeriodDone: (period: number) => void;
  /** Boas-vindas: aprova tudo antes do período informado e salva turno e ritmo. */
  completeOnboarding: (setup: { period: number; shift: Shift; load: number }) => void;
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

function sanitizeStatus(input: unknown): StatusMap {
  const clean: StatusMap = {};
  if (input && typeof input === "object") {
    for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
      if (SUBJECT_MAP.has(id) && (value === "done" || value === "studying" || value === "failed")) {
        clean[id] = value;
      }
    }
  }
  return clean;
}

function sanitizeBasket(input: unknown): string[] {
  return Array.isArray(input) ? input.filter((id): id is string => typeof id === "string" && SUBJECT_MAP.has(id)) : [];
}

function sanitizeNames(input: unknown): Record<string, string> {
  const clean: Record<string, string> = {};
  if (input && typeof input === "object") {
    for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
      if (SUBJECT_MAP.has(id) && typeof value === "string" && value.trim()) {
        clean[id] = value.trim().slice(0, 80);
      }
    }
  }
  return clean;
}

function sanitizeShift(input: unknown, fallback: Shift): Shift {
  return input === "manha" || input === "noite" ? input : fallback;
}

function sanitizeSections(input: unknown): Record<string, string> {
  const clean: Record<string, string> = {};
  if (input && typeof input === "object") {
    for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
      if (SUBJECT_MAP.has(id) && typeof value === "string" && /^(manha|noite):[\w-]*$/.test(value)) {
        clean[id] = value;
      }
    }
  }
  return clean;
}

function sanitizeTrail(input: unknown): TrailId | null {
  return typeof input === "string" && SUBJECTS.some((s) => s.trails.includes(input as TrailId))
    ? (input as TrailId)
    : null;
}

function sanitizeLoad(input: unknown, fallback: number): number {
  return LOADS.some((item) => item.id === input) ? (input as number) : fallback;
}

/** Lê o progresso salvo pelo app vanilla anterior, se existir. */
function readLegacyVanilla(): Partial<GradeState> | null {
  try {
    const raw = localStorage.getItem("grade-inteligente-v7");
    if (!raw) return null;
    const old = JSON.parse(raw);
    return {
      status: sanitizeStatus(old.status),
      basket: sanitizeBasket(old.basket),
      customNames: sanitizeNames(old.customNames),
      planAhead: !!old.planAhead,
      load: sanitizeLoad(old.load, 565),
      touched: !!old.touched,
    };
  } catch {
    return null;
  }
}

export const useGradeStore = create<GradeState>()(
  persist(
    (set, get) => ({
      status: {},
      basket: [],
      customNames: {},
      planAhead: false,
      load: 565,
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

      fillUntilPeriod: (period) =>
        set((s) => {
          const next = { ...s.status };
          for (const subject of SUBJECTS) {
            if (subject.period <= period) next[subject.id] = "done";
          }
          return { status: next, basket: pruneBasket(next, s.planAhead, s.basket), touched: true };
        }),

      markPeriodDone: (period) =>
        set((s) => {
          const next = { ...s.status };
          for (const subject of SUBJECTS) if (subject.period === period) next[subject.id] = "done";
          return { status: next, basket: pruneBasket(next, s.planAhead, s.basket), touched: true };
        }),

      completeOnboarding: ({ period, shift, load }) =>
        set((s) => {
          const next = { ...s.status };
          for (const subject of SUBJECTS) if (subject.period < period) next[subject.id] = "done";
          return {
            status: next,
            basket: pruneBasket(next, s.planAhead, s.basket),
            shift,
            load: sanitizeLoad(load, s.load),
            touched: true,
          };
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
        const picked = suggestSemester(s.status, s.planAhead, s.basket, s.load, s.trail);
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
        if (!payload || typeof payload !== "object") return false;
        const p = payload as Record<string, unknown>;
        const status = sanitizeStatus(p.status);
        const planAhead = typeof p.planAhead === "boolean" ? p.planAhead : get().planAhead;
        set({
          status,
          basket: pruneBasket(status, planAhead, sanitizeBasket(p.basket)),
          customNames: sanitizeNames(p.customNames),
          planAhead,
          load: sanitizeLoad(p.load, get().load),
          shift: sanitizeShift(p.shift, get().shift),
          sections: sanitizeSections(p.sections),
          trail: sanitizeTrail(p.trail),
          touched: true,
        });
        return true;
      },

      reset: () =>
        set({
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
