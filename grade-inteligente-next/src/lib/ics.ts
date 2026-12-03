/**
 * Exporta a grade horária como calendário (.ics) para Google Agenda, Outlook ou o app
 * de calendário do celular. Cada encontro vira um evento semanal recorrente a partir
 * da data de início das aulas informada pelo aluno.
 */
import { SHIFTS, type Meeting } from "@/data/schedule";

const TZ = "America/Sao_Paulo";

function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Primeira data (AAAA-MM-DD) a partir de `start` que cai no dia da semana (1 = segunda). */
export function firstWeekday(start: string, day: number): Date {
  const [y, m, d] = start.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const offset = (day - date.getUTCDay() + 7) % 7;
  date.setUTCDate(date.getUTCDate() + offset);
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
  meetings: Meeting[];
}

export function buildIcs(entries: IcsEntry[], start: string, weeks = 18, now = new Date()): string {
  const dtstamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rumo//Grade horaria//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Aulas · Engenharia de Software",
    `X-WR-TIMEZONE:${TZ}`,
  ];
  for (const entry of entries) {
    for (const m of entry.meetings) {
      const slot = SHIFTS[m.shift].slots.find((s) => s.start === m.start);
      if (!slot) continue;
      const date = firstWeekday(start, m.day);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${entry.id}-${m.shift}-${m.day}-${m.start.replace(":", "")}@rumo`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;TZID=${TZ}:${stamp(date, slot.start)}`,
        `DTEND;TZID=${TZ}:${stamp(date, slot.end)}`,
        `RRULE:FREQ=WEEKLY;COUNT=${weeks}`,
        `SUMMARY:${escapeText(entry.name)}`,
        `DESCRIPTION:${escapeText(entry.detail)}`,
        "END:VEVENT"
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
