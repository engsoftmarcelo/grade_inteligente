"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpenCheck,
  Compass,
  Download,
  Home,
  Layers3,
  Map,
  RotateCcw,
  Route,
  Settings2,
  Sparkles,
  SunMoon,
  UserRound,
} from "lucide-react";
import { useMemo, useRef, useSyncExternalStore } from "react";
import { Dashboard } from "@/components/Dashboard";
import { MapView } from "@/components/MapView";
import { TrailsView } from "@/components/TrailsView";
import { SemesterPlanner } from "@/components/SemesterPlanner";
import { CourseSheet } from "@/components/CourseSheet";
import { Toaster, toast } from "@/components/Toaster";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { TOTAL_HOURS, idsByStatus, progress, sumHours } from "@/lib/curriculum";
import { LOADS, useGradeStore } from "@/store/useGradeStore";
import { useUiStore, type Tab } from "@/store/useUiStore";

const navItems: {
  id: Tab;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}[] = [
  { id: "inicio", label: "Caminho", icon: Home },
  { id: "mapa", label: "Grade", icon: Map },
  { id: "trilhas", label: "Trilhas", icon: Route },
  { id: "plano", label: "Plano", icon: Sparkles },
  { id: "perfil", label: "Perfil", icon: UserRound },
];

const LOAD_HINTS: Record<number, string> = {
  420: "Menos horas por semestre: sobra tempo para estágio ou trabalho, mas a formatura atrasa.",
  565: "O ritmo da matriz oficial: os 8 períodos em 8 semestres.",
  700: "Mais horas por semestre para tirar atraso. A cadeia de pré-requisitos ainda limita o ritmo.",
};

const subscribeNoop = () => () => {};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function AppShell() {
  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);

  const p = progress(status, planAhead, basket);
  const loadLabel = LOADS.find((item) => item.id === load)?.label ?? `${load}h`;

  // Só renderiza o app no cliente (o progresso vive no localStorage): no servidor e na
  // hidratação do React mostra a tela de carregamento, sem mismatch.
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const hydrated = useGradeStore((s) => s.hydrated);
  const mounted = isClient && hydrated;

  if (!mounted) return <BootScreen />;

  return (
    <div className="min-h-dvh pb-24 text-slate-100 lg:pb-0">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <button
            onClick={() => setTab("inicio")}
            className="flex min-w-0 items-center gap-3 text-left"
            aria-label="Ir para Meu Caminho"
          >
            <span className="bg-brand-gradient grid h-10 w-10 flex-none place-items-center rounded-2xl shadow-lg shadow-blue-500/20">
              <Compass className="h-5 w-5 text-white" aria-hidden={true} />
            </span>
            <span className="min-w-0">
              <b className="block truncate text-sm font-black tracking-tight sm:text-base">
                Rumo
              </b>
              <span className="block truncate text-[11px] font-semibold text-slate-500">
                Engenharia de Software · matriz 37204
              </span>
            </span>
          </button>

          <div className="hidden items-center gap-2 md:flex">
            <MetricPill label="progresso" value={`${p.pct}%`} />
            <MetricPill label="carga" value={loadLabel} />
            <MetricPill label="liberadas" value={String(p.ready)} />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[248px_1fr] lg:px-8 lg:py-7">
        <aside className="hidden lg:block">
          <div className="glass sticky top-24 rounded-3xl p-3">
            <nav aria-label="Navegação principal" className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavButton key={item.id} item={item} active={tab === item.id} onClick={setTab} />
              ))}
            </nav>
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-400">
                <Compass className="h-3.5 w-3.5 text-blue-300" aria-hidden={true} />
                O que fazer agora
              </div>
              <p className="text-[12.5px] leading-relaxed text-slate-300">
                Priorize matérias liberadas que destravam outras, sem passar da sua carga-alvo.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {tab === "inicio" && <Dashboard />}
              {tab === "mapa" && <MapView />}
              {tab === "trilhas" && <TrailsView />}
              {tab === "plano" && <PlanView />}
              {tab === "perfil" && <ProfileView />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <MobileNav current={tab} onChange={setTab} />
      <CourseSheet />
      <Toaster />
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: (typeof navItems)[number];
  active: boolean;
  onClick: (tab: Tab) => void;
}) {
  const Icon = item.icon;
  return (
    <button
      onClick={() => onClick(item.id)}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold transition-colors",
        active
          ? "bg-white/10 text-white shadow-inner shadow-white/5"
          : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
      )}
    >
      <Icon className="h-4.5 w-4.5" aria-hidden={true} />
      {item.label}
    </button>
  );
}

function MobileNav({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav
      aria-label="Navegação mobile"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-slate-950/85 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-2xl lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = current === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors",
                active ? "bg-blue-500/18 text-blue-100" : "text-slate-500 hover:text-slate-200"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden={true} />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
      <span className="block font-mono text-sm font-black leading-none text-slate-100">{value}</span>
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
        {label}
      </span>
    </div>
  );
}

function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass flex w-full max-w-sm flex-col items-center rounded-3xl p-8 text-center">
        <span className="bg-brand-gradient grid h-14 w-14 place-items-center rounded-3xl shadow-lg shadow-blue-500/20">
          <Compass className="h-7 w-7" aria-hidden={true} />
        </span>
        <h1 className="mt-4 text-xl font-black tracking-tight">Carregando sua grade</h1>
        <p className="mt-1 text-sm text-slate-400">
          Sincronizando progresso salvo no navegador.
        </p>
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="bg-brand-gradient h-full rounded-full"
            initial={{ width: "20%" }}
            animate={{ width: "92%" }}
            transition={{ repeat: Infinity, repeatType: "reverse", duration: 0.9 }}
          />
        </div>
      </div>
    </div>
  );
}

function PlanView() {
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const load = useGradeStore((s) => s.load);
  const doneHours = sumHours(idsByStatus(status, "done"));
  const basketHours = sumHours(basket);
  const points = ((doneHours / TOTAL_HOURS) * 100).toFixed(2);

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <SemesterPlanner />
      <aside className="space-y-4">
        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-black tracking-tight">
            <BookOpenCheck className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Leitura do plano
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Você tem{" "}
            <b className="font-mono text-slate-100">{points} pontos</b> de progresso acadêmico.
            O plano atual soma <b className="font-mono text-slate-100">{basketHours}h</b> de{" "}
            <span className="font-mono">{load}h</span> disponíveis.
          </p>
        </section>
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
    }),
    [status, basket, customNames, planAhead, load]
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <section className="glass rounded-3xl p-5 sm:p-6">
        <h1 className="text-2xl font-black tracking-tight">Perfil acadêmico</h1>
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
