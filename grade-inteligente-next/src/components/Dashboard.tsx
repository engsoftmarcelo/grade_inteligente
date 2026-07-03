"use client";

/**
 * Dashboard (aba Início): hero com progresso + projeção de formatura,
 * seções "Cursando" (com fechamento de semestre em lote), "Pra refazer",
 * "Liberadas", "Quase lá" e o planejador do próximo semestre.
 */
import { motion } from "framer-motion";
import { Flag, RotateCcw, Sparkles } from "lucide-react";
import {
  SUBJECTS,
  classify,
  downstreamCount,
  graduationForecast,
  idsByStatus,
  nextUnlocks,
  plural,
  progress,
} from "@/lib/curriculum";
import { CourseCard } from "@/components/CourseCard";
import { ProgressRing } from "@/components/ProgressRing";
import { SemesterPlanner } from "@/components/SemesterPlanner";
import { toast } from "@/components/Toaster";
import { LOADS, displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function Dashboard() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const customNames = useGradeStore((s) => s.customNames);
  const setStatus = useGradeStore((s) => s.setStatus);
  const gotoReady = useUiStore((s) => s.gotoReady);
  const openSheet = useUiStore((s) => s.openSheet);
  const reviewOpen = useUiStore((s) => s.reviewOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);

  const p = progress(status, planAhead, basket);
  const forecast = graduationForecast(status, load);
  const loadLabel = LOADS.find((l) => l.id === load)?.label ?? `${load}h`;

  const studying = idsByStatus(status, "studying").map((id) => SUBJECTS.find((s) => s.id === id)!);
  const failed = idsByStatus(status, "failed").map((id) => SUBJECTS.find((s) => s.id === id)!);
  const ready = SUBJECTS.filter((s) => {
    const k = classify(s, status, planAhead, basket).kind;
    return k === "ready" || k === "together";
  }).sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);
  const almost = nextUnlocks(status, planAhead);

  const headline =
    p.pct >= 100
      ? "Curso completo! 🎉"
      : p.pct >= 75
        ? "Reta final, formando! 🏁"
        : p.pct >= 40
          ? "Mandando bem, segue o ritmo 🔥"
          : p.pct > 0
            ? "Sua jornada começou 🚀"
            : "Bora desbloquear seu mapa 🚀";

  const resolveReview = (id: string, s: "done" | "failed") => {
    setStatus(id, s);
    const remaining = idsByStatus(useGradeStore.getState().status, "studying").length;
    if (remaining === 0) {
      setReviewOpen(false);
      toast("Semestre fechado! 🎉 Bora planejar o próximo.");
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* ---------------- HERO ---------------- */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8"
      >
        {/* brilho de fundo do hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-fuchsia-500/10"
        />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:gap-9">
          <div className="relative grid h-[140px] w-[140px] flex-none place-items-center">
            <ProgressRing pct={p.pct} className="h-full w-full" />
            <div className="absolute text-center leading-none">
              <span className="font-mono text-4xl font-bold tracking-tight">{p.pct}%</span>
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                rumo ao diploma
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold tracking-tight">{headline}</h1>
            <p className="mt-1 text-sm text-slate-400">
              Faltam <b className="text-slate-200">{p.total - p.doneCount}</b> matérias e{" "}
              <b className="font-mono text-slate-200">{p.hoursLeft.toLocaleString("pt-BR")}h</b>{" "}
              pra concluir.
            </p>
            {forecast && (
              <p className="mt-1.5 text-[13px] text-slate-400">
                🎓 No ritmo <b className="text-slate-200">{loadLabel}</b>{" "}
                <span className="font-mono">({load}h/sem)</span>: mais{" "}
                {plural(forecast.semesters, "semestre", "semestres")} — formatura por volta de{" "}
                <b className="font-mono text-violet-300">{forecast.label}</b>.
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              {[
                { big: `${p.doneCount}/${p.total}`, small: "matérias feitas" },
                { big: String(p.ready), small: "liberadas" },
                { big: String(p.studying), small: "cursando" },
              ].map((stat) => (
                <div key={stat.small} className="glass rounded-xl px-4 py-2">
                  <span className="block font-mono text-lg font-bold leading-tight">
                    {stat.big}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">{stat.small}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* ---------------- CURSANDO / FECHAR SEMESTRE ---------------- */}
      {studying.length > 0 && (
        <section>
          <header className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight">
              {reviewOpen ? "🏁 Fechando o semestre" : "🎯 Cursando agora"}
            </h2>
            {reviewOpen ? (
              <button
                onClick={() => setReviewOpen(false)}
                className="glass rounded-full px-3.5 py-1 text-xs font-bold text-slate-400 hover:text-slate-200"
              >
                cancelar
              </button>
            ) : (
              <span className="text-sm font-semibold text-slate-500">{studying.length}</span>
            )}
          </header>
          {reviewOpen ? (
            <div className="flex flex-col gap-2">
              <p className="mb-1 text-[13px] text-slate-400">Como foi em cada uma?</p>
              {studying.map((s) => (
                <motion.div
                  key={s.id}
                  layout
                  className="glass flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm font-semibold">{displayName(s.id, customNames)}</span>
                  <span className="flex gap-2">
                    <button
                      onClick={() => resolveReview(s.id, "done")}
                      className="glass flex-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors hover:bg-emerald-500/15 hover:text-emerald-300 sm:flex-none"
                    >
                      ✅ Passei
                    </button>
                    <button
                      onClick={() => resolveReview(s.id, "failed")}
                      className="glass flex-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors hover:bg-rose-500/15 hover:text-rose-300 sm:flex-none"
                    >
                      ↩️ Refazer
                    </button>
                  </span>
                </motion.div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {studying.map((s) => (
                  <CourseCard key={s.id} subject={s} />
                ))}
              </div>
              <button
                onClick={() => setReviewOpen(true)}
                className="glass mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-200 transition-colors hover:bg-white/10"
              >
                <Flag className="h-4 w-4" aria-hidden="true" /> Fechar semestre
              </button>
            </>
          )}
        </section>
      )}

      {/* ---------------- PRA REFAZER ---------------- */}
      {failed.length > 0 && (
        <section>
          <header className="mb-1 flex items-baseline justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
              <RotateCcw className="h-4.5 w-4.5 text-rose-400" aria-hidden="true" /> Pra refazer
            </h2>
            <span className="text-sm font-semibold text-slate-500">{failed.length}</span>
          </header>
          <p className="mb-3 text-[13px] text-slate-400">
            Reprovadas seguram toda a cadeia que depende delas. Encaixe primeiro.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {failed.map((s) => (
              <CourseCard key={s.id} subject={s} showAdd />
            ))}
          </div>
        </section>
      )}

      {/* ---------------- LIBERADAS ---------------- */}
      <section>
        <header className="mb-1 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight">⚡ Liberadas pra você</h2>
          <span className="text-sm font-semibold text-slate-500">
            {plural(ready.length, "disponível", "disponíveis")}
          </span>
        </header>
        <p className="mb-3 text-[13px] text-slate-400">
          Pré-requisitos cumpridos — pode matricular já. As que liberam mais matérias vêm primeiro.
        </p>
        {ready.length ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ready.slice(0, 6).map((s) => (
                <CourseCard key={s.id} subject={s} showAdd />
              ))}
            </div>
            {ready.length > 6 && (
              <button
                onClick={gotoReady}
                className="glass mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-bold text-slate-200 transition-colors hover:bg-white/10"
              >
                Ver todas as {ready.length} no mapa →
              </button>
            )}
          </>
        ) : (
          <p className="glass rounded-2xl px-4 py-3 text-sm text-slate-400">
            Nenhuma liberada ainda — marque o que você já fez pra desbloquear.
          </p>
        )}
      </section>

      {/* ---------------- QUASE LÁ ---------------- */}
      {almost.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-bold tracking-tight">🔓 Quase lá</h2>
          <p className="mb-3 text-[13px] text-slate-400">
            Falta só 1 matéria pra desbloquear estas.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {almost.map(({ subject, missingId }) => (
              <motion.div
                key={subject.id}
                layout
                whileHover={{ y: -3 }}
                role="button"
                tabIndex={0}
                onClick={() => openSheet(subject.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openSheet(subject.id);
                  }
                }}
                className="glass cursor-pointer rounded-2xl p-4 opacity-80"
              >
                <div className="flex items-center gap-2.5">
                  <span aria-hidden="true">🔓</span>
                  <span className="text-[15px] font-semibold leading-tight">
                    {displayName(subject.id, customNames)}
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] text-slate-400">
                  Falta só{" "}
                  <b className="text-slate-200">{displayName(missingId, customNames)}</b>
                </p>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- PLANEJADOR ---------------- */}
      <section>
        <SemesterPlanner />
      </section>

      {/* rodapé decorativo */}
      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-slate-600">
        <Sparkles className="h-3 w-3" aria-hidden="true" /> Matriz 37204 · Engenharia de Software ·
        PUC Minas
      </p>
    </div>
  );
}
