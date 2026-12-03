/**
 * Pílula de status no estilo de um job de CI: glifo + rótulo.
 * "Cursando" gira como um job em execução.
 */
import { KIND_META } from "@/lib/ui";
import type { SubjectKind } from "@/lib/types";

export function StatusBadge({ kind, ci = false }: { kind: SubjectKind; ci?: boolean }) {
  const meta = KIND_META[kind];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${meta.badge}`}
      title={`${meta.label} · ${meta.ci}`}
    >
      <span aria-hidden="true" className={kind === "studying" ? "spin-slow" : undefined}>
        {meta.glyph}
      </span>
      {ci ? meta.ci : meta.label.toLowerCase()}
    </span>
  );
}
