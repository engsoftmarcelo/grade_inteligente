"use client";

/** plano.md: o planejador do próximo semestre, o resumo para a matrícula e os ritmos de carga. */
import { Layers3 } from "lucide-react";
import { PlanSummary } from "@/components/PlanSummary";
import { SemesterPlanner } from "@/components/SemesterPlanner";
import { loadsOf, useGrade } from "@/store/useGradeStore";

const HINTS: Record<string, string> = {
  Leve: "Menos horas por semestre: sobra tempo para estágio ou trabalho, mas a formatura atrasa.",
  Normal: "O ritmo da matriz oficial: os 8 períodos em 8 semestres.",
  Acelerado: "Mais horas por semestre para tirar atraso. A cadeia de pré-requisitos ainda limita o ritmo.",
};

export function PlanView() {
  const grade = useGrade();
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <SemesterPlanner />
      <aside className="space-y-4">
        <PlanSummary />
        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <Layers3 className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Ritmos de carga
          </h2>
          <div className="grid gap-2">
            {loadsOf(grade.id).map((load) => (
              <div key={load.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <b className="text-sm">
                  {load.label} · {load.note}
                </b>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{HINTS[load.label]}</p>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
