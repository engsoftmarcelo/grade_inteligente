"use client";

/**
 * Rodapé de procedência: de onde vêm os dados e como avisar de um erro.
 * Fica no fim das telas para o aluno saber o quanto pode confiar no que vê.
 */
import { SCHEDULE } from "@/data/schedule";
import { useGrade } from "@/store/useGradeStore";

const ISSUES_URL = "https://github.com/engsoftmarcelo/grade_inteligente/issues/new";

export function DataFooter() {
  const grade = useGrade();
  const checked = grade.updatedAt.split("-").reverse().join("/");
  const lastPeriod = grade.periods[grade.periods.length - 1];
  return (
    <p className="pb-2 text-center text-[11.5px] leading-relaxed text-slate-500">
      {grade.label} conferido em {checked} ({grade.source.charAt(0).toLowerCase() + grade.source.slice(1)}) · horários de{" "}
      {SCHEDULE.term}
      {grade.officialRequisitesUntilPeriod < lastPeriod &&
        ` · requisitos oficiais até o ${grade.officialRequisitesUntilPeriod}º período`}{" "}
      ·{" "}
      <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="font-semibold text-blue-300 underline-offset-2 hover:underline">
        encontrou um erro?
      </a>
    </p>
  );
}
