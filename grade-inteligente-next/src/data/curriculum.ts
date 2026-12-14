// Os dois currículos ativos de Engenharia de Software da PUC Minas em Lourdes.
import { CURRICULUM_03 } from "@/data/curriculum-03";
import { CURRICULUM_04 } from "@/data/curriculum-04";
import type { Curriculum, CurriculumData, CurriculumId } from "@/lib/types";

export const COURSE = {
  name: "Engenharia de Software",
  school: "PUC Minas",
  campus: "Lourdes (Praça da Liberdade)",
};

function build(data: CurriculumData): Curriculum {
  const subjects = data.subjects.map((s) => ({ ...s, curriculum: data.id }));
  return { ...data, subjects, periods: [...new Set(subjects.map((s) => s.period))].sort((a, b) => a - b) };
}

export const CURRICULA: Record<CurriculumId, Curriculum> = {
  "04": build(CURRICULUM_04),
  "03": build(CURRICULUM_03),
};

/** Último período com turma própria do currículo 04 em 2027/1; do seguinte em diante vale o 03. */
export const LAST_PERIOD_OF_04 = 3;

export function curriculumForPeriod(period: number): CurriculumId {
  return period <= LAST_PERIOD_OF_04 ? "04" : "03";
}
