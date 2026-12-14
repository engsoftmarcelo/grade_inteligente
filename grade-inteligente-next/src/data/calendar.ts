// Calendário acadêmico de 2027/1 da PUC Minas (graduação presencial). Datas em AAAA-MM-DD.
export const TERM = {
  id: "2027/1",
  nextId: "2027/2",
  /** Solicitação do Plano de Estudo (matrícula de veteranos). */
  enrollment: { start: "2026-12-07", end: "2027-01-05" },
  classesStart: "2027-02-11",
  /** Último dia de aula conforme a duração do semestre em semanas. */
  classesEnd: { 18: "2027-06-30", 20: "2027-07-14" } as Record<18 | 20, string>,
  /** Último dia para trancar. */
  dropDeadline: "2027-03-20",
  nextEnrollment: { start: "2027-06-21", end: "2027-07-15" },
  /** Dias sem aula: Semana Santa, Tiradentes, Dia do Trabalho e Corpus Christi. */
  noClass: [
    "2027-03-22",
    "2027-03-23",
    "2027-03-24",
    "2027-03-25",
    "2027-03-26",
    "2027-03-27",
    "2027-04-21",
    "2027-05-01",
    "2027-05-27",
  ],
};

export interface Milestone {
  id: string;
  label: string;
  /** Dia em que acontece ou termina. */
  date: string;
  /** Início, quando é um período. */
  from?: string;
}

/** Datas do semestre em ordem de início, para um currículo de 18 ou 20 semanas. */
export function milestones(weeks: 18 | 20): Milestone[] {
  const list: Milestone[] = [
    { id: "enroll", label: "Matrícula de veteranos", from: TERM.enrollment.start, date: TERM.enrollment.end },
    { id: "start", label: "Início das aulas", date: TERM.classesStart },
    { id: "drop", label: "Último dia para trancar", date: TERM.dropDeadline },
    { id: "end", label: `Fim das aulas (${weeks} semanas)`, date: TERM.classesEnd[weeks] },
    {
      id: "next",
      label: `Matrícula para ${TERM.nextId}`,
      from: TERM.nextEnrollment.start,
      date: TERM.nextEnrollment.end,
    },
  ];
  return list.sort((a, b) => (a.from ?? a.date).localeCompare(b.from ?? b.date));
}

/** Data local em AAAA-MM-DD (por UTC, o dia viraria às 21h no Brasil). */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Dias corridos de `from` até `to` (negativo se `to` já passou). */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

/** "2027-02-11" vira "11/02". */
export function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}
