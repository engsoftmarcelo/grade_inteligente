/**
 * Rodapé de procedência: de onde vêm os dados e como avisar de um erro.
 * Fica no fim das telas para o aluno saber o quanto pode confiar no que vê.
 */
import { CURRICULUM } from "@/data/curriculum";
import { SCHEDULE } from "@/data/schedule";

const ISSUES_URL = "https://github.com/engsoftmarcelo/grade_inteligente/issues/new";

export function DataFooter() {
  const checked = CURRICULUM.updatedAt.split("-").reverse().join("/");
  return (
    <p className="pb-2 text-center text-[11.5px] leading-relaxed text-slate-500">
      Grade conferida no{" "}
      <a href={CURRICULUM.sourceUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-slate-300 hover:underline">
        site da PUC Minas
      </a>{" "}
      em {checked} · horários de {SCHEDULE.term} · requisitos oficiais até o{" "}
      {CURRICULUM.officialRequisitesUntilPeriod}º período ·{" "}
      <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="font-semibold text-blue-300 underline-offset-2 hover:underline">
        encontrou um erro?
      </a>
    </p>
  );
}
