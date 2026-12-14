import { describe, expect, it } from "vitest";
import { TERM, daysBetween, milestones } from "@/data/calendar";
import { EQUIVALENCES } from "@/data/equivalences";
import { CLASSES, OTHER_CLASSES, SHIFTS, UNSCHEDULED, type Shift } from "@/data/schedule";
import { CURRICULA, SUBJECT_MAP } from "@/lib/curriculum";
import { buildIcs, firstWeekday } from "@/lib/ics";
import {
  autoArrange,
  buildTimetable,
  describeMeetings,
  isOffered,
  otherSections,
  sectionOptions,
  visibleShifts,
} from "@/lib/timetable";
import type { CurriculumId } from "@/lib/types";

const periodIds = (curriculum: CurriculumId, period: number) =>
  CURRICULA[curriculum].subjects.filter((s) => s.period === period).map((s) => s.id);

const DAY = ["", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** Horários de cada opção de um turno, ex.: ["seg 08:50 · qua 10:40"]. */
const times = (id: string, shift: Shift) =>
  sectionOptions(id)
    .filter((o) => o.shift === shift)
    .map((o) => describeMeetings(o, (d) => DAY[d]));

describe("turmas de 2027/1", () => {
  it("só usa disciplinas existentes, do período em que cada currículo tem turma", () => {
    for (const c of CLASSES) {
      const subject = SUBJECT_MAP.get(c.subjectId);
      expect(subject, c.subjectId).toBeDefined();
      expect(subject!.curriculum, c.subjectId).toBe(subject!.period <= 3 ? "04" : "03");
    }
    for (const c of [...OTHER_CLASSES, ...UNSCHEDULED]) expect(SUBJECT_MAP.has(c.subjectId), c.subjectId).toBe(true);
  });

  it("toda aula de Lourdes cai num horário da grade", () => {
    for (const c of CLASSES) {
      for (const l of c.lessons) {
        const slot = SHIFTS[c.shift].slots.find((s) => s.start === l.start);
        expect(slot?.end, `${c.code} ${l.start}`).toBe(l.end);
      }
    }
  });

  it("confere com a grade oficial do SGA (06/12/2026)", () => {
    expect(times("programacao-modular", "manha")).toEqual([
      "seg 08:50 · qua 08:50 · qua 10:40",
      "seg 08:50 · ter 10:40 · qua 08:50",
    ]);
    expect(times("introducao-a-pesquisa-em-informatica", "manha")).toEqual(["qui 08:50"]);
    expect(times("metodologias-de-extensao-universitaria", "noite")).toEqual(["ter 17:10"]);
    expect(times("c03-redes-de-computadores", "manha")).toEqual(["seg 10:40 · qua 07:00"]);
    expect(times("c03-projeto-de-software", "noite")).toEqual(["qua 20:50 · sex 19:00"]);
    expect(times("c03-laboratorio-de-experimentacao-de-software", "noite")).toEqual(["sex 20:50", "sex 17:10"]);
    expect(times("c03-tcc-ii", "noite")).toEqual(["sáb 19:00", "sáb 13:30"]);
  });

  it("oferece o 1º ao 3º período do 04 e o 4º do 03 nos dois turnos", () => {
    for (const [curriculum, period] of [["04", 1], ["04", 2], ["04", 3], ["03", 4]] as const) {
      for (const id of periodIds(curriculum, period)) {
        if (id.includes("optativa")) continue;
        expect([...new Set(sectionOptions(id).map((o) => o.shift))].sort(), id).toEqual(["manha", "noite"]);
      }
    }
    expect(isOffered("projeto-de-software")).toBe(false);
  });

  it("oferece do 5º ao 8º do 03 só à noite, menos optativas e Tópicos I", () => {
    for (const period of [5, 6, 7, 8]) {
      for (const id of periodIds("03", period)) {
        const missing = id.includes("optativa") || id === "c03-topicos-em-computacao-i";
        expect(isOffered(id), id).toBe(!missing);
        for (const o of sectionOptions(id)) expect(o.shift, id).toBe("noite");
      }
    }
  });

  it("toda disciplina do 1º ao 3º período do 03 tem onde ser cursada", () => {
    for (const period of [1, 2, 3]) {
      for (const id of periodIds("03", period)) {
        const equivalence = EQUIVALENCES[id];
        expect(equivalence, id).toBeDefined();
        if (equivalence.subjectId) expect(SUBJECT_MAP.get(equivalence.subjectId)?.curriculum, id).toBe("04");
        const options = sectionOptions(id);
        expect(options.length, id).toBeGreaterThan(0);
        expect(options.every((o) => Boolean(o.external)), id).toBe(equivalence.subjectId === null);
      }
    }
  });

  it("agrupa subturmas com os mesmos horários", () => {
    const manha = sectionOptions("introducao-a-algoritmos").filter((o) => o.shift === "manha");
    expect(manha.map((o) => o.label)).toEqual(["Subturma 01 ou 03", "Subturma 02"]);
    expect(manha[0].code).toMatch(/^9213\.1\.00-\S \+ 9213\.1\.01-\S ou 9213\.1\.03-\S$/);
    const tcc = sectionOptions("c03-tcc-ii");
    expect(tcc.map((o) => o.label)).toEqual(["Subturma 01 a 09 ou 11 a 13", "Subturma 10"]);
  });

  it("as chaves de turma são únicas e passam na validação do perfil", () => {
    for (const id of SUBJECT_MAP.keys()) {
      const keys = [...sectionOptions(id), ...otherSections(id)].map((o) => o.key);
      for (const key of keys) expect(key).toMatch(/^(manha|noite):[\w-]*$/);
      const own = sectionOptions(id).map((o) => o.key);
      expect(new Set(own).size, id).toBe(own.length);
    }
  });
});

describe("montagem da grade", () => {
  it("a grade oficial de cada período não tem choques, em qualquer subturma", () => {
    const grids: [CurriculumId, number, Shift[]][] = [
      ["04", 1, ["manha", "noite"]],
      ["04", 2, ["manha", "noite"]],
      ["04", 3, ["manha", "noite"]],
      ["03", 4, ["manha", "noite"]],
      ["03", 5, ["noite"]],
      ["03", 6, ["noite"]],
      ["03", 7, ["noite"]],
      ["03", 8, ["noite"]],
    ];
    for (const [curriculum, period, shifts] of grids) {
      const ids = periodIds(curriculum, period);
      for (const shift of shifts) {
        for (const id of ids) {
          for (const option of sectionOptions(id).filter((o) => o.shift === shift)) {
            const t = buildTimetable(ids, shift, { [id]: option.key });
            expect(t.clashes, `${curriculum} ${shift} P${period} ${option.key} ${id}`).toEqual([]);
          }
        }
      }
    }
  });

  it("acusa choque entre períodos e resolve sozinho trocando de turma ou turno", () => {
    const ids = ["introducao-a-algoritmos", "calculo-i"];
    const clashing = buildTimetable(ids, "manha", {});
    expect(clashing.clashes.length).toBeGreaterThan(0);
    expect([...clashing.clashing].sort()).toEqual([...ids].sort());

    const fixed = autoArrange(ids, "manha");
    expect(buildTimetable(ids, "manha", fixed).clashes).toEqual([]);
  });

  it("uma turma que vale por duas disciplinas do 03 não choca consigo mesma nem conta em dobro", () => {
    const ids = ["c03-programacao-modular", "c03-laboratorio-de-programacao-modular"];
    const t = buildTimetable(ids, "noite", {});
    expect(t.clashes).toEqual([]);
    expect(t.weeklySlots).toBe(3);
  });

  it("disciplina de outro curso prefere Lourdes e o turno do aluno", () => {
    const t = buildTimetable(["c03-cultura-religiosa-fenomeno-religioso"], "manha", {});
    expect(t.placed[0].option.external?.campus).toBe("Lourdes");
    expect(t.placed[0].option.shift).toBe("manha");
  });

  it("separa o que não tem turma; sem horário publicado entra sem ocupar a grade", () => {
    const t = buildTimetable(["projeto-de-software", "c03-topicos-em-computacao-ii", "calculo-i"], "manha", {});
    expect(t.notOffered).toEqual(["projeto-de-software"]);
    expect(t.placed.map((p) => p.option.mode)).toEqual(["ead", undefined]);
    expect(visibleShifts(t, "manha")).toEqual(["manha"]);
  });
});

describe("calendário", () => {
  it("as datas do semestre estão em ordem de início", () => {
    for (const weeks of [18, 20] as const) {
      const list = milestones(weeks);
      const starts = list.map((m) => m.from ?? m.date);
      expect(starts).toEqual([...starts].sort());
      expect(list.find((m) => m.id === "end")!.date).toBe(weeks === 18 ? "2027-06-30" : "2027-07-14");
    }
    expect(daysBetween("2026-12-31", TERM.classesStart)).toBe(42);
  });
});

describe("exportação .ics", () => {
  const entry = {
    id: "x",
    name: "Cálculo I; turma, A",
    detail: "Manhã",
    until: "2027-06-30",
    meetings: [{ shift: "manha" as const, day: 5 as const, start: "08:50", end: "10:30", grid: "04-2" }],
  };

  it("acha o primeiro dia da semana a partir do início", () => {
    expect(firstWeekday("2027-02-11", 4).toISOString().slice(0, 10)).toBe("2027-02-11");
    expect(firstWeekday("2027-02-11", 1).toISOString().slice(0, 10)).toBe("2027-02-15");
  });

  it("repete até o fim das aulas e pula os dias sem aula", () => {
    const ics = buildIcs([entry], { start: "2027-02-11", noClass: TERM.noClass });
    expect(ics).toContain("DTSTART;TZID=America/Sao_Paulo:20270212T085000");
    expect(ics).toContain("DTEND;TZID=America/Sao_Paulo:20270212T103000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270701T025900Z");
    // Sexta-feira da Semana Santa.
    expect(ics).toContain("EXDATE;TZID=America/Sao_Paulo:20270326T085000");
    expect(ics).toContain("BEGIN:VTIMEZONE");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it("escapa o texto e respeita o limite de 75 bytes por linha", () => {
    const ics = buildIcs([{ ...entry, detail: "ção ".repeat(60) }], { start: "2027-02-11" });
    expect(ics).toContain("SUMMARY:Cálculo I\\; turma\\, A");
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length, line).toBeLessThanOrEqual(75);
    }
  });
});
