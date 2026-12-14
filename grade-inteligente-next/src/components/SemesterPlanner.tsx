"use client";

/**
 * Planejador do próximo semestre (o "cesto"):
 * - Modo matrícula: planeja como se as disciplinas em curso fossem aprovadas.
 * - Presets de carga calibrados pela matriz real (Normal = ritmo da grade).
 * - Se um pré-requisito é desmarcado depois, o plano avisa que travou.
 * - Sugestão automática: reprovadas primeiro, depois o que destrava mais.
 */
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Sparkles, X } from "lucide-react";
import {
  SUBJECT_MAP,
  TRAIL_DEFS,
  classify,
  downstreamCount,
  effortInfo,
  plural,
  sumHours,
} from "@/lib/curriculum";
import { toast } from "@/components/Toaster";
import { displayName, loadsOf, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function SemesterPlanner() {
  const grade = useGrade();
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const customNames = useGradeStore((s) => s.customNames);
  const setPlanAhead = useGradeStore((s) => s.setPlanAhead);
  const setLoad = useGradeStore((s) => s.setLoad);
  const removeFromBasket = useGradeStore((s) => s.removeFromBasket);
  const clearBasket = useGradeStore((s) => s.clearBasket);
  const suggest = useGradeStore((s) => s.suggest);
  const gotoReady = useUiStore((s) => s.gotoReady);
  const trail = useGradeStore((s) => s.trail);

  const hours = sumHours(basket);
  const pct = Math.min(100, Math.round((hours / load) * 100));
  const over = hours > load;
  const planUnlocks = basket.reduce((acc, id) => acc + downstreamCount(id), 0);
  const effortBalance = basket.reduce(
    (acc, id) => {
      const subject = SUBJECT_MAP.get(id);
      if (!subject) return acc;
      const effort = effortInfo(subject);
      if (effort.tone === "high") acc.heavy += 1;
      else if (effort.tone === "mid") acc.medium += 1;
      else acc.light += 1;
      return acc;
    },
    { light: 0, medium: 0, heavy: 0 }
  );
  // Plano "travado": disciplina no cesto cujo pré-requisito foi desmarcado.
  const issues = basket.filter((id) => {
    const subject = SUBJECT_MAP.get(id);
    return subject && classify(subject, status, planAhead, basket).kind === "blocked";
  });

  return (
    <div className="glass rounded-3xl p-5 sm:p-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="code-comment">{"// plano do próximo semestre"}</p>
          <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight">
            <span aria-hidden="true" className="font-mono text-base text-rose-300">
              ≡
            </span>
            Meu próximo semestre
          </h2>
        </div>
        {basket.length > 0 && (
          <button
            onClick={clearBasket}
            className="rounded-lg border border-white/10 px-3 py-1 font-mono text-[11px] font-bold text-slate-400 hover:text-slate-200"
          >
            limpar
          </button>
        )}
      </header>

      {/* Modo matrícula */}
      <label className="glass mb-4 flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3">
        <input
          type="checkbox"
          checked={planAhead}
          onChange={(e) => {
            setPlanAhead(e.target.checked);
            toast(
              e.target.checked
                ? "Modo matrícula ligado: planejando como se você passasse no que está cursando"
                : "Modo matrícula desligado"
            );
          }}
          className="peer sr-only"
        />
        {/* switch visual */}
        <span
          aria-hidden="true"
          className="relative h-6 w-10 flex-none rounded-full border border-white/15 bg-white/10 transition-colors peer-checked:border-transparent peer-checked:bg-blue-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blue-400"
        >
          <span
            className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all ${planAhead ? "left-[21px]" : "left-[3px] opacity-60"}`}
          />
        </span>
        <span className="text-[12.5px] leading-snug text-slate-400">
          <b className="text-slate-200">Modo matrícula:</b> considerar que vou passar no que
          estou cursando
        </span>
      </label>

      {trail && (
        <p className="mb-4 font-mono text-[11.5px] text-purple-300">
          {`// sugestão priorizando a trilha ${TRAIL_DEFS[trail].label}`}
        </p>
      )}

      {/* Presets de carga */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {loadsOf(grade.id).map((l) => (
          <button
            key={l.id}
            onClick={() => setLoad(l.id)}
            className={`rounded-xl border px-3 py-2 text-center text-[12.5px] font-bold transition-colors ${
              load === l.id
                ? "border-blue-400/60 bg-blue-500/15 text-slate-100"
                : "border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"
            }`}
          >
            {l.label}
            <span className="block font-mono text-[10.5px] font-medium opacity-70">{l.note}</span>
          </button>
        ))}
      </div>

      {/* Medidor de carga */}
      <div className="mb-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
          className={`h-full rounded-full ${over ? "bg-gradient-to-r from-amber-500 to-rose-500" : "bg-brand-gradient"}`}
        />
      </div>
      <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
        <span>
          <b className="font-mono text-slate-200">{hours}h</b>{" "}
          <span className="font-mono">/ {load}h</span>
        </span>
        <span className={over ? "font-bold text-rose-400" : ""}>
          {over ? "⚠ acima da carga" : plural(basket.length, "matéria", "matérias")}
        </span>
      </div>

      {basket.length > 0 && (
        <p className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[12.5px] leading-relaxed text-slate-400">
          O plano soma <b className="font-mono text-slate-200">{hours}h</b> de{" "}
          <b className="font-mono text-slate-200">{load}h</b>, libera{" "}
          <b className="font-mono text-blue-300">{planUnlocks}</b> disciplinas à frente e tem{" "}
          <b className="text-rose-300">{effortBalance.heavy}</b>{" "}
          {effortBalance.heavy === 1 ? "pesada" : "pesadas"},{" "}
          <b className="text-amber-300">{effortBalance.medium}</b>{" "}
          {effortBalance.medium === 1 ? "média" : "médias"} e{" "}
          <b className="text-emerald-300">{effortBalance.light}</b>{" "}
          {effortBalance.light === 1 ? "leve" : "leves"}.
        </p>
      )}

      {/* Aviso de plano travado */}
      {issues.length > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-[12.5px] font-semibold text-rose-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
          <span>
            {issues.length === 1
              ? "Uma matéria do plano ficou travada"
              : `${issues.length} matérias do plano ficaram travadas`}{" "}
            porque o pré-requisito foi desmarcado.
          </span>
        </div>
      )}

      {/* Chips do plano */}
      {basket.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <AnimatePresence>
            {basket.map((id) => {
              const blocked = issues.includes(id);
              return (
                <motion.span
                  key={id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    blocked
                      ? "border-rose-400/40 text-rose-300"
                      : "border-white/10 bg-white/5 text-slate-200"
                  }`}
                >
                  {blocked && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                  {displayName(id, customNames)}
                  <button
                    onClick={() => removeFromBasket(id)}
                    aria-label={`Remover ${displayName(id, customNames)} do plano`}
                    className="grid h-4 w-4 place-items-center rounded-full bg-white/10 text-slate-400 hover:text-rose-300"
                  >
                    <X className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                </motion.span>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        <div className="mb-4 rounded-2xl border border-dashed border-white/15 p-4 text-[13px] leading-relaxed text-slate-400">
          <b className="block text-slate-200">Nenhuma matéria no plano ainda</b>
          Toque em <b className="text-slate-200">Sugerir matérias</b> e o Rumo escolhe as liberadas do
          seu período que cabem no ritmo, com as reprovadas primeiro. Ou adicione uma a uma pelo
          botão <b className="text-slate-200">Plano</b> nos cards da grade.
        </div>
      )}

      {/* Ações */}
      <div className="flex flex-wrap gap-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            const grew = suggest();
            const next = useGradeStore.getState();
            const nextHours = sumHours(next.basket);
            const nextUnlocks = next.basket.reduce((acc, id) => acc + downstreamCount(id), 0);
            toast(
              grew
                ? `Sugeri ${next.basket.length} matérias: ${nextHours}h e ${nextUnlocks} desbloqueios`
                : "Nada novo coube no seu ritmo atual"
            );
          }}
          className="bg-brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Sugerir matérias
        </motion.button>
        {basket.length > 0 && (
          <button
            onClick={gotoReady}
            className="glass rounded-xl px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/10"
          >
            + adicionar mais
          </button>
        )}
      </div>
    </div>
  );
}
