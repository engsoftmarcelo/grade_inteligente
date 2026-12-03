"use client";

/**
 * O curso como um pipeline de CI/CD: cada período é um estágio, cada disciplina um job,
 * e o diploma é o deploy em produção. Clicar num estágio abre aquele período na grade.
 */
import { motion } from "framer-motion";
import { Rocket } from "lucide-react";
import { graduationForecast, plural, progress } from "@/lib/curriculum";
import { jobCounts, pipelineStages, type StageState } from "@/lib/pipeline";
import { KIND_META } from "@/lib/ui";
import { LOADS, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

const STAGE_STYLE: Record<StageState, { glyph: string; ring: string; text: string; label: string }> = {
  passed: {
    glyph: "✓",
    ring: "border-emerald-400/70 bg-emerald-500/15",
    text: "text-emerald-300",
    label: "passed",
  },
  failed: { glyph: "✗", ring: "border-rose-400/70 bg-rose-500/15", text: "text-rose-300", label: "failed" },
  running: {
    glyph: "⟳",
    ring: "border-purple-400/70 bg-purple-500/15",
    text: "text-purple-300",
    label: "running",
  },
  ready: { glyph: "▶", ring: "border-blue-400/70 bg-blue-500/15", text: "text-blue-300", label: "ready" },
  blocked: { glyph: "⏸", ring: "border-white/15 bg-white/[0.03]", text: "text-slate-500", label: "pending" },
};

export function PipelineHero() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const setTab = useUiStore((s) => s.setTab);
  const clearFocus = useUiStore((s) => s.clearFocus);
  const setMapFilter = useUiStore((s) => s.setMapFilter);

  const p = progress(status, planAhead, basket);
  const stages = pipelineStages(status, planAhead, basket);
  const jobs = jobCounts(status, planAhead, basket);
  const forecast = graduationForecast(status, load);
  const loadLabel = LOADS.find((l) => l.id === load)?.label ?? `${load}h`;
  const deployed = p.pct >= 100;

  const run = deployed
    ? { label: "deployed", glyph: "✓", cls: "bg-emerald-500/15 text-emerald-300" }
    : jobs.failed
      ? { label: "failing", glyph: "✗", cls: "bg-rose-500/15 text-rose-300" }
      : jobs.studying
        ? { label: "running", glyph: "⟳", cls: "bg-purple-500/15 text-purple-300" }
        : { label: "pending", glyph: "●", cls: "bg-blue-500/15 text-blue-300" };

  const headline = deployed
    ? "deploy feito: curso completo! 🎉"
    : p.pct >= 75
      ? "reta final, formando 🏁"
      : p.pct >= 40
        ? "build passando, segue o ritmo 🔥"
        : p.pct > 0
          ? "sua jornada começou 🚀"
          : "bora rodar o primeiro build 🚀";

  const openStage = (period: number) => {
    clearFocus();
    setMapFilter("all");
    setTab("mapa");
    // Espera a troca de aba renderizar a grade e rola até o período.
    window.setTimeout(() => {
      document.getElementById(`stage-${period}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 260);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-3xl"
      aria-labelledby="pipeline-title"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-teal-500/10"
      />

      {/* cabeçalho do run */}
      <header className="relative flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 px-5 py-3.5 sm:px-6">
        <span className="font-mono text-[12px] text-slate-500">pipeline</span>
        <h1 id="pipeline-title" className="font-mono text-[13px] font-bold text-slate-100">
          engenharia-de-software <span className="text-slate-500">#37204</span>
        </h1>
        <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${run.cls}`}>
          <span aria-hidden="true" className={run.label === "running" ? "spin-slow" : undefined}>
            {run.glyph}
          </span>
          {run.label}
        </span>
        <span className="ml-auto font-mono text-[11px] text-slate-500">
          ⎇ main · {loadLabel.toLowerCase()} {load}h/sem
        </span>
      </header>

      <div className="relative px-5 py-5 sm:px-6 sm:py-6">
        <p className="code-comment">{`// ${headline}`}</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <span className="font-mono text-5xl font-bold tracking-tight text-gradient sm:text-6xl">
            {p.pct}%
          </span>
          <span className="pb-2 text-sm text-slate-400">
            do build rumo ao diploma ·{" "}
            <b className="font-mono text-slate-200">{p.hoursLeft.toLocaleString("pt-BR")}h</b> restantes
          </span>
        </div>

        {/* estágios */}
        <div className="thin-scroll -mx-5 mt-5 overflow-x-auto px-5 pb-2 sm:-mx-6 sm:px-6">
          <ol className="flex min-w-[640px] items-start" aria-label="Estágios do pipeline">
            {stages.map((stage, index) => {
              const style = STAGE_STYLE[stage.state];
              const nextPassed = stage.state === "passed";
              return (
                <li key={stage.period} className="flex flex-1 items-start">
                  <button
                    type="button"
                    onClick={() => openStage(stage.period)}
                    className="group flex w-14 flex-none flex-col items-center gap-1.5"
                    aria-label={`${stage.period}º período: ${style.label}, ${stage.counts.done} de ${stage.total} aprovadas`}
                  >
                    <motion.span
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.05 * index, type: "spring", stiffness: 380, damping: 22 }}
                      className={`grid h-11 w-11 place-items-center rounded-xl border-2 font-mono text-base font-bold transition-transform group-hover:-translate-y-0.5 ${style.ring} ${style.text}`}
                    >
                      <span className={stage.state === "running" ? "spin-slow" : undefined}>{style.glyph}</span>
                    </motion.span>
                    <span className="font-mono text-[11px] font-bold text-slate-300">P{stage.period}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {stage.counts.done}/{stage.total}
                    </span>
                  </button>
                  {/* conector até o próximo estágio */}
                  <span aria-hidden="true" className="mt-[21px] h-[2px] min-w-3 flex-1 overflow-hidden rounded-full bg-white/10">
                    <motion.i
                      initial={{ width: 0 }}
                      animate={{ width: nextPassed ? "100%" : `${Math.round(stage.pct / 2)}%` }}
                      transition={{ delay: 0.05 * index + 0.2, duration: 0.5 }}
                      className={`block h-full ${nextPassed ? "bg-emerald-400" : "bg-blue-400/70"}`}
                    />
                  </span>
                </li>
              );
            })}
            {/* deploy final */}
            <li className="flex w-16 flex-none flex-col items-center gap-1.5">
              <span
                className={`grid h-11 w-11 place-items-center rounded-xl border-2 ${
                  deployed ? "bg-brand-gradient border-transparent text-white" : "border-dashed border-white/20 text-slate-500"
                }`}
              >
                <Rocket className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] font-bold text-slate-300">deploy</span>
              <span className="font-mono text-[10px] text-blue-300">{forecast ? forecast.label : "🎓"}</span>
            </li>
          </ol>
        </div>

        {/* barra de build */}
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${p.pct}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 20 }}
            className="bg-brand-gradient h-full rounded-full"
          />
        </div>

        {/* contadores de jobs */}
        <ul className="mt-4 flex flex-wrap gap-2 font-mono text-[12px]" aria-label="Disciplinas por status">
          {(["done", "studying", "failed", "ready", "blocked"] as const).map((kind) => {
            const meta = KIND_META[kind];
            const count = kind === "ready" ? jobs.ready + jobs.together : jobs[kind];
            return (
              <li
                key={kind}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 ${
                  count ? "" : "opacity-50"
                }`}
                title={meta.label}
              >
                <span className={meta.text} aria-hidden="true">
                  {meta.glyph}
                </span>
                <b className="text-slate-100">{count}</b>
                <span className="text-slate-500">{meta.ci}</span>
              </li>
            );
          })}
        </ul>

        {forecast && (
          <p className="mt-4 text-[13px] text-slate-400">
            <span className="font-mono text-slate-500">ETA</span> no ritmo{" "}
            <b className="text-slate-200">{loadLabel}</b> ({load}h/sem): mais{" "}
            {plural(forecast.semesters, "semestre", "semestres")}, formatura por volta de{" "}
            <b className="font-mono text-blue-300">{forecast.label}</b>.
          </p>
        )}
      </div>
    </motion.section>
  );
}
