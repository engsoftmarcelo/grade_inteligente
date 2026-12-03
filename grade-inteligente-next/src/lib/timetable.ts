/**
 * Montagem da grade horária (sem React).
 *
 * Cada disciplina com horário vira um conjunto de "opções de turma": turno + subturma.
 * Subturmas que caem exatamente nos mesmos horários viram uma opção só ("Subturma 01 ou 03").
 * O aluno escolhe uma opção por disciplina; o app aponta choques e sabe arrumar sozinho.
 */
import { SCHEDULE, SHIFTS, type Day, type Meeting, type Shift } from "@/data/schedule";
import { SUBJECT_MAP } from "@/lib/curriculum";

export interface SectionOption {
  /** Chave estável salva no perfil: "manha:01-03", "noite:" (turma única)… */
  key: string;
  shift: Shift;
  /** Subturmas que esta opção representa (vazio = turma única). */
  turmas: string[];
  label: string;
  meetings: Meeting[];
}

export interface Clash {
  shift: Shift;
  day: Day;
  start: string;
  ids: [string, string];
}

export interface Timetable {
  placed: { id: string; option: SectionOption }[];
  /** Planejadas sem horário publicado em 2027/1 (4º período em diante). */
  notOffered: string[];
  /** Turmas concentradas: horário combinado com a secretaria. */
  concentrated: string[];
  clashes: Clash[];
  /** Ids envolvidos em algum choque. */
  clashing: Set<string>;
  /** Total de encontros semanais em sala. */
  weeklySlots: number;
}

const SHIFT_ORDER: Shift[] = ["manha", "noite"];

function turmaLabel(turmas: string[]): string {
  if (!turmas.length) return "Turma única";
  if (turmas.length === 1) return `Subturma ${turmas[0]}`;
  return `Subturma ${turmas.slice(0, -1).join(", ")} ou ${turmas[turmas.length - 1]}`;
}

const meetingKey = (m: Meeting) => `${m.shift}|${m.day}|${m.start}`;

const OPTIONS = new Map<string, SectionOption[]>();

function computeOptions(id: string): SectionOption[] {
  const out: SectionOption[] = [];
  for (const shift of SHIFT_ORDER) {
    const meetings = SCHEDULE.meetings.filter((m) => m.subjectId === id && m.shift === shift);
    if (!meetings.length) continue;
    const labels = [...new Set(meetings.flatMap((m) => m.turmas ?? []))].sort();
    if (!labels.length) {
      out.push({ key: `${shift}:`, shift, turmas: [], label: "Turma única", meetings });
      continue;
    }
    // Agrupa subturmas com exatamente os mesmos horários.
    const groups = new Map<string, { turmas: string[]; meetings: Meeting[] }>();
    for (const label of labels) {
      const own = meetings.filter((m) => !m.turmas || m.turmas.includes(label));
      const signature = own.map(meetingKey).sort().join(",");
      const group = groups.get(signature);
      if (group) group.turmas.push(label);
      else groups.set(signature, { turmas: [label], meetings: own });
    }
    for (const { turmas, meetings: own } of groups.values()) {
      out.push({ key: `${shift}:${turmas.join("-")}`, shift, turmas, label: turmaLabel(turmas), meetings: own });
    }
  }
  return out;
}

export function sectionOptions(id: string): SectionOption[] {
  let options = OPTIONS.get(id);
  if (!options) {
    options = computeOptions(id);
    OPTIONS.set(id, options);
  }
  return options;
}

export function isOffered(id: string): boolean {
  return sectionOptions(id).length > 0;
}

export function isConcentrated(id: string): boolean {
  return SCHEDULE.concentrated.includes(id);
}

/** Opção salva, se ainda existir; senão a primeira do turno preferido; senão qualquer uma. */
export function chosenOption(id: string, shift: Shift, sections: Record<string, string>): SectionOption | undefined {
  const options = sectionOptions(id);
  return (
    options.find((o) => o.key === sections[id]) ??
    options.find((o) => o.shift === shift) ??
    options[0]
  );
}

/**
 * Dois encontros chocam se caem no mesmo turno, dia e horário — exceto quando são do mesmo
 * período: aí estão na mesma célula da grade oficial, que a PUC montou para caberem juntos.
 */
function collide(a: Meeting, b: Meeting): boolean {
  if (a.shift !== b.shift || a.day !== b.day || a.start !== b.start) return false;
  const pa = SUBJECT_MAP.get(a.subjectId)?.period;
  const pb = SUBJECT_MAP.get(b.subjectId)?.period;
  return pa !== pb;
}

export function findClashes(placed: { id: string; option: SectionOption }[]): Clash[] {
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
  const concentrated: string[] = [];
  for (const id of ids) {
    if (isConcentrated(id)) {
      concentrated.push(id);
      continue;
    }
    const option = chosenOption(id, shift, sections);
    if (option) placed.push({ id, option });
    else notOffered.push(id);
  }
  const clashes = findClashes(placed);
  return {
    placed,
    notOffered,
    concentrated,
    clashes,
    clashing: new Set(clashes.flatMap((c) => c.ids)),
    weeklySlots: placed.reduce((sum, p) => sum + p.option.meetings.length, 0),
  };
}

/**
 * Escolhe uma turma por disciplina minimizando, nesta ordem: choques, aulas fora do turno
 * preferido e mudanças em relação ao que o aluno já tinha escolhido.
 * Busca exaustiva com poda (poucas disciplinas × poucas opções por disciplina).
 */
export function autoArrange(
  ids: string[],
  shift: Shift,
  current: Record<string, string> = {}
): Record<string, string> {
  const items = ids
    .filter((id) => !isConcentrated(id) && isOffered(id))
    .map((id) => ({ id, options: sectionOptions(id) }))
    .sort((a, b) => a.options.length - b.options.length);

  const cost = (option: SectionOption, id: string) =>
    (option.shift !== shift ? 10 : 0) + (current[id] && current[id] !== option.key ? 1 : 0);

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

/** Turnos que aparecem na grade: o preferido e qualquer outro usado por alguma escolha. */
export function visibleShifts(timetable: Timetable, shift: Shift): Shift[] {
  const used = new Set<Shift>([shift, ...timetable.placed.map((p) => p.option.shift)]);
  return SHIFT_ORDER.filter((s) => used.has(s));
}

export { SHIFTS };
