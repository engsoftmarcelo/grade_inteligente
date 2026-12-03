"use client";

/**
 * CourseCard — o card de disciplina.
 *
 * - Badge de status derivado do grafo (Liberada/Travada/Cursando/…).
 * - Números em fonte mono (carga horária, período) — identidade "dev-first".
 * - Framer Motion: `layout` faz o card deslizar suavemente quando filtros
 *   mudam a lista; hover/tap dão resposta tátil.
 * - O card inteiro abre a ficha; o botão "+ semestre" é um botão real
 *   e separado (acessível por teclado), que não propaga o clique.
 */
import { motion } from "framer-motion";
import { CalendarPlus, Check, Unlock } from "lucide-react";
import { memo } from "react";
import { classify, canEnroll, downstreamCount, effortInfo, plural } from "@/lib/curriculum";
import { KIND_META } from "@/lib/ui";
import type { Subject } from "@/lib/types";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";
import { toast } from "@/components/Toaster";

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

  // Frase de contexto: por que está travada / o que falta / o que destrava.
  let reason: React.ReactNode = null;
  if (info.kind === "blocked" && info.blockedCo?.length) {
    reason = (
      <>
        Precisa cursar junto com{" "}
        <b className="text-slate-200">{info.blockedCo.map(name).join(", ")}</b>, que ainda depende de{" "}
        <b className="text-slate-200">{(info.missing ?? []).map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "blocked" && info.missing) {
    reason = (
      <>
        Falta fazer <b className="text-slate-200">{info.missing.map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "together" && info.missingCo) {
    reason = (
      <>
        Cursar junto com <b className="text-slate-200">{info.missingCo.map(name).join(", ")}</b>
      </>
    );
  } else if (info.kind === "ready") {
    reason = info.assumed?.length ? (
      <>
        Libera se você passar em{" "}
        <b className="text-slate-200">{info.assumed.map(name).join(", ")}</b> 🤞
      </>
    ) : (
      <>Pré-requisitos cumpridos. Bora! ⚡</>
    );
  } else if (info.kind === "studying") {
    reason = <>Você está cursando agora 🎯</>;
  } else if (info.kind === "failed") {
    reason = <>Reprovada trava a cadeia — prioriza ela 💪</>;
  } else if (info.kind === "done") {
    reason = <>Concluída</>;
  }

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation(); // não abre a ficha
    if (inBasket) {
      removeFromBasket(subject.id);
    } else {
      const bundleSize = addToBasket(subject.id);
      toast(bundleSize > 1 ? "Adicionada com o correquisito 🤝" : "Adicionada ao semestre 📅");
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
      onClick={() => openSheet(subject.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openSheet(subject.id);
        }
      }}
      className={`glass flex cursor-pointer select-none flex-col gap-2.5 rounded-2xl p-4 text-left transition-shadow hover:shadow-xl hover:shadow-blue-500/5 ${meta.card}`}
    >
      {/* nome + emoji de status */}
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="text-lg leading-none">
          {meta.emoji}
        </span>
        <span className="text-[15px] font-semibold leading-tight tracking-tight">
          {name(subject.id)}
        </span>
      </div>

      {/* metadados: badge + período + horas (mono) + esforço */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-400">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
        >
          {info.kind === "studying" && (
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-purple-400" />
            </span>
          )}
          {meta.label}
        </span>
        <span className="font-mono">{subject.period}º per.</span>
        <span className="font-mono">{subject.hours}h</span>
        {/* medidor de esforço: 5 pontos coloridos por faixa */}
        <span
          className="inline-flex items-center gap-1"
          title={`Puxada da disciplina: ${effort.label} (${effort.score}/5)`}
        >
          <span className="inline-flex gap-[3px]">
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
          <span className="text-[11px] font-semibold">{effort.label}</span>
        </span>
      </div>

      {/* contexto do grafo */}
      <p className="text-[12.5px] leading-snug text-slate-400">
        {reason}
        {unlocks >= 4 && (
          <span className="ml-1 inline-flex items-center gap-1 text-blue-300">
            · <Unlock className="inline h-3 w-3" aria-hidden="true" /> abre{" "}
            {plural(unlocks, "matéria", "matérias")}
          </span>
        )}
      </p>

      {/* CTA: entra/sai do plano do próximo semestre */}
      {showAdd && canEnroll(info.kind) && (
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={handleAdd}
          className={
            inBasket
              ? "glass mt-0.5 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold text-slate-200 transition-colors hover:bg-white/10"
              : "bg-brand-gradient mt-0.5 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold text-white shadow-lg shadow-blue-500/25 transition-[filter] hover:brightness-110"
          }
        >
          {inBasket ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> no semestre
            </>
          ) : (
            <>
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> Puxar no semestre
            </>
          )}
        </motion.button>
      )}
    </motion.div>
  );
}

export const CourseCard = memo(CourseCardInner);
