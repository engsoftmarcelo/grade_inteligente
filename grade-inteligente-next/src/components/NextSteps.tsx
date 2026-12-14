"use client";

/**
 * Próximos passos: até três ações concretas para o momento do aluno,
 * em ordem de urgência (refazer, fechar semestre, montar plano, horário, trilha).
 */
import { ArrowRight } from "lucide-react";
import { LAST_PERIOD_OF_04 } from "@/data/curriculum";
import { idsByStatus, nextPeriod, plural, sumHours } from "@/lib/curriculum";
import { isOffered, sectionOptions } from "@/lib/timetable";
import { SCHEDULE, SHIFTS } from "@/data/schedule";
import { toast } from "@/components/Toaster";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

interface Step {
  id: string;
  title: string;
  detail: string;
  action: string;
  run: () => void;
}

export function NextSteps() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const trail = useGradeStore((s) => s.trail);
  const suggest = useGradeStore((s) => s.suggest);
  const addToBasket = useGradeStore((s) => s.addToBasket);
  const curriculum = useGradeStore((s) => s.curriculum);
  const setTab = useUiStore((s) => s.setTab);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);
  const openSheet = useUiStore((s) => s.openSheet);

  const failed = idsByStatus(status, "failed");
  const studying = idsByStatus(status, "studying");
  const steps: Step[] = [];

  if (curriculum === "04" && nextPeriod(status) > LAST_PERIOD_OF_04) {
    steps.push({
      id: "curriculum",
      title: "Conferir o seu currículo",
      detail: `Em ${SCHEDULE.term}, do ${LAST_PERIOD_OF_04 + 1}º período em diante as turmas são do currículo 03 (20 semanas).`,
      action: "Abrir perfil",
      run: () => setTab("perfil"),
    });
  }

  for (const id of failed.slice(0, 2)) {
    const shifts = [
      ...new Set(
        sectionOptions(id)
          .filter((o) => o.mode !== "ead")
          .map((o) => SHIFTS[o.shift].label.toLowerCase())
      ),
    ];
    const ead = sectionOptions(id).some((o) => o.mode === "ead");
    const inBasket = basket.includes(id);
    steps.push({
      id: `failed:${id}`,
      title: `Refazer ${displayName(id, customNames)}`,
      detail: shifts.length
        ? `Tem turma ${shifts.map((s) => (s === "manhã" ? "de manhã" : "à noite")).join(" e ")} em ${SCHEDULE.term}.`
        : ead
          ? `Tem turma EAD em ${SCHEDULE.term}.`
          : `Sem turma publicada para ${SCHEDULE.term}: confira com a secretaria.`,
      action: inBasket ? "Ver ficha" : "Pôr no plano",
      run: () => {
        if (inBasket) openSheet(id);
        else {
          addToBasket(id);
          toast("Adicionada ao plano");
        }
      },
    });
  }

  if (studying.length) {
    steps.push({
      id: "review",
      title: "Fechar o semestre quando saírem as notas",
      detail: `${plural(studying.length, "matéria", "matérias")} em curso. Marque aprovada, reprovada ou trancada.`,
      action: "Fechar semestre",
      run: () => setReviewOpen(true),
    });
  }

  if (!basket.length) {
    steps.push({
      id: "plan",
      title: "Montar o plano do próximo semestre",
      detail: "O Rumo sugere matérias liberadas que cabem no seu ritmo, priorizando as reprovadas.",
      action: "Sugerir matérias",
      run: () => {
        const grew = suggest();
        const next = useGradeStore.getState().basket;
        toast(grew ? `Sugeri ${plural(next.length, "matéria", "matérias")}, ${sumHours(next)}h` : "Nada novo coube no seu ritmo");
        if (grew) setTab("plano");
      },
    });
  } else if (basket.some((id) => isOffered(id))) {
    steps.push({
      id: "timetable",
      title: "Montar o horário da semana",
      detail: `Escolha turno e turma de cada matéria do plano e veja choques de horário em ${SCHEDULE.term}.`,
      action: "Abrir horário",
      run: () => setTab("horario"),
    });
  }

  if (!trail) {
    steps.push({
      id: "trail",
      title: "Escolher uma trilha de carreira",
      detail: "Front-end, back-end, dados, DevOps… a sugestão do plano passa a priorizar as matérias dela.",
      action: "Ver trilhas",
      run: () => setTab("trilhas"),
    });
  }

  const shown = steps.slice(0, 3);
  if (!shown.length) return null;

  return (
    <section aria-labelledby="next-steps-title">
      <p className="code-comment">{"// o que fazer agora"}</p>
      <h2 id="next-steps-title" className="mt-0.5 mb-3 text-lg font-bold tracking-tight">
        Próximos passos
      </h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {shown.map((step, index) => (
          <li key={step.id} className="glass flex flex-col gap-2 rounded-2xl p-4">
            <span className="font-mono text-[11px] font-bold text-slate-500">0{index + 1}</span>
            <b className="text-[14px] leading-snug text-slate-100">{step.title}</b>
            <p className="flex-1 text-[12.5px] leading-relaxed text-slate-400">{step.detail}</p>
            <button
              onClick={step.run}
              className="inline-flex items-center gap-1.5 self-start rounded-lg text-[13px] font-bold text-blue-300 hover:underline"
            >
              {step.action} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
