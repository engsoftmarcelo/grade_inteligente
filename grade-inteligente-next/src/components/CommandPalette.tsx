"use client";

/**
 * Paleta de comandos (Ctrl K / ⌘K ou "/"), como numa IDE:
 * busca disciplinas pelo nome/apelido e executa ações (abrir arquivo, sugerir semestre,
 * trocar tema…). Navegável só pelo teclado.
 */
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { classify, idsByStatus } from "@/lib/curriculum";
import { fold } from "@/lib/text";
import { setThemePref } from "@/lib/theme";
import { KIND_META, TAB_FILES } from "@/lib/ui";
import { toast } from "@/components/Toaster";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type Tab } from "@/store/useUiStore";

interface Item {
  id: string;
  group: "Arquivos" | "Comandos" | "Disciplinas";
  label: string;
  hint?: string;
  glyph: string;
  glyphClass?: string;
  keywords?: string;
  run: () => void;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.paletteOpen);
  const setOpen = useUiStore((s) => s.setPaletteOpen);

  // Atalhos globais: Ctrl/⌘ K alterna; "/" abre quando não se está digitando.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!useUiStore.getState().paletteOpen);
      } else if (event.key === "/" && !typing && !useUiStore.getState().openId) {
        event.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return <AnimatePresence>{open && <PaletteDialog onClose={() => setOpen(false)} />}</AnimatePresence>;
}

function PaletteDialog({ onClose }: { onClose: () => void }) {
  const grade = useGrade();
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const customNames = useGradeStore((s) => s.customNames);
  const suggest = useGradeStore((s) => s.suggest);
  const setTab = useUiStore((s) => s.setTab);
  const openSheet = useUiStore((s) => s.openSheet);
  const gotoReady = useUiStore((s) => s.gotoReady);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);
  const markPeriodDone = useGradeStore((s) => s.markPeriodDone);
  const clearFocus = useUiStore((s) => s.clearFocus);
  const setMapFilter = useUiStore((s) => s.setMapFilter);

  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const items = useMemo<Item[]>(() => {
    const go = (tab: Tab) => () => setTab(tab);
    const files: Item[] = (Object.keys(TAB_FILES) as Tab[]).map((tab) => ({
      id: `file:${tab}`,
      group: "Arquivos",
      label: TAB_FILES[tab].file,
      hint: TAB_FILES[tab].comment,
      glyph: TAB_FILES[tab].badge,
      glyphClass: TAB_FILES[tab].tone,
      keywords: TAB_FILES[tab].label,
      run: go(tab),
    }));
    const studying = idsByStatus(status, "studying").length;
    const commands: Item[] = [
      {
        id: "cmd:ready",
        group: "Comandos",
        label: "Ver o que posso cursar",
        hint: "grade.json → liberadas",
        glyph: "▶",
        glyphClass: "text-blue-300",
        keywords: "liberadas posso fazer filtro",
        run: gotoReady,
      },
      {
        id: "cmd:suggest",
        group: "Comandos",
        label: "Sugerir matérias para o próximo semestre",
        hint: "plano.md",
        glyph: "✦",
        glyphClass: "text-teal-300",
        keywords: "sugestao plano automatico",
        run: () => {
          const grew = suggest();
          setTab("plano");
          toast(grew ? "Plano sugerido" : "Nada novo coube no seu ritmo atual");
        },
      },
      {
        id: "cmd:timetable",
        group: "Comandos",
        label: "Montar minha grade horária",
        hint: "horario.ics",
        glyph: "◷",
        glyphClass: "text-sky-300",
        keywords: "horario turma subturma manha noite choque grade semanal",
        run: () => setTab("horario"),
      },
      ...(studying
        ? [
            {
              id: "cmd:review",
              group: "Comandos" as const,
              label: "Fechar semestre",
              hint: `${studying} em curso`,
              glyph: "⚑",
              glyphClass: "text-purple-300",
              keywords: "passei reprovei resultado",
              run: () => {
                setTab("inicio");
                setReviewOpen(true);
              },
            },
          ]
        : []),
      ...grade.periods.map((p) => ({
        id: `cmd:goto:${p}`,
        group: "Comandos" as const,
        label: `Ir para o ${p}º período`,
        hint: "grade.json",
        glyph: "↳",
        glyphClass: "text-amber-300",
        keywords: `periodo ${p} p${p} ir`,
        run: () => {
          clearFocus();
          setMapFilter("all");
          setTab("mapa");
          window.setTimeout(
            () => document.getElementById(`stage-${p}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
            260
          );
        },
      })),
      ...grade.periods.map((p) => ({
        id: `cmd:mark:${p}`,
        group: "Comandos" as const,
        label: `Marcar o ${p}º período como aprovado`,
        glyph: "✓",
        glyphClass: "text-emerald-300",
        keywords: `aprovado concluido passei periodo ${p} marcar`,
        run: () => {
          markPeriodDone(p);
          toast(`${p}º período marcado como aprovado`);
        },
      })),
      ...(["light", "dark", "system"] as const).map((pref) => ({
        id: `cmd:theme:${pref}`,
        group: "Comandos" as const,
        label: `Tema: ${pref === "light" ? "claro" : pref === "dark" ? "escuro" : "do sistema"}`,
        glyph: pref === "light" ? "☀" : pref === "dark" ? "☾" : "◐",
        glyphClass: "text-slate-300",
        keywords: "tema aparencia cor theme",
        run: () => setThemePref(pref),
      })),
    ];
    const subjects: Item[] = grade.subjects.map((s) => {
      const meta = KIND_META[classify(s, status, planAhead, basket).kind];
      return {
        id: `subject:${s.id}`,
        group: "Disciplinas",
        label: displayName(s.id, customNames),
        hint: `P${s.period} · ${s.hours}h · ${meta.label.toLowerCase()}`,
        glyph: meta.glyph,
        glyphClass: meta.text,
        keywords: [s.aliases.join(" "), s.skills.join(" ")].join(" "),
        run: () => openSheet(s.id),
      };
    });
    return [...files, ...commands, ...subjects];
  }, [
    grade,
    status,
    basket,
    planAhead,
    customNames,
    setTab,
    gotoReady,
    suggest,
    setReviewOpen,
    openSheet,
    markPeriodDone,
    clearFocus,
    setMapFilter,
  ]);

  const results = useMemo(() => {
    const q = fold(query);
    // Sem busca: arquivos e comandos principais (os de período aparecem ao digitar).
    if (!q) return items.filter((i) => i.group !== "Disciplinas" && !/^cmd:(goto|mark):/.test(i.id));
    const words = q.split(/\s+/);
    const matches = items.filter((i) => {
      const hay = fold(`${i.label} ${i.hint ?? ""} ${i.keywords ?? ""}`);
      return words.every((w) => hay.includes(w));
    });
    // Disciplinas cujo nome começa com a busca vêm primeiro; limite para não poluir.
    const subjects = matches
      .filter((i) => i.group === "Disciplinas")
      .sort((a, b) => Number(!fold(a.label).startsWith(q)) - Number(!fold(b.label).startsWith(q)))
      .slice(0, 8);
    return [...matches.filter((i) => i.group !== "Disciplinas"), ...subjects];
  }, [items, query]);

  const active = Math.min(cursor, Math.max(0, results.length - 1));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const runItem = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((active + 1) % Math.max(1, results.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((active - 1 + results.length) % Math.max(1, results.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      runItem(results[active]);
    } else if (event.key === "Tab") {
      // Foco fica no campo: a lista é navegada pelas setas.
      event.preventDefault();
    }
  };

  let lastGroup = "";

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
    >
      <button
        aria-label="Fechar paleta de comandos"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        initial={{ opacity: 0, y: -10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 520, damping: 36 }}
        className="glass-strong relative w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search className="h-4 w-4 flex-none text-slate-500" aria-hidden="true" />
          <span className="font-mono text-sm text-blue-300" aria-hidden="true">
            &gt;
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            aria-autocomplete="list"
            placeholder="Buscar disciplina, arquivo ou comando…"
            className="h-13 min-w-0 flex-1 bg-transparent font-mono text-[14px] outline-none placeholder:text-slate-500"
          />
          <span className="kbd">Esc</span>
        </div>

        <ul
          id="palette-list"
          ref={listRef}
          role="listbox"
          aria-label="Resultados"
          className="thin-scroll max-h-[52vh] overflow-y-auto p-2"
        >
          {results.length === 0 && (
            <li className="px-3 py-8 text-center font-mono text-sm text-slate-500">
              0 resultados para “{query}”
            </li>
          )}
          {results.map((item, index) => {
            const header = item.group !== lastGroup;
            lastGroup = item.group;
            const selected = index === active;
            return (
              <li key={item.id} role="presentation">
                {header && (
                  <div className="px-3 pb-1 pt-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {item.group}
                  </div>
                )}
                <div
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={selected}
                  data-index={index}
                  onMouseMove={() => setCursor(index)}
                  onClick={() => runItem(item)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${
                    selected ? "bg-blue-500/15" : ""
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 flex-none place-items-center rounded-md bg-white/[0.06] font-mono text-[11px] font-bold ${item.glyphClass ?? ""}`}
                    aria-hidden="true"
                  >
                    {item.glyph}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
                    {item.label}
                  </span>
                  {item.hint && (
                    <span className="hidden flex-none truncate font-mono text-[11px] text-slate-500 sm:inline">
                      {item.hint}
                    </span>
                  )}
                  {selected && (
                    <CornerDownLeft className="h-3.5 w-3.5 flex-none text-slate-400" aria-hidden="true" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-white/10 px-4 py-2 font-mono text-[11px] text-slate-500">
          <span>
            <span className="kbd">↑</span> <span className="kbd">↓</span> navegar
          </span>
          <span>
            <span className="kbd">↵</span> abrir
          </span>
          <span className="ml-auto">rumo · engenharia de software</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
