"use client";

/**
 * Boas-vindas na primeira visita: três perguntas rápidas (período e currículo, turno e ritmo)
 * que já marcam como aprovado tudo antes do período informado. Some para sempre
 * depois de concluir ou pular (o perfil fica "touched").
 */
import { AnimatePresence, motion } from "framer-motion";
import { Compass } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SHIFTS, type Shift } from "@/data/schedule";
import { LAST_PERIOD_OF_04, curriculumForPeriod } from "@/data/curriculum";
import { CURRICULA } from "@/lib/curriculum";
import type { CurriculumId } from "@/lib/types";
import { toast } from "@/components/Toaster";
import { loadsOf, useGradeStore } from "@/store/useGradeStore";

const STEPS = ["Período", "Turno", "Ritmo"] as const;

export function Onboarding() {
  const touched = useGradeStore((s) => s.touched);
  const empty = useGradeStore((s) => Object.keys(s.status).length === 0 && s.basket.length === 0);
  const show = !touched && empty;
  return <AnimatePresence>{show && <Wizard />}</AnimatePresence>;
}

function Wizard() {
  const completeOnboarding = useGradeStore((s) => s.completeOnboarding);
  const startFresh = useGradeStore((s) => s.startFresh);
  const [step, setStep] = useState(0);
  const [period, setPeriod] = useState(1);
  const [shift, setShift] = useState<Shift>("manha");
  // Índice do ritmo: as horas de cada um mudam com o currículo.
  const [pace, setPace] = useState(1);
  // null = o currículo do período escolhido.
  const [override, setOverride] = useState<CurriculumId | null>(null);
  const curriculum = override ?? curriculumForPeriod(period);
  const loads = loadsOf(curriculum);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [step]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") startFresh();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [startFresh]);

  const finish = () => {
    completeOnboarding({ curriculum, period, shift, load: loads[pace].id });
    toast(
      period > 1
        ? `Pronto: matérias até o ${period - 1}º período marcadas como aprovadas`
        : "Pronto! Bem-vindo ao 1º período"
    );
  };

  const option = (active: boolean) =>
    `rounded-2xl border px-3 py-3 text-left text-sm font-bold transition-colors ${
      active
        ? "border-blue-400/60 bg-blue-500/15 text-slate-100"
        : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
    }`;

  return (
    <motion.div
      className="fixed inset-0 z-[80] grid place-items-center px-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" aria-hidden="true" />
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        initial={{ y: 16, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        className="glass-strong relative w-full max-w-lg rounded-3xl p-5 shadow-2xl sm:p-6"
      >
        <div className="mb-4 flex items-center gap-3">
          <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl">
            <Compass className="h-5 w-5 text-white" aria-hidden="true" />
          </span>
          <div>
            <h2 id="onboarding-title" className="text-lg font-black tracking-tight">
              Bem-vindo ao Rumo
            </h2>
            <p className="text-[12.5px] text-slate-400">Três perguntas para montar seu ponto de partida.</p>
          </div>
        </div>

        <ol className="mb-5 flex gap-1.5" aria-label="Etapas">
          {STEPS.map((label, i) => (
            <li key={label} className="flex-1">
              <span className={`block h-1 rounded-full ${i <= step ? "bg-brand-gradient" : "bg-white/10"}`} />
              <span className={`mt-1 block text-[11px] font-bold ${i === step ? "text-slate-200" : "text-slate-500"}`}>
                {label}
              </span>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <fieldset>
            <legend className="mb-3 text-[15px] font-bold">Qual período você vai cursar agora?</legend>
            <div className="grid grid-cols-4 gap-2">
              {CURRICULA[curriculum].periods.map((p) => (
                <button
                  key={p}
                  data-autofocus={p === period ? "" : undefined}
                  aria-pressed={period === p}
                  aria-label={`${p}º período`}
                  onClick={() => {
                    setPeriod(p);
                    setOverride(null);
                  }}
                  className={`${option(period === p)} text-center text-base`}
                >
                  {p}º
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-slate-400">
              {period === 1
                ? "Calouro: começa com tudo em aberto."
                : `Vamos marcar ${period === 2 ? "as matérias do 1º período" : `as matérias do 1º ao ${period - 1}º período`} como aprovadas. Reprovações e optativas você ajusta depois na grade.`}
            </p>
            <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Currículo">
              {(["04", "03"] as const).map((id) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={curriculum === id}
                  onClick={() => setOverride(id)}
                  className={`${option(curriculum === id)} flex-1 !py-2 text-[13px]`}
                >
                  {CURRICULA[id].label}
                  <span className="block font-mono text-[11px] font-medium text-slate-500">
                    {CURRICULA[id].weeks} semanas
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
              Em 2027/1, até o {LAST_PERIOD_OF_04}º período vale o 04 e do {LAST_PERIOD_OF_04 + 1}º em diante, o 03.
              Dá para trocar depois no perfil.
            </p>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend className="mb-3 text-[15px] font-bold">Qual é o seu turno?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SHIFTS) as Shift[]).map((id) => (
                <button
                  key={id}
                  data-autofocus={id === shift ? "" : undefined}
                  aria-pressed={shift === id}
                  onClick={() => setShift(id)}
                  className={option(shift === id)}
                >
                  {SHIFTS[id].glyph} {SHIFTS[id].label}
                  <span className="block font-mono text-[11px] font-medium text-slate-500">
                    {SHIFTS[id].hours}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-slate-400">
              {curriculum === "03" && period >= 5 && shift === "manha"
                ? "Em 2027/1, o 5º ao 8º período só tem turma à noite em Lourdes."
                : "Usado para montar o horário. Dá para misturar turnos depois, matéria por matéria."}
            </p>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="mb-3 text-[15px] font-bold">Quantas horas por semestre?</legend>
            <div className="grid grid-cols-3 gap-2">
              {loads.map((l, i) => (
                <button
                  key={l.id}
                  data-autofocus={i === pace ? "" : undefined}
                  aria-pressed={i === pace}
                  onClick={() => setPace(i)}
                  className={`${option(i === pace)} text-center`}
                >
                  {l.label}
                  <span className="block font-mono text-[10.5px] font-medium text-slate-500">{l.note}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-slate-400">
              Define quanto cabe no plano sugerido e a previsão de formatura. Normal é o ritmo da grade oficial.
            </p>
          </fieldset>
        )}

        <div className="mt-6 flex items-center gap-2">
          <button onClick={startFresh} className="mr-auto text-[13px] font-bold text-slate-500 hover:text-slate-300">
            Pular
          </button>
          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              className="glass rounded-xl px-4 py-2 text-[13px] font-bold text-slate-200 hover:bg-white/10"
            >
              Voltar
            </button>
          )}
          <button
            onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : finish())}
            className="bg-brand-gradient rounded-xl px-5 py-2 text-[13px] font-bold text-white transition-[filter] hover:brightness-110"
          >
            {step < STEPS.length - 1 ? "Continuar" : "Começar"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
