"use client";

/** Escolha do currículo (04 ou 03), usada no Perfil. Cada um guarda o próprio progresso. */
import { CURRICULA } from "@/lib/curriculum";
import { toast } from "@/components/Toaster";
import type { CurriculumId } from "@/lib/types";
import { useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

const IDS: CurriculumId[] = ["04", "03"];

export function CurriculumPicker() {
  const current = useGradeStore((s) => s.curriculum);
  const setCurriculum = useGradeStore((s) => s.setCurriculum);
  const clearFocus = useUiStore((s) => s.clearFocus);

  const change = (id: CurriculumId) => {
    const result = setCurriculum(id);
    if (result === "same") return;
    // Foco de cadeia aponta para uma disciplina do outro currículo.
    clearFocus();
    toast(
      result === "seeded"
        ? `${CURRICULA[id].label}: marquei os períodos que você já passou. Confira na grade.`
        : `Agora no ${CURRICULA[id].label.toLowerCase()}`
    );
  };

  return (
    <div role="radiogroup" aria-label="Currículo" className="grid gap-2 sm:grid-cols-2">
      {IDS.map((id) => {
        const { label, audience, weeks, totalHours } = CURRICULA[id];
        return (
          <button
            key={id}
            role="radio"
            aria-checked={current === id}
            onClick={() => change(id)}
            className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
              current === id ? "border-blue-400/60 bg-blue-500/15" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
            }`}
          >
            <b className="block text-sm text-slate-100">{label}</b>
            <span className="block text-[12.5px] text-slate-400">{audience}</span>
            <span className="mt-1 block font-mono text-[11px] text-slate-500">
              {weeks} semanas · {totalHours.toLocaleString("pt-BR")}h
            </span>
          </button>
        );
      })}
    </div>
  );
}
