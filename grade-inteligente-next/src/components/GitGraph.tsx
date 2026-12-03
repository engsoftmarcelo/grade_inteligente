"use client";

/**
 * Cadeia de pré-requisitos desenhada como `git log --graph`:
 * cada disciplina é um commit, cada pré-requisito é um pai e o tempo corre de baixo
 * (1º período) para cima (formatura). O commit em foco aparece como HEAD.
 */
import { motion } from "framer-motion";
import { useMemo } from "react";
import { SUBJECT_MAP, classify } from "@/lib/curriculum";
import { buildGitGraph } from "@/lib/pipeline";
import { KIND_META } from "@/lib/ui";
import { displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

const ROW = 40;
const LANE = 18;
const PAD = 11;

/** Cores das lanes (texto → `currentColor` no SVG), alternando como num git graph real. */
const LANE_TONES = [
  "text-blue-400",
  "text-teal-400",
  "text-purple-400",
  "text-amber-400",
  "text-rose-400",
  "text-sky-400",
];

const NODE_FILL: Record<string, string> = {
  done: "fill-emerald-400",
  studying: "fill-purple-400",
  failed: "fill-rose-400",
  ready: "fill-blue-400",
  together: "fill-amber-400",
  blocked: "fill-slate-600",
};

interface GitGraphProps {
  ids: Iterable<string>;
  head?: string | null;
  /** Ao clicar num commit (padrão: abre a ficha). */
  onSelect?: (id: string) => void;
  className?: string;
}

export function GitGraph({ ids, head = null, onSelect, className = "" }: GitGraphProps) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const openSheet = useUiStore((s) => s.openSheet);
  const select = onSelect ?? openSheet;

  const key = [...ids].sort().join("|");
  const graph = useMemo(() => buildGitGraph(key ? key.split("|") : []), [key]);
  const width = PAD * 2 + (graph.lanes - 1) * LANE;
  const x = (lane: number) => PAD + lane * LANE;
  const tone = (lane: number) => LANE_TONES[lane % LANE_TONES.length];
  const mid = ROW / 2;

  return (
    <ol className={`font-mono text-[12.5px] ${className}`} aria-label="Cadeia de pré-requisitos">
      {graph.rows.map((row, index) => {
        const subject = SUBJECT_MAP.get(row.id)!;
        const kind = classify(subject, status, planAhead, basket).kind;
        const meta = KIND_META[kind];
        const isHead = row.id === head;
        return (
          <motion.li
            key={row.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(index * 0.025, 0.4) }}
            className="flex items-stretch"
            style={{ height: ROW }}
          >
            <svg
              width={width}
              height={ROW}
              viewBox={`0 0 ${width} ${ROW}`}
              className="flex-none overflow-visible"
              aria-hidden="true"
            >
              {row.through.map((lane) => (
                <line
                  key={`t${lane}`}
                  x1={x(lane)}
                  y1={0}
                  x2={x(lane)}
                  y2={ROW}
                  className={tone(lane)}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.55}
                />
              ))}
              {row.mergesFrom.map((lane) => (
                <path
                  key={`m${lane}`}
                  d={`M ${x(lane)} 0 C ${x(lane)} ${mid * 0.8}, ${x(row.lane)} ${mid * 0.4}, ${x(row.lane)} ${mid}`}
                  className={tone(lane)}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.55}
                  fill="none"
                />
              ))}
              {row.incoming && (
                <line
                  x1={x(row.lane)}
                  y1={0}
                  x2={x(row.lane)}
                  y2={mid}
                  className={tone(row.lane)}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.55}
                />
              )}
              {row.continues && (
                <line
                  x1={x(row.lane)}
                  y1={mid}
                  x2={x(row.lane)}
                  y2={ROW}
                  className={tone(row.lane)}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.55}
                />
              )}
              {row.branchesTo.map((lane) => (
                <path
                  key={`b${lane}`}
                  d={`M ${x(row.lane)} ${mid} C ${x(row.lane)} ${mid + mid * 0.6}, ${x(lane)} ${mid + mid * 0.2}, ${x(lane)} ${ROW}`}
                  className={tone(lane)}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.55}
                  fill="none"
                />
              ))}
              {isHead && (
                <circle
                  cx={x(row.lane)}
                  cy={mid}
                  r={9}
                  className="text-blue-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={x(row.lane)}
                cy={mid}
                r={5}
                className={`${NODE_FILL[kind]} stroke-slate-950`}
                strokeWidth={2}
              />
            </svg>
            <button
              type="button"
              onClick={() => select(row.id)}
              className={`group ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-white/[0.06] ${
                isHead ? "bg-blue-500/10" : ""
              }`}
            >
              <span className="flex-none text-slate-500">{shortHash(row.id)}</span>
              {isHead && (
                <span className="flex-none rounded bg-blue-500/20 px-1.5 py-px text-[10.5px] font-bold text-blue-300">
                  HEAD
                </span>
              )}
              <span
                className={`truncate font-sans text-[13px] font-semibold ${
                  kind === "blocked" ? "text-slate-400" : "text-slate-100"
                } group-hover:text-slate-50`}
              >
                {displayName(row.id, customNames)}
              </span>
              <span className={`ml-auto flex-none text-[11px] ${meta.text}`} title={meta.label}>
                {meta.glyph} <span className="hidden sm:inline">{meta.ci}</span>
              </span>
              <span className="hidden flex-none text-[11px] text-slate-500 sm:inline">
                P{subject.period}
              </span>
            </button>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** "Hash" curto e estável a partir do id (só decoração, como num git log). */
function shortHash(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}
