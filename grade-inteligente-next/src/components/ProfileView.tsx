"use client";

/** perfil.env: currículo, atalhos de progresso, aparência, backup e reset. */
import { BookOpenCheck, Download, RotateCcw, Settings2, Sparkles, SunMoon } from "lucide-react";
import { useMemo, useRef } from "react";
import { CurriculumPicker } from "@/components/CurriculumPicker";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { toast } from "@/components/Toaster";
import { COURSE } from "@/data/curriculum";
import { idsByStatus } from "@/lib/curriculum";
import { useGrade, useGradeStore } from "@/store/useGradeStore";
import { useUiStore } from "@/store/useUiStore";

export function ProfileView() {
  const grade = useGrade();
  const stash = useGradeStore((s) => s.stash);
  const clearFocus = useUiStore((s) => s.clearFocus);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const status = useGradeStore((s) => s.status);
  const basket = useGradeStore((s) => s.basket);
  const customNames = useGradeStore((s) => s.customNames);
  const planAhead = useGradeStore((s) => s.planAhead);
  const load = useGradeStore((s) => s.load);
  const shift = useGradeStore((s) => s.shift);
  const sections = useGradeStore((s) => s.sections);
  const trail = useGradeStore((s) => s.trail);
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
      curriculum: grade.id,
      stash,
      status,
      trail,
      basket,
      customNames,
      planAhead,
      load,
      shift,
      sections,
    }),
    [grade, stash, status, basket, customNames, planAhead, load, shift, sections, trail]
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <section className="glass rounded-3xl p-5 sm:p-6">
        <p className="code-comment">{"// perfil.env · tudo fica salvo só neste navegador"}</p>
        <h1 className="mt-0.5 text-2xl font-black tracking-tight">Perfil acadêmico</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
          Escolha seu currículo, ajuste o ponto de partida e leve seu progresso para outro aparelho.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <MetricCard label="aprovadas" value={String(done)} icon={BookOpenCheck} />
          <MetricCard label="cursando" value={String(studying)} icon={Sparkles} />
          <MetricCard label="refazer" value={String(failed)} icon={RotateCcw} />
        </div>

        <div className="mt-6">
          <h2 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Currículo</h2>
          <p className="mb-3 mt-1 text-[13px] leading-relaxed text-slate-400">
            Em dúvida, a coordenação explica no Canvas como identificar a sua grade curricular. Ao trocar, o progresso do outro currículo fica guardado.
          </p>
          <CurriculumPicker />
        </div>

        <div className="mt-6">
          <h2 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">
            Atalhos de progresso
          </h2>
          <p className="mb-3 mt-1 text-[13px] leading-relaxed text-slate-400">
            Marca como aprovadas todas as matérias até o período escolhido. Depois ajuste as
            exceções (reprovadas, optativas) na grade.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {grade.periods.map((period) => (
              <button
                key={period}
                onClick={() => {
                  fillUntilPeriod(period);
                  toast(`Matérias até o ${period}º período marcadas como aprovadas`);
                }}
                className="glass rounded-2xl px-3 py-3 text-[13px] font-bold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Concluí até o {period}º
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[13px] leading-relaxed text-slate-400">
          <b className="text-slate-200">Seus dados ficam só neste navegador.</b> Nada é enviado para
          servidor. Para usar em outro aparelho, exporte o perfil aqui e importe lá.
        </div>
      </section>

      <aside className="space-y-4">
        <section className="glass rounded-3xl p-5">
          <p className="code-comment">{"// fonte da grade"}</p>
          <h2 className="mt-0.5 mb-3 text-lg font-black tracking-tight">PUC Minas · Eng. de Software</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 font-mono text-[12px]">
            <dt className="text-slate-500">campus</dt>
            <dd className="text-slate-200">{COURSE.campus}</dd>
            <dt className="text-slate-500">semestre</dt>
            <dd className="text-slate-200">{grade.weeks} semanas</dd>
            <dt className="text-slate-500">disciplinas</dt>
            <dd className="text-slate-200">
              {grade.subjects.length} · {grade.totalHours.toLocaleString("pt-BR")}h
            </dd>
            <dt className="text-slate-500">fonte</dt>
            <dd className="text-slate-200">{grade.source}</dd>
            <dt className="text-slate-500">conferido</dt>
            <dd className="text-slate-200">{grade.updatedAt.split("-").reverse().join("/")}</dd>
          </dl>
          <p className="mt-3 text-[12px] leading-relaxed text-slate-400">
            {grade.id === "04" ? (
              <>
                Nomes, cargas horárias e requisitos seguem o site oficial. A PUC só publicou os requisitos
                até o {grade.officialRequisitesUntilPeriod}º período; os demais aparecem como{" "}
                <span className="font-mono text-amber-300">estimado</span>.
              </>
            ) : (
              <>
                Nomes, cargas horárias e requisitos são oficiais. Do 1º ao 3º período não há mais turma
                própria: a ficha de cada matéria mostra a equivalente para cursar.
              </>
            )}
          </p>
          <a
            href={grade.sourceUrl}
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
          <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
            <Download className="h-5 w-5 text-blue-300" aria-hidden={true} />
            Backup
          </h2>
          <p className="mb-3 mt-1 text-[12.5px] leading-relaxed text-slate-400">
            Leve seu progresso para outro celular ou computador: exporte um arquivo e importe no
            outro aparelho.
          </p>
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
                // Depois do await o React já zerou event.currentTarget: guarda o campo antes.
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (!file) return;
                try {
                  const payload = JSON.parse(await file.text());
                  const ok = importProfile(payload);
                  if (ok) clearFocus();
                  toast(ok ? "Perfil importado" : "Arquivo inválido");
                } catch {
                  toast("Não consegui ler esse arquivo");
                } finally {
                  input.value = "";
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
            Apaga progresso, plano, horário e trilha salvos neste navegador. Não dá para desfazer.
          </p>
          <button
            onClick={() => {
              if (!window.confirm("Apagar todo o seu progresso neste navegador? Não dá para desfazer.")) return;
              reset();
              clearFocus();
              toast("Perfil apagado");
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
