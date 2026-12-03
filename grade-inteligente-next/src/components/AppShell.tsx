"use client";

/**
 * Casca do app no formato de uma IDE: barra de título com breadcrumb e paleta de comandos,
 * Explorer com os "arquivos" (abas), abas de editor, barra de status e navegação mobile.
 */
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpenCheck,
  Compass,
  Download,
  Layers3,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  SunMoon,
} from "lucide-react";
import { useMemo, useRef, useSyncExternalStore } from "react";
import { Dashboard } from "@/components/Dashboard";
import { MapView } from "@/components/MapView";
import { TrailsView } from "@/components/TrailsView";
import { SemesterPlanner } from "@/components/SemesterPlanner";
import { CourseSheet } from "@/components/CourseSheet";
import { CommandPalette } from "@/components/CommandPalette";
import { PlanSummary } from "@/components/PlanSummary";
import { TimetableView } from "@/components/TimetableView";
import { Toaster, toast } from "@/components/Toaster";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import {
  SUBJECTS,
  graduationForecast,
  idsByStatus,
  progress,
  sumHours,
} from "@/lib/curriculum";
import { CURRICULUM } from "@/data/curriculum";
import { TAB_FILES } from "@/lib/ui";
import { LOADS, displayName, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type Tab } from "@/store/useUiStore";

const TABS = Object.keys(TAB_FILES) as Tab[];

const LOAD_HINTS: Record<number, string> = {
  420: "Menos horas por semestre: sobra tempo para estágio ou trabalho, mas a formatura atrasa.",
  565: "O ritmo da matriz oficial: os 8 períodos em 8 semestres.",
  700: "Mais horas por semestre para tirar atraso. A cadeia de pré-requisitos ainda limita o ritmo.",
};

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

  if (!mounted) return <BootScreen />;

  const file = TAB_FILES[tab];

  return (
    <div className="min-h-dvh pb-24 text-slate-100 lg:pb-10">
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
        </main>
      </div>

      <StatusBar />
      <MobileNav current={tab} onChange={setTab} />
      <CourseSheet />
      <CommandPalette />
      <Toaster />
    </div>
  );
}

/* ------------------------------------------------------------------
   Barra de título
   ------------------------------------------------------------------ */
function TitleBar() {
  const setTab = useUiStore((s) => s.setTab);
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const p = progress(status, planAhead, basket);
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
            <span className="hidden font-mono text-[10.5px] text-slate-500 sm:block">
              ~/eng-software/37204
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
          title="Progresso rumo ao diploma"
        >
          <span className="text-emerald-300" aria-hidden="true">
            ✓
          </span>
          <b className="text-slate-100">{p.pct}%</b>
          <span className="text-slate-500">build</span>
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
        : "montar plano.md: Ctrl K → sugerir matérias";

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
   Barra de status (desktop), como a do VS Code
   ------------------------------------------------------------------ */
function StatusBar() {
  const status = useGradeStore((s) => s.status);
  const load = useGradeStore((s) => s.load);
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const isMac = useIsMac();
  const done = idsByStatus(status, "done").length;
  const studying = idsByStatus(status, "studying").length;
  const failed = idsByStatus(status, "failed").length;
  const forecast = graduationForecast(status, load);
  const nextPeriod = SUBJECTS.filter((s) => status[s.id] !== "done").reduce(
    (min, s) => Math.min(min, s.period),
    Infinity
  );

  return (
    <footer
      className="bg-brand-gradient fixed inset-x-0 bottom-0 z-40 hidden h-7 items-center gap-4 px-4 font-mono text-[11px] text-white/90 lg:flex"
      aria-label="Barra de status"
    >
      <span className="font-semibold">⎇ main</span>
      <span>{Number.isFinite(nextPeriod) ? `P${nextPeriod}` : "formado"}</span>
      <span title="Aprovadas">✓ {done}</span>
      <span title="Cursando">⟳ {studying}</span>
      <span title="Para refazer">✗ {failed}</span>
      <span className="ml-auto">{forecast ? `ETA ${forecast.label}` : "deploy ✓"}</span>
      <span>{load}h/sem</span>
      <span>pt-BR</span>
      <button onClick={() => setPaletteOpen(true)} className="rounded px-1.5 hover:bg-white/15">
        {isMac ? "⌘K" : "Ctrl K"}
      </button>
    </footer>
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
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors",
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
              {meta.label}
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
          <p className="caret text-slate-400">› montando pipeline da matriz 37204</p>
        </div>
      </div>
    </div>
  );
}

function PlanView() {
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <SemesterPlanner />
      <aside className="space-y-4">
        <PlanSummary />
        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <Layers3 className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Ritmos de carga
          </h2>
          <div className="grid gap-2">
            {LOADS.map((item) => [
              `${item.label} · ${item.note}`,
              LOAD_HINTS[item.id],
            ]).map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <b className="text-sm">{title}</b>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}

function ProfileView() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const shift = useGradeStore((s) => s.shift);
  const sections = useGradeStore((s) => s.sections);
  const fillUntilPeriod = useGradeStore((s) => s.fillUntilPeriod);
  const importProfile = useGradeStore((s) => s.importProfile);
  const reset = useGradeStore((s) => s.reset);
  const done = idsByStatus(status, "done").length;
  const studying = idsByStatus(status, "studying").length;
  const failed = idsByStatus(status, "failed").length;

  const exportPayload = useMemo(
    () => ({
      exportedAt: new Date().toISOString(),
      app: "rumo-next",
      status,
      basket,
      customNames,
      planAhead,
      load,
      shift,
      sections,
    }),
    [status, basket, customNames, planAhead, load, shift, sections]
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <section className="glass rounded-3xl p-5 sm:p-6">
        <p className="code-comment">{"// perfil.env · tudo fica salvo só neste navegador"}</p>
        <h1 className="mt-0.5 text-2xl font-black tracking-tight">Perfil acadêmico</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
          Ajuste o ponto de partida, exporte seu progresso e mantenha o app leve para consulta
          rápida no celular.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <MetricCard label="aprovadas" value={String(done)} icon={BookOpenCheck} />
          <MetricCard label="cursando" value={String(studying)} icon={Sparkles} />
          <MetricCard label="refazer" value={String(failed)} icon={RotateCcw} />
        </div>

        <div className="mt-6">
          <h2 className="mb-3 text-sm font-black uppercase tracking-[0.16em] text-slate-500">
            Atalhos de progresso
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {[1, 2, 4, 6, 8].map((period) => (
              <button
                key={period}
                onClick={() => {
                  fillUntilPeriod(period);
                  toast(`Períodos até o ${period}º marcados como aprovados`);
                }}
                className="glass rounded-2xl px-4 py-3 text-sm font-bold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Fechei até o {period}º
              </button>
            ))}
          </div>
        </div>
      </section>

      <aside className="space-y-4">
        <section className="glass rounded-3xl p-5">
          <p className="code-comment">{"// fonte da grade"}</p>
          <h2 className="mt-0.5 mb-3 text-lg font-black tracking-tight">PUC Minas · Eng. de Software</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 font-mono text-[12px]">
            <dt className="text-slate-500">campus</dt>
            <dd className="text-slate-200">{CURRICULUM.campus}</dd>
            <dt className="text-slate-500">turnos</dt>
            <dd className="text-slate-200">{CURRICULUM.shifts.join(" · ").toLowerCase()} · 8 períodos</dd>
            <dt className="text-slate-500">conferido</dt>
            <dd className="text-slate-200">{CURRICULUM.updatedAt.split("-").reverse().join("/")}</dd>
          </dl>
          <p className="mt-3 text-[12px] leading-relaxed text-slate-400">
            Nomes, cargas horárias e requisitos seguem o site oficial. O currículo é novo: a PUC só
            publicou os requisitos até o {CURRICULUM.officialRequisitesUntilPeriod}º período; os
            demais aparecem como <span className="font-mono text-amber-300">estimado</span>.
          </p>
          <a
            href={CURRICULUM.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex font-mono text-[12px] font-bold text-blue-300 hover:underline"
          >
            ↗ ver no site da PUC Minas
          </a>
        </section>

        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <SunMoon className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Aparência
          </h2>
          <ThemeSwitcher />
        </section>

        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <Download className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Backup
          </h2>
          <div className="grid gap-2">
            <a
              href={`data:application/json;charset=utf-8,${encodeURIComponent(
                JSON.stringify(exportPayload, null, 2)
              )}`}
              download="rumo-perfil.json"
              className="bg-brand-gradient rounded-2xl px-4 py-3 text-center text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition-[filter] hover:brightness-110"
            >
              Exportar perfil
            </a>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="glass rounded-2xl px-4 py-3 text-sm font-bold text-slate-200 transition-colors hover:bg-white/10"
            >
              Importar perfil
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={async (event) => {
                const file = event.currentTarget.files?.[0];
                if (!file) return;
                try {
                  const payload = JSON.parse(await file.text());
                  toast(importProfile(payload) ? "Perfil importado" : "Arquivo inválido");
                } catch {
                  toast("Não consegui ler esse arquivo");
                } finally {
                  event.currentTarget.value = "";
                }
              }}
            />
          </div>
        </section>

        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <Settings2 className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Reset
          </h2>
          <p className="mb-3 text-sm leading-relaxed text-slate-400">
            Limpa progresso e plano salvo neste navegador.
          </p>
          <button
            onClick={() => {
              reset();
              toast("Perfil limpo");
            }}
            className="w-full rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-200 transition-colors hover:bg-rose-500/15"
          >
            Recomeçar do zero
          </button>
        </section>
      </aside>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
      <Icon className="mb-3 h-5 w-5 text-blue-300" aria-hidden={true} />
      <b className="block font-mono text-2xl">{value}</b>
      <span className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{label}</span>
    </div>
  );
}
