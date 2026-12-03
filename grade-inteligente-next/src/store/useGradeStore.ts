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
  coreqBundle,
  idsByStatus,
  suggestSemester,
  type StatusMap,
} from "@/lib/curriculum";
import type { SubjectStatus } from "@/lib/types";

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
  /** true depois da primeira interação (controla o onboarding). */
  touched: boolean;
  /** true quando o persist terminou de hidratar (evita mismatch de SSR). */
  hydrated: boolean;

  setStatus: (id: string, status: SubjectStatus | null) => void;
  fillUntilPeriod: (period: number) => void;
  startFresh: () => void;
  addToBasket: (id: string) => number;
  removeFromBasket: (id: string) => void;
  clearBasket: () => void;
  suggest: () => boolean;
  setLoad: (load: number) => void;
  setPlanAhead: (value: boolean) => void;
  setCustomName: (id: string, name: string) => void;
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
      load: [420, 565, 700].includes(old.load) ? old.load : 565,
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
      touched: false,
      hydrated: false,

      setStatus: (id, status) =>
        set((s) => {
          const next = { ...s.status };
          if (status === null) delete next[id];
          else next[id] = status;
          // Marcada como feita/cursando sai do plano do próximo semestre.
          const basket =
            status === "done" || status === "studying" ? s.basket.filter((b) => b !== id) : s.basket;
          return { status: next, basket, touched: true };
        }),

      fillUntilPeriod: (period) =>
        set((s) => {
          const next = { ...s.status };
          for (const subject of SUBJECTS) {
            if (subject.period <= period) next[subject.id] = "done";
          }
          return { status: next, touched: true };
        }),

      startFresh: () => set({ touched: true }),

      addToBasket: (id) => {
        const s = get();
        const planned = new Set([...s.basket, ...idsByStatus(s.status, "studying")]);
        const bundle = coreqBundle(id, s.status, planned);
        set({ basket: [...s.basket, ...bundle.filter((b) => !s.basket.includes(b))] });
        return bundle.length;
      },

      removeFromBasket: (id) => set((s) => ({ basket: s.basket.filter((b) => b !== id) })),
      clearBasket: () => set({ basket: [] }),

      suggest: () => {
        const s = get();
        const picked = suggestSemester(s.status, s.planAhead, s.basket, s.load);
        const grew = picked.length > s.basket.length;
        set({ basket: picked });
        return grew;
      },

      setLoad: (load) => set({ load }),
      setPlanAhead: (value) => set({ planAhead: value }),

      setCustomName: (id, name) =>
        set((s) => {
          const next = { ...s.customNames };
          const trimmed = name.trim().slice(0, 80);
          if (trimmed) next[id] = trimmed;
          else delete next[id];
          return { customNames: next };
        }),

      importProfile: (payload) => {
        if (!payload || typeof payload !== "object") return false;
        const p = payload as Record<string, unknown>;
        set({
          status: sanitizeStatus(p.status),
          basket: sanitizeBasket(p.basket),
          customNames: sanitizeNames(p.customNames),
          touched: true,
        });
        return true;
      },

      reset: () =>
        set({ status: {}, basket: [], customNames: {}, planAhead: false, touched: false }),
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
        touched: state.touched,
      }),
      onRehydrateStorage: () => (state) => {
        // Depois de hidratar: se este app nunca foi usado, importa o progresso do vanilla.
        const untouched = !state || (!state.touched && Object.keys(state.status).length === 0);
        if (untouched) {
          const legacy = readLegacyVanilla();
          if (legacy) useGradeStore.setState(legacy);
        }
        useGradeStore.setState({ hydrated: true });
      },
    }
  )
);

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
