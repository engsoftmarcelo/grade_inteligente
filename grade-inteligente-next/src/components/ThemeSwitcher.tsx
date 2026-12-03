"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { readThemePref, setThemePref, type ThemePref } from "@/lib/theme";

const OPTIONS: { id: ThemePref; label: string; icon: typeof Sun }[] = [
  { id: "system", label: "Sistema", icon: Monitor },
  { id: "light", label: "Claro", icon: Sun },
  { id: "dark", label: "Escuro", icon: Moon },
];

/** Renderizado só no cliente (dentro do AppShell montado), então pode ler o storage direto. */
export function ThemeSwitcher() {
  const [pref, setPref] = useState<ThemePref>(readThemePref);

  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-2">
      {OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = pref === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={active}
            onClick={() => {
              setThemePref(id);
              setPref(id);
            }}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-bold transition-colors ${
              active
                ? "border-blue-400/60 bg-blue-500/15 text-slate-100"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/10 hover:text-slate-100"
            }`}
          >
            <Icon className="h-4.5 w-4.5" aria-hidden={true} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
