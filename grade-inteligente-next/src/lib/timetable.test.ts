import { describe, expect, it } from "vitest";
import { SCHEDULE } from "@/data/schedule";
import { SUBJECTS, SUBJECT_MAP } from "@/lib/curriculum";
import { autoArrange, buildTimetable, isOffered, sectionOptions } from "@/lib/timetable";

const periodIds = (period: number) =>
  SUBJECTS.filter((s) => s.period === period && !SCHEDULE.concentrated.includes(s.id)).map((s) => s.id);

describe("horários 2027/1", () => {
  it("só usa disciplinas existentes do 1º ao 3º período", () => {
    for (const m of SCHEDULE.meetings) {
      const subject = SUBJECT_MAP.get(m.subjectId);
      expect(subject, m.subjectId).toBeDefined();
      expect(subject!.period).toBeLessThanOrEqual(3);
    }
  });

  it("oferece toda disciplina do 1º ao 3º período nos dois turnos (menos as concentradas)", () => {
    for (const period of [1, 2, 3]) {
      for (const id of periodIds(period)) {
        const shifts = new Set(sectionOptions(id).map((o) => o.shift));
        expect([...shifts].sort(), id).toEqual(["manha", "noite"]);
      }
    }
    expect(isOffered("projeto-de-software")).toBe(false);
  });

  it("agrupa subturmas com os mesmos horários", () => {
    const manha = sectionOptions("introducao-a-algoritmos").filter((o) => o.shift === "manha");
    expect(manha.map((o) => o.label)).toEqual(["Subturma 01 ou 03", "Subturma 02"]);
    const noite = sectionOptions("introducao-a-algoritmos").filter((o) => o.shift === "noite");
    expect(noite).toHaveLength(3);
    const ti = sectionOptions("trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web");
    expect(ti.filter((o) => o.shift === "manha").map((o) => o.label)).toEqual(["Subturma 01, 02 ou 03"]);
  });

  it("a grade oficial de cada período não tem choques, em qualquer subturma", () => {
    for (const shift of ["manha", "noite"] as const) {
      for (const period of [1, 2, 3]) {
        const ids = periodIds(period);
        // Testa cada opção de cada disciplina contra as escolhas padrão das outras.
        for (const id of ids) {
          for (const option of sectionOptions(id).filter((o) => o.shift === shift)) {
            const t = buildTimetable(ids, shift, { [id]: option.key });
            expect(t.clashes, `${shift} P${period} ${option.key} ${id}`).toEqual([]);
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

  it("separa disciplinas sem horário e turmas concentradas", () => {
    const t = buildTimetable(["projeto-de-software", "metodologias-de-extensao-universitaria", "calculo-i"], "noite", {});
    expect(t.notOffered).toEqual(["projeto-de-software"]);
    expect(t.concentrated).toEqual(["metodologias-de-extensao-universitaria"]);
    expect(t.placed.map((p) => p.option.shift)).toEqual(["noite"]);
  });
});

describe("exportação .ics", () => {
  it("gera um evento semanal por encontro, começando no dia certo", async () => {
    const { buildIcs, firstWeekday } = await import("@/lib/ics");
    // 2027-02-08 é segunda; quarta (3) cai em 10/02.
    expect(firstWeekday("2027-02-08", 3).toISOString().slice(0, 10)).toBe("2027-02-10");
    expect(firstWeekday("2027-02-10", 1).toISOString().slice(0, 10)).toBe("2027-02-15");
    const ics = buildIcs(
      [
        {
          id: "x",
          name: "Cálculo I, turma",
          detail: "Manhã",
          meetings: [{ subjectId: "calculo-i", shift: "manha", day: 5, start: "08:50" }],
        },
      ],
      "2027-02-08"
    );
    expect(ics).toContain("DTSTART;TZID=America/Sao_Paulo:20270212T085000");
    expect(ics).toContain("DTEND;TZID=America/Sao_Paulo:20270212T103000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=18");
    expect(ics).toContain("SUMMARY:Cálculo I\\, turma");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});
