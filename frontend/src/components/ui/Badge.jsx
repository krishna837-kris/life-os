export function Badge({ children, variant = "neutral", className = "" }) {
  const variants = {
    neutral:
      "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
    indigo:
      "bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border border-[var(--accent-primary)]/20",
    success:
      "bg-[var(--accent-success)]/10 text-[var(--accent-success)] border border-[var(--accent-success)]/20",
    warning:
      "bg-[var(--accent-warning)]/10 text-[var(--accent-warning)] border border-[var(--accent-warning)]/20",
    danger:
      "bg-[var(--accent-danger)]/10 text-[var(--accent-danger)] border border-[var(--accent-danger)]/20",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
