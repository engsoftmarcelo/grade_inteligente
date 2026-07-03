import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-slate-100">
      <section className="glass max-w-md rounded-3xl p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-violet-200">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-black tracking-tight">Voce esta offline</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          A Grade Inteligente continua abrindo como PWA. Assim que a conexao voltar, os assets e
          atualizacoes novas entram de novo.
        </p>
      </section>
    </main>
  );
}
