// Horários 2027/1 — Engenharia de Software, PUC Minas Lourdes (PDFs de horário manhã e noite).
// Só o 1º, 2º e 3º períodos têm turma em 2027/1 (currículo novo).
// Convenção: `turmas` ausente = aula da turma inteira; com valor = só essas subturmas.
// Aulas da mesma grade oficial (mesmo período) na mesma célula dividem o horário de propósito
// (ex.: práticas de Algoritmos e Interfaces Web da mesma subturma) e não contam como conflito.

export type Shift = "manha" | "noite";
/** 1 = segunda … 5 = sexta (sem aulas aos sábados). */
export type Day = 1 | 2 | 3 | 4 | 5;

export interface Meeting {
  subjectId: string;
  shift: Shift;
  day: Day;
  /** Início do horário ("07:00", "19:00"…). */
  start: string;
  turmas?: string[];
}

export const DAYS: { id: Day; label: string; short: string }[] = [
  { id: 1, label: "Segunda", short: "Seg" },
  { id: 2, label: "Terça", short: "Ter" },
  { id: 3, label: "Quarta", short: "Qua" },
  { id: 4, label: "Quinta", short: "Qui" },
  { id: 5, label: "Sexta", short: "Sex" },
];

export const SHIFTS: Record<Shift, { label: string; glyph: string; slots: { start: string; end: string }[] }> = {
  manha: {
    label: "Manhã",
    glyph: "☀",
    slots: [
      { start: "07:00", end: "08:40" },
      { start: "08:50", end: "10:30" },
      { start: "10:40", end: "12:20" },
    ],
  },
  noite: {
    label: "Noite",
    glyph: "☾",
    slots: [
      { start: "17:10", end: "18:50" },
      { start: "19:00", end: "20:40" },
      { start: "20:50", end: "22:30" },
    ],
  },
};

/** Duração de cada horário em minutos (2 aulas de 50 min). */
export const SLOT_MINUTES = 100;

// Atalhos de id para manter a transcrição legível.
const IA = "introducao-a-algoritmos";
const DIW = "desenvolvimento-de-interfaces-web";
const TIW = "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web";
const FES = "fundamentos-de-engenharia-de-software";
const COMP = "computabilidade";
const IC = "introducao-a-computacao";
const FIL = "filosofia-logica-e-pensamento-critico";
const IHC = "interacao-humano-computador";
const PM = "programacao-modular";
const AC = "arquitetura-de-computadores";
const CALC1 = "calculo-i";
const DIAW = "desenvolvimento-de-aplicacoes-integradas";
const TIDCU = "trabalho-interdisciplinar-desenvolvimento-centrado-no-usuario";
const FSO = "fundamentos-de-sistemas-operacionais";
const CALC2 = "calculo-ii";
const ED = "estruturas-de-dados";
const ERS = "engenharia-de-requisitos-de-software";
const BD = "banco-de-dados";
const TIS = "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-para-sustentabilidade";

type Row = [subjectId: string, day: Day, start: string, turmas?: string[]];
const rows = (shift: Shift, list: Row[]): Meeting[] =>
  list.map(([subjectId, day, start, turmas]) => ({ subjectId, shift, day, start, ...(turmas ? { turmas } : {}) }));

export const SCHEDULE = {
  term: "2027/1",
  source: "Horários 2027/1 · Engenharia de Software · PUC Minas Lourdes",
  /** Turmas concentradas: o horário é combinado com a secretaria. */
  concentrated: ["introducao-a-pesquisa-em-informatica", "metodologias-de-extensao-universitaria"],
  meetings: [
    // ---------------- manhã ----------------
    ...rows("manha", [
      // 1º período
      [DIW, 3, "07:00", ["01", "03"]],
      [IA, 1, "08:50", ["01", "03"]],
      [DIW, 2, "08:50", ["02"]],
      [IA, 2, "08:50", ["02"]],
      [TIW, 3, "08:50", ["01", "02", "03"]],
      [FES, 4, "08:50"],
      [FES, 5, "08:50"],
      [IA, 1, "10:40"],
      [COMP, 2, "10:40"],
      [IA, 3, "10:40"],
      [IC, 4, "10:40"],
      [FIL, 5, "10:40"],
      // 2º período
      [IHC, 2, "07:00"],
      [IHC, 4, "07:00"],
      [PM, 1, "08:50"],
      [AC, 2, "08:50"],
      [PM, 3, "08:50"],
      [CALC1, 5, "08:50"],
      [CALC1, 1, "10:40"],
      [DIAW, 3, "10:40", ["01"]],
      [PM, 3, "10:40", ["01"]],
      [DIAW, 4, "10:40", ["02"]],
      [PM, 4, "10:40", ["02"]],
      [TIDCU, 5, "10:40", ["01", "02"]],
      // 3º período
      [FSO, 1, "07:00"],
      [CALC2, 2, "07:00"],
      [CALC2, 5, "07:00"],
      [ED, 1, "08:50"],
      [FSO, 2, "08:50"],
      [ED, 3, "08:50"],
      [ERS, 4, "08:50"],
      [BD, 5, "08:50"],
      [ERS, 1, "10:40"],
      [ED, 3, "10:40", ["01"]],
      [TIS, 4, "10:40", ["01", "02"]],
      [ED, 5, "10:40", ["02"]],
    ]),
    // ---------------- noite ----------------
    ...rows("noite", [
      // 1º período
      [DIW, 3, "17:10", ["03"]],
      [IA, 3, "17:10", ["03"]],
      [DIW, 4, "17:10", ["02"]],
      [IA, 4, "17:10", ["02"]],
      [IA, 1, "19:00"],
      [IC, 2, "19:00"],
      [FES, 3, "19:00"],
      [TIW, 4, "19:00", ["01", "02", "03"]],
      [FES, 5, "19:00"],
      [COMP, 1, "20:50"],
      [DIW, 2, "20:50", ["01"]],
      [IA, 2, "20:50", ["01"]],
      [IA, 3, "20:50"],
      [FIL, 4, "20:50"],
      // 2º período
      [TIDCU, 1, "17:10"],
      [PM, 1, "19:00"],
      [IHC, 2, "19:00"],
      [PM, 3, "19:00"],
      [IHC, 4, "19:00"],
      [DIAW, 1, "20:50"],
      [PM, 1, "20:50"],
      [CALC1, 2, "20:50"],
      [AC, 4, "20:50"],
      [CALC1, 5, "20:50"],
      // 3º período
      [ED, 1, "17:10", ["02"]],
      [TIS, 3, "17:10", ["01", "02"]],
      [ED, 1, "19:00"],
      [FSO, 2, "19:00"],
      [ED, 3, "19:00"],
      [BD, 4, "19:00"],
      [CALC2, 5, "19:00"],
      [ED, 1, "20:50", ["01"]],
      [CALC2, 2, "20:50"],
      [ERS, 3, "20:50"],
      [FSO, 4, "20:50"],
      [ERS, 5, "20:50"],
    ]),
  ] satisfies Meeting[],
};
