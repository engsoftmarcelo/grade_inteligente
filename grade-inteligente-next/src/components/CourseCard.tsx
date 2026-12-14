"use client";

/**
 * CourseCard — o card de disciplina, compacto.
 *
 * - Badge de status derivado do grafo (Liberada/Travada/Cursando/…).
 * - Uma linha de contexto só quando ela diz algo útil (o que falta, o que puxa junto).
 * - O card inteiro abre a ficha; o botão "Plano" é um botão real e separado
 *   (acessível por teclado), que não propaga o clique.
 */
import { motion } from "framer-motion";
import { Check, Plus, Unlock } from "lucide-react";
import { memo } from "react";
import { classify, canEnroll, downstreamCount, effortInfo, isAhead } from "@/lib/curriculum";
import { KIND_META } from "@/lib/ui";
import type { Subject } from "@/lib/types";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";
import { toast } from "@/components/Toaster";
import { StatusBadge } from "@/components/StatusBadge";

interface CourseCardProps {
  subject: Subject;
  /** Mostra o botão "+ semestre" quando a disciplina é matriculável. */
  showAdd?: boolean;
}

function CourseCardInner({ subject, showAdd = false }: CourseCardProps) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const addToBasket = useGradeStore((s) => s.addToBasket);
  const removeFromBasket = useGradeStore((s) => s.removeFromBasket);
  const openSheet = useUiStore((s) => s.openSheet);

  const info = classify(subject, status, planAhead, basket);
  const meta = KIND_META[info.kind];
  const effort = effortInfo(subject);
  const unlocks = downstreamCount(subject.id);
  const inBasket = basket.includes(subject.id);
  const name = (id: string) => displayName(id, customNames);

  // Frase de contexto: só quando acrescenta algo (o que falta, o que puxa junto).
  let reason: React.ReactNode = null;
  if (info.kind === "blocked" && info.blockedCo?.length) {
    reason = (
      <>
        Junto com <b className="text-slate-200">{info.blockedCo.map(name).join(", ")}</b> · falta{" "}
        <b className="text-slate-200">{(info.missing ?? []).map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "blocked" && info.missingHours) {
    reason = (
      <>
        Exige {subject.minHours?.toLocaleString("pt-BR")}h cursadas: faltam{" "}
        <b className="text-slate-200">{info.missingHours.toLocaleString("pt-BR")}h</b>
      </>
    );
  } else if (info.kind === "blocked" && info.missing?.length) {
    reason = (
      <>
        Falta <b className="text-slate-200">{info.missing.map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "together" && info.missingCo) {
    reason = (
      <>
        Cursar junto com <b className="text-slate-200">{info.missingCo.map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "ready" && info.assumed?.length) {
    reason = (
      <>
        Libera se você passar em <b className="text-slate-200">{info.assumed.map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "ready" && isAhead(subject, status)) {
    reason = <>Sem pré-requisito, mas é do {subject.period}º período</>;
  } else if (info.kind === "failed") {
    reason = <>Reprovada trava a cadeia: priorize esta</>;
  }

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation(); // não abre a ficha
    if (inBasket) {
      removeFromBasket(subject.id);
    } else {
      const bundleSize = addToBasket(subject.id);
      toast(bundleSize > 1 ? "Adicionada ao plano com o correquisito" : "Adicionada ao plano");
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      role="button"
      tabIndex={0}
      data-course-id={subject.id}
      aria-label={`${name(subject.id)}: ${meta.label}`}
      onClick={() => openSheet(subject.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openSheet(subject.id);
        }
      }}
      className={`glass group relative flex cursor-pointer select-none flex-col gap-2 overflow-hidden rounded-2xl py-3 pl-5 pr-3.5 text-left transition-shadow hover:shadow-xl hover:shadow-blue-500/5 ${meta.card}`}
    >
      {/* trilho de status do job */}
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] ${meta.solid}`} />

      {/* status · período · horas */}
      <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
        <StatusBadge kind={info.kind} />
        <span className="ml-auto flex-none">
          {subject.period}º · {subject.hours}h
        </span>
      </div>

      <span className="text-[15px] font-semibold leading-snug tracking-tight">{name(subject.id)}</span>

      {/* contexto do grafo */}
      {reason && <p className="text-[12.5px] leading-snug text-slate-400">{reason}</p>}

      {/* rodapé: esforço + impacto no grafo + plano */}
      <div className="flex min-h-7 items-center gap-3 font-mono text-[11px] text-slate-500">
        <span
          className="inline-flex items-center gap-1.5"
          title={`Puxada: ${effort.label} (${effort.score}/5) · ${effort.reasons.join(" · ")}`}
        >
          <span className="inline-flex gap-[3px]" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <i
                key={i}
                className={`h-1.5 w-1.5 rounded-[2px] ${
                  i < effort.score
                    ? effort.tone === "low"
                      ? "bg-emerald-400"
                      : effort.tone === "mid"
                        ? "bg-amber-400"
                        : "bg-rose-400"
                    : "bg-white/15"
                }`}
              />
            ))}
          </span>
          {effort.label.toLowerCase()}
        </span>
        {unlocks > 0 && (
          <span
            className="inline-flex items-center gap-1 text-blue-300"
            title={`${unlocks} disciplinas dependem desta, direta ou indiretamente`}
          >
            <Unlock className="h-3 w-3" aria-hidden="true" />
            destrava {unlocks}
          </span>
        )}
        {showAdd && (inBasket || canEnroll(info.kind)) && (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleAdd}
            aria-label={inBasket ? `Tirar ${name(subject.id)} do plano` : `Adicionar ${name(subject.id)} ao plano`}
            aria-pressed={inBasket}
            className={
              inBasket
                ? "ml-auto inline-flex flex-none items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-sans text-[12px] font-bold text-emerald-200 transition-colors hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
                : "ml-auto inline-flex flex-none items-center gap-1 rounded-lg border border-blue-400/40 bg-blue-500/10 px-2.5 py-1 font-sans text-[12px] font-bold text-blue-200 transition-colors hover:bg-blue-500/20"
            }
          >
            {inBasket ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> No plano
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Plano
              </>
            )}
          </motion.button>
        )}
      </div>

    </motion.div>
  );
}

export const CourseCard = memo(CourseCardInner);
