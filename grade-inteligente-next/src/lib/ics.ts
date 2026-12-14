/**
 * Exporta a grade horária como calendário (.ics) para Google Agenda, Outlook ou o app
 * de calendário do celular. Cada encontro vira um evento semanal, do início ao fim das
 * aulas, pulando os feriados e recessos do calendário acadêmico.
 */
import { SHIFTS } from "@/data/schedule";
import type { Meeting } from "@/lib/timetable";

const TZ = "America/Sao_Paulo";

function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Linhas do .ics têm no máximo 75 bytes; a continuação começa com espaço. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 74) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  return [...parts, current].join("\r\n ");
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Primeira data (AAAA-MM-DD) a partir de `start` que cai no dia da semana (1 = segunda). */
export function firstWeekday(start: string, day: number): Date {
  const date = new Date(`${start}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + ((day - date.getUTCDay() + 7) % 7));
  return date;
}

function stamp(date: Date, time: string): string {
  const [h, min] = time.split(":");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${h}${min}00`;
}

export interface IcsEntry {
  id: string;
  name: string;
  detail: string;
  /** Último dia de aula (AAAA-MM-DD). */
  until: string;
  meetings: Meeting[];
}

export interface IcsOptions {
  /** Primeiro dia de aula (AAAA-MM-DD). */
  start: string;
  /** Dias sem aula (AAAA-MM-DD). */
  noClass?: string[];
  now?: Date;
}

export function buildIcs(entries: IcsEntry[], { start, noClass = [], now = new Date() }: IcsOptions): string {
  const dtstamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rumo//Grade horaria//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Aulas · Engenharia de Software",
    `X-WR-TIMEZONE:${TZ}`,
    // O Brasil não tem horário de verão desde 2019: um único deslocamento basta.
    "BEGIN:VTIMEZONE",
    `TZID:${TZ}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const entry of entries) {
    for (const m of entry.meetings) {
      const slot = SHIFTS[m.shift].slots.find((s) => s.start === m.start);
      const last = new Date(`${entry.until}T00:00:00Z`);
      // A primeira aula não pode cair num dia sem aula: ela define o evento inteiro.
      const first = firstWeekday(start, m.day);
      while (noClass.includes(first.toISOString().slice(0, 10))) first.setUTCDate(first.getUTCDate() + 7);
      if (!slot || first > last) continue;
      const skipped = noClass
        .map((iso) => new Date(`${iso}T00:00:00Z`))
        .filter((date) => date.getUTCDay() === m.day && date > first && date <= last);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${entry.id}-${m.shift}-${m.day}-${m.start.replace(":", "")}@rumo`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;TZID=${TZ}:${stamp(first, slot.start)}`,
        `DTEND;TZID=${TZ}:${stamp(first, slot.end)}`,
        // UNTIL é em UTC: 23:59 do último dia no Brasil = 02:59 do dia seguinte.
        `RRULE:FREQ=WEEKLY;UNTIL=${stamp(new Date(last.getTime() + 86_400_000), "02:59")}Z`,
        ...(skipped.length ? [`EXDATE;TZID=${TZ}:${skipped.map((d) => stamp(d, slot.start)).join(",")}`] : []),
        `SUMMARY:${escapeText(entry.name)}`,
        `DESCRIPTION:${escapeText(entry.detail)}`,
        "END:VEVENT"
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
