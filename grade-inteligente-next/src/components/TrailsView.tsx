"use client";

/**
 * Trilhas de carreira como branches: cada matéria da trilha é um commit na linha
 * da branch (colorido pelo status) e a barra mostra quanto já foi "mergeado".
 * Tocar numa trilha foca a grade nela. Formação geral (filosofia, cultura, optativas)
 * fica como `chore/`: conta pro diploma, mas não define carreira.
 */
import { motion } from "framer-motion";
import { SUBJECTS, TRAIL_DEFS, classify, sumHours } from "@/lib/curriculum";
import { KIND_META, TRAIL_BRANCH, TRAIL_EMOJI } from "@/lib/ui";
import type { Subject, TrailId } from "@/lib/types";
import { CourseCard } from "@/components/CourseCard";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "@/components/Toaster";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function TrailsView() {
  const status = useGradeStore((s) => s.status);
  const focusTrail = useUiStore((s) => s.focusTrail);

  const trailIds = (Object.keys(TRAIL_DEFS) as TrailId[]).filter((id) =>
    SUBJECTS.some((s) => s.trails.includes(id))
  );
  const general = SUBJECTS.filter((s) => s.trails.length === 0);
  const generalDone = general.filter((s) => status[s.id] === "done").length;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <SectionHeader
          comment="cada trilha é uma branch: toque para ver os commits dela na grade"
          title="Pra onde você quer ir?"
          glyph="⎇"
          glyphClass="text-purple-300"
          count={trailIds.length}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {trailIds.map((id, index) => {
            const inTrail = SUBJECTS.filter((s) => s.trails.includes(id)).sort(
              (a, b) => a.period - b.period
            );
            const total = sumHours(inTrail.map((s) => s.id));
            const doneH = sumHours(inTrail.filter((s) => status[s.id] === "done").map((s) => s.id));
            const pct = total ? Math.round((doneH / total) * 100) : 0;
            const doneN = inTrail.filter((s) => status[s.id] === "done").length;
            return (
              <motion.button
                key={id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => {
                  focusTrail(id);
                  toast(`git checkout ${TRAIL_BRANCH[id]}`);
                }}
                className="glass flex flex-col gap-3 rounded-2xl p-5 text-left"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-lg"
                  >
                    {TRAIL_EMOJI[id]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[15px] font-bold">{TRAIL_DEFS[id].label}</b>
                    <span className="block truncate font-mono text-[11.5px] text-purple-300">
                      ⎇ {TRAIL_BRANCH[id]}
                    </span>
                  </span>
                  <span className="font-mono text-lg font-bold text-slate-100">{pct}%</span>
                </div>
                <p className="text-[13px] leading-snug text-slate-400">{TRAIL_DEFS[id].description}</p>
                <BranchLine subjects={inTrail} />
                <div className="flex justify-between font-mono text-[11px] text-slate-500">
                  <span>
                    <b className="text-slate-200">{doneN}</b>/{inTrail.length} commits mergeados
                  </span>
                  <span>ver na grade ↗</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHeader
          comment="formação geral: conta pro diploma, mas não define carreira"
          title="chore/formacao-geral"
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

/** A branch desenhada: uma linha com um commit por matéria, na ordem dos períodos. */
function BranchLine({ subjects }: { subjects: Subject[] }) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);

  return (
    <div className="relative flex items-center justify-between py-1.5" aria-hidden="true">
      <span className="absolute inset-x-1 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/10" />
      {subjects.map((s, i) => {
        const kind = classify(s, status, planAhead, basket).kind;
        return (
          <motion.span
            key={s.id}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1 + i * 0.02, type: "spring", stiffness: 500, damping: 24 }}
            title={`${displayName(s.id, customNames)} · ${KIND_META[kind].label}`}
            className={`relative h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${KIND_META[kind].solid}`}
          />
        );
      })}
    </div>
  );
}
