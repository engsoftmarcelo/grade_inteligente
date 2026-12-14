"use client";

/**
 * horario.ics — monta a grade horária do semestre a partir do plano.
 * Cada matéria do plano ganha uma turma (turno + subturma); a grade semanal mostra
 * onde cada aula cai e aponta choques, que podem ser resolvidos com um clique.
 */
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CalendarArrowDown, CircleHelp, Plus, Printer, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import { DAYS, SCHEDULE, SHIFTS, SLOT_MINUTES, type Shift } from "@/data/schedule";
import { TERM, shortDate } from "@/data/calendar";
import { CURRICULA, canEnroll, classify, plural } from "@/lib/curriculum";
import {
  autoArrange,
  buildTimetable,
  describeMeetings,
  isOffered,
  sectionOptions,
  visibleShifts,
  type SectionOption,
} from "@/lib/timetable";
import { buildIcs } from "@/lib/ics";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "@/components/Toaster";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

/** Cores por matéria (classes completas para o Tailwind enxergar). */
const TONES = [
  { block: "border-blue-400/40 bg-blue-500/15 text-blue-100", dot: "bg-blue-400" },
  { block: "border-teal-400/40 bg-teal-500/15 text-teal-100", dot: "bg-teal-400" },
  { block: "border-purple-400/40 bg-purple-500/15 text-purple-100", dot: "bg-purple-400" },
  { block: "border-amber-400/40 bg-amber-500/15 text-amber-100", dot: "bg-amber-400" },
  { block: "border-emerald-400/40 bg-emerald-500/15 text-emerald-100", dot: "bg-emerald-400" },
  { block: "border-sky-400/40 bg-sky-500/15 text-sky-100", dot: "bg-sky-400" },
  { block: "border-pink-400/40 bg-pink-500/15 text-pink-100", dot: "bg-pink-400" },
  { block: "border-indigo-400/40 bg-indigo-500/15 text-indigo-100", dot: "bg-indigo-400" },
];

/** Acima disso, escolher a turma numa lista é mais fácil do que em botões. */
const MAX_CHIPS = 6;

const dayName = (day: number) => DAYS[day - 1].short;

const optionName = (o: SectionOption) => (o.mode === "ead" ? o.short : `${SHIFTS[o.shift].glyph} ${o.short}`);

export function TimetableView() {
  const grade = useGrade();
  const basket = useGradeStore((s) => s.basket);
  const status = useGradeStore((s) => s.status);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const shift = useGradeStore((s) => s.shift);
  const sections = useGradeStore((s) => s.sections);
  const setShift = useGradeStore((s) => s.setShift);
  const setSection = useGradeStore((s) => s.setSection);
  const setSections = useGradeStore((s) => s.setSections);
  const addToBasket = useGradeStore((s) => s.addToBasket);
  const suggest = useGradeStore((s) => s.suggest);
  const setTab = useUiStore((s) => s.setTab);
  const openSheet = useUiStore((s) => s.openSheet);

  const timetable = useMemo(() => buildTimetable(basket, shift, sections), [basket, shift, sections]);
  const shifts = visibleShifts(timetable, shift);
  const tone = (id: string) => TONES[Math.max(0, basket.indexOf(id)) % TONES.length];

  // Matérias com horário que o aluno ainda pode puxar.
  const addable = useMemo(
    () =>
      grade.subjects.filter(
        (s) =>
          !basket.includes(s.id) &&
          isOffered(s.id) &&
          canEnroll(classify(s, status, planAhead, basket).kind)
      ),
    [grade, basket, status, planAhead]
  );

  const arrange = () => {
    const next = autoArrange(basket, shift, sections);
    const after = buildTimetable(basket, shift, next);
    setSections(next);
    toast(
      after.clashes.length
        ? `Ainda sobram ${plural(after.clashes.length, "choque", "choques")}: nenhuma combinação encaixa tudo`
        : "Grade sem choques ✓"
    );
  };

  /** Depois de mudar o plano por aqui, encaixa as matérias novas sem mexer nas já escolhidas. */
  const settle = () => {
    const s = useGradeStore.getState();
    setSections(autoArrange(s.basket, s.shift, s.sections));
  };

  const changeShift = (next: Shift) => {
    setShift(next);
    // Leva para o novo turno as matérias que ainda estavam no turno antigo.
    const moved = autoArrange(
      basket,
      next,
      Object.fromEntries(Object.entries(sections).filter(([, key]) => key.startsWith(`${next}:`)))
    );
    setSections({ ...sections, ...moved });
  };

  const hours = Math.round((timetable.weeklySlots * SLOT_MINUTES) / 60);
  const [termStart, setTermStart] = useState(TERM.classesStart);

  // Dias da semana sem nenhuma aula (bom para estágio ou trabalho).
  const hasLesson = (test: (m: SectionOption["meetings"][number]) => boolean) =>
    timetable.placed.some(({ option }) => option.meetings.some(test));
  // Sábado e horários raros (TCC II à tarde) só aparecem quando há aula neles.
  const days = DAYS.filter((day) => day.id !== 6 || hasLesson((m) => m.day === 6));
  const freeDays = DAYS.filter(
    (day) => day.id !== 6 && !hasLesson((m) => m.day === day.id)
  );

  const exportIcs = () => {
    const ics = buildIcs(
      timetable.placed.map(({ id, option }) => ({
        id,
        name: displayName(id, customNames),
        detail: `${SHIFTS[option.shift].label} · ${option.label} · turma ${option.code}`,
        until: TERM.classesEnd[CURRICULA[option.curriculum].weeks],
        meetings: option.meetings,
      })),
      { start: termStart, noClass: TERM.noClass }
    );
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `horario-${SCHEDULE.term.replace("/", "-")}.ics`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Calendário baixado: abra o arquivo para importar na sua agenda");
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="glass print-area min-w-0 rounded-3xl p-4 sm:p-6">
        <SectionHeader
          comment={`grade semanal · ${SCHEDULE.term}`}
          title="Montar minha grade"
          glyph="◷"
          glyphClass="text-sky-300"
          action={
            <div role="radiogroup" aria-label="Turno preferido" className="no-print flex rounded-xl border border-white/10 p-0.5">
              {(Object.keys(SHIFTS) as Shift[]).map((id) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={shift === id}
                  onClick={() => changeShift(id)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-[12px] font-bold transition-colors ${
                    shift === id ? "bg-blue-500/20 text-blue-200" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {SHIFTS[id].glyph} {SHIFTS[id].label.toLowerCase()}
                </button>
              ))}
            </div>
          }
        />

        {/* resumo */}
        <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-[12px]">
          <span className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300">
            <b className="text-slate-100">{timetable.weeklySlots}</b> encontros/semana · {hours}h em sala
          </span>
          <span
            className={`rounded-lg border px-2.5 py-1 ${
              timetable.clashes.length
                ? "border-rose-400/30 bg-rose-500/10 text-rose-200"
                : "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            {timetable.clashes.length
              ? `✗ ${plural(timetable.clashes.length, "choque", "choques")}`
              : "✓ sem choques"}
          </span>
          {freeDays.length > 0 && freeDays.length < 5 && (
            <span className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300">
              livre: {freeDays.map((d) => d.label.toLowerCase()).join(", ")}
            </span>
          )}
          {timetable.placed.length > 1 && (
            <button
              onClick={arrange}
              className="no-print ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand-gradient px-3 py-1.5 font-sans text-[12px] font-bold text-white shadow-lg shadow-blue-500/20 transition-[filter] hover:brightness-110"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden={true} />
              {timetable.clashes.length ? "Resolver choques" : "Reorganizar"}
            </button>
          )}
        </div>

        {/* grade semanal */}
        <div className="thin-scroll -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          <div
            className="grid min-w-[640px] gap-1.5"
            style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }}
          >
            <span />
            {days.map((day) => (
              <span key={day.id} className="pb-1 text-center font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {day.short}
              </span>
            ))}
            {shifts.map((s) =>
              SHIFTS[s].slots
                .filter((slot) => !slot.rare || hasLesson((m) => m.shift === s && m.start === slot.start))
                .map((slot, slotIndex) => (
                <Row key={`${s}-${slot.start}`} first={slotIndex === 0} shift={s} start={slot.start} end={slot.end}>
                  {days.map((day) => {
                    const here = timetable.placed.flatMap(({ id, option }) =>
                      option.meetings
                        .filter((m) => m.shift === s && m.day === day.id && m.start === slot.start)
                        .map(() => ({ id, option }))
                    );
                    const clash = timetable.clashes.some((c) => c.shift === s && c.day === day.id && c.start === slot.start);
                    return (
                      <div
                        key={day.id}
                        className={`print-block flex min-h-[76px] flex-col gap-1 rounded-xl border p-1 ${
                          clash ? "border-rose-400/60 bg-rose-500/[0.07]" : "border-white/[0.06] bg-white/[0.02]"
                        }`}
                      >
                        <AnimatePresence initial={false}>
                          {here.map(({ id, option }) => (
                            <motion.button
                              key={id}
                              layout
                              initial={{ opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.94 }}
                              onClick={() => openSheet(id)}
                              className={`rounded-lg border px-2 py-1.5 text-left transition-[filter] hover:brightness-125 ${tone(id).block}`}
                            >
                              <span className="line-clamp-2 text-[11.5px] font-bold leading-tight">
                                {displayName(id, customNames)}
                              </span>
                              {(option.turmas.length > 0 || option.external) && (
                                <span className="mt-0.5 block font-mono text-[10px] opacity-70">
                                  {option.external ? option.external.campus : option.short}
                                </span>
                              )}
                            </motion.button>
                          ))}
                        </AnimatePresence>
                        {clash && (
                          <span className="mt-auto flex items-center gap-1 px-1 font-mono text-[10px] font-bold text-rose-300">
                            <AlertTriangle className="h-3 w-3" aria-hidden={true} /> choque
                          </span>
                        )}
                      </div>
                    );
                  })}
                </Row>
              ))
            )}
          </div>
        </div>

        {basket.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-white/15 p-5 text-center">
            <p className="text-sm text-slate-300">Seu plano está vazio, então a grade também.</p>
            <p className="mt-1 text-[13px] text-slate-500">
              Adicione matérias aqui ao lado ou peça uma sugestão de semestre.
            </p>
            <button
              onClick={() => {
                const grew = suggest();
                settle();
                toast(grew ? "Semestre sugerido e encaixado na grade" : "Nada novo para sugerir agora");
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white"
            >
              <Wand2 className="h-4 w-4" aria-hidden={true} /> Sugerir semestre
            </button>
          </div>
        )}

        {timetable.weeklySlots > 0 && (
          <div className="no-print mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <label className="flex flex-col gap-1 text-[11.5px] font-bold text-slate-400">
              Início das aulas
              <input
                type="date"
                value={termStart}
                onChange={(e) => e.target.value && setTermStart(e.target.value)}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 font-mono text-[12.5px] text-slate-100"
              />
            </label>
            <button
              onClick={exportIcs}
              className="glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-slate-200 hover:bg-white/10"
            >
              <CalendarArrowDown className="h-4 w-4" aria-hidden={true} /> Baixar para a agenda (.ics)
            </button>
            <button
              onClick={() => window.print()}
              className="glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-slate-200 hover:bg-white/10"
            >
              <Printer className="h-4 w-4" aria-hidden={true} /> Imprimir / PDF
            </button>
            <p className="w-full text-[11.5px] leading-relaxed text-slate-500">
              A agenda segue o calendário acadêmico: as aulas vão até {shortDate(TERM.classesEnd[18])} no
              currículo 04 e {shortDate(TERM.classesEnd[20])} no 03, sem os feriados e a Semana Santa.
            </p>
          </div>
        )}

        <p className="mt-4 text-[12px] leading-relaxed text-slate-500">
          Fonte: {SCHEDULE.source}. Aulas da mesma grade oficial que dividem a célula (como as práticas
          de uma subturma) não contam como choque.
        </p>
      </section>

      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 md:grid-cols-2 2xl:grid-cols-1">
        <section className="glass rounded-3xl p-5">
          <SectionHeader
            comment="uma turma por matéria"
            title="Matérias do plano"
            count={basket.length}
            action={
              <button
                onClick={() => setTab("plano")}
                className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-400 hover:text-slate-200"
              >
                plano.md
              </button>
            }
          />
          <ul className="space-y-3">
            {timetable.placed.map(({ id, option }) => {
              const options = sectionOptions(id);
              const clashing = timetable.clashing.has(id);
              return (
                <li key={id} className={`rounded-2xl border p-3 ${clashing ? "border-rose-400/40" : "border-white/10"}`}>
                  <button onClick={() => openSheet(id)} className="flex w-full items-start gap-2 text-left">
                    <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${tone(id).dot}`} aria-hidden="true" />
                    <span className="text-[13px] font-bold leading-snug text-slate-100 hover:underline">
                      {displayName(id, customNames)}
                    </span>
                    {clashing && (
                      <span className="ml-auto flex-none font-mono text-[10.5px] font-bold text-rose-300">✗ choque</span>
                    )}
                  </button>
                  {options.length > MAX_CHIPS ? (
                    <select
                      value={option.key}
                      onChange={(e) => setSection(id, e.target.value)}
                      aria-label={`Turma de ${displayName(id, customNames)}`}
                      className="mt-2 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[12px] text-slate-200"
                    >
                      {options.map((o) => (
                        <option key={o.key} value={o.key}>
                          {optionName(o)} · {describeMeetings(o, dayName)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    options.length > 1 && (
                      <div
                        className="mt-2 flex flex-wrap gap-1.5"
                        role="radiogroup"
                        aria-label={`Turma de ${displayName(id, customNames)}`}
                      >
                        {options.map((o) => (
                          <button
                            key={o.key}
                            role="radio"
                            aria-checked={o.key === option.key}
                            title={describeMeetings(o, dayName) || o.label}
                            onClick={() => setSection(id, o.key)}
                            className={`rounded-lg border px-2 py-1 text-left font-mono text-[10.5px] font-bold transition-colors ${
                              o.key === option.key
                                ? "border-blue-400/50 bg-blue-500/15 text-blue-200"
                                : "border-white/10 text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {optionName(o)}
                          </button>
                        ))}
                      </div>
                    )
                  )}
                  {option.mode && <p className="mt-2 text-[11.5px] text-amber-300">{option.label}</p>}
                  {option.external && (
                    <p className="mt-2 text-[11.5px] text-slate-400">
                      {options.length === 1 && `${option.label}. `}
                      Turma de outro curso: confirme com a coordenação antes de se matricular.
                    </p>
                  )}
                  <p className="mt-2 font-mono text-[10.5px] text-slate-500">turma {option.code}</p>
                </li>
              );
            })}
          </ul>
          {timetable.notOffered.length > 0 && (
            <details className="mt-3 rounded-2xl border border-dashed border-white/10 p-3 text-[13px] text-slate-400">
              <summary className="cursor-pointer font-bold">
                {plural(timetable.notOffered.length, "matéria", "matérias")} sem turma em {SCHEDULE.term}
              </summary>
              <ul className="mt-2 space-y-1">
                {timetable.notOffered.map((id) => (
                  <li key={id}>{displayName(id, customNames)}</li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] text-slate-500">
                {grade.id === "04"
                  ? `No currículo 04, só o 1º ao 3º período têm turma em ${SCHEDULE.term}.`
                  : "Optativas: veja a lista e os horários com a coordenação na matrícula."}
              </p>
            </details>
          )}
        </section>

        {addable.length > 0 && (
          <section className="glass rounded-3xl p-5">
            <SectionHeader comment={`liberadas e com turma em ${SCHEDULE.term}`} title="Adicionar matéria" count={addable.length} />
            <ul className="thin-scroll max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {addable.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => {
                      const added = addToBasket(s.id);
                      settle();
                      toast(added > 1 ? `+${added} matérias (com correquisitos)` : "Adicionada ao plano");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] text-slate-300 transition-colors hover:bg-white/[0.06]"
                  >
                    <Plus className="h-3.5 w-3.5 flex-none text-blue-300" aria-hidden={true} />
                    <span className="min-w-0 flex-1 truncate">{displayName(s.id, customNames)}</span>
                    <span className="flex-none font-mono text-[10.5px] text-slate-500">
                      P{s.period} · {s.hours}h
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <details className="glass rounded-3xl p-4 text-[12.5px] leading-relaxed text-slate-400">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-200">
            <CircleHelp className="h-4 w-4 text-sky-300" aria-hidden={true} /> Como funciona
          </summary>
          <p className="mt-2">
            Escolha o turno, adicione as matérias e o Rumo distribui as turmas. Quem refaz matéria ou
            adianta período pode misturar turnos: troque a turma de qualquer matéria e veja os choques
            na hora.
          </p>
        </details>
      </aside>
    </div>
  );
}

function Row({
  first,
  shift,
  start,
  end,
  children,
}: {
  first: boolean;
  shift: Shift;
  start: string;
  end: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex flex-col justify-center pr-1">
        {first && (
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300/80">
            {SHIFTS[shift].glyph} {SHIFTS[shift].label}
          </span>
        )}
        <span className="font-mono text-[13px] font-bold text-slate-200">{start}</span>
        <span className="font-mono text-[10px] text-slate-500">até {end}</span>
      </div>
      {children}
    </>
  );
}
