"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Code2,
  GitBranch,
  Layers3,
  PlayCircle,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  SUBJECT_MAP,
  chainSet,
  classify,
  downstreamCount,
  effortInfo,
  plural,
  canEnroll,
} from "@/lib/curriculum";
import { KIND_META } from "@/lib/ui";
import { TRAIL_DEFS } from "@/lib/curriculum";
import { LAST_PERIOD_OF_04 } from "@/data/curriculum";
import { EQUIVALENCES } from "@/data/equivalences";
import { DAYS, SCHEDULE, SHIFTS } from "@/data/schedule";
import { describeMeetings, otherSections, sectionOptions, type SectionOption } from "@/lib/timetable";
import { StatusBadge } from "@/components/StatusBadge";
import { GitGraph } from "@/components/GitGraph";
import type { SubjectStatus } from "@/lib/types";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";
import { toast } from "@/components/Toaster";

const statusActions: {
  value: SubjectStatus | null;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  classes: string;
}[] = [
  {
    value: "done",
    label: "Aprovada",
    icon: CheckCircle2,
    classes: "hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-200",
  },
  {
    value: "studying",
    label: "Cursando",
    icon: PlayCircle,
    classes: "hover:border-purple-400/50 hover:bg-purple-500/10 hover:text-purple-200",
  },
  {
    value: "failed",
    label: "A refazer",
    icon: RotateCcw,
    classes: "hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200",
  },
  {
    value: null,
    label: "Não cursada",
    icon: Clock3,
    classes: "hover:border-white/20 hover:bg-white/10 hover:text-slate-100",
  },
];

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function CourseSheet() {
  const openId = useUiStore((s) => s.openId);
  const closeSheet = useUiStore((s) => s.closeSheet);
  const openSheet = useUiStore((s) => s.openSheet);
  const focusChain = useUiStore((s) => s.focusChain);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const planAhead = useGradeStore((s) => s.planAhead);
  const setStatus = useGradeStore((s) => s.setStatus);
  const addToBasket = useGradeStore((s) => s.addToBasket);
  const removeFromBasket = useGradeStore((s) => s.removeFromBasket);

  const subject = openId ? SUBJECT_MAP.get(openId) : null;
  const dialogRef = useRef<HTMLElement>(null);

  // Acessibilidade do painel: foco entra nele, Esc fecha, Tab não escapa,
  // e ao fechar o foco volta para onde estava.
  useEffect(() => {
    if (!openId) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => dialogRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSheet();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [openId, closeSheet]);
  const info = subject ? classify(subject, status, planAhead, basket) : null;
  const meta = info ? KIND_META[info.kind] : null;
  const effort = subject ? effortInfo(subject) : null;
  const unlocks = subject ? downstreamCount(subject.id) : 0;
  const inBasket = subject ? basket.includes(subject.id) : false;
  const chain = subject ? chainSet(subject.id) : new Set<string>();
  const [expanded, setExpanded] = useState<string | null>(null);
  const prereqRef = useRef<HTMLDivElement>(null);
  const setCustomName = useGradeStore((s) => s.setCustomName);
  const options = subject ? sectionOptions(subject.id) : [];
  // Outros cursos e campi: informativo quando já existe turma em Lourdes.
  const others = subject && !options.some((o) => o.external) ? otherSections(subject.id) : [];
  const equivalence = subject ? EQUIVALENCES[subject.id] : undefined;

  return (
    <AnimatePresence>
      {subject && info && meta && effort && (
        <motion.div
          className="fixed inset-0 z-[70]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            aria-label="Fechar ficha da disciplina"
            onClick={closeSheet}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
          />
          <motion.aside
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-sheet-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="glass-strong absolute right-0 top-0 flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-white/10 shadow-2xl outline-none"
          >
            <header className="border-b border-white/10 px-5 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusBadge kind={info.kind} />
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {subject.period}º período · {subject.hours}h
                      {subject.format && ` · ${subject.format === "ead" ? "EAD" : "semipresencial"}`}
                    </span>
                  </div>
                  <h2 id="course-sheet-title" className="text-xl font-bold tracking-tight">
                    {displayName(subject.id, customNames)}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {unlocks > 0
                      ? `Destrava ${plural(unlocks, "disciplina", "disciplinas")} à frente.`
                      : "Não é pré-requisito de nenhuma outra disciplina."}
                  </p>
                </div>
                <button
                  onClick={closeSheet}
                  className="glass grid h-10 w-10 flex-none place-items-center rounded-2xl text-slate-400 transition-colors hover:text-white"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" aria-hidden={true} />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <section className="grid grid-cols-2 gap-2">
                {statusActions.map((action) => {
                  const Icon = action.icon;
                  const active =
                    action.value === null ? !status[subject.id] : status[subject.id] === action.value;
                  return (
                    <button
                      key={action.label}
                      onClick={() => {
                        setStatus(subject.id, action.value);
                        toast(`${displayName(subject.id, customNames)}: ${action.label}`);
                      }}
                      aria-pressed={active}
                      className={cx(
                        "rounded-2xl border px-3 py-3 text-left text-sm font-bold transition-colors",
                        active
                          ? "border-blue-400/60 bg-blue-500/15 text-blue-100"
                          : "border-white/10 bg-white/[0.03] text-slate-400",
                        action.classes
                      )}
                    >
                      <Icon className="mb-2 h-4 w-4" aria-hidden={true} />
                      {action.label}
                    </button>
                  );
                })}
              </section>

              {/optativa-/.test(subject.id) && (
                <label className="mt-4 block text-[12.5px] font-bold text-slate-300">
                  Qual optativa você escolheu?
                  <input
                    key={subject.id}
                    type="text"
                    defaultValue={customNames[subject.id] ?? ""}
                    maxLength={80}
                    placeholder="Ex.: Empreendedorismo e Inovação"
                    onBlur={(e) => setCustomName(subject.id, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-400/60"
                  />
                </label>
              )}

              <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <BookOpen className="h-4 w-4 text-blue-300" aria-hidden={true} />
                  {subject.curriculum === "04" ? "Ementa" : "Resumo"}
                </h3>
                <p
                  className={cx(
                    "text-sm leading-relaxed text-slate-300",
                    expanded !== subject.id && subject.description.length > 220 && "line-clamp-4"
                  )}
                >
                  {subject.description}
                </p>
                {subject.description.length > 220 && (
                  <button
                    onClick={() => setExpanded(expanded === subject.id ? null : subject.id)}
                    className="mt-1.5 text-[12.5px] font-bold text-blue-300 hover:underline"
                  >
                    {expanded === subject.id ? "Mostrar menos" : "Ler tudo"}
                  </button>
                )}
              </section>

              <section className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <Clock3 className="h-4 w-4 text-sky-300" aria-hidden={true} />
                  Horários em {SCHEDULE.term}
                </h3>
                {equivalence && (
                  <div className="mb-3 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-200/90">
                    {equivalence.subjectId ? (
                      <p>
                        Sem turma própria no currículo 03. A equivalente é{" "}
                        <b>{SUBJECT_MAP.get(equivalence.subjectId)?.name}</b> ({SUBJECT_MAP.get(equivalence.subjectId)?.hours}h,
                        currículo 04).
                      </p>
                    ) : (
                      <p>Sem turma própria em Engenharia de Software.</p>
                    )}
                    {equivalence.note && <p>{equivalence.note}</p>}
                    {!equivalence.official && (
                      <p>A coordenação não lista esta equivalência: confirme antes de se matricular.</p>
                    )}
                  </div>
                )}
                {options.length ? (
                  <SectionList options={options} />
                ) : (
                  <p className="text-[13px] text-slate-400">
                    {/optativa-/.test(subject.id)
                      ? `O horário depende da optativa escolhida. Para ${SCHEDULE.term}, a coordenação sugere Introdução aos Sistemas Inteligentes, Empreendedorismo e Inovação e Produção de Textos Acadêmicos. A lista completa está no Canvas.`
                      : subject.curriculum === "04" && subject.period > LAST_PERIOD_OF_04
                        ? `Sem turma em ${SCHEDULE.term}: o ${subject.period}º período do currículo 04 ainda não abriu.`
                        : `Sem turma publicada para ${SCHEDULE.term}.`}
                  </p>
                )}
                {others.length > 0 && (
                  <details className="mt-3 text-[12.5px] text-slate-400">
                    <summary className="cursor-pointer font-bold text-slate-300">
                      {plural(others.length, "turma", "turmas")} em outros cursos e campi
                    </summary>
                    <p className="my-2 text-[12px] text-slate-500">
                      Cursar em outro curso ou campus depende de autorização: consulte a coordenação.
                    </p>
                    <SectionList options={others} />
                  </details>
                )}
              </section>

              <section ref={prereqRef} className="mt-4 grid scroll-mt-4 gap-3 sm:grid-cols-2">
                <InfoBlock
                  title="Pré-requisitos"
                  icon={GitBranch}
                  tag={subject.officialRequisites ? undefined : "estimado"}
                >
                  {subject.prerequisites.length ? (
                    subject.prerequisites.map((id) => (
                      <Chip key={id} muted={status[id] !== "done"}>
                        {displayName(id, customNames)}
                      </Chip>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">{subject.minHours ? "Só carga horária mínima" : "Entrada livre"}</span>
                  )}
                </InfoBlock>
                <InfoBlock title="Puxa junto" icon={Layers3}>
                  {subject.corequisites.length ? (
                    subject.corequisites.map((id) => (
                      <Chip key={id}>{displayName(id, customNames)}</Chip>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Sem correquisito</span>
                  )}
                </InfoBlock>
              </section>
              {subject.minHours && (
                <p className="mt-2 text-[12.5px] leading-relaxed text-slate-400">
                  Exige {subject.minHours.toLocaleString("pt-BR")}h já cursadas
                  {info.missingHours ? `: faltam ${info.missingHours.toLocaleString("pt-BR")}h.` : "."}
                </p>
              )}
              {!subject.officialRequisites && (
                <p className="mt-2 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-200/90">
                  <span className="font-mono text-amber-300">{"// "}</span>O currículo 04 é novo e a PUC
                  Minas ainda não publicou os requisitos do {subject.period}º período. Estes são uma
                  estimativa do Rumo pela sequência do curso; confira na matrícula.
                </p>
              )}

              <section className="mt-4 grid gap-3 sm:grid-cols-2">
                <InfoBlock title="Trilhas" icon={Sparkles}>
                  {subject.trails.length ? (
                    subject.trails.map((trail) => (
                      <Chip key={trail}>{TRAIL_DEFS[trail].label}</Chip>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Formação geral</span>
                  )}
                </InfoBlock>
                <InfoBlock title="Habilidades" icon={Code2}>
                  {subject.skills.length ? (
                    subject.skills.map((skill) => <Chip key={skill}>{skill}</Chip>)
                  ) : (
                    <span className="text-xs text-slate-500">Competências gerais</span>
                  )}
                </InfoBlock>
              </section>

              <details
                className="group mt-4 rounded-3xl border border-white/10 bg-white/[0.03]"
                open={chain.size <= 14}
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-mono text-[12px] text-slate-400 marker:hidden">
                  <span className="text-emerald-300">$</span> cadeia de pré-requisitos
                  <span className="text-slate-500">· {plural(chain.size, "matéria", "matérias")}</span>
                  <span className="ml-auto transition-transform group-open:rotate-90" aria-hidden="true">
                    ›
                  </span>
                </summary>
                <div className="thin-scroll overflow-x-auto border-t border-white/10 px-2 py-2">
                  <GitGraph ids={chain} head={subject.id} onSelect={(id) => openSheet(id)} />
                </div>
              </details>

              <section className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <h3 className="mb-2 text-sm font-bold">Leitura rápida para decidir</h3>
                <p className="mb-3 text-sm leading-relaxed text-slate-400">
                  <b
                    className={
                      effort.tone === "high"
                        ? "text-rose-300"
                        : effort.tone === "mid"
                          ? "text-amber-300"
                          : "text-emerald-300"
                    }
                  >
                    {effort.label} ({effort.score}/5)
                  </b>
                  : {effort.reasons.join(" · ")}.
                </p>
                <div className="flex flex-wrap gap-2">
                  {unlocks >= 8 && <Chip>Destrava muita coisa</Chip>}
                  {subject.deliverable && <Chip>Vai pro portfólio</Chip>}
                  {subject.skills.some((s) => /api/i.test(s)) && <Chip>Tem API</Chip>}
                  {subject.skills.some((s) => /sql|banco|dados/i.test(s)) && <Chip>Tem banco</Chip>}
                  {subject.projectLine && <Chip>Projeto interdisciplinar</Chip>}
                </div>
                {subject.deliverable && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    Entregável provável:{" "}
                    <b className="text-slate-200">{subject.deliverable}</b>
                  </p>
                )}
                {subject.recommendedPrerequisites.length > 0 && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    Antes de puxar, revise:{" "}
                    <b className="text-slate-200">
                      {subject.recommendedPrerequisites.join(", ")}
                    </b>
                    .
                  </p>
                )}
              </section>
            </div>

            <footer className="grid grid-cols-2 gap-2 border-t border-white/10 p-3 sm:p-4 sm:px-6">
              <button
                onClick={() => {
                  focusChain(subject.id);
                  closeSheet();
                }}
                className="glass rounded-2xl px-4 py-3 text-sm font-bold text-slate-200 transition-colors hover:bg-white/10"
              >
                Ver cadeia na grade
              </button>
              {inBasket || canEnroll(info.kind) ? (
                <button
                  onClick={() => {
                    if (inBasket) {
                      removeFromBasket(subject.id);
                      toast("Removida do plano");
                    } else {
                      const added = addToBasket(subject.id);
                      toast(added > 1 ? "Adicionada ao plano com o correquisito" : "Adicionada ao plano");
                    }
                  }}
                  className="bg-brand-gradient inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition-[filter] hover:brightness-110"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden={true} />
                  {inBasket ? "Tirar do plano" : "Adicionar ao plano"}
                </button>
              ) : info.kind === "blocked" ? (
                <button
                  onClick={() => prereqRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-bold text-slate-300 transition-colors hover:bg-white/10"
                >
                  Ver o que falta
                </button>
              ) : (
                <p className="flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center text-sm font-semibold text-slate-400">
                  {info.kind === "done" ? "Já aprovada" : "Você está cursando"}
                </p>
              )}
            </footer>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SectionList({ options }: { options: SectionOption[] }) {
  return (
    <ul className="space-y-2">
      {options.map((o) => (
        <li key={o.key} className="text-[12.5px]">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <b className="font-mono text-[11.5px] text-sky-300">
              {o.mode === "ead" ? "EAD" : `${SHIFTS[o.shift].glyph} ${SHIFTS[o.shift].label}`}
              {o.turmas.length > 0 && ` · ${o.short}`}
            </b>
            <span className="text-slate-300">
              {describeMeetings(o, (day) => DAYS[day - 1].short) ||
                (o.mode === "ead" ? "sem horário fixo" : "horário a confirmar com a secretaria")}
            </span>
          </span>
          <span className="block font-mono text-[10.5px] text-slate-500">
            {o.external ? `${o.label} · ` : ""}
            turma {o.code}
          </span>
        </li>
      ))}
    </ul>
  );
}

function InfoBlock({
  title,
  icon: Icon,
  tag,
  children,
}: {
  title: string;
  tag?: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
        <Icon className="h-4 w-4 text-blue-300" aria-hidden={true} />
        {title}
        {tag && (
          <span className="ml-auto rounded-md bg-amber-500/15 px-1.5 py-px font-mono text-[10.5px] font-bold text-amber-300">
            {tag}
          </span>
        )}
      </h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <span
      className={cx(
        "rounded-full border px-2.5 py-1 text-[11px] font-bold",
        muted
          ? "border-white/10 bg-white/[0.03] text-slate-500"
          : "border-white/10 bg-white/10 text-slate-200"
      )}
    >
      {children}
    </span>
  );
}
