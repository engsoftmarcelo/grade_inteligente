"use client";

/**
 * Trilhas de carreira: cada matéria da trilha é um ponto na linha (colorido pelo status,
 * com o nome ao passar o mouse ou focar). "Seguir" faz a sugestão do plano priorizar
 * a trilha; "Ver na grade" filtra a grade por ela. Formação geral (filosofia, cultura,
 * optativas) conta para o diploma, mas não define carreira.
 */
import { motion } from "framer-motion";
import { Check, Map as MapIcon } from "lucide-react";
import { TRAIL_DEFS, classify, sumHours } from "@/lib/curriculum";
import { KIND_META, TRAIL_ICON } from "@/lib/ui";
import type { Subject, TrailId } from "@/lib/types";
import { CourseCard } from "@/components/CourseCard";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "@/components/Toaster";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function TrailsView() {
  const { subjects } = useGrade();
  const status = useGradeStore((s) => s.status);
  const trail = useGradeStore((s) => s.trail);
  const setTrail = useGradeStore((s) => s.setTrail);
  const focusTrail = useUiStore((s) => s.focusTrail);

  const trailIds = (Object.keys(TRAIL_DEFS) as TrailId[]).filter((id) =>
    subjects.some((s) => s.trails.includes(id))
  );
  const general = subjects.filter((s) => s.trails.length === 0);
  const generalDone = general.filter((s) => status[s.id] === "done").length;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <SectionHeader
          comment="siga uma trilha para a sugestão do plano priorizar as matérias dela"
          title="Para onde você quer ir?"
          glyph="⎇"
          glyphClass="text-purple-300"
          count={trailIds.length}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {trailIds.map((id, index) => {
            const inTrail = subjects.filter((s) => s.trails.includes(id)).sort(
              (a, b) => a.period - b.period
            );
            const total = sumHours(inTrail.map((s) => s.id));
            const doneH = sumHours(inTrail.filter((s) => status[s.id] === "done").map((s) => s.id));
            const pct = total ? Math.round((doneH / total) * 100) : 0;
            const doneN = inTrail.filter((s) => status[s.id] === "done").length;
            const following = trail === id;
            const Icon = TRAIL_ICON[id];
            return (
              <motion.article
                key={id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                className={`glass flex flex-col gap-3 rounded-2xl p-5 ${following ? "border-purple-400/50 ring-1 ring-purple-400/30" : ""}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-purple-300"
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[15px] font-bold">{TRAIL_DEFS[id].label}</b>
                    <span className="block font-mono text-[11.5px] text-slate-500">
                      {inTrail.length} matérias · começa no {inTrail[0].period}º período
                    </span>
                  </span>
                  {pct > 0 && <span className="font-mono text-lg font-bold text-slate-100">{pct}%</span>}
                </div>
                <p className="text-[13px] leading-snug text-slate-400">{TRAIL_DEFS[id].description}</p>
                <BranchLine subjects={inTrail} />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto font-mono text-[11px] text-slate-500">
                    <b className="text-slate-200">{doneN}</b>/{inTrail.length} concluídas
                  </span>
                  <button
                    onClick={() => focusTrail(id)}
                    className="glass inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold text-slate-200 hover:bg-white/10"
                  >
                    <MapIcon className="h-3.5 w-3.5" aria-hidden="true" /> Ver na grade
                  </button>
                  <button
                    onClick={() => {
                      setTrail(following ? null : id);
                      toast(
                        following
                          ? "Você deixou de seguir a trilha"
                          : `Seguindo ${TRAIL_DEFS[id].label}: a sugestão do plano vai priorizar esta trilha`
                      );
                    }}
                    aria-pressed={following}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition-colors ${
                      following
                        ? "border border-purple-400/40 bg-purple-500/15 text-purple-200"
                        : "border border-white/10 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {following && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {following ? "Seguindo" : "Seguir trilha"}
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHeader
          comment="conta para o diploma, mas não define carreira"
          title="Formação geral"
          glyph="⎇"
          glyphClass="text-slate-400"
          count={`${generalDone}/${general.length}`}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {general.map((s) => (
            <CourseCard key={s.id} subject={s} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** A linha da trilha: um ponto por matéria, na ordem dos períodos, com o nome na dica. */
function BranchLine({ subjects }: { subjects: Subject[] }) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const openSheet = useUiStore((s) => s.openSheet);

  return (
    <ul className="relative flex items-center justify-between py-1.5" aria-label="Matérias da trilha">
      <span aria-hidden="true" className="absolute inset-x-1 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/10" />
      {subjects.map((s, i) => {
        const kind = classify(s, status, planAhead, basket).kind;
        const label = `${displayName(s.id, customNames)} · ${s.period}º período · ${KIND_META[kind].label.toLowerCase()}`;
        return (
          <li key={s.id} className="group relative">
            <motion.button
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1 + i * 0.02, type: "spring", stiffness: 500, damping: 24 }}
              onClick={() => openSheet(s.id)}
              aria-label={label}
              className="relative grid h-5 w-5 place-items-center rounded-full"
            >
              <span className={`h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 transition-transform group-hover:scale-150 ${KIND_META[kind].solid}`} />
            </motion.button>
            <span
              role="tooltip"
              className="glass-strong pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden w-max max-w-48 -translate-x-1/2 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-200 shadow-xl group-focus-within:block group-hover:block"
            >
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
