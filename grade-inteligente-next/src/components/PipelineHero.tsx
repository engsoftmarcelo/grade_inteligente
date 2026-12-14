"use client";

/**
 * O curso como um pipeline: cada período é uma etapa e a formatura é a última.
 * Clicar numa etapa abre aquele período na grade. A estética lembra um CI, mas
 * os rótulos são em português claro.
 */
import { motion } from "framer-motion";
import { GraduationCap } from "lucide-react";
import { useEffect, useRef } from "react";
import { graduationForecast, nextPeriod, plural, progress } from "@/lib/curriculum";
import { jobCounts, pipelineStages, type JobCounts, type StageState } from "@/lib/pipeline";
import { KIND_META } from "@/lib/ui";
import { loadsOf, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

const STAGE_STYLE: Record<StageState, { glyph: string; ring: string; text: string; label: string }> = {
  passed: {
    glyph: "✓",
    ring: "border-emerald-400/70 bg-emerald-500/15",
    text: "text-emerald-300",
    label: "concluído",
  },
  failed: { glyph: "✗", ring: "border-rose-400/70 bg-rose-500/15", text: "text-rose-300", label: "com matéria a refazer" },
  running: {
    glyph: "⟳",
    ring: "border-purple-400/70 bg-purple-500/15",
    text: "text-purple-300",
    label: "em curso",
  },
  ready: { glyph: "▶", ring: "border-blue-400/70 bg-blue-500/15", text: "text-blue-300", label: "próximo" },
  blocked: { glyph: "·", ring: "border-white/15 bg-white/[0.03]", text: "text-slate-500", label: "futuro" },
};

const COUNTERS: { key: keyof JobCounts; label: string; glyph: string; text: string }[] = [
  { key: "done", label: "aprovadas", glyph: KIND_META.done.glyph, text: KIND_META.done.text },
  { key: "studying", label: "cursando", glyph: KIND_META.studying.glyph, text: KIND_META.studying.text },
  { key: "failed", label: "a refazer", glyph: KIND_META.failed.glyph, text: KIND_META.failed.text },
  { key: "ready", label: "liberadas", glyph: KIND_META.ready.glyph, text: KIND_META.ready.text },
  { key: "later", label: "futuras", glyph: "·", text: "text-slate-500" },
];

export function PipelineHero() {
  const grade = useGrade();
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const setTab = useUiStore((s) => s.setTab);
  const clearFocus = useUiStore((s) => s.clearFocus);
  const setMapFilter = useUiStore((s) => s.setMapFilter);

  const p = progress(grade, status, planAhead, basket);
  const stages = pipelineStages(grade, status, planAhead, basket);
  const jobs = jobCounts(grade, status, planAhead, basket);
  const forecast = graduationForecast(grade, status, load);
  const loadLabel = loadsOf(grade.id).find((l) => l.id === load)?.label ?? `${load}h`;
  const deployed = p.pct >= 100;
  const current = nextPeriod(status);
  const stagesRef = useRef<HTMLDivElement>(null);

  // No celular a linha de etapas rola: deixa a etapa atual à vista.
  useEffect(() => {
    const box = stagesRef.current;
    const node = box?.querySelector<HTMLElement>(`[data-period="${current}"]`);
    if (box && node && box.scrollWidth > box.clientWidth) {
      box.scrollLeft = Math.max(0, node.offsetLeft - box.clientWidth / 2 + node.offsetWidth / 2);
    }
  }, [current]);

  const run = deployed
    ? { label: "curso concluído", glyph: "✓", cls: "bg-emerald-500/15 text-emerald-300" }
    : jobs.failed
      ? { label: plural(jobs.failed, "matéria a refazer", "matérias a refazer"), glyph: "✗", cls: "bg-rose-500/15 text-rose-300" }
      : jobs.studying
        ? { label: "semestre em curso", glyph: "⟳", cls: "bg-purple-500/15 text-purple-300" }
        : { label: p.pct > 0 ? "em andamento" : "começando", glyph: "●", cls: "bg-blue-500/15 text-blue-300" };

  const headline = deployed
    ? "curso completo, parabéns!"
    : p.pct >= 75
      ? "reta final"
      : p.pct >= 40
        ? "mais da metade do caminho"
        : p.pct > 0
          ? `próxima etapa: ${current}º período`
          : "seu caminho começa no 1º período";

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
        <h1 id="pipeline-title" className="text-[14px] font-bold text-slate-100">
          Engenharia de Software{" "}
          <span className="font-mono text-[12px] font-medium text-slate-500">· {grade.label.toLowerCase()}</span>
        </h1>
        <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${run.cls}`}>
          <span aria-hidden="true">{run.glyph}</span>
          {run.label}
        </span>
        <span className="ml-auto font-mono text-[11px] text-slate-500">
          ritmo {loadLabel.toLowerCase()} · {load}h/sem
        </span>
      </header>

      <div className="relative px-5 py-5 sm:px-6 sm:py-6">
        <p className="code-comment">{`// ${headline}`}</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <span className="font-mono text-5xl font-bold tracking-tight text-gradient sm:text-6xl">
            {p.pct}%
          </span>
          <span className="pb-2 text-sm text-slate-400">
            do curso concluído ·{" "}
            <b className="font-mono text-slate-200">{p.hoursLeft.toLocaleString("pt-BR")}h</b> restantes
            {grade.activityHours ? ` + ${grade.activityHours}h de atividades complementares` : ""}
          </span>
        </div>

        {/* etapas */}
        <div ref={stagesRef} className="thin-scroll -mx-5 mt-5 overflow-x-auto px-5 pb-2 sm:-mx-6 sm:px-6">
          <ol className="flex min-w-[560px] items-start" aria-label="Períodos do curso">
            {stages.map((stage, index) => {
              const style = STAGE_STYLE[stage.state];
              const nextPassed = stage.state === "passed";
              return (
                <li key={stage.period} className="flex flex-1 items-start">
                  <button
                    type="button"
                    onClick={() => openStage(stage.period)}
                    data-period={stage.period}
                    className="group flex w-12 flex-none flex-col items-center gap-1.5 sm:w-14"
                    aria-label={`${stage.period}º período: ${style.label}, ${stage.counts.done} de ${stage.total} aprovadas`}
                    title={`${stage.period}º período · ${style.label}`}
                  >
                    <motion.span
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.05 * index, type: "spring", stiffness: 380, damping: 22 }}
                      className={`grid h-10 w-10 place-items-center rounded-xl border-2 font-mono text-base font-bold transition-transform group-hover:-translate-y-0.5 sm:h-11 sm:w-11 ${style.ring} ${style.text} ${
                        stage.period === current && !deployed ? "ring-2 ring-blue-400/40 ring-offset-2 ring-offset-transparent" : ""
                      }`}
                    >
                      <span className={stage.state === "running" ? "spin-slow" : undefined}>{style.glyph}</span>
                    </motion.span>
                    <span className="font-mono text-[11px] font-bold text-slate-300">{stage.period}º</span>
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
            {/* formatura */}
            <li className="flex w-16 flex-none flex-col items-center gap-1.5">
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl border-2 sm:h-11 sm:w-11 ${
                  deployed ? "bg-brand-gradient border-transparent text-white" : "border-dashed border-white/20 text-slate-500"
                }`}
              >
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-slate-300">Formatura</span>
              <span className="font-mono text-[10px] text-blue-300">{forecast ? forecast.label : "✓"}</span>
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
          {COUNTERS.map(({ key, label, glyph, text }) => {
            const count = jobs[key];
            return (
              <li
                key={key}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 ${
                  count ? "" : "opacity-50"
                }`}
              >
                <span className={text} aria-hidden="true">
                  {glyph}
                </span>
                <b className="text-slate-100">{count}</b>
                <span className="text-slate-500">{label}</span>
              </li>
            );
          })}
        </ul>

        {forecast && (
          <p className="mt-4 text-[13px] text-slate-400">
            <span className="font-semibold text-slate-300">Previsão:</span> no ritmo{" "}
            <b className="text-slate-200">{loadLabel}</b> ({load}h/sem): mais{" "}
            {plural(forecast.semesters, "semestre", "semestres")}, formatura por volta de{" "}
            <b className="font-mono text-blue-300">{forecast.label}</b>.
          </p>
        )}
      </div>
    </motion.section>
  );
}
