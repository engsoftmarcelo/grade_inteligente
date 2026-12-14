"use client";

/**
 * Dashboard (aba Início): progresso + previsão, próximos passos, "Cursando" (com
 * fechamento de semestre em lote), "A refazer", "Liberadas" (até o próximo período),
 * "Quase lá" e um resumo do plano (o planejador completo fica na aba Plano).
 */
import { motion } from "framer-motion";
import { ArrowRight, CalendarClock, Flag, ListChecks } from "lucide-react";
import {
  SUBJECT_MAP,
  classify,
  downstreamCount,
  idsByStatus,
  isAhead,
  nextPeriod,
  nextUnlocks,
  plural,
  sumHours,
} from "@/lib/curriculum";
import { CourseCard } from "@/components/CourseCard";
import { NextSteps } from "@/components/NextSteps";
import { PipelineHero } from "@/components/PipelineHero";
import { SectionHeader } from "@/components/SectionHeader";
import { TermCalendar } from "@/components/TermCalendar";
import { toast } from "@/components/Toaster";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function Dashboard() {
  const grade = useGrade();
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const setStatus = useGradeStore((s) => s.setStatus);
  const gotoReady = useUiStore((s) => s.gotoReady);
  const setTab = useUiStore((s) => s.setTab);
  const openSheet = useUiStore((s) => s.openSheet);
  const reviewOpen = useUiStore((s) => s.reviewOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);

  const studying = idsByStatus(status, "studying").map((id) => SUBJECT_MAP.get(id)!);
  const failed = idsByStatus(status, "failed").map((id) => SUBJECT_MAP.get(id)!);
  const enrollable = grade.subjects.filter((s) => {
    const k = classify(s, status, planAhead, basket).kind;
    return k === "ready" || k === "together";
  });
  const ready = enrollable
    .filter((s) => !isAhead(s, status))
    .sort((a, b) => a.period - b.period || downstreamCount(b.id) - downstreamCount(a.id));
  const aheadCount = enrollable.length - ready.length;
  const window = nextPeriod(status);
  const almost = nextUnlocks(grade, status, planAhead);

  const resolveReview = (id: string, s: "done" | "failed" | null) => {
    setStatus(id, s);
    const remaining = idsByStatus(useGradeStore.getState().status, "studying").length;
    if (remaining === 0) {
      setReviewOpen(false);
      toast("Semestre fechado. Hora de planejar o próximo.");
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PipelineHero />
      <TermCalendar />
      <NextSteps />

      {/* ---------------- CURSANDO / FECHAR SEMESTRE ---------------- */}
      {studying.length > 0 && (
        <section>
          <SectionHeader
            comment={reviewOpen ? "como foi cada matéria deste semestre?" : "matérias em curso neste semestre"}
            title={reviewOpen ? "Fechando o semestre" : "Cursando agora"}
            glyph={reviewOpen ? "⚑" : "⟳"}
            glyphClass="text-purple-300"
            count={studying.length}
            action={
              reviewOpen ? (
                <button
                  onClick={() => setReviewOpen(false)}
                  className="glass rounded-lg px-3 py-1 font-mono text-xs font-bold text-slate-400 hover:text-slate-200"
                >
                  cancelar
                </button>
              ) : undefined
            }
          />
          {reviewOpen ? (
            <div className="flex flex-col gap-2">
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
                      ✓ Passei
                    </button>
                    <button
                      onClick={() => resolveReview(s.id, "failed")}
                      className="glass flex-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors hover:bg-rose-500/15 hover:text-rose-300 sm:flex-none"
                    >
                      ✗ Reprovei
                    </button>
                    <button
                      onClick={() => resolveReview(s.id, null)}
                      title="Trancou ou desistiu: volta a ficar como não cursada"
                      className="glass flex-1 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-200 sm:flex-none"
                    >
                      Tranquei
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
          <SectionHeader
            comment="reprovadas travam a cadeia: encaixe primeiro"
            title="A refazer"
            glyph="✗"
            glyphClass="text-rose-300"
            count={failed.length}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {failed.map((s) => (
              <CourseCard key={s.id} subject={s} showAdd />
            ))}
          </div>
        </section>
      )}

      {/* ---------------- LIBERADAS ---------------- */}
      <section>
        <SectionHeader
          comment={`pré-requisitos cumpridos, até o ${window}º período`}
          title="Liberadas para você"
          glyph="▶"
          count={ready.length}
        />
        {ready.length ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ready.slice(0, 6).map((s) => (
                <CourseCard key={s.id} subject={s} showAdd />
              ))}
            </div>
            {(ready.length > 6 || aheadCount > 0) && (
              <button
                onClick={gotoReady}
                className="glass mt-3 flex w-full flex-wrap items-center justify-center gap-x-1.5 rounded-xl px-4 py-2.5 text-center text-sm font-bold text-slate-200 transition-colors hover:bg-white/10"
              >
                {ready.length > 6 ? `Ver todas as ${ready.length} na grade` : "Ver na grade"}
                {aheadCount > 0 && (
                  <span className="font-normal text-slate-400">
                    {" "}
                    · +{aheadCount} sem pré-requisito de períodos à frente
                  </span>
                )}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <p className="glass rounded-2xl px-4 py-3 text-sm text-slate-400">
            Nenhuma liberada ainda. Marque o que você já fez para destravar.
          </p>
        )}
      </section>

      {/* ---------------- QUASE LÁ ---------------- */}
      {almost.length > 0 && (
        <section>
          <SectionHeader
            comment="falta 1 pré-requisito para estas liberarem"
            title="Quase lá"
            glyph="◔"
            glyphClass="text-amber-300"
            count={almost.length}
          />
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
                className="glass cursor-pointer rounded-2xl border-dashed p-4"
              >
                <div className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="font-mono text-amber-300">◔</span>
                  <span className="text-[15px] font-semibold leading-tight">
                    {displayName(subject.id, customNames)}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[12px] text-slate-500">
                  depende de{" "}
                  <b className="text-slate-200">{displayName(missingId, customNames)}</b>
                </p>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- RESUMO DO PLANO ---------------- */}
      <section className="glass flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-rose-300">
          <ListChecks className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="code-comment">{"// plano.md"}</p>
          <h2 className="text-[15px] font-bold">
            {basket.length
              ? `Próximo semestre: ${plural(basket.length, "matéria", "matérias")}, ${sumHours(basket)}h`
              : "Seu próximo semestre ainda está vazio"}
          </h2>
        </div>
        <div className="flex flex-none gap-2">
          <button
            onClick={() => setTab("plano")}
            className="glass rounded-xl px-4 py-2 text-[13px] font-bold text-slate-200 transition-colors hover:bg-white/10"
          >
            {basket.length ? "Abrir plano" : "Montar plano"}
          </button>
          {basket.length > 0 && (
            <button
              onClick={() => setTab("horario")}
              className="bg-brand-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold text-white transition-[filter] hover:brightness-110"
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" /> Horário
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
