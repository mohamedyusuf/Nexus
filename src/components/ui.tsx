import type { Priority } from "@/lib/types";

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6">
      <div>
        {kicker ? (
          <div className="mb-2 text-[11px] uppercase tracking-[0.22em] text-gold">{kicker}</div>
        ) : null}
        <h1 className="font-serif text-[40px] leading-none tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-muted">{subtitle}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export function PriorityPill({ priority }: { priority: Priority }) {
  const map = {
    Critical: "text-rose border-rose/40 bg-rose/10",
    High: "text-amber border-amber/40 bg-amber/10",
    Medium: "text-blue border-blue/40 bg-blue/10",
    Low: "text-muted border-line bg-surface-2",
  };
  return (
    <span className={`inline-flex border px-2 py-0.5 text-[11px] uppercase tracking-wider ${map[priority]}`}>
      {priority}
    </span>
  );
}

export function ScoreBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const tone = pct >= 75 ? "bg-teal" : pct >= 50 ? "bg-gold" : "bg-rose";
  return (
    <div className="h-1.5 w-full bg-surface-2">
      <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="panel px-8 py-16 text-center">
      <div className="font-serif text-2xl">{title}</div>
      <p className="mx-auto mt-3 max-w-lg text-sm text-muted">{body}</p>
    </div>
  );
}
