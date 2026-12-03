/**
 * Estado de UI — vive só na sessão (nunca persiste).
 * Busca, filtros e navegação não devem "grudar" entre visitas.
 */
import { create } from "zustand";
import type { TrailId } from "@/lib/types";

export type Tab = "inicio" | "mapa" | "trilhas" | "plano" | "horario" | "perfil";
export type MapFilter = "all" | "ready" | "blocked" | "studying" | "done";

interface UiState {
  tab: Tab;
  mapFilter: MapFilter;
  query: string;
  /** Foco de trilha no mapa (combinável com o filtro de status). */
  trailFocus: TrailId | null;
  /** Foco de cadeia: mostra só pré-requisitos + destravadas de uma disciplina. */
  chainFocus: string | null;
  /** Ficha aberta (id da disciplina) ou null. */
  openId: string | null;
  /** Fluxo "fechar semestre" aberto no Início. */
  reviewOpen: boolean;
  /** Paleta de comandos (Ctrl K) aberta. */
  paletteOpen: boolean;

  setTab: (tab: Tab) => void;
  setMapFilter: (filter: MapFilter) => void;
  setQuery: (query: string) => void;
  focusTrail: (trail: TrailId | null) => void;
  focusChain: (id: string | null) => void;
  clearFocus: () => void;
  openSheet: (id: string) => void;
  closeSheet: () => void;
  setReviewOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  /** Atalho: vai pro mapa já filtrado em "posso fazer". */
  gotoReady: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  tab: "inicio",
  mapFilter: "all",
  query: "",
  trailFocus: null,
  chainFocus: null,
  openId: null,
  reviewOpen: false,
  paletteOpen: false,

  setTab: (tab) => set({ tab }),
  setMapFilter: (mapFilter) => set({ mapFilter }),
  setQuery: (query) => set({ query }),
  focusTrail: (trailFocus) =>
    set({ trailFocus, chainFocus: null, tab: trailFocus ? "mapa" : "trilhas", mapFilter: "all" }),
  focusChain: (chainFocus) =>
    set({ chainFocus, trailFocus: null, tab: "mapa", mapFilter: "all", openId: null }),
  clearFocus: () => set({ trailFocus: null, chainFocus: null }),
  openSheet: (openId) => set({ openId }),
  closeSheet: () => set({ openId: null }),
  setReviewOpen: (reviewOpen) => set({ reviewOpen }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  gotoReady: () => set({ tab: "mapa", mapFilter: "ready", trailFocus: null, chainFocus: null }),
}));
