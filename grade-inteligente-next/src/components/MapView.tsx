"use client";

/**
 * Mapa do curso: busca + filtros de status + foco de trilha/cadeia,
 * tudo combinável. Disciplinas agrupadas por período com barra de progresso.
 * AnimatePresence + layout fazem os cards deslizarem quando o filtro muda.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Link2, Search, X } from "lucide-react";
import { useMemo } from "react";
import {
  PERIODS,
  SUBJECTS,
  TRAIL_DEFS,
  chainSet,
  classify,
} from "@/lib/curriculum";
<<<<<<< HEAD
import { CURRICULUM } from "@/data/curriculum";
=======
>>>>>>> origin/main
import { TRAIL_BRANCH, TRAIL_EMOJI } from "@/lib/ui";
import type { Subject } from "@/lib/types";
import { fold } from "@/lib/text";
import { CourseCard } from "@/components/CourseCard";
import { GitGraph } from "@/components/GitGraph";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type MapFilter } from "@/store/useUiStore";

const FILTERS: { id: MapFilter; glyph: string; label: string }[] = [
  { id: "all", glyph: "*", label: "Tudo" },
  { id: "ready", glyph: "▶", label: "Posso fazer" },
  { id: "blocked", glyph: "⏸", label: "Travadas" },
  { id: "studying", glyph: "⟳", label: "Cursando" },
  { id: "done", glyph: "✓", label: "Feitas" },
];

export function MapView() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const query = useUiStore((s) => s.query);
  const setQuery = useUiStore((s) => s.setQuery);
  const mapFilter = useUiStore((s) => s.mapFilter);
  const setMapFilter = useUiStore((s) => s.setMapFilter);
  const trailFocus = useUiStore((s) => s.trailFocus);
  const chainFocus = useUiStore((s) => s.chainFocus);
  const clearFocus = useUiStore((s) => s.clearFocus);

  // Escopo: cadeia > trilha > tudo.
  const scope = useMemo(() => {
    if (chainFocus) {
      const set = chainSet(chainFocus);
      return SUBJECTS.filter((s) => set.has(s.id));
    }
    if (trailFocus) return SUBJECTS.filter((s) => s.trails.includes(trailFocus));
    return SUBJECTS;
  }, [chainFocus, trailFocus]);

  const matchesQuery = (s: Subject) => {
    const q = fold(query);
    if (!q) return true;
    const hay = fold(
      [
        s.name,
        customNames[s.id] ?? "",
        s.aliases.join(" "),
        `${s.period}o periodo`,
        [...s.prerequisites, ...s.corequisites].map((id) => displayName(id, customNames)).join(" "),
        s.trails.map((t) => TRAIL_DEFS[t].label).join(" "),
        s.skills.join(" "),
        s.description,
      ].join(" ")
    );
    return hay.includes(q);
  };

  const kindOf = (s: Subject) => classify(s, status, planAhead, basket).kind;

  const matchesStatus = (s: Subject) => {
    if (mapFilter === "all") return true;
    const k = kindOf(s);
    if (mapFilter === "ready") return k === "ready" || k === "together";
    return k === mapFilter;
  };

  // Contadores refletem escopo + busca (o que você veria em cada aba).
  const counts = useMemo(() => {
    const c: Record<MapFilter, number> = { all: 0, ready: 0, blocked: 0, studying: 0, done: 0 };
    for (const s of scope) {
      if (!matchesQuery(s)) continue;
      c.all += 1;
      const k = kindOf(s);
      if (k === "ready" || k === "together") c.ready += 1;
      else if (k in c) c[k as MapFilter] += 1;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, query, status, planAhead, basket, customNames]);

  const list = scope.filter((s) => matchesQuery(s) && matchesStatus(s));

  return (
    <div className="flex flex-col gap-4">
      {/* Busca */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="grep matéria, requisito, skill ou trilha…"
          aria-label="Buscar matéria, requisito ou trilha"
          className="glass w-full rounded-2xl py-3.5 pl-11 pr-4 text-[15px] outline-none placeholder:font-mono placeholder:text-[13px] transition-shadow focus:shadow-[0_0_0_3px_rgba(59,130,246,0.25)]"
        />
      </div>

      {/* Banner de foco (trilha ou cadeia) */}
      <AnimatePresence>
        {(trailFocus || chainFocus) && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center justify-between gap-3 rounded-2xl border border-blue-400/30 bg-blue-500/10 px-4 py-2.5 text-[13px] font-semibold"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              {chainFocus ? (
                <>
                  <Link2 className="h-4 w-4 flex-none text-blue-300" aria-hidden="true" />
                  <span className="truncate">
                    Cadeia de{" "}
                    <b className="text-blue-300">{displayName(chainFocus, customNames)}</b> —
                    pré-requisitos e o que ela destrava
                  </span>
                </>
              ) : (
                <span className="truncate">
                  {TRAIL_EMOJI[trailFocus!]} Trilha{" "}
                  <b className="text-blue-300">{TRAIL_DEFS[trailFocus!].label}</b>{" "}
                  <span className="font-mono text-[12px] font-medium text-purple-300">
                    ⎇ {TRAIL_BRANCH[trailFocus!]}
                  </span>
                </span>
              )}
            </span>
            <button
              onClick={clearFocus}
              className="glass inline-flex flex-none items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
            >
              limpar <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cadeia em foco: git log --graph */}
      {chainFocus && (
        <section className="glass overflow-hidden rounded-2xl" aria-label="Cadeia como git graph">
          <header className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 font-mono text-[12px] text-slate-500">
            <span className="text-emerald-300">$</span> git log --graph{" "}
            <span className="truncate text-slate-300">{chainFocus}</span>
          </header>
          <div className="thin-scroll overflow-x-auto px-2 py-2">
            <GitGraph ids={chainSet(chainFocus)} head={chainFocus} />
          </div>
        </section>
      )}

      {/* Chips de status */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => {
          const active = mapFilter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setMapFilter(f.id)}
              className={`inline-flex flex-none items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-bold transition-colors ${
                active
                  ? "border-transparent bg-brand-gradient text-white shadow-lg shadow-blue-500/25"
                  : "glass text-slate-400 hover:text-slate-200"
              }`}
            >
              <span aria-hidden="true" className="font-mono">
                {f.glyph}
              </span>{" "}
              {f.label}
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] ${active ? "bg-white/25" : "bg-white/10"}`}
              >
                {counts[f.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lista por período */}
      {list.length === 0 ? (
        <div className="py-16 text-center text-slate-400">
          <p className="font-mono text-sm text-slate-500">$ grep &quot;{query}&quot; grade.json</p>
          <h3 className="mt-3 text-lg font-bold text-slate-200">0 resultados</h3>
          <p className="text-sm">Tente outro filtro ou busca.</p>
        </div>
      ) : (
        PERIODS.map((period) => {
          const inPeriod = list.filter((s) => s.period === period);
          if (!inPeriod.length) return null;
          const all = SUBJECTS.filter((s) => s.period === period);
          const doneN = all.filter((s) => status[s.id] === "done").length;
          const pct = Math.round((doneN / all.length) * 100);
          return (
            <section key={period} id={`stage-${period}`} className="mt-2 scroll-mt-24">
              <div className="mb-3 flex items-center gap-3">
                <span className="grid h-8 min-w-8 flex-none place-items-center rounded-lg border border-white/10 bg-white/[0.04] px-1.5 font-mono text-[12px] font-bold text-slate-300">
                  P{period}
                </span>
                <span className="flex-none">
<<<<<<< HEAD
                  <span className="block font-mono text-[11px] text-slate-500">
                    stage {period}
                    {period > CURRICULUM.officialRequisitesUntilPeriod && (
                      <span className="text-amber-300/80" title="A PUC ainda não publicou os requisitos deste período">
                        {" "}· req. estimados
                      </span>
                    )}
                  </span>
=======
                  <span className="block font-mono text-[11px] text-slate-500">stage {period}</span>
>>>>>>> origin/main
                  <span className="block text-sm font-bold leading-tight">{period}º período</span>
                </span>
                <span className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-white/10">
                  <motion.i
                    animate={{ width: `${pct}%` }}
                    className={`block h-full rounded-full ${pct === 100 ? "bg-emerald-400" : "bg-brand-gradient"}`}
                  />
                </span>
                <span className="font-mono text-xs font-bold text-slate-500">
                  {pct === 100 ? "✓ " : ""}
                  {doneN}/{all.length}
                </span>
              </div>
              <motion.div layout className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {inPeriod.map((s) => (
                    <CourseCard key={s.id} subject={s} showAdd />
                  ))}
                </AnimatePresence>
              </motion.div>
            </section>
          );
        })
      )}
    </div>
  );
}
