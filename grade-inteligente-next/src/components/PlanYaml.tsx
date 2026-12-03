"use client";

/**
 * O plano do próximo semestre como um arquivo `plano.yml`, com destaque de sintaxe,
 * números de linha e botão de copiar (texto puro, bom para colar no grupo da turma).
 */
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { SUBJECT_MAP, effortInfo, sumHours } from "@/lib/curriculum";
import { toast } from "@/components/Toaster";
import { useGradeStore } from "@/store/useGradeStore";

type Token = { text: string; cls?: string };

const KEY = "text-sky-300";
const STR = "text-emerald-300";
const NUM = "text-amber-300";
const BOOL = "text-purple-300";
const COMMENT = "text-slate-500 italic";
const PUNCT = "text-slate-500";

/** Próximo semestre letivo a partir de hoje (jan–jun → /2 do ano; jul–dez → /1 do seguinte). */
function nextTerm(now = new Date()) {
  return now.getMonth() < 6 ? `${now.getFullYear()}/2` : `${now.getFullYear() + 1}/1`;
}

export function PlanYaml() {
  const basket = useGradeStore((s) => s.basket);
  const load = useGradeStore((s) => s.load);
  const planAhead = useGradeStore((s) => s.planAhead);
  const [copied, setCopied] = useState(false);

  const subjects = basket.map((id) => SUBJECT_MAP.get(id)).filter((s) => s !== undefined);
  const width = Math.max(0, ...subjects.map((s) => s.id.length));
  const lines: Token[][] = [
    [{ text: "# plano.yml · gerado pelo Rumo", cls: COMMENT }],
    [{ text: "semestre", cls: KEY }, { text: ": ", cls: PUNCT }, { text: `"${nextTerm()}"`, cls: STR }],
    [{ text: "carga", cls: KEY }, { text: ":", cls: PUNCT }],
    [{ text: "  alvo", cls: KEY }, { text: ": ", cls: PUNCT }, { text: `${load}`, cls: NUM }, { text: "  # horas", cls: COMMENT }],
    [{ text: "  planejada", cls: KEY }, { text: ": ", cls: PUNCT }, { text: `${sumHours(basket)}`, cls: NUM }],
    [{ text: "modo_matricula", cls: KEY }, { text: ": ", cls: PUNCT }, { text: String(planAhead), cls: BOOL }],
    [
      { text: "disciplinas", cls: KEY },
      { text: ":", cls: PUNCT },
      ...(subjects.length ? [] : [{ text: " []", cls: PUNCT }, { text: "  # vazio: Ctrl K → sugerir", cls: COMMENT }]),
    ],
    ...subjects.map((s) => [
      { text: "  - ", cls: PUNCT },
      { text: s.id.padEnd(width), cls: STR },
      { text: `  # ${s.hours}h · ${effortInfo(s).label.toLowerCase()}`, cls: COMMENT },
    ]),
  ];
  const plain = lines.map((line) => line.map((t) => t.text).join("")).join("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      toast("plano.yml copiado");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("Não consegui copiar automaticamente");
    }
  };

  return (
    <section className="glass overflow-hidden rounded-2xl" aria-label="Plano em YAML">
      <header className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <span className="font-mono text-[11px] font-bold text-rose-300" aria-hidden="true">
          ≡
        </span>
        <span className="font-mono text-[12.5px] font-semibold text-slate-200">plano.yml</span>
        <button
          onClick={copy}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
        >
          {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {copied ? "copiado" : "copiar"}
        </button>
      </header>
      <pre className="thin-scroll overflow-x-auto py-3 font-mono text-[12px] leading-[1.7]">
        <code>
          {lines.map((line, index) => (
            <span key={index} className="flex">
              <span className="w-9 flex-none select-none pr-3 text-right text-slate-600" aria-hidden="true">
                {index + 1}
              </span>
              <span className="whitespace-pre pr-4">
                {line.map((token, i) => (
                  <span key={i} className={token.cls}>
                    {token.text}
                  </span>
                ))}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}
