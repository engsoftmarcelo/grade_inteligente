"use client";

/**
 * Trilhas de carreira: cada card mostra o avanço do aluno naquela direção.
 * Tocar numa trilha foca o Mapa nela. Matérias de formação geral
 * (filosofia, cultura, optativas) ficam num grupo próprio — contam pro
 * diploma, mas não definem carreira.
 */
import { motion } from "framer-motion";
import { SUBJECTS, TRAIL_DEFS, sumHours } from "@/lib/curriculum";
import { TRAIL_EMOJI } from "@/lib/ui";
import type { TrailId } from "@/lib/types";
import { CourseCard } from "@/components/CourseCard";
import { toast } from "@/components/Toaster";
import { useGradeStore } from "@/store/useGradeStore";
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
        <h2 className="mb-1 text-lg font-bold tracking-tight">🧭 Pra onde você quer ir?</h2>
        <p className="mb-4 text-[13px] text-slate-400">
          Toque numa carreira pra ver no mapa as matérias que constroem ela. Cada barra é o quanto
          você já avançou nessa trilha.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {trailIds.map((id, index) => {
            const inTrail = SUBJECTS.filter((s) => s.trails.includes(id));
            const total = sumHours(inTrail.map((s) => s.id));
            const doneH = sumHours(
              inTrail.filter((s) => status[s.id] === "done").map((s) => s.id)
            );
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
                  toast(`Trilha ${TRAIL_DEFS[id].label} no mapa 🧭`);
                }}
                className="glass flex flex-col gap-3 rounded-3xl p-5 text-left"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="glass grid h-11 w-11 flex-none place-items-center rounded-2xl text-xl"
                  >
                    {TRAIL_EMOJI[id]}
                  </span>
                  <span>
                    <b className="block text-[15px] font-bold">{TRAIL_DEFS[id].label}</b>
                    <span className="text-xs font-medium text-slate-400">
                      {inTrail.length} matérias · ver no mapa ↗
                    </span>
                  </span>
                </div>
                <p className="text-[13px] leading-snug text-slate-400">
                  {TRAIL_DEFS[id].description}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.i
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: "spring", stiffness: 80, damping: 20, delay: 0.15 }}
                    className="bg-brand-gradient block h-full rounded-full"
                  />
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-400">
                  <span>
                    <span className="font-mono text-slate-100">{pct}%</span> concluído
                  </span>
                  <span className="font-mono">
                    {doneN}/{inTrail.length} feitas
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold tracking-tight">🎓 Formação geral</h2>
        <p className="mb-4 text-[13px] text-slate-400">
          Filosofia, cultura, cidadania e optativas: contam pro diploma, mas não definem carreira.{" "}
          <span className="font-mono">
            {generalDone}/{general.length}
          </span>{" "}
          feitas.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {general.map((s) => (
            <CourseCard key={s.id} subject={s} />
          ))}
        </div>
      </section>
    </div>
  );
}
