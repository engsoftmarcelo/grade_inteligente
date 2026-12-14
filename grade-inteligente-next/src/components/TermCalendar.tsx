"use client";

/**
 * Datas do semestre pelo calendário acadêmico, com o que está acontecendo agora
 * (prazo aberto) ou o próximo marco em destaque.
 */
import { CalendarDays } from "lucide-react";
import { TERM, daysBetween, isoDate, milestones, shortDate, type Milestone } from "@/data/calendar";
import { plural } from "@/lib/curriculum";
import { useGrade } from "@/store/useGradeStore";

/** "agora · faltam 22 dias", "em 59 dias", "hoje"… */
function timing(m: Milestone, today: string): string {
  const left = daysBetween(today, m.date);
  if (m.from && m.from <= today) {
    return left === 0 ? "termina hoje" : `aberta · ${left === 1 ? "falta" : "faltam"} ${plural(left, "dia", "dias")}`;
  }
  const until = daysBetween(today, m.from ?? m.date);
  return until === 0 ? "hoje" : `em ${plural(until, "dia", "dias")}`;
}

export function TermCalendar() {
  const { weeks } = useGrade();
  const today = isoDate(new Date());
  const all = milestones(weeks);
  const next = all.find((m) => m.date >= today);
  if (!next) return null;

  return (
    <section aria-labelledby="term-title" className="glass rounded-3xl p-5">
      <p className="code-comment">{"// calendário acadêmico"}</p>
      <h2 id="term-title" className="mb-3 mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight">
        <CalendarDays className="h-5 w-5 text-sky-300" aria-hidden="true" />
        Datas de {TERM.id}
      </h2>
      <ol className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {all.map((m) => {
          const past = m.date < today;
          const active = m.id === next.id;
          return (
            <li
              key={m.id}
              aria-current={active ? "date" : undefined}
              className={`rounded-2xl border p-3 ${
                active ? "col-span-2 border-sky-400/40 bg-sky-500/10 md:col-span-1" : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <b className={`block font-mono text-[13px] ${past ? "text-slate-500" : "text-slate-100"}`}>
                {m.from ? `${shortDate(m.from)} a ${shortDate(m.date)}` : shortDate(m.date)}
              </b>
              <span className={`block text-[12px] leading-snug ${past ? "text-slate-500" : "text-slate-400"}`}>
                {m.label}
              </span>
              <span className={`mt-1 block font-mono text-[11px] ${active ? "font-bold text-sky-300" : "text-slate-500"}`}>
                {past ? "encerrado" : timing(m, today)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
