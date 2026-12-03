"use client";

/**
 * Mapa do curso: busca + filtros de status + foco de trilha/cadeia,
 * tudo combinável. Disciplinas agrupadas por período com barra de progresso.
 * AnimatePresence + layout fazem os cards deslizarem quando o filtro muda.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Check, LayoutGrid, Link2, List, Plus, Search, X } from "lucide-react";
import { useMemo } from "react";
import {
  PERIODS,
  SUBJECTS,
  TRAIL_DEFS,
  canEnroll,
  chainSet,
  classify,
} from "@/lib/curriculum";
import { CURRICULUM } from "@/data/curriculum";
import { SCHEDULE } from "@/data/schedule";
import { isConcentrated, isOffered } from "@/lib/timetable";
import { KIND_META, TRAIL_ICON } from "@/lib/ui";
import type { Subject } from "@/lib/types";
import { fold } from "@/lib/text";
import { CourseCard } from "@/components/CourseCard";
import { GitGraph } from "@/components/GitGraph";
import { toast } from "@/components/Toaster";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type MapFilter } from "@/store/useUiStore";

const FILTERS: { id: MapFilter; glyph: string; label: string }[] = [
  { id: "all", glyph: "*", label: "Tudo" },
  { id: "ready", glyph: "▶", label: "Posso fazer" },
  { id: "offered", glyph: "◷", label: `Com turma em ${SCHEDULE.term}` },
  { id: "blocked", glyph: "⏸", label: "Travadas" },
  { id: "studying", glyph: "⟳", label: "Cursando" },
  { id: "done", glyph: "✓", label: "Aprovadas" },
];

const hasClass = (id: string) => isOffered(id) || isConcentrated(id);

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
  const mapView = useUiStore((s) => s.mapView);
  const setMapView = useUiStore((s) => s.setMapView);
  const markPeriodDone = useGradeStore((s) => s.markPeriodDone);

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
    if (mapFilter === "offered") return hasClass(s.id);
    const k = kindOf(s);
    if (mapFilter === "ready") return k === "ready" || k === "together";
    return k === mapFilter;
  };

  // Contadores refletem escopo + busca (o que você veria em cada aba).
  const counts = useMemo(() => {
    const c: Record<MapFilter, number> = { all: 0, ready: 0, offered: 0, blocked: 0, studying: 0, done: 0 };
    for (const s of scope) {
      if (!matchesQuery(s)) continue;
      c.all += 1;
      if (hasClass(s.id)) c.offered += 1;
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
          placeholder="Buscar matéria, requisito, habilidade ou trilha…"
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
                <span className="inline-flex min-w-0 items-center gap-2">
                  {(() => {
                    const Icon = TRAIL_ICON[trailFocus!];
                    return <Icon className="h-4 w-4 flex-none text-purple-300" aria-hidden="true" />;
                  })()}
                  <span className="truncate">
                    Trilha <b className="text-blue-300">{TRAIL_DEFS[trailFocus!].label}</b>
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
        <section className="glass overflow-hidden rounded-2xl" aria-label="Cadeia de pré-requisitos">
          <header className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 font-mono text-[12px] text-slate-500">
            <span className="text-emerald-300">$</span> cadeia de pré-requisitos
            <span className="truncate text-slate-300">{displayName(chainFocus, customNames)}</span>
          </header>
          <div className="thin-scroll overflow-x-auto px-2 py-2">
            <GitGraph ids={chainSet(chainFocus)} head={chainFocus} />
          </div>
        </section>
      )}

      {/* Chips de status + modo de exibição */}
      <div className="flex items-start gap-2">
      <div className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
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
        <div role="radiogroup" aria-label="Modo de exibição" className="glass flex flex-none rounded-xl p-0.5">
          {([
            ["cards", LayoutGrid, "Cards"],
            ["list", List, "Lista"],
          ] as const).map(([id, Icon, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={mapView === id}
              aria-label={label}
              title={label}
              onClick={() => setMapView(id)}
              className={`grid h-8 w-9 place-items-center rounded-lg transition-colors ${
                mapView === id ? "bg-blue-500/20 text-blue-200" : "text-slate-500 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* Atalhos por período (fixos ao rolar) */}
      {list.length > 0 && (
        <nav
          aria-label="Ir para o período"
          className="no-scrollbar sticky top-[3.75rem] z-30 -mx-1 flex gap-1.5 overflow-x-auto rounded-xl bg-slate-950/80 px-1 py-1.5 backdrop-blur-xl"
        >
          {PERIODS.filter((p) => list.some((s) => s.period === p)).map((p) => (
            <button
              key={p}
              onClick={() =>
                document.getElementById(`stage-${p}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="flex-none rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11.5px] font-bold text-slate-300 hover:bg-white/10"
            >
              {p}º
            </button>
          ))}
        </nav>
      )}

      {/* Lista por período */}
      {list.length === 0 ? (
        <div className="py-16 text-center text-slate-400">
          <h3 className="text-lg font-bold text-slate-200">Nenhuma matéria encontrada</h3>
          <p className="mt-1 text-sm">Tente outro filtro ou outra busca.</p>
          {(query || mapFilter !== "all") && (
            <button
              onClick={() => {
                setQuery("");
                setMapFilter("all");
              }}
              className="glass mt-4 rounded-xl px-4 py-2 text-sm font-bold text-slate-200 hover:bg-white/10"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        PERIODS.map((period) => {
          const inPeriod = list.filter((s) => s.period === period);
          if (!inPeriod.length) return null;
          const all = SUBJECTS.filter((s) => s.period === period);
          const doneN = all.filter((s) => status[s.id] === "done").length;
          const pct = Math.round((doneN / all.length) * 100);
          return (
            <section key={period} id={`stage-${period}`} className="mt-2 scroll-mt-32">
              <div className="mb-3 flex items-center gap-3">
                <span className="grid h-8 min-w-8 flex-none place-items-center rounded-lg border border-white/10 bg-white/[0.04] px-1.5 font-mono text-[12px] font-bold text-slate-300">
                  P{period}
                </span>
                <span className="flex-none">
                  {period > CURRICULUM.officialRequisitesUntilPeriod && (
                    <span
                      className="block font-mono text-[11px] text-amber-300/80"
                      title="A PUC ainda não publicou os requisitos deste período"
                    >
                      requisitos estimados
                    </span>
                  )}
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
                {pct < 100 && (
                  <button
                    onClick={() => {
                      markPeriodDone(period);
                      toast(`${period}º período marcado como aprovado`);
                    }}
                    title={`Marcar todas as matérias do ${period}º período como aprovadas`}
                    className="hidden flex-none rounded-lg border border-white/10 px-2 py-1 text-[11px] font-bold text-slate-400 transition-colors hover:border-emerald-400/40 hover:text-emerald-200 sm:inline-flex"
                  >
                    ✓ marcar período
                  </button>
                )}
              </div>
              {mapView === "list" ? (
                <ul className="glass divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
                  {inPeriod.map((s) => (
                    <CourseRow key={s.id} subject={s} />
                  ))}
                </ul>
              ) : (
                <motion.div layout className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <AnimatePresence mode="popLayout">
                    {inPeriod.map((s) => (
                      <CourseCard key={s.id} subject={s} showAdd />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

/** Linha compacta da grade (modo lista). */
function CourseRow({ subject }: { subject: Subject }) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const addToBasket = useGradeStore((s) => s.addToBasket);
  const removeFromBasket = useGradeStore((s) => s.removeFromBasket);
  const openSheet = useUiStore((s) => s.openSheet);
  const kind = classify(subject, status, planAhead, basket).kind;
  const meta = KIND_META[kind];
  const inBasket = basket.includes(subject.id);
  const name = displayName(subject.id, customNames);

  return (
    <li className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-white/[0.04]">
      <span className={`w-4 flex-none text-center font-mono text-[12px] ${meta.text}`} title={meta.label} aria-hidden="true">
        {meta.glyph}
      </span>
      <button onClick={() => openSheet(subject.id)} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13.5px] font-semibold text-slate-100 hover:underline">{name}</span>
        <span className="block font-mono text-[10.5px] text-slate-500">
          {meta.label.toLowerCase()} · {subject.hours}h
        </span>
      </button>
      {(inBasket || canEnroll(kind)) && (
        <button
          onClick={() => {
            if (inBasket) removeFromBasket(subject.id);
            else {
              addToBasket(subject.id);
              toast("Adicionada ao plano");
            }
          }}
          aria-pressed={inBasket}
          aria-label={inBasket ? `Tirar ${name} do plano` : `Adicionar ${name} ao plano`}
          className={`inline-flex flex-none items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-bold ${
            inBasket
              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
              : "border-blue-400/40 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20"
          }`}
        >
          {inBasket ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          {inBasket ? "No plano" : "Plano"}
        </button>
      )}
    </li>
  );
}
