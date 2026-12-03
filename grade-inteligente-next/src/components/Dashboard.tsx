"use client";

/**
 * Dashboard (aba Início): hero com progresso + projeção de formatura,
 * seções "Cursando" (com fechamento de semestre em lote), "Pra refazer",
 * "Liberadas", "Quase lá" e o planejador do próximo semestre.
 */
import { motion } from "framer-motion";
import { Flag } from "lucide-react";
import {
  SUBJECTS,
  classify,
  downstreamCount,
  idsByStatus,
  nextUnlocks,
} from "@/lib/curriculum";
import { CourseCard } from "@/components/CourseCard";
import { PipelineHero } from "@/components/PipelineHero";
import { SectionHeader } from "@/components/SectionHeader";
import { SemesterPlanner } from "@/components/SemesterPlanner";
import { toast } from "@/components/Toaster";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function Dashboard() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const setStatus = useGradeStore((s) => s.setStatus);
  const gotoReady = useUiStore((s) => s.gotoReady);
  const openSheet = useUiStore((s) => s.openSheet);
  const reviewOpen = useUiStore((s) => s.reviewOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);


  const studying = idsByStatus(status, "studying").map((id) => SUBJECTS.find((s) => s.id === id)!);
  const failed = idsByStatus(status, "failed").map((id) => SUBJECTS.find((s) => s.id === id)!);
  const ready = SUBJECTS.filter((s) => {
    const k = classify(s, status, planAhead, basket).kind;
    return k === "ready" || k === "together";
  }).sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);
  const almost = nextUnlocks(status, planAhead);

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
      <PipelineHero />

      {/* ---------------- CURSANDO / FECHAR SEMESTRE ---------------- */}
      {studying.length > 0 && (
        <section>
          <SectionHeader
            comment={reviewOpen ? "como foi cada job deste semestre?" : "jobs em execução neste semestre"}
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
                      ✗ Refazer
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
            comment="jobs que falharam travam toda a cadeia: encaixe primeiro"
            title="Pra refazer"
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
          comment="pré-requisitos ok: na fila para matrícula, as que destravam mais vêm primeiro"
          title="Liberadas pra você"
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
          <SectionHeader
            comment="falta 1 dependência para estas entrarem na fila"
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

      {/* ---------------- PLANEJADOR ---------------- */}
      <section>
        <SemesterPlanner />
      </section>

      {/* rodapé decorativo */}
      <p className="pb-2 text-center font-mono text-[11px] text-slate-600">
        {"// matriz 37204 · engenharia de software · puc minas"}
      </p>
    </div>
  );
}
