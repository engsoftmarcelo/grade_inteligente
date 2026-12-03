/**
 * Pílula de status: glifo + rótulo em português.
 * "Cursando" gira devagar, como algo em andamento.
 */
import { KIND_META } from "@/lib/ui";
import type { SubjectKind } from "@/lib/types";

export function StatusBadge({ kind }: { kind: SubjectKind }) {
  const meta = KIND_META[kind];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${meta.badge}`}
    >
      <span aria-hidden="true" className={kind === "studying" ? "spin-slow" : undefined}>
        {meta.glyph}
      </span>
      {meta.label.toLowerCase()}
    </span>
  );
}
