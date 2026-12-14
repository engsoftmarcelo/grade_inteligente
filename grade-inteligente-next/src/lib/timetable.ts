/**
 * Montagem da grade horária (sem React).
 *
 * Cada disciplina em oferta vira um conjunto de "opções de turma": turno + subturma.
 * Subturmas que caem exatamente nos mesmos horários viram uma opção só ("Subturma 01 ou 03").
 * O aluno escolhe uma opção por disciplina; o app aponta choques e sabe arrumar sozinho.
 *
 * De onde vêm as opções, nesta ordem:
 *   1. turma própria de Engenharia de Software em Lourdes;
 *   2. turma da disciplina equivalente do currículo 04 (para o 1º ao 3º período do currículo 03);
 *   3. turma da mesma disciplina em outro curso ou campus.
 */
import { EQUIVALENCES } from "@/data/equivalences";
import {
  CLASSES,
  OTHER_CLASSES,
  SHIFTS,
  UNSCHEDULED,
  type ClassGroup,
  type Day,
  type Lesson,
  type OtherClassGroup,
  type Shift,
} from "@/data/schedule";
import { SUBJECT_MAP } from "@/lib/curriculum";
import type { CurriculumId } from "@/lib/types";

export interface Meeting extends Lesson {
  shift: Shift;
  /** Grade oficial de onde a aula vem (currículo + período, ou o código da turma de outro curso). */
  grid: string;
}

export interface SectionOption {
  /** Chave estável salva no perfil: "manha:01-03", "noite:" (turma única), "noite:ext-6313-00"… */
  key: string;
  shift: Shift;
  /** Subturmas que esta opção representa (vazio = turma única). */
  turmas: string[];
  label: string;
  /** Versão curta para botões e para a grade. */
  short: string;
  /** Código do SGA para usar na matrícula. */
  code: string;
  meetings: Meeting[];
  /** Currículo da turma: define quantas semanas ela dura. */
  curriculum: CurriculumId;
  /** Em oferta, mas sem horário na grade publicada. */
  mode?: "ead" | "a-confirmar";
  /** Curso e campus, quando a turma não é de Engenharia de Software em Lourdes. */
  external?: { course: string; campus: string };
}

export interface Clash {
  shift: Shift;
  day: Day;
  start: string;
  ids: [string, string];
}

export interface Timetable {
  /** Planejadas com turma (as sem horário publicado entram com `meetings` vazio). */
  placed: { id: string; option: SectionOption }[];
  /** Planejadas sem nenhuma turma conhecida no semestre. */
  notOffered: string[];
  clashes: Clash[];
  /** Ids envolvidos em algum choque. */
  clashing: Set<string>;
  /** Encontros semanais em sala (aulas que dividem o mesmo horário contam uma vez). */
  weeklySlots: number;
}

const SHIFT_ORDER: Shift[] = ["manha", "noite"];

/** ["01","02","03","05"] vira ["01 a 03", "05"]. */
function ranges(turmas: string[]): string[] {
  const out: string[][] = [];
  for (const turma of turmas) {
    const last = out[out.length - 1];
    if (last && Number(turma) === Number(last[last.length - 1]) + 1) last.push(turma);
    else out.push([turma]);
  }
  return out.flatMap((r) => (r.length > 2 ? [`${r[0]} a ${r[r.length - 1]}`] : r));
}

function turmaLabel(turmas: string[]): string {
  if (!turmas.length) return "Turma única";
  const parts = turmas.length > 3 ? ranges(turmas) : turmas;
  if (parts.length === 1) return `Subturma ${parts[0]}`;
  return `Subturma ${parts.slice(0, -1).join(", ")} ou ${parts[parts.length - 1]}`;
}

function turmaShort(turmas: string[]): string {
  if (!turmas.length) return "única";
  return `sub ${turmas.length > 3 ? ranges(turmas).join(", ") : turmas.join("/")}`;
}

/** "7561.1.02-2" -> base "7561.1", subturma "02" ("00" = turma inteira). */
const baseOf = (code: string) => code.slice(0, 6);
const turmaOf = (code: string) => code.slice(7, 9);

const meetingKey = (m: Lesson & { shift: Shift }) => `${m.shift}|${m.day}|${m.start}`;

function classOptions(groups: ClassGroup[], subjectId: string): SectionOption[] {
  const subject = SUBJECT_MAP.get(subjectId)!;
  const grid = `${subject.curriculum}-${subject.period}`;
  const out: SectionOption[] = [];
  for (const shift of SHIFT_ORDER) {
    const inShift = groups.filter((g) => g.shift === shift);
    if (!inShift.length) continue;
    const meetingsOf = (g: ClassGroup): Meeting[] => g.lessons.map((l) => ({ ...l, shift, grid }));
    const whole = inShift.filter((g) => turmaOf(g.code) === "00");
    const subs = inShift.filter((g) => turmaOf(g.code) !== "00");
    if (subs.length <= 1) {
      out.push({
        key: `${shift}:`,
        shift,
        turmas: [],
        label: turmaLabel([]),
        short: turmaShort([]),
        code: inShift.map((g) => g.code).join(" + "),
        meetings: inShift.flatMap(meetingsOf),
        curriculum: subject.curriculum,
      });
      continue;
    }
    // Agrupa subturmas com exatamente os mesmos horários.
    const signatures = new Map<string, ClassGroup[]>();
    for (const sub of subs) {
      const signature = meetingsOf(sub).map(meetingKey).sort().join(",");
      signatures.set(signature, [...(signatures.get(signature) ?? []), sub]);
    }
    for (const same of signatures.values()) {
      const turmas = same.map((g) => turmaOf(g.code)).sort();
      const subCode =
        same.length > 3 ? `${baseOf(same[0].code)} (${ranges(turmas).join(", ")})` : same.map((g) => g.code).join(" ou ");
      out.push({
        key: `${shift}:${turmas.join("-")}`,
        shift,
        turmas,
        label: turmaLabel(turmas),
        short: turmaShort(turmas),
        code: [...whole.map((g) => g.code), subCode].join(" + "),
        meetings: [...whole, same[0]].flatMap(meetingsOf),
        curriculum: subject.curriculum,
      });
    }
  }
  return out;
}

function unscheduledOptions(subjectId: string): SectionOption[] {
  return UNSCHEDULED.filter((u) => u.subjectId === subjectId).map(({ code, shift, mode }) => ({
    key: `${shift}:${mode}`,
    shift,
    turmas: [],
    label: mode === "ead" ? "EAD, sem horário fixo" : "Horário a confirmar com a secretaria",
    short: mode === "ead" ? "EAD" : "a confirmar",
    code,
    meetings: [],
    curriculum: SUBJECT_MAP.get(subjectId)!.curriculum,
    mode,
  }));
}

function ownOptions(subjectId: string): SectionOption[] {
  return [
    ...classOptions(CLASSES.filter((c) => c.subjectId === subjectId), subjectId),
    ...unscheduledOptions(subjectId),
  ];
}

function externalOption(group: OtherClassGroup): SectionOption {
  const id = `${group.code.slice(0, 4)}-${turmaOf(group.code)}`;
  return {
    key: `${group.shift}:ext-${id}`,
    shift: group.shift,
    turmas: [],
    label: `${group.course} · ${group.campus}`,
    short: `${group.course} · ${group.campus}`,
    code: group.code,
    meetings: group.lessons.map((l) => ({ ...l, shift: group.shift, grid: `ext-${id}` })),
    curriculum: SUBJECT_MAP.get(group.subjectId)!.curriculum,
    external: { course: group.course, campus: group.campus },
  };
}

const OTHERS = new Map<string, SectionOption[]>();

/** Turmas da mesma disciplina (ou da equivalente) em outros cursos e campi; Lourdes primeiro. */
export function otherSections(id: string): SectionOption[] {
  let options = OTHERS.get(id);
  if (!options) {
    const ids = [id, EQUIVALENCES[id]?.subjectId];
    options = OTHER_CLASSES.filter((c) => ids.includes(c.subjectId))
      .map(externalOption)
      .sort((a, b) => Number(b.external!.campus === "Lourdes") - Number(a.external!.campus === "Lourdes"));
    OTHERS.set(id, options);
  }
  return options;
}

const OPTIONS = new Map<string, SectionOption[]>();

export function sectionOptions(id: string): SectionOption[] {
  let options = OPTIONS.get(id);
  if (!options) {
    options = SUBJECT_MAP.has(id) ? ownOptions(id) : [];
    const equivalent = EQUIVALENCES[id]?.subjectId;
    if (!options.length && equivalent) options = ownOptions(equivalent);
    if (!options.length) options = otherSections(id);
    OPTIONS.set(id, options);
  }
  return options;
}

export function isOffered(id: string): boolean {
  return sectionOptions(id).length > 0;
}

/** Quanto uma opção se afasta do que o aluno prefere (0 = turno certo, em Lourdes, com horário). */
function optionCost(option: SectionOption, shift: Shift): number {
  return (
    (option.mode !== "ead" && option.shift !== shift ? 10 : 0) +
    (option.external && option.external.campus !== "Lourdes" ? 20 : 0) +
    (option.mode === "a-confirmar" ? 1 : 0)
  );
}

/** Opção salva, se ainda existir; senão a que melhor atende ao turno preferido. */
export function chosenOption(id: string, shift: Shift, sections: Record<string, string>): SectionOption | undefined {
  const options = sectionOptions(id);
  const saved = options.find((o) => o.key === sections[id]);
  if (saved || !options.length) return saved;
  return options.reduce((best, o) => (optionCost(o, shift) < optionCost(best, shift) ? o : best));
}

/**
 * Dois encontros chocam se caem no mesmo turno, dia e horário, exceto quando são da mesma
 * grade oficial: a PUC montou as aulas daquele período para caberem juntas.
 */
function collide(a: Meeting, b: Meeting): boolean {
  return a.shift === b.shift && a.day === b.day && a.start === b.start && a.grid !== b.grid;
}

export function findClashes(placed: Timetable["placed"]): Clash[] {
  const clashes: Clash[] = [];
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      for (const a of placed[i].option.meetings) {
        for (const b of placed[j].option.meetings) {
          if (collide(a, b)) {
            clashes.push({ shift: a.shift, day: a.day, start: a.start, ids: [placed[i].id, placed[j].id] });
          }
        }
      }
    }
  }
  return clashes;
}

export function buildTimetable(ids: string[], shift: Shift, sections: Record<string, string>): Timetable {
  const placed: Timetable["placed"] = [];
  const notOffered: string[] = [];
  for (const id of ids) {
    const option = chosenOption(id, shift, sections);
    if (option) placed.push({ id, option });
    else notOffered.push(id);
  }
  const clashes = findClashes(placed);
  return {
    placed,
    notOffered,
    clashes,
    clashing: new Set(clashes.flatMap((c) => c.ids)),
    weeklySlots: new Set(placed.flatMap((p) => p.option.meetings.map(meetingKey))).size,
  };
}

/**
 * Escolhe uma turma por disciplina minimizando, nesta ordem: choques, aulas em outro campus
 * ou fora do turno preferido e mudanças em relação ao que o aluno já tinha escolhido.
 * Busca exaustiva com poda (poucas disciplinas × poucas opções por disciplina).
 */
export function autoArrange(
  ids: string[],
  shift: Shift,
  current: Record<string, string> = {}
): Record<string, string> {
  const items = ids
    .filter(isOffered)
    .map((id) => ({ id, options: sectionOptions(id) }))
    .sort((a, b) => a.options.length - b.options.length);

  const cost = (option: SectionOption, id: string) =>
    optionCost(option, shift) + (current[id] && current[id] !== option.key ? 1 : 0);

  let best: SectionOption[] = [];
  let bestScore = Infinity;
  const picked: SectionOption[] = [];
  let budget = 200_000;

  const walk = (index: number, score: number) => {
    if (score >= bestScore || budget-- <= 0) return;
    if (index === items.length) {
      best = [...picked];
      bestScore = score;
      return;
    }
    const { id, options } = items[index];
    const ranked = [...options].sort((a, b) => cost(a, id) - cost(b, id));
    for (const option of ranked) {
      let clashes = 0;
      for (const prev of picked) {
        for (const a of option.meetings) for (const b of prev.meetings) if (collide(a, b)) clashes++;
      }
      picked.push(option);
      walk(index + 1, score + clashes * 1000 + cost(option, id));
      picked.pop();
    }
  };
  walk(0, 0);

  const next = { ...current };
  items.forEach(({ id }, i) => {
    if (best[i]) next[id] = best[i].key;
  });
  return next;
}

/** Turnos que aparecem na grade: o preferido e qualquer outro em que haja aula. */
export function visibleShifts(timetable: Timetable, shift: Shift): Shift[] {
  const used = new Set<Shift>([shift, ...timetable.placed.flatMap((p) => p.option.meetings.map((m) => m.shift))]);
  return SHIFT_ORDER.filter((s) => used.has(s));
}

/** "Ter 08:50 · Qui 10:40", em ordem. */
export function describeMeetings(option: SectionOption, dayName: (day: Day) => string): string {
  return [...option.meetings]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map((m) => `${dayName(m.day)} ${m.start}`)
    .join(" · ");
}

export { SHIFTS };
