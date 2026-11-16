import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: "zerado" | "baixo" | "ok" }) {
  const map = {
    zerado: "text-destructive",
    baixo: "text-warning",
    ok: "text-success",
  } as const;
  const label = { zerado: "Sem estoque", baixo: "Abaixo do mínimo", ok: "Normal" }[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${map[status]}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      <span className={status === "ok" ? "text-muted-foreground" : "text-foreground"}>{label}</span>
    </span>
  );
}
