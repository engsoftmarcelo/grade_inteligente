// Turmas de 2027/1 (grades de horário do SGA, 06/12/2026), geradas por scripts/importar-horarios.py:
//   turmas.json         Engenharia de Software em Lourdes
//   outras-turmas.json  a mesma disciplina em outros cursos e campi
// Este arquivo traduz o JSON para o domínio e acrescenta o que está em oferta sem horário na grade.
import { TERM } from "@/data/calendar";
import otherClasses from "@/data/outras-turmas.json";
import ownClasses from "@/data/turmas.json";

export type Shift = "manha" | "noite";
/** 1 = segunda … 6 = sábado. */
export type Day = 1 | 2 | 3 | 4 | 5 | 6;

/** Um encontro semanal. */
export interface Lesson {
  day: Day;
  start: string;
  end: string;
}

export interface ClassGroup {
  subjectId: string;
  /** Código do SGA, ex.: "7561.1.02-2" (disciplina.turma.subturma-dígito). */
  code: string;
  shift: Shift;
  lessons: Lesson[];
}

export interface OtherClassGroup extends ClassGroup {
  course: string;
  campus: string;
}

interface RawClass {
  disciplina: string;
  codigo: string;
  turno: string;
  aulas: (string | number)[][];
}

const toGroup = (raw: RawClass): ClassGroup => ({
  subjectId: raw.disciplina,
  code: raw.codigo,
  shift: raw.turno as Shift,
  lessons: raw.aulas.map(([day, start, end]) => ({ day: day as Day, start: String(start), end: String(end) })),
});

export const CLASSES: ClassGroup[] = ownClasses.map(toGroup);

export const OTHER_CLASSES: OtherClassGroup[] = otherClasses.map((raw) => ({
  ...toGroup(raw),
  course: raw.curso,
  campus: raw.campus,
}));

/** Em oferta em 2027/1, mas sem horário na grade publicada. */
export const UNSCHEDULED: { subjectId: string; code: string; shift: Shift; mode: "ead" | "a-confirmar" }[] = [
  { subjectId: "introducao-a-pesquisa-em-informatica", code: "7576.1.00-0", shift: "noite", mode: "a-confirmar" },
  { subjectId: "metodologias-de-extensao-universitaria", code: "7579.1.00-5", shift: "manha", mode: "a-confirmar" },
  { subjectId: "c03-topicos-em-computacao-ii", code: "9449.1.01-8", shift: "noite", mode: "ead" },
  { subjectId: "c03-topicos-em-engenharia-de-software", code: "0964.1.01-4", shift: "noite", mode: "ead" },
  { subjectId: "c03-topicos-em-sistemas-de-software", code: "5699.1.01-5", shift: "noite", mode: "ead" },
];

export const SCHEDULE = {
  term: TERM.id,
  source: `Horários ${TERM.id} · Engenharia de Software · PUC Minas Lourdes`,
};

export const DAYS: { id: Day; label: string; short: string }[] = [
  { id: 1, label: "Segunda", short: "Seg" },
  { id: 2, label: "Terça", short: "Ter" },
  { id: 3, label: "Quarta", short: "Qua" },
  { id: 4, label: "Quinta", short: "Qui" },
  { id: 5, label: "Sexta", short: "Sex" },
  { id: 6, label: "Sábado", short: "Sáb" },
];

export interface Slot {
  start: string;
  end: string;
  /** Horário raro: só aparece na grade quando alguma aula cai nele. */
  rare?: boolean;
}

export const SHIFTS: Record<Shift, { label: string; glyph: string; hours: string; slots: Slot[] }> = {
  manha: {
    label: "Manhã",
    glyph: "☀",
    hours: "07:00–12:20",
    slots: [
      { start: "07:00", end: "08:40" },
      { start: "08:50", end: "10:30" },
      { start: "10:40", end: "12:20" },
    ],
  },
  noite: {
    label: "Noite",
    glyph: "☾",
    hours: "17:10–22:30",
    slots: [
      { start: "13:30", end: "15:10", rare: true },
      { start: "17:10", end: "18:50" },
      { start: "19:00", end: "20:40" },
      { start: "20:50", end: "22:30" },
    ],
  },
};

/** Duração de cada encontro em minutos (2 aulas de 50 min). */
export const SLOT_MINUTES = 100;
