"use client";

/**
 * Resumo do plano para levar à matrícula: lista objetiva com período, carga e esforço,
 * totais do semestre e atalhos para copiar a lista e montar o horário.
 */
import { CalendarClock, ClipboardCopy, Printer } from "lucide-react";
import { SUBJECT_MAP, effortInfo, plural, sumHours, weeklyLessons } from "@/lib/curriculum";
import { toast } from "@/components/Toaster";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

const EFFORT_TEXT = { low: "text-emerald-300", mid: "text-amber-300", high: "text-rose-300" } as const;

export function PlanSummary() {
  const grade = useGrade();
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const setTab = useUiStore((s) => s.setTab);

  const rows = basket
    .map((id) => SUBJECT_MAP.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .sort((a, b) => a.period - b.period || a.name.localeCompare(b.name, "pt-BR"));
  const hours = sumHours(basket);
  const weekly = weeklyLessons(hours, grade.id);

  const copy = async () => {
    const lines = [
      "Plano do próximo semestre · Engenharia de Software (PUC Minas)",
      ...rows.map((s) => `- ${displayName(s.id, customNames)} (${s.period}º período, ${s.hours}h)`),
      `Total: ${plural(rows.length, "disciplina", "disciplinas")}, ${hours}h`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast("Lista copiada");
    } catch {
      toast("Não consegui copiar neste navegador");
    }
  };

  return (
    <section className="glass print-area rounded-3xl p-5">
      <p className="code-comment">{"// para levar à matrícula"}</p>
      <h2 className="mt-0.5 mb-3 text-lg font-bold tracking-tight">Resumo do semestre</h2>

      {rows.length === 0 ? (
        <p className="text-[13px] leading-relaxed text-slate-400">
          Nenhuma matéria no plano ainda. Use <b className="text-slate-200">Sugerir matérias</b> ou
          puxe as liberadas na grade.
        </p>
      ) : (
        <>
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10.5px] uppercase tracking-wider text-slate-500">
                <th className="pb-2 font-medium">Disciplina</th>
                <th className="pb-2 text-right font-medium">Per.</th>
                <th className="pb-2 text-right font-medium">Carga</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const effort = effortInfo(s);
                return (
                  <tr key={s.id} className="border-b border-white/[0.06] align-top">
                    <td className="py-2 pr-2">
                      <span className="font-semibold text-slate-100">{displayName(s.id, customNames)}</span>
                      <span className={`block font-mono text-[10.5px] ${EFFORT_TEXT[effort.tone]}`}>
                        {effort.label.toLowerCase()}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono text-slate-400">{s.period}º</td>
                    <td className="py-2 text-right font-mono text-slate-300">{s.hours}h</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-mono text-[12px]">
                <td className="pt-2 text-slate-400">
                  {plural(rows.length, "disciplina", "disciplinas")} · ~{weekly} aulas/sem.
                </td>
                <td />
                <td className="pt-2 text-right font-bold text-slate-100">{hours}h</td>
              </tr>
            </tfoot>
          </table>

          <div className="no-print mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={copy}
              className="glass inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-slate-200 transition-colors hover:bg-white/10"
            >
              <ClipboardCopy className="h-3.5 w-3.5" aria-hidden={true} /> Copiar lista
            </button>
            <button
              onClick={() => window.print()}
              className="glass inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden={true} /> Imprimir / PDF
            </button>
            <button
              onClick={() => setTab("horario")}
              className="bg-brand-gradient col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-white transition-[filter] hover:brightness-110"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden={true} /> Montar horário
            </button>
          </div>
        </>
      )}
    </section>
  );
}
