/**
 * Título de seção no estilo do editor: um comentário de código em cima
 * e o título com glifo e contador.
 */
export function SectionHeader({
  comment,
  title,
  glyph,
  glyphClass = "text-blue-300",
  count,
  action,
}: {
  comment: string;
  title: string;
  glyph?: string;
  glyphClass?: string;
  count?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="code-comment">{`// ${comment}`}</p>
        <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight">
          {glyph && (
            <span aria-hidden="true" className={`font-mono text-base ${glyphClass}`}>
              {glyph}
            </span>
          )}
          {title}
          {count !== undefined && (
            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-400">
              {count}
            </span>
          )}
        </h2>
      </div>
      {action}
    </header>
  );
}
