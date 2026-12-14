"use client";

/**
 * Casca do app no formato de uma IDE: barra de título com breadcrumb e paleta de comandos,
 * Explorer com os "arquivos" (abas), abas de editor, barra de status e navegação mobile.
 */
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Compass, Search } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Dashboard } from "@/components/Dashboard";
import { MapView } from "@/components/MapView";
import { TrailsView } from "@/components/TrailsView";
import { PlanView } from "@/components/PlanView";
import { ProfileView } from "@/components/ProfileView";
import { CourseSheet } from "@/components/CourseSheet";
import { CommandPalette } from "@/components/CommandPalette";
import { TimetableView } from "@/components/TimetableView";
import { Toaster } from "@/components/Toaster";
import { idsByStatus, progress, sumHours } from "@/lib/curriculum";
import { DataFooter } from "@/components/DataFooter";
import { Onboarding } from "@/components/Onboarding";
import { TAB_FILES } from "@/lib/ui";
import { displayName, useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type Tab } from "@/store/useUiStore";

const TABS = Object.keys(TAB_FILES) as Tab[];

const subscribeNoop = () => () => {};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** Detecta Mac para mostrar ⌘K em vez de Ctrl K. */
function useIsMac() {
  return useSyncExternalStore(
    subscribeNoop,
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => false
  );
}

export function AppShell() {
  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);

  // Só renderiza o app no cliente (o progresso vive no localStorage): no servidor e na
  // hidratação do React mostra a tela de carregamento, sem mismatch.
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const hydrated = useGradeStore((s) => s.hydrated);
  const mounted = isClient && hydrated;

  // Cada aba abre do topo, e não na altura em que a anterior estava.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);

  if (!mounted) return <BootScreen />;

  const file = TAB_FILES[tab];

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh pb-24 text-slate-100 lg:pb-8">
      <TitleBar />

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[232px_1fr] lg:px-8 lg:py-6">
        <aside className="hidden lg:block">
          <Explorer current={tab} onChange={setTab} />
        </aside>

        <main className="min-w-0">
          {/* abas do editor */}
          <div className="mb-5">
            <div
              role="tablist"
              aria-label="Arquivos abertos"
              className="no-scrollbar hidden items-end gap-1 overflow-x-auto border-b border-white/10 lg:flex"
            >
              {TABS.map((id) => {
                const meta = TAB_FILES[id];
                const active = id === tab;
                return (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(id)}
                    className={cx(
                      "relative -mb-px flex flex-none items-center gap-2 rounded-t-xl border border-b-0 px-3.5 py-2 font-mono text-[12.5px] transition-colors",
                      active
                        ? "border-white/10 bg-white/[0.05] font-semibold text-slate-100"
                        : "border-transparent text-slate-500 hover:text-slate-200"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="tab-accent"
                        className="bg-brand-gradient absolute inset-x-0 top-0 h-[2px] rounded-full"
                      />
                    )}
                    <span className={cx("text-[11px] font-bold", meta.tone)} aria-hidden="true">
                      {meta.badge}
                    </span>
                    {meta.file}
                  </button>
                );
              })}
            </div>
            <p className="font-mono text-[12px] text-slate-500 lg:mt-3">
              <span className="text-slate-400">rumo</span> › <span className={file.tone}>{file.file}</span>{" "}
              <span className="text-slate-600">{`// ${file.comment}`}</span>
            </p>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {tab === "inicio" && <Dashboard />}
              {tab === "mapa" && <MapView />}
              {tab === "trilhas" && <TrailsView />}
              {tab === "plano" && <PlanView />}
              {tab === "horario" && <TimetableView />}
              {tab === "perfil" && <ProfileView />}
            </motion.div>
          </AnimatePresence>
          <div className="mt-10">
            <DataFooter />
          </div>
        </main>
      </div>

      <MobileNav current={tab} onChange={setTab} />
      <CourseSheet />
      <CommandPalette />
      <Onboarding />
      <Toaster />
    </div>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------
   Barra de título
   ------------------------------------------------------------------ */
function TitleBar() {
  const grade = useGrade();
  const setTab = useUiStore((s) => s.setTab);
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const p = progress(grade, status, planAhead, basket);
  const isMac = useIsMac();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-2xl">
      <div className="mx-auto flex h-15 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => setTab("inicio")}
          className="flex flex-none items-center gap-2.5 text-left"
          aria-label="Rumo: ir para o início"
        >
          <span className="bg-brand-gradient grid h-9 w-9 place-items-center rounded-xl shadow-lg shadow-blue-500/20">
            <Compass className="h-[18px] w-[18px] text-white" aria-hidden={true} />
          </span>
          <span className="leading-tight">
            <b className="block text-[15px] font-black tracking-tight">rumo</b>
            <span className="hidden text-[11px] text-slate-500 sm:block">
              Engenharia de Software · {grade.label.toLowerCase()}
            </span>
          </span>
        </button>

        {/* gatilho da paleta de comandos */}
        <button
          onClick={() => setPaletteOpen(true)}
          className="glass ml-auto flex h-10 min-w-0 items-center gap-2.5 rounded-xl px-3 text-left text-slate-500 transition-colors hover:text-slate-300 sm:ml-6 sm:max-w-md sm:flex-1"
          aria-label="Abrir paleta de comandos"
        >
          <Search className="h-4 w-4 flex-none" aria-hidden="true" />
          <span className="hidden truncate font-mono text-[12.5px] sm:inline">
            buscar disciplina ou comando…
          </span>
          <span className="ml-auto hidden flex-none items-center gap-1 sm:flex">
            <span className="kbd">{isMac ? "⌘" : "Ctrl"}</span>
            <span className="kbd">K</span>
          </span>
        </button>

        <div
          className="hidden flex-none items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[12px] md:flex"
          title="Carga horária do curso já concluída"
        >
          <span className="text-emerald-300" aria-hidden="true">
            ✓
          </span>
          <b className="text-slate-100">{p.pct}%</b>
          <span className="text-slate-500">concluído</span>
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------
   Explorer (desktop)
   ------------------------------------------------------------------ */
function Explorer({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const failed = idsByStatus(status, "failed");
  const studying = idsByStatus(status, "studying");

  // Próximo passo, escrito como um TODO no código.
  const todo = failed.length
    ? `refazer ${displayName(failed[0], customNames)}${failed.length > 1 ? ` (+${failed.length - 1})` : ""}`
    : studying.length
      ? `fechar o semestre quando saírem as notas (${studying.length} em curso)`
      : basket.length
        ? `revisar plano.md: ${basket.length} matérias, ${sumHours(basket)}h`
        : "montar o plano do próximo semestre";

  return (
    <div className="glass sticky top-[5rem] rounded-2xl p-2.5">
      <p className="px-2 pb-2 pt-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">
        Explorer
      </p>
      <p className="flex items-center gap-1.5 px-2 pb-1 font-mono text-[12px] font-semibold text-slate-300">
        <span className="text-slate-500" aria-hidden="true">
          ▾
        </span>
        rumo
      </p>
      <nav aria-label="Navegação principal" className="flex flex-col gap-0.5">
        {TABS.map((id) => {
          const meta = TAB_FILES[id];
          const active = id === current;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex items-center gap-2.5 rounded-lg py-1.5 pl-6 pr-2 text-left font-mono text-[12.5px] transition-colors",
                active
                  ? "bg-blue-500/15 font-semibold text-slate-100"
                  : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
              )}
            >
              <span className={cx("w-4 text-center text-[11px] font-bold", meta.tone)} aria-hidden="true">
                {meta.badge}
              </span>
              {meta.file}
            </button>
          );
        })}
      </nav>

      <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono text-[11.5px] leading-relaxed">
        <p className="text-slate-500">
          {"// "}
          <span className="font-bold text-amber-300">TODO</span>
        </p>
        <p className="text-slate-300">{`// ${todo}`}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   Navegação mobile
   ------------------------------------------------------------------ */
function MobileNav({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav
      aria-label="Navegação mobile"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-slate-950/85 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-2xl lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6 gap-0.5">
        {TABS.map((id) => {
          const meta = TAB_FILES[id];
          const active = current === id;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors max-[359px]:min-h-12",
                active ? "bg-blue-500/15 text-slate-100" : "text-slate-500 hover:text-slate-200"
              )}
            >
              <span
                className={cx(
                  "grid h-6 min-w-6 place-items-center rounded-md px-1 font-mono text-[11px] font-bold",
                  active ? cx("bg-white/10", meta.tone) : "text-slate-500"
                )}
                aria-hidden="true"
              >
                {meta.badge}
              </span>
              <span className="max-[359px]:sr-only">{meta.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------
   Tela de carregamento: um terminal subindo o app
   ------------------------------------------------------------------ */
function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-sm overflow-hidden rounded-2xl">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5" aria-hidden="true">
          <i className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
          <i className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <i className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          <span className="ml-2 font-mono text-[11px] text-slate-500">rumo — zsh</span>
        </div>
        <div className="space-y-1 p-4 font-mono text-[12.5px]" role="status">
          <p>
            <span className="text-emerald-300">$</span> rumo init
          </p>
          <p className="text-slate-400">› carregando progresso salvo no navegador…</p>
          <p className="caret text-slate-400">› montando a grade de Engenharia de Software</p>
        </div>
      </div>
    </div>
  );
}
